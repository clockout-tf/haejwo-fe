import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('서버 응답 오류 알림은 밝은 화면과 어두운 테마에 맞게 표시된다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.route('**/api/v1/dashboard', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {},
        request_id: 'test-request',
        server_time: '2026-12-04T04:00:00Z',
      }),
    }),
  );
  await page.goto('/');
  const alert = page.getByRole('alert').filter({ hasText: '서버 데이터 형식이 계약과 다릅니다' });
  await expect(alert).toBeVisible();
  const light = await alert.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.getByRole('button', { name: '테마', exact: true }).click();
  await page.getByRole('dialog', { name: '화면 테마' }).locator('input[value="terminal"]').check();
  const dark = await alert.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(dark).not.toBe(light);
  const contrast = await alert.evaluate((element) => {
    function luminance(color: string) {
      const channels =
        color
          .match(/[\d.]+/g)
          ?.slice(0, 3)
          .map(Number) || [];
      return channels.reduce((sum, channel, index) => {
        const value = channel / 255;
        const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        return sum + linear * [0.2126, 0.7152, 0.0722][index];
      }, 0);
    }
    const style = getComputedStyle(element);
    const text = luminance(style.color);
    const background = luminance(style.backgroundColor);
    return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await expect(alert).toContainText('test-request');
});
