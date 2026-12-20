import { expect, type Page, test } from '@playwright/test';

// #83 세션이 끝난 탭은 로그인 화면을 보여준 뒤 /me 요청을 반복하지 않는다.
// 허용 횟수: 로그인 화면 표시 이후 3초 동안 최대 1회(표시 직전에 출발한 요청이 늦게 끝나는 경우).
const QUIET_MS = 3_000;
const ALLOWED_ME_REQUESTS = 1;

function countMeRequests(page: Page) {
  const counter = { count: 0 };
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/me') counter.count += 1;
  });
  return counter;
}

async function expectReviewerIdentity(page: Page) {
  const response = await page.request.get('/api/v1/me', { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect((await response.json()).data.email).toBe('reviewer@example.test');
}

async function expectNoRepeatedMe(page: Page, counter: { count: number }) {
  const before = counter.count;
  await page.waitForTimeout(QUIET_MS);
  expect(counter.count - before).toBeLessThanOrEqual(ALLOWED_ME_REQUESTS);
}

test('계정이 교체된 이전 탭은 로그인 화면에서 /me를 반복 요청하지 않는다', async ({
  page,
  context,
}) => {
  test.skip(process.env.E2E_LOCAL_TEST_LOGIN !== '1', '격리된 로컬 테스트 로그인만 허용');
  const me = countMeRequests(page);
  await page.goto('/');
  await page.getByText('로컬 가상 계정 (외부 연동 없음)', { exact: true }).click();
  await page.getByLabel('테스트 역할').selectOption('author');
  await page.getByRole('button', { name: '가상 계정 로그인' }).click();
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  const other = await context.newPage();
  const login = await context.request.post('/test/session?email=reviewer%40example.test', {
    headers: { 'X-Test-Key': 'local-test-only' },
  });
  expect(login.ok()).toBeTruthy();
  await other.goto('/');
  await expect(other.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  await expectReviewerIdentity(other);
  await page.bringToFront();
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await expectNoRepeatedMe(page, me);
  // 이전 탭은 로그인 화면으로 종료되고, 새로고침하면 현재 서버 세션의 실제 검토자 계정이 열린다.
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  await expectReviewerIdentity(page);
});

test.describe('세션 만료', () => {
  test.use({ storageState: process.env.E2E_AUTHOR_STATE || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!process.env.E2E_AUTHOR_STATE, '격리 작성자 세션 필요'));

  test('세션이 끝난 탭은 종료 안내 후 /me를 반복 요청하지 않는다', async ({ page, context }) => {
    const me = countMeRequests(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await context.clearCookies();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(
      page.getByText('세션이 종료되었습니다. 다시 로그인하시기 바랍니다.'),
    ).toBeVisible();
    await expectNoRepeatedMe(page, me);
  });
});
