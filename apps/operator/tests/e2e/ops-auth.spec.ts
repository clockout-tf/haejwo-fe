import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('운영 로그인은 전용 시작 경로에 빈 POST를 보낸다', async ({ page }) => {
  let requestMethod = '';
  let requestBody: string | null = 'not captured';

  await page.route('**/api/v1/ops/auth/google/start', async (route) => {
    requestMethod = route.request().method();
    requestBody = route.request().postData();
    await route.abort('failed');
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Google로 운영자 로그인' }).click();
  await expect.poll(() => requestMethod).toBe('POST');
  await expect(
    page.getByRole('alert').filter({ hasText: '네트워크 연결 확인이 필요합니다.' }),
  ).toBeVisible();

  expect(requestMethod).toBe('POST');
  expect(requestBody).toBeNull();
});
