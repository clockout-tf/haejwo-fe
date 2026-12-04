import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('마감이 임박한 요청의 카드에 단계별 마스코트를 표시한다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
  await expect(page.locator('.desk-effects-walker')).toBeVisible();
  const user = await page.request.get('/api/v1/me');
  expect(user.ok()).toBe(true);
  const userId = (await user.json()).data.id as string;
  await page.locator('[data-card="reviews"] .panel').evaluate((panel) => {
    const request = document.createElement('div');
    request.dataset.requestId = 'test-reminder';
    panel.appendChild(request);
  });
  await page.evaluate((userId) => {
    const now = Date.now();
    document.dispatchEvent(
      new CustomEvent('haejwo:due-reminder', {
        detail: {
          userId,
          requestId: 'test-reminder',
          deadline: new Date(now + 25_000).toISOString(),
          now,
        },
      }),
    );
  }, userId);
  const flock = page.locator('.desk-effects-flock.is-targeted');
  await expect(flock.locator('img')).toHaveCount(5);
  expect(
    await flock
      .locator('img')
      .evaluateAll((images) =>
        images.map((image) => (image as HTMLElement).style.getPropertyValue('--flock-size')),
      ),
  ).toEqual(['44px', '58px', '77px', '101px', '134px']);
});
