import { expect, test } from '@playwright/test';

test.describe('연동 해제 영향 확인', () => {
  test.use({ storageState: process.env.E2E_AUTHOR_STATE || { cookies: [], origins: [] } });
  test('수집본 삭제 범위가 명시적으로 선택되며 취소할 수 있다', async ({ page }) => {
    test.skip(
      !process.env.E2E_AUTHOR_STATE || !process.env.E2E_INPUT_SOURCE_ID,
      '격리 작성자 계정과 등록된 입력 소스 fixture 필요',
    );
    await page.goto('/mypage?section=sources');
    const control = page.getByTestId(`disconnect-source-${process.env.E2E_INPUT_SOURCE_ID}`);
    await expect(control.getByRole('button', { name: '연결만 해제' })).toBeVisible();
    await expect(control.getByLabel('함께 삭제할 범위')).toBeHidden();
    await control.getByRole('button', { name: '수집 자료 삭제' }).click();
    await control.getByLabel('함께 삭제할 범위').selectOption('source_only');
    await control.getByRole('button', { name: '삭제 영향 확인' }).click();
    await expect(control.getByText(/영향받는 항목/)).toBeVisible();
    await control.getByRole('button', { name: '취소' }).click();
    await expect(control.getByRole('button', { name: '연동 해제 및 삭제 접수' })).toHaveCount(0);
  });
});

test('이전 탭은 계정 교체 후 새 계정으로 자동 전환되지 않는다', async ({ page, context }) => {
  test.skip(process.env.E2E_LOCAL_TEST_LOGIN !== '1', '격리된 로컬 테스트 로그인만 허용');
  await page.goto('/');
  const initialEvents = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/v1/events' && response.status() === 200;
  });
  const initialSync = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/v1/sync' && response.status() === 200;
  });
  await page.getByText('로컬 가상 계정 (외부 연동 없음)', { exact: true }).click();
  await page.getByLabel('테스트 역할').selectOption('author');
  await page.getByRole('button', { name: '가상 계정 로그인' }).click();
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  await Promise.all([initialEvents, initialSync]);
  // Change the same browser's session through its real, test-only API.
  const other = await context.newPage();
  // 이전 탭은 고정된 계정(X-Haejwo-User)으로 보낸 첫 요청에서 401을 받는다.
  // /sync 외에 자료 목록·PC 연결 확인 등 어떤 요청이 먼저 받을지는 시점에 따라 다르다(#79).
  const expiredSession = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname.startsWith('/api/v1/') &&
      response.status() === 401 &&
      Boolean(response.request().headers()['x-haejwo-user'])
    );
  });
  const login = await context.request.post('/test/session?email=reviewer%40example.test', {
    headers: { 'X-Test-Key': 'local-test-only' },
  });
  expect(login.ok()).toBeTruthy();
  await other.goto('/');
  await expect(other.locator('.hz-me').getByText('검토자', { exact: true })).toBeVisible();
  await page.bringToFront();
  await expiredSession;
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await expect(page.locator('.hz-me').getByText('검토자', { exact: true })).toHaveCount(0);
});
