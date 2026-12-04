import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
test.use({ storageState: authorState || { cookies: [], origins: [] } });
test('보고서 기본값을 이름과 이메일로 선택하고 내부 식별자를 직접 입력하지 않는다', async ({
  page,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/mypage?section=report');
  const panel = page
    .locator('section.panel')
    .filter({ has: page.getByRole('heading', { name: '보고서 기본값 및 전달 대상' }) });
  await expect(panel.getByLabel('기본 보고서 양식')).toBeVisible();
  await expect(panel.getByText('전달 대상', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: '받는 사람 추가' }).click();
  const email = `recipient-${Date.now()}@example.test`;
  const recipient = panel.getByLabel(/받는 사람 이메일/).last();
  await expect(recipient).toBeVisible();
  await expect(panel.getByText(/UUID|식별자/)).toHaveCount(0);
  await recipient.fill(email);
  const response = page.waitForResponse(
    (candidate) =>
      candidate.url().endsWith('/api/v1/settings') && candidate.request().method() === 'PATCH',
  );
  await panel.getByRole('button', { name: '기본값 저장' }).click();
  expect((await response).ok()).toBe(true);
  await page.reload();
  await expect(panel.getByLabel(/받는 사람 이메일/).last()).toHaveValue(email);
});

test('모바일에서 보고서 기본값과 전달 대상을 가로 넘침 없이 편집한다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/mypage?section=report');
  const panel = page
    .locator('section.panel')
    .filter({ has: page.getByRole('heading', { name: '보고서 기본값 및 전달 대상' }) });
  await panel.getByRole('button', { name: '받는 사람 추가' }).click();
  await expect(panel.getByLabel(/받는 사람 이메일/).last()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
