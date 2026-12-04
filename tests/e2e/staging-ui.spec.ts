import { expect, test } from '@playwright/test';

test('로그인 화면은 제품 브랜드와 선택 동의를 보여준다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '보고서는 해줘가 준비할게요.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await expect(page.locator('.login-illustration .theme-mascot')).toHaveAttribute(
    'src',
    /\/logo\.png$/,
  );
  await expect(page.getByRole('checkbox', { name: 'Drive 자료 읽기' })).not.toBeVisible();
  await page.getByText('추가 연결 권한 선택', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Drive 자료 읽기' })).toBeVisible();
});

test('마스코트 이미지가 실패해도 로그인 안내와 동의 선택은 유지된다', async ({ page }) => {
  await page.route('**/logo.png', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '보고서는 해줘가 준비할게요.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await page.getByText('추가 연결 권한 선택', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Drive 자료 읽기' })).toBeVisible();
  await expect(page.locator('.login-illustration .theme-mascot')).toHaveCount(0);
});

test.describe('시연 기준 통합 메인', () => {
  test.use({ storageState: process.env.E2E_ASSIGNEE_STATE || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!process.env.E2E_ASSIGNEE_STATE, '별도 담당자 세션 필요'));
  test('네 영역과 양식 선택 후 입력 방식 선택', async ({ page }) => {
    await page.goto('/');
    const cards = page.locator('.dashboard-grid > section[aria-label]');
    await expect(cards).toHaveCount(4);
    await expect(page.getByRole('link', { name: '가이드' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: '건너뛰기' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: '새 업무' })).toBeVisible();
    await expect(page.getByRole('region', { name: '내 체크리스트' })).toBeVisible();
    await expect(page.getByRole('region', { name: '검토 대기 업무' })).toBeVisible();
    await expect(page.getByRole('region', { name: '현재 기본값' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '보고 업무 흐름' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileMenu = page.getByRole('button', { name: '메뉴', exact: true });
    const navigation = page.getByRole('navigation', { name: '업무 메뉴' });
    await expect(mobileMenu).toBeVisible();
    await expect(navigation).not.toBeVisible();
    await mobileMenu.click();
    await expect(
      page.locator('.sidebar-account').getByRole('link', { name: /마이페이지/ }),
    ).toBeVisible();
    await page.getByRole('button', { name: '메뉴 닫기' }).click();
    await expect(navigation).not.toBeVisible();
    await page.setViewportSize({ width: 1280, height: 900 });
    const start = page.getByRole('button', { name: '자료로 시작', exact: true });
    await expect(start).toBeVisible();
    await start.click();
    const dialog = page.getByRole('dialog', { name: '입력 방식 선택' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: /녹음/ })).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: /자동 수집/ })).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: /직접 파일 입력/ })).toBeVisible();
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect(dialog).not.toBeVisible();
  });
});

test.describe('새 업무 입력 시작', () => {
  test.use({ storageState: process.env.E2E_ASSIGNEE_STATE || { cookies: [], origins: [] } });

  test('녹음과 자료 시작은 각각 맞는 입력 방식을 선택한다', async ({ page }) => {
    test.skip(!process.env.E2E_ASSIGNEE_STATE, '격리 담당자 세션 필요');
    await page.goto('/');
    const recordingStart = page.getByRole('button', { name: '녹음으로 시작' });
    await expect(recordingStart).toBeVisible();
    await recordingStart.click();
    const dialog = page.getByRole('dialog', { name: /입력 방식 선택/ });
    await expect(dialog.getByRole('checkbox', { name: /녹음/ })).toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: /직접 파일 입력/ })).not.toBeChecked();
    await dialog.getByRole('button', { name: '취소' }).click();

    await page.getByRole('button', { name: '자료로 시작' }).click();
    await expect(dialog.getByRole('checkbox', { name: /녹음/ })).not.toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: /직접 파일 입력/ })).toBeChecked();
    await dialog.getByRole('button', { name: '취소' }).click();
  });
});

test.describe('단어집 목록 편집 행의 안정적인 식별자', () => {
  test.use({ storageState: process.env.E2E_ADMIN_STATE || { cookies: [], origins: [] } });
  test('앞 항목을 제거해도 다음 항목의 입력 요소와 값이 유지된다', async ({ page }) => {
    test.skip(!process.env.E2E_ADMIN_STATE, '격리 관리자 세션 필요');
    await page.goto('/admin');
    await page.getByText('팀 단어 등록', { exact: true }).click();
    const entries = page.getByRole('group', { name: '팀 단어집 용어 항목 목록', exact: true });
    const add = entries.locator(':scope > button').filter({ hasText: '항목 추가' });
    await add.click();
    await add.click();
    const rows = entries.locator(':scope > .item');
    await expect(rows).toHaveCount(2);
    const firstTerm = rows.nth(0).getByLabel(/^용어/);
    const secondTerm = rows.nth(1).getByLabel(/^용어/);
    await firstTerm.fill('첫 번째 용어');
    await secondTerm.fill('두 번째 용어');
    await secondTerm.evaluate((element) => element.setAttribute('data-test-retained', 'true'));
    await rows.nth(0).locator(':scope > button').filter({ hasText: '항목 제거' }).click();
    await expect(rows).toHaveCount(1);
    const retained = rows.first().getByLabel(/^용어/);
    await expect(retained).toHaveValue('두 번째 용어');
    await expect(retained).toHaveAttribute('data-test-retained', 'true');
  });
});
