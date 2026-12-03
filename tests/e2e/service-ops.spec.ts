import { expect, test } from '@playwright/test';

const author = process.env.E2E_AUTHOR_STATE;

test.describe('서비스 운영 개요 · 권한', () => {
  test.use({ storageState: author || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!author, '백엔드에서 발급한 격리 테스트 계정 세션 필요'));

  test('test_서비스_관리자가_아니면_운영_개요_대신_권한_안내를_보여준다', async ({ page }) => {
    await page.goto('/ops');
    await expect(
      page.getByRole('heading', { name: '서비스 관리자 권한이 없습니다.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: '서비스 운영 개요' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: '서비스 운영' })).toHaveCount(0);
  });
});
