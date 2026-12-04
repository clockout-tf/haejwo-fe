import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;

test.describe('업무 메뉴 이동', () => {
  test.use({ storageState: authorState || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!authorState, '격리 작성자 세션 필요'));

  test('업무 메뉴와 계정·정책 링크를 분리한다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: '가이드', exact: true })).toBeVisible();
    await expect(header.getByRole('button', { name: '로그아웃' })).toHaveCount(0);
    const sidebar = page.locator('.app-sidebar');
    for (const title of ['업무', '자료', '설정']) {
      await expect(sidebar.getByRole('heading', { name: title, exact: true })).toBeVisible();
    }
    const profile = sidebar.getByRole('link', { name: /마이페이지/ });
    await expect(profile).toBeVisible();
    await profile.click();
    const links = page.getByRole('navigation', { name: '정책 및 문의' });
    await expect(links.getByRole('link', { name: '개인정보처리방침' })).toBeVisible();
    await expect(links.getByRole('link', { name: '서비스 이용약관' })).toBeVisible();
    await expect(links.getByRole('link', { name: '고객 문의' })).toBeVisible();
  });

  test('알림음 사용 설정은 마이페이지에서 조작한다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: /알림 보기/ })).toHaveCount(0);
    await expect(
      page.getByRole('main').getByRole('button', { name: '알림음 사용 허용' }),
    ).toHaveCount(0);
    await page.goto('/mypage?section=notifications');
    await expect(page.getByRole('button', { name: '알림음 사용 허용' })).toBeVisible();
    await page.getByRole('button', { name: '알림음 사용 허용' }).click();
    await expect(page.getByRole('button', { name: '알림음 이 탭에서 끄기' })).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
    expect(
      await page.evaluate(() =>
        Object.keys(sessionStorage).some((key) => key.startsWith('haejwo.reminder.sound:')),
      ),
    ).toBe(true);
  });

  test('체크리스트는 별도 화면으로 열리고 새로고침과 뒤로 가기를 유지한다', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: '업무 메뉴' });
    await menu.getByRole('link', { name: '내 체크리스트' }).click();
    await expect(page).toHaveURL(/view=checklist/);
    await expect(page.getByRole('heading', { name: '내 체크리스트', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '확인할 요청', exact: true })).toBeVisible();
    await expect(page.locator('[data-card="work"]')).toHaveCount(0);

    const response = await page.request.get('/api/v1/dashboard');
    expect(response.status()).toBe(200);
    const dashboard = (await response.json()).data;
    await expect(page.locator('.checklist-entry')).toHaveCount(dashboard.checklist.length);

    await page.reload();
    await expect(page.getByRole('heading', { name: '내 체크리스트', exact: true })).toBeVisible();
    await menu.getByRole('link', { name: '업무 데스크' }).click();
    await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: '내 체크리스트', exact: true })).toBeVisible();
  });

  test('이력과 받은 보고서도 각각 별도 화면을 연다', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: '업무 메뉴' });
    await menu.getByRole('link', { name: '업무 이력' }).click();
    await expect(page.getByRole('heading', { name: '업무 이력', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '전체 업무 이력' })).toBeVisible();
    await expect(page.locator('[data-card="work"]')).toHaveCount(0);
    await menu.getByRole('link', { name: '받은 보고서·증빙' }).click();
    await expect(
      page.getByRole('heading', { name: '받은 보고서·증빙', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: '수신 보고서' })).toBeVisible();
    await expect(page.locator('[data-card="work"]')).toHaveCount(0);
  });

  test('모바일 메뉴에서 체크리스트를 연다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: '메뉴', exact: true }).click();
    await page
      .getByRole('navigation', { name: '업무 메뉴' })
      .getByRole('link', { name: '내 체크리스트' })
      .click();
    await expect(page.getByRole('heading', { name: '내 체크리스트', exact: true })).toBeVisible();
    await expect(page.locator('[data-card="work"]')).toHaveCount(0);
  });

  test('달력은 별도 창이 아닌 메인 영역에서 체크리스트와 편집 도구를 연다', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '달력 열기', exact: true }).click();
    await expect(page).toHaveURL(/view=calendar/);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: '내 일정 달력', exact: true })).toBeVisible();
    await expect(main.getByRole('heading', { name: '내 체크리스트', exact: true })).toBeVisible();
    await expect(main.getByRole('heading', { name: '꾸미기 도구', exact: true })).toBeVisible();
    await expect(main.getByRole('toolbar', { name: '꾸미기 도구' })).toBeVisible();
    await expect(
      main
        .locator('.calendar-sidebar .calendar-tool-tray')
        .getByRole('toolbar', { name: '꾸미기 도구' }),
    ).toBeVisible();
    await expect(main.locator('.calendar-sheet .calendar-tool-tray')).toHaveCount(0);
    await expect(
      main.locator('.calendar-sheet').getByRole('heading', { name: '꾸미기 도구' }),
    ).toHaveCount(0);
    await expect(main.getByRole('button', { name: /알림 보기/ })).toHaveCount(0);
    await expect(main.getByRole('button', { name: '알림음 사용 허용' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: '내 일정 달력' })).toHaveCount(0);
    await expect(page.locator('[data-card="work"]')).toHaveCount(0);
    await page.reload();
    await expect(main.getByRole('heading', { name: '내 일정 달력', exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
  });
});
