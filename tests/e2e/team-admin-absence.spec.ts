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
    await expect(current.page.getByText('반차', { exact: true })).toBeVisible();
    await expect(current.page.getByText('Asia/Seoul', { exact: true })).toBeVisible();

    await current.page.getByText('부재 기간 정정', { exact: true }).click();
    await current.page.getByLabel('부재 유형').selectOption('annual_leave');
    await current.page.getByLabel('시작 시각').fill('2026-12-10T09:00:00+09:00');
    await current.page.getByLabel('종료 시각').fill('2026-12-10T18:00:00+09:00');
    await current.page.on('dialog', (dialog) => dialog.accept());
    await current.page.getByRole('button', { name: '부재 정정 저장' }).click();

    await expect.poll(() => patchCount).toBe(1);
    await expect(current.page.getByText('연차', { exact: true })).toBeVisible();
    await expect(current.page.getByText('반차', { exact: true })).toHaveCount(0);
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
    await expect(current.page.getByRole('alert')).toContainText('RESOURCE_NOT_FOUND');
    await current.page.getByRole('button', { name: '다시 조회' }).first().click();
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
