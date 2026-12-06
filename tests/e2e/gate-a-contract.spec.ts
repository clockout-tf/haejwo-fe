import { expect, test } from '@playwright/test';

const author = process.env.E2E_AUTHOR_STATE;
test.describe('위임 계약의 실제 화면 연결', () => {
  test.use({ storageState: author || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!author, '격리 작성자 세션 필요'));
  test('자동 수집 제목 조건은 입력 방식에 따라 표시된다', async ({ page }) => {
    await page.goto('/');
    const skip = page.getByRole('button', { name: '건너뛰기' });
    if (await skip.isVisible()) await skip.click();
    await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
    const automatic = page.getByRole('checkbox', { name: /자동 수집/ });
    // 이 시험은 빈 활성 슬롯과 자동 수집 폴더가 등록된 작성자 fixture를 사용한다.
    await expect(automatic).toBeVisible();
    await automatic.check();
    const title = page.getByLabel('제목 검색 조건');
    await expect(title).toBeVisible();
    await title.fill('주간보고');
    await expect(title).toHaveValue('주간보고');
    await automatic.uncheck();
    await expect(title).toHaveCount(0);
  });
  test('부재 등록에서 기간형 부재 유형을 선택할 수 있다', async ({ page }) => {
    await page.goto('/mypage?section=retention');
    const kind = page.getByLabel('부재 유형');
    await expect(kind).toBeVisible();
    for (const value of ['vacation', 'annual_leave', 'monthly_leave', 'half_day']) {
      await kind.selectOption(value);
      await expect(kind).toHaveValue(value);
    }
  });
});
