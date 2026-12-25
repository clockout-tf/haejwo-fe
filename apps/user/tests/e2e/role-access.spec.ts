import { expect, type Page, test } from '@playwright/test';

// #14 사용자 역할별 업무 흐름 및 오류 처리. 서버(FastAPI)가 권한의 원본이며 화면은 그 결과만 보여준다.
const states = {
  author: process.env.E2E_AUTHOR_STATE,
  recipient: process.env.E2E_RECIPIENT_STATE,
  outsider: process.env.E2E_OUTSIDER_STATE,
};

async function openMain(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  const skip = page.getByRole('button', { name: '건너뛰기' });
  if (await skip.isVisible()) await skip.click();
}

async function openReceived(page: Page) {
  await page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('link', { name: '보고서 보관함' })
    .click();
  const panel = page.locator('#workdesk-library');
  await expect(panel.getByRole('status')).toHaveCount(0);
  return panel;
}

function adminApiCalls(page: Page) {
  const calls: string[] = [];
  page.on('request', (r) => {
    if (/\/api\/v1\/admin\//.test(r.url())) calls.push(r.url());
  });
  return calls;
}

test.describe('팀 밖 사용자', () => {
  test.use({ storageState: states.outsider || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!states.outsider, '격리 외부인 세션 필요'));

  test('배정된 검토와 받은 보고서가 없고 다른 사람의 업무를 볼 수 없다', async ({ page }) => {
    const operatorApi = await page.request.get('/api/v1/ops/teams');
    expect(operatorApi.status()).toBe(404);

    await openMain(page);
    await expect(page.getByRole('link', { name: '검토 요청 0건' })).toBeVisible();
    const received = await openReceived(page);
    await expect(received.getByText('받은 보고서가 없습니다.', { exact: true })).toBeVisible();
    await expect(
      received.getByRole('list', { name: '받은 보고서 목록' }).getByRole('listitem'),
    ).toHaveCount(0);
    await page.goto('/review');
    await expect(page.getByRole('tab', { name: /보고서 검토/ })).toBeVisible();
    await expect(page.getByText('현재 배정된 검토가 없습니다.')).toBeVisible();
  });

  test('팀 관리 화면은 권한 없음만 보여주고 관리 API를 호출하지 않는다', async ({ page }) => {
    const calls = adminApiCalls(page);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: '접근 권한이 없습니다.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '관리자 확인 현황' })).toHaveCount(0);
    expect(calls).toEqual([]);
  });
});

test.describe('팀 관리자가 아닌 작성자', () => {
  test.use({ storageState: states.author || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!states.author, '격리 작성자 세션 필요'));

  test('팀 관리 화면은 권한 없음만 보여주고 관리 API를 호출하지 않는다', async ({ page }) => {
    const calls = adminApiCalls(page);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: '접근 권한이 없습니다.' })).toBeVisible();
    await expect(page.getByRole('link', { name: '메인으로 →' })).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('세션이 끝나면 다음 요청에서 로그인 화면과 종료 안내를 보여준다', async ({
    page,
    context,
  }) => {
    let initialSyncHeld = false;
    let releaseSync: () => void = () => {};
    const inFlight = new Promise<void>((resolve) => {
      releaseSync = resolve;
    });
    let hold = true;
    await page.route('**/api/v1/sync', async (route) => {
      if (!hold) return route.continue();
      hold = false;
      const authenticated = await route.fetch();
      expect(authenticated.status()).toBe(200);
      initialSyncHeld = true;
      await inFlight;
      await route.fulfill({ response: authenticated });
    });
    try {
      await openMain(page);
      await expect.poll(() => initialSyncHeld).toBe(true);
      await context.clearCookies();
      // 이미 인증된 동기화 응답이 보류되어 있어도 복귀 시 세션을 다시 확인한다.
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect(
        page.getByText('세션이 종료되었습니다. 다시 로그인하시기 바랍니다.'),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
      await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toHaveCount(0);
    } finally {
      releaseSync();
    }
  });

  test('서버 오류는 성공처럼 숨기지 않고 원인과 요청 ID, 다시 조회를 보여준다', async ({
    page,
  }) => {
    let failing = true;
    await page.route('**/api/v1/dashboard', (route) =>
      failing
        ? route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                code: 'INTERNAL_ERROR',
                message: '일시적인 서버 오류입니다.',
                request_id: '5e2e0500-0000-4000-8000-000000000500',
                retryable: true,
                origin: 'backend',
                resolution_owner: 'backend',
                stage: 'other',
                external_result: 'not_applicable',
              },
            }),
          })
        : route.continue(),
    );
    await page.goto('/');
    const alert = page.getByRole('alert').filter({ hasText: '일시적인 서버 오류입니다.' });
    await expect(alert).toBeVisible({ timeout: 20_000 });
    await expect(alert).toContainText('요청 ID 5e2e0500-0000-4000-8000-000000000500');
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toHaveCount(0);
    const retry = page.getByRole('button', { name: '다시 조회' }).first();
    await expect(retry).toBeVisible();
    failing = false;
    // 세션 동기화가 먼저 다시 조회하면 버튼이 사라질 수 있다. 어느 경로든 서버 응답으로 복구되어야 한다.
    await retry.click({ timeout: 5_000 }).catch(() => undefined);
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  });
});

test.describe('수신자', () => {
  test.use({ storageState: states.recipient || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!states.recipient, '격리 수신자 세션 필요'));

  test('승인된 보고서를 받은 보고서 목록에서 열 수 있고 검토 배정은 없다', async ({ page }) => {
    await openMain(page);
    await expect(page.getByRole('link', { name: '검토 요청 0건' })).toBeVisible();
    await openReceived(page);
    const first = page
      .getByRole('main')
      .getByRole('list', { name: '받은 보고서 목록' })
      .getByRole('listitem')
      .first();
    await expect(first).toBeVisible();
    await expect(first).toContainText(/확인 대기|열람 기록됨|수신 확인 완료/);
  });
});
