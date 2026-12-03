import { expect, test } from '@playwright/test';

test('로그인 전 두 정책 초안의 본문과 검토 상태를 읽을 수 있다', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Google 데이터 접근과 이용' })).toBeVisible();
  await page.getByRole('link', { name: '서비스 이용약관' }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole('heading', { name: '초안 검토와 전달' })).toBeVisible();
  await expect(page.getByText(/검토용 초안/)).toBeVisible();
  await page.getByRole('link', { name: '개인정보처리방침' }).click();
  await expect(page.getByRole('heading', { name: '열람, 정정과 삭제 요청' })).toBeVisible();
});
