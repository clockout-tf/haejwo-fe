import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';

const adminState = process.env.E2E_ADMIN_STATE;
const memberState = process.env.E2E_AUTHOR_STATE;
const baseURL = process.env.E2E_BASE_URL;

const userId = '22222222-2222-4222-8222-222222222222';
const absenceId = '33333333-3333-4333-8333-333333333333';
const initialAbsence = {
  id: absenceId,
  absence_type: 'half_day',
  start_at: '2026-12-10T00:00:00Z',
  end_at: '2026-12-10T09:00:00Z',
  timezone: 'Asia/Seoul',
};
const absenceLabels = {
  vacation: '휴가',
  annual_leave: '연차',
  monthly_leave: '월차',
  half_day: '반차',
  unspecified: '미지정',
} as const;

function envelope(data: unknown) {
  return {
    data,
    request_id: '44444444-4444-4444-8444-444444444444',
    server_time: '2026-12-03T04:00:00Z',
  };
}

async function openAccount(browser: Browser, storageState: string) {
  const context = await browser.newContext({
    storageState: storageState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
  });
  return { context, page: await context.newPage() };
}

async function fulfill(route: import('@playwright/test').Route, data: unknown) {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(envelope(data)),
  });
}

function makeApiError(code: string, message: string) {
  return {
    error: {
      code,
      message,
      request_id: '55555555-5555-4555-8555-555555555555',
      retryable: false,
      origin: 'backend',
      stage: 'other',
      resolution_owner: 'user',
      external_result: 'not_applicable',
    },
  };
}

test('팀 관리자는 활성 구성원·전체 제외·부재 기간을 확인하고 부재를 정정한다', async ({
  browser,
}) => {
  test.skip(!adminState, '격리 팀 관리자 세션 필요');
  const current = await openAccount(browser, adminState || '');
  let savedAbsence = { ...initialAbsence };
  let patchCount = 0;
  try {
    await current.page.route(/\/api\/v1\/admin\/organizations\/[^/]+\/members(?:\?|$)/, (route) =>
      fulfill(route, {
        items: [
          { user_id: userId, display_name: '김담당', all_alerts_excluded: true },
          {
            user_id: '66666666-6666-4666-8666-666666666666',
            display_name: '박구성원',
            all_alerts_excluded: false,
          },
        ],
        next_cursor: null,
      }),
    );
    await current.page.route(
      /\/api\/v1\/admin\/organizations\/[^/]+\/users\/[^/]+\/absences(?:\/[^/]+)?(?:\?|$)/,
      async (route) => {
        if (route.request().method() === 'PATCH') {
          const body = route.request().postDataJSON() as typeof savedAbsence;
          savedAbsence = { ...savedAbsence, ...body };
          patchCount += 1;
          await fulfill(route, savedAbsence);
          return;
        }
        await fulfill(route, { items: [savedAbsence], next_cursor: null });
      },
    );

    await current.page.goto('/admin');
    await expect(current.page.getByRole('heading', { name: '팀 구성원·부재 관리' })).toBeVisible();
    const selectedMember = current.page.getByRole('button', { name: /김담당/ });
    await expect(selectedMember).toHaveAttribute('aria-pressed', 'true');
    await expect(selectedMember).toContainText('전체 알림 제외 중');
    await expect(
      current.page.getByRole('region', { name: '김담당 부재 기간' }).locator('strong', {
        hasText: '반차',
      }),
    ).toBeVisible();
    await expect(current.page.getByText('Asia/Seoul', { exact: true })).toBeVisible();

    await current.page.getByText('부재 기간 정정', { exact: true }).click();
    await current.page.getByLabel('부재 유형').selectOption('annual_leave');
    await current.page.getByLabel('시작 시각').fill('2026-12-10T09:00:00+09:00');
    await current.page.getByLabel('종료 시각').fill('2026-12-10T18:00:00+09:00');
    await current.page.on('dialog', (dialog) => dialog.accept());
    await current.page.getByRole('button', { name: '부재 정정 저장' }).click();

    await expect.poll(() => patchCount).toBe(1);
    const memberRegion = current.page.getByRole('region', { name: '김담당 부재 기간' });
    await expect(memberRegion.locator('strong', { hasText: '연차' })).toBeVisible();
    await expect(memberRegion.locator('strong', { hasText: '반차' })).toHaveCount(0);
  } finally {
    await current.context.close();
  }
});

test('구성원이 없으면 빈 상태를 안내하고 조회 오류는 다시 시도할 수 있다', async ({ browser }) => {
  test.skip(!adminState, '격리 팀 관리자 세션 필요');
  const current = await openAccount(browser, adminState || '');
  let attempts = 0;
  try {
    await current.page.route(/\/api\/v1\/admin\/organizations\/[^/]+\/members(?:\?|$)/, (route) => {
      attempts += 1;
      if (attempts === 1)
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify(makeApiError('RESOURCE_NOT_FOUND', '관리 권한을 다시 확인하세요.')),
        });
      return fulfill(route, { items: [], next_cursor: null });
    });
    await current.page.goto('/admin');
    const exclusionPanel = current.page
      .locator('section.panel')
      .filter({ has: current.page.getByRole('heading', { name: '전체 알림 제외' }) });
    await expect(exclusionPanel.getByRole('alert')).toContainText('RESOURCE_NOT_FOUND');
    await exclusionPanel.getByRole('button', { name: '다시 조회' }).click();
    await expect(current.page.getByText('현재 관리할 활성 구성원이 없습니다.')).toBeVisible();
  } finally {
    await current.context.close();
  }
});

test('선택한 구성원에게 부재 기간이 없으면 0건 안내를 표시한다', async ({ browser }) => {
  test.skip(!adminState, '격리 팀 관리자 세션 필요');
  const current = await openAccount(browser, adminState || '');
  try {
    await current.page.route(/\/api\/v1\/admin\/organizations\/[^/]+\/members(?:\?|$)/, (route) =>
      fulfill(route, {
        items: [{ user_id: userId, display_name: '김담당', all_alerts_excluded: false }],
        next_cursor: null,
      }),
    );
    await current.page.route(
      /\/api\/v1\/admin\/organizations\/[^/]+\/users\/[^/]+\/absences(?:\/[^/]+)?(?:\?|$)/,
      (route) => fulfill(route, { items: [], next_cursor: null }),
    );

    await current.page.goto('/admin');
    await expect(current.page.getByRole('heading', { name: '김담당 부재 기간' })).toBeVisible();
    await expect(current.page.getByText('등록된 부재 기간이 없습니다.')).toBeVisible();
  } finally {
    await current.context.close();
  }
});

test('일반 구성원은 팀 부재 관리에 접근하지 못한다', async ({ browser }) => {
  test.skip(!memberState, '격리 일반 구성원 세션 필요');
  const current = await openAccount(browser, memberState || '');
  let memberApiCalled = false;
  try {
    await current.page.route(/\/api\/v1\/admin\/organizations\/.*\/members/, async (route) => {
      memberApiCalled = true;
      await route.continue();
    });
    await current.page.goto('/admin');
    await expect(
      current.page.getByRole('heading', { name: '접근 권한이 없습니다.' }),
    ).toBeVisible();
    expect(memberApiCalled).toBe(false);
  } finally {
    await current.context.close();
  }
});

test('실제 API에서 작성자 부재를 팀 관리자가 조회·정정하고 테스트 기록을 삭제한다', async ({
  browser,
}) => {
  test.skip(!adminState || !memberState, '격리 팀 관리자와 작성자 세션 필요');

  const author = await openAccount(browser, memberState || '');
  const admin = await openAccount(browser, adminState || '');
  let createdAbsenceId = '';
  let createdStartAt = '';

  try {
    const authorMeResponse = author.page.waitForResponse(
      (response) => response.url().endsWith('/api/v1/me') && response.request().method() === 'GET',
    );
    await author.page.goto('/mypage?section=retention');
    const authorMe = (await authorMeResponse).json();
    const authorUserId = (await authorMe).data.id as string;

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

    const adminMeResponse = admin.page.waitForResponse(
      (response) => response.url().endsWith('/api/v1/me') && response.request().method() === 'GET',
    );
    await admin.page.goto('/admin');
    const adminMe = (await adminMeResponse).json();
    const orgId = ((await adminMe).data.admin_org_ids as string[])[0];
    expect(orgId).toBeTruthy();

    const membersResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/api/v1/admin/organizations/${orgId}/members`) &&
        response.request().method() === 'GET',
    );
    await expect(admin.page.getByRole('heading', { name: '팀 구성원·부재 관리' })).toBeVisible();
    const members = await (await membersResponse).json();
    expect(
      (members.data.items as Array<{ user_id: string }>).map((member) => member.user_id),
    ).toContain(authorUserId);

    const absencesResponse = admin.page.waitForResponse(
      (response) =>
        response.url().includes(`/users/${authorUserId}/absences`) &&
        response.request().method() === 'GET',
    );
    const authorChoice = admin.page.getByRole('button', { name: new RegExp(authorUserId) });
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
