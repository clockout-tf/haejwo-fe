import { expect, test } from '@playwright/test';

test('고객 지원 화면에서 실제 서버의 서비스 상태를 확인한다', async ({ page }) => {
  const health = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/health',
  );
  await page.goto('/support', { waitUntil: 'domcontentloaded' });
  expect((await health).status()).toBe(200);
  await expect(page.locator('.theme-mascot')).toBeVisible();
  await expect(page.getByText('서비스가 정상적으로 응답하고 있습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '상태 다시 확인' })).toBeVisible();
});
