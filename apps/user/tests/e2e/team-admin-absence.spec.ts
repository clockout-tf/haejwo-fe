import { randomUUID } from 'node:crypto';
import { type Browser, type BrowserContextOptions, expect, request, test } from '@playwright/test';
import { assertDistinctActors, assertVirtualActor } from './report-isolation';
import {
  assertNoFixtureNotifications,
  type ConfirmationBoundaryFixture,
  createConfirmationBoundaryFixture,
  readConfirmationAudit,
  removeConfirmationBoundaryFixture,
} from './support/confirmation-boundary-fixture';
import { verifyIsolatedServer } from './support/isolation';

const adminState = process.env.E2E_ADMIN_STATE;
const memberState = process.env.E2E_AUTHOR_STATE;
const baseURL = process.env.E2E_BASE_URL;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const backendProject = process.env.HAEJWO_BACKEND_PROJECT;
const backendComposeFile = process.env.E2E_BACKEND_COMPOSE_FILE;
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
  const outsiderApi = await request.newContext({ baseURL: base });
  let createdAbsenceId = '';
  let createdStartAt = '';
  let absenceRemoved = false;
  let confirmationFixture: ConfirmationBoundaryFixture | undefined;

  let testError: unknown;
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

    const outsiderLogin = await outsiderApi.post('/test/session?email=outsider%40example.test', {
      headers: { 'X-Test-Key': 'local-test-only' },
    });
    expect(outsiderLogin.ok(), '격리 외부 구성원 계정을 확인합니다.').toBe(true);
    const outsiderIdentityResponse = await outsiderApi.get('/api/v1/me');
    expect(outsiderIdentityResponse.ok()).toBe(true);
    const outsiderUserId = assertVirtualActor(
      'outsider',
      (await outsiderIdentityResponse.json()).data,
    );
    expect([authorUserId, adminUserId]).not.toContain(outsiderUserId);

    confirmationFixture = createConfirmationBoundaryFixture(
      {
        runId: runId || '',
        project: backendProject || '',
        composeFile: backendComposeFile || '',
      },
      authorUserId,
      outsiderUserId,
    );
    const otherOrgResponse = await admin.context.request.get(
      `/api/v1/admin/organizations/${confirmationFixture.otherOrgId}/confirmations`,
    );
    expect(otherOrgResponse.status(), '다른 조직의 실제 확인 기록은 조회할 수 없습니다.').toBe(404);

    const unauthorizedCalls: string[] = [];
    author.page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/v1/admin/')) {
        unauthorizedCalls.push(request.url());
      }
    });
    await author.page.goto('/admin');
    await expect(author.page.getByRole('heading', { name: '접근 권한이 없습니다.' })).toBeVisible();
    expect(unauthorizedCalls).toEqual([]);

    await author.page.goto('/?view=absences');

    const now = new Date();
    now.setDate(now.getDate() + 7);
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    // 휴가 관리 화면의 한 줄 등록 칸은 '종류'·'시작'·'끝' 이름을 쓴다(관리자 정정 창은 '부재 유형' 그대로)
    await author.page.getByRole('combobox', { name: '종류', exact: true }).selectOption('half_day');
    await author.page.getByLabel('시작', { exact: true }).fill(`${day}T13:17`);
    await author.page.getByLabel('끝', { exact: true }).fill(`${day}T14:17`);
    const createResponse = author.page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/settings/absences') &&
        response.request().method() === 'POST',
    );
    await author.page.getByRole('button', { name: '부재 기간 등록' }).click();
    const created = await createResponse;
    expect(created.ok()).toBe(true);
    const createdAbsence = (await created.json()).data as {
      id: string;
      start_at: string;
    };
    createdAbsenceId = createdAbsence.id;
    createdStartAt = createdAbsence.start_at;
    expect(createdAbsenceId).not.toBe('');

    const membersResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/api/v1/admin/organizations/${orgId}/members`) &&
        response.request().method() === 'GET',
    );
    const confirmationsResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/api/v1/admin/organizations/${orgId}/confirmations`) &&
        response.request().method() === 'GET',
    );
    const absencesResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/users/${authorUserId}/absences`) &&
        response.request().method() === 'GET',
    );
    await admin.page.goto('/admin');
    await admin.page.getByRole('button', { name: '구성원·부재' }).click();
    await expect(admin.page.getByRole('heading', { name: '팀 구성원·부재 관리' })).toBeVisible();
    const members = await (await membersResponse).json();
    const memberIds = new Set(
      (members.data.items as Array<{ user_id: string }>).map((member) => member.user_id),
    );
    expect(memberIds).toContain(authorUserId);

    // 확인 기록은 해당 탭을 처음 열 때 조회한다.
    await admin.page.getByRole('button', { name: '업무 확인 현황' }).click();
    const confirmations = await (await confirmationsResponse).json();
    const confirmationItems = confirmations.data.items as Array<{
      id: string;
      user_id: string;
      opportunity_at: string | null;
      classification: string;
    }>;
    expect(Array.isArray(confirmationItems)).toBe(true);
    expect(
      confirmationItems.length,
      '실제 확인 기록이 있는 격리 fixture를 사용합니다.',
    ).toBeGreaterThan(0);
    expect(
      confirmationItems.some((item) => item.id === confirmationFixture?.confirmationIds[0]),
      '대상 조직의 작성자 확인 기록을 조회합니다.',
    ).toBe(true);
    expect(
      confirmationItems.some((item) => item.user_id === outsiderUserId),
      '다른 조직 구성원의 확인 기록은 반환하지 않습니다.',
    ).toBe(false);
    for (const confirmation of confirmationItems) {
      expect(memberIds, '팀 관리자는 배정된 팀 구성원의 확인 기록만 조회합니다.').toContain(
        confirmation.user_id,
      );
    }
    await expect(
      admin.page.getByRole('heading', { name: '구성원별 업무 확인 기록' }),
    ).toBeVisible();
    const confirmationList = admin.page.getByRole('list', {
      name: '알림 확인 기록',
    });
    await expect(confirmationList.locator('li')).toHaveCount(confirmationItems.length);

    const correctionReasonById = new Map([
      [confirmationFixture.confirmationIds[1], '검토 결과 미확인으로 정정'],
      [confirmationFixture.confirmationIds[2], '정책상 평가 제외로 정정'],
    ]);
    for (const [confirmationId, classification] of [
      [confirmationFixture.confirmationIds[1], 'unconfirmed'],
      [confirmationFixture.confirmationIds[2], 'excluded'],
    ] as const) {
      const recordIndex = confirmationItems.findIndex((item) => item.id === confirmationId);
      expect(recordIndex).toBeGreaterThanOrEqual(0);
      const confirmation = confirmationItems[recordIndex];
      expect(confirmation.opportunity_at).toBeTruthy();
      const opportunityLabel = await admin.page.evaluate(
        (opportunityAt) => new Date(opportunityAt).toLocaleString('ko-KR'),
        confirmation.opportunity_at || '',
      );
      const row = confirmationList.getByRole('listitem').nth(recordIndex);
      await expect(row).not.toContainText('확인 가능 시각');
      await row.getByRole('button', { name: '정정', exact: true }).click();
      const dialog = row.getByRole('dialog', { name: '업무 확인 기록 정정' });
      await expect(dialog).toContainText(opportunityLabel);
      await dialog.getByLabel('변경할 상태').selectOption(classification);
      const correctionReason = correctionReasonById.get(confirmationId) || '';
      await dialog.getByLabel('사유').fill(correctionReason);
      const decisionResponse = admin.page.waitForResponse(
        (response) =>
          response
            .url()
            .endsWith(
              `/api/v1/admin/organizations/${orgId}/confirmations/${confirmationId}/decisions`,
            ) && response.request().method() === 'POST',
      );
      admin.page.once('dialog', (dialog) => dialog.accept());
      await dialog.getByRole('button', { name: '정정 기록 저장' }).click();
      const decision = await decisionResponse;
      expect(decision.status()).toBe(200);
      expect((await decision.json()).data.classification).toBe(classification);
      await expect(row.locator(`[data-classification="${classification}"]`)).toBeVisible();
    }

    const finalConfirmationsResponse = await admin.context.request.get(
      `/api/v1/admin/organizations/${orgId}/confirmations?limit=100`,
    );
    expect(finalConfirmationsResponse.ok()).toBe(true);
    const finalItems = (await finalConfirmationsResponse.json()).data.items as Array<{
      id: string;
      classification: string;
    }>;
    const finalById = new Map(finalItems.map((item) => [item.id, item.classification]));
    expect(finalById.get(confirmationFixture.confirmationIds[0])).toBe('confirmed');
    expect(finalById.get(confirmationFixture.confirmationIds[1])).toBe('unconfirmed');
    expect(finalById.get(confirmationFixture.confirmationIds[2])).toBe('excluded');
    expect(finalById.has(confirmationFixture.confirmationIds[3])).toBe(false);
    assertNoFixtureNotifications(
      {
        runId: runId || '',
        project: backendProject || '',
        composeFile: backendComposeFile || '',
      },
      confirmationFixture,
    );

    const correctionAudits = readConfirmationAudit(
      {
        runId: runId || '',
        project: backendProject || '',
        composeFile: backendComposeFile || '',
      },
      confirmationFixture,
      [...correctionReasonById.keys()],
    );
    for (const audit of correctionAudits) {
      expect(audit.corrected_by).toBe(adminUserId);
      expect(audit.correction_reason).toBe(correctionReasonById.get(audit.id));
      expect(audit.classification).toBe(finalById.get(audit.id));
    }
    expect(correctionAudits).toHaveLength(correctionReasonById.size);

    await admin.page.getByRole('button', { name: '구성원·부재' }).click();
    const authorChoice = admin.page.getByRole('button', {
      name: new RegExp(
        members.data.items.find((item: { user_id: string }) => item.user_id === authorUserId)
          .email ?? authorUserId,
      ),
    });
    await authorChoice.click();
    const absences = await (await absencesResponse).json();
    const absenceItems = absences.data.items as Array<{ id: string }>;
    const createdAbsenceIndex = absenceItems.findIndex(
      (absence) => absence.id === createdAbsenceId,
    );
    expect(createdAbsenceIndex).toBeGreaterThanOrEqual(0);

    const authorRegion = admin.page.getByRole('region', { name: /부재 기간/ });
    const entry = authorRegion.locator('article').nth(createdAbsenceIndex);
    const originalAbsenceType =
      (
        absenceItems[createdAbsenceIndex] as {
          absence_type?: keyof typeof absenceLabels;
        }
      ).absence_type || 'unspecified';
    const correctedAbsenceType =
      originalAbsenceType === 'annual_leave' ? 'half_day' : 'annual_leave';
    await entry.getByRole('button', { name: '부재 기간 정정', exact: true }).click();
    const correctionDialog = admin.page.getByRole('dialog', { name: '부재 기간 정정' });
    await correctionDialog.getByLabel('부재 유형').selectOption(correctedAbsenceType);
    const correction = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/users/${authorUserId}/absences/${createdAbsenceId}`) &&
        response.request().method() === 'PATCH',
    );
    admin.page.once('dialog', (dialog) => dialog.accept());
    await correctionDialog.getByRole('button', { name: '부재 정정 저장' }).click();
    expect((await correction).ok()).toBe(true);
    await expect(entry.locator('strong')).toHaveText(absenceLabels[correctedAbsenceType]);

    await author.page.reload();
    await expect(author.page.locator(`time[datetime="${createdStartAt}"]`)).toBeVisible();
    const removal = author.page.waitForResponse(
      (response) =>
        response.url().includes(`/api/v1/settings/absences/${createdAbsenceId}`) &&
        response.request().method() === 'DELETE',
    );
    const authorEntry = author.page
      .locator('.hz-abs-item')
      .filter({ has: author.page.locator(`time[datetime="${createdStartAt}"]`) });
    author.page.once('dialog', (dialog) => dialog.accept());
    await authorEntry.getByRole('button', { name: '해제' }).click();
    const removed = await removal;
    expect(removed.ok()).toBe(true);
    absenceRemoved = true;
  } catch (error) {
    testError = error;
  }

  const cleanupErrors: unknown[] = [];
  if (createdAbsenceId && !absenceRemoved) {
    try {
      const identity = await author.context.request.get('/api/v1/me');
      const csrf = identity.headers()['x-csrf-token'];
      if (!identity.ok() || !csrf) {
        throw new Error('작성자 세션을 확인하지 못해 부재 fixture를 정리하지 못했습니다.');
      }
      const removed = await author.context.request.delete(
        `/api/v1/settings/absences/${createdAbsenceId}`,
        {
          headers: {
            'X-CSRF-Token': csrf,
            'Idempotency-Key': randomUUID(),
          },
        },
      );
      if (!removed.ok() && removed.status() !== 404) {
        throw new Error(`부재 fixture 정리 실패: HTTP ${removed.status()}`);
      }
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  if (confirmationFixture) {
    try {
      removeConfirmationBoundaryFixture(
        {
          runId: runId || '',
          project: backendProject || '',
          composeFile: backendComposeFile || '',
        },
        confirmationFixture,
      );
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  await outsiderApi.dispose().catch((error) => cleanupErrors.push(error));
  await author.context.close().catch((error) => cleanupErrors.push(error));
  await admin.context.close().catch((error) => cleanupErrors.push(error));
  if (cleanupErrors.length) {
    const cleanupError = new AggregateError(
      cleanupErrors,
      '확인 기록 격리 fixture 정리에 실패했습니다.',
    );
    if (testError) {
      throw new AggregateError(
        [testError, cleanupError],
        'E2E와 fixture 정리가 모두 실패했습니다.',
      );
    }
    throw cleanupError;
  }
  if (testError) throw testError;
});
