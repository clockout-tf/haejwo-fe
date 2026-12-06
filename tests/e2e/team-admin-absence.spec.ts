import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';
import { assertDistinctActors, assertVirtualActor } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

const adminState = process.env.E2E_ADMIN_STATE;
const memberState = process.env.E2E_AUTHOR_STATE;
const baseURL = process.env.E2E_BASE_URL;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const absenceLabels = {
  vacation: '휴가',
  annual_leave: '연차',
  monthly_leave: '월차',
  half_day: '반차',
  unspecified: '미지정',
} as const;

async function openAccount(browser: Browser, storageState: string, baseURL: string) {
  const context = await browser.newContext({
    storageState: storageState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
  });
  return { context, page: await context.newPage() };
}

test('실제 API에서 작성자 부재를 팀 관리자가 조회·정정하고 테스트 기록을 삭제한다', async ({
  browser,
}) => {
  test.skip(
    !adminState || !memberState || !baseURL || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리 팀 관리자·작성자 세션과 변경 허용이 필요합니다.',
  );

  const base = await verifyIsolatedServer(baseURL || '', runId);
  const author = await openAccount(browser, memberState || '', base);
  const admin = await openAccount(browser, adminState || '', base);
  let createdAbsenceId = '';
  let createdStartAt = '';

  try {
    const authorIdentityResponse = await author.context.request.get('/api/v1/me');
    expect(authorIdentityResponse.ok(), '격리 작성자 계정을 확인합니다.').toBe(true);
    const authorUserId = assertVirtualActor('author', (await authorIdentityResponse.json()).data);

    const adminIdentityResponse = await admin.context.request.get('/api/v1/me');
    expect(adminIdentityResponse.ok(), '격리 팀 관리자 계정을 확인합니다.').toBe(true);
    const adminIdentity = (await adminIdentityResponse.json()).data;
    const adminUserId = assertVirtualActor('admin', adminIdentity);
    assertDistinctActors([authorUserId, adminUserId]);
    const adminOrgIds = adminIdentity.admin_org_ids;
    expect(Array.isArray(adminOrgIds), '팀 관리자 조직 목록을 확인합니다.').toBe(true);
    const orgId = adminOrgIds[0] as string | undefined;
    expect(orgId, '팀 관리자에게 격리 조직이 배정되어야 합니다.').toBeTruthy();

    const unauthorizedCalls: string[] = [];
    author.page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/v1/admin/')) {
        unauthorizedCalls.push(request.url());
      }
    });
    await author.page.goto('/admin');
    await expect(author.page.getByRole('heading', { name: '접근 권한이 없습니다.' })).toBeVisible();
    expect(unauthorizedCalls).toEqual([]);

    await author.page.goto('/mypage?section=retention');

    const now = new Date();
    now.setDate(now.getDate() + 7);
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    await author.page.getByLabel('부재 유형').selectOption('half_day');
    await author.page.getByLabel('시작 시각', { exact: true }).fill(`${day}T13:17`);
    await author.page.getByLabel('종료 시각', { exact: true }).fill(`${day}T14:17`);
    const createResponse = author.page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/settings/absences') &&
        response.request().method() === 'POST',
    );
    await author.page.getByRole('button', { name: '부재 기간 등록' }).click();
    const created = await createResponse;
    expect(created.ok()).toBe(true);
    const createdAbsence = (await created.json()).data as { id: string; start_at: string };
    createdAbsenceId = createdAbsence.id;
    createdStartAt = createdAbsence.start_at;
    expect(createdAbsenceId).not.toBe('');

    const membersResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/api/v1/admin/organizations/${orgId}/members`) &&
        response.request().method() === 'GET',
    );
    const absencesResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/users/${authorUserId}/absences`) &&
        response.request().method() === 'GET',
    );
    await admin.page.goto('/admin');
    await expect(admin.page.getByRole('heading', { name: '팀 구성원·부재 관리' })).toBeVisible();
    const members = await (await membersResponse).json();
    expect(
      (members.data.items as Array<{ user_id: string }>).map((member) => member.user_id),
    ).toContain(authorUserId);

    const authorChoice = admin.page.getByRole('button', { name: new RegExp(authorUserId) });
    if ((await authorChoice.getAttribute('aria-pressed')) !== 'true') {
      await authorChoice.click();
    }
    const absences = await (await absencesResponse).json();
    const absenceItems = absences.data.items as Array<{ id: string }>;
    const createdAbsenceIndex = absenceItems.findIndex(
      (absence) => absence.id === createdAbsenceId,
    );
    expect(createdAbsenceIndex).toBeGreaterThanOrEqual(0);

    const authorRegion = admin.page.getByRole('region', { name: /부재 기간/ });
    const entry = authorRegion.locator('article').nth(createdAbsenceIndex);
    const originalAbsenceType =
      (absenceItems[createdAbsenceIndex] as { absence_type?: keyof typeof absenceLabels })
        .absence_type || 'unspecified';
    const correctedAbsenceType =
      originalAbsenceType === 'annual_leave' ? 'half_day' : 'annual_leave';
    await entry.getByText('부재 기간 정정', { exact: true }).click();
    await entry.getByLabel('부재 유형').selectOption(correctedAbsenceType);
    const correction = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/users/${authorUserId}/absences/${createdAbsenceId}`) &&
        response.request().method() === 'PATCH',
    );
    admin.page.once('dialog', (dialog) => dialog.accept());
    await entry.getByRole('button', { name: '부재 정정 저장' }).click();
    expect((await correction).ok()).toBe(true);
    await expect(entry.locator('strong')).toHaveText(absenceLabels[correctedAbsenceType]);

    await author.page.reload();
    await expect(author.page.getByText(createdStartAt, { exact: false })).toBeVisible();
    const removal = author.page.waitForResponse(
      (response) =>
        response.url().includes(`/api/v1/settings/absences/${createdAbsenceId}`) &&
        response.request().method() === 'DELETE',
    );
    const authorEntry = author.page.locator('.item').filter({ hasText: createdStartAt });
    author.page.once('dialog', (dialog) => dialog.accept());
    await authorEntry.getByRole('button', { name: '해제' }).click();
    expect((await removal).ok()).toBe(true);
  } finally {
    await author.context.close();
    await admin.context.close();
  }
});
