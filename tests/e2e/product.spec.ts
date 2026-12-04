import { expect, test } from '@playwright/test';

const author = process.env.E2E_AUTHOR_STATE;
const reviewer = process.env.E2E_REVIEWER_STATE;
const recipient = process.env.E2E_RECIPIENT_STATE;
const admin = process.env.E2E_ADMIN_STATE;
test('test_공개_개인정보처리방침', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: '개인정보처리방침' })).toBeVisible();
  await expect(page.getByText('Google 데이터 접근과 이용')).toBeVisible();
});
test('test_인증_없이_업무_접근_차단', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '새 업무' })).toHaveCount(0);
});
test.describe('실제 통합 환경 · 작성자', () => {
  test.use({ storageState: author || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!author, '백엔드에서 발급한 격리 테스트 계정 세션 필요'));
  test('test_메인_네_영역_및_독립_검토', async ({ page }) => {
    await page.goto('/');
    for (const name of ['새 업무', '내 체크리스트', '검토 대기 업무', '현재 기본값'])
      await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
    await page
      .getByRole('navigation', { name: '업무 메뉴' })
      .getByRole('link', { name: '정기 보고 설정' })
      .click();
    await expect(page.getByRole('heading', { name: '정기 보고', exact: true })).toBeVisible();
  });
  test('test_가이드_건너뛰기_및_재실행', async ({ page }) => {
    await page.goto('/');
    const launch = page.getByRole('link', { name: '가이드' });
    await expect(page.getByRole('button', { name: '건너뛰기' })).toHaveCount(0);
    await launch.click();
    const guide = page.getByRole('dialog');
    await expect(guide).toBeVisible();
    const previous = guide.getByRole('button', { name: '이전' });
    while (await previous.isEnabled()) {
      const title = await guide.getByRole('heading').innerText();
      await previous.click();
      await expect(guide.getByRole('heading')).not.toHaveText(title);
    }
    await guide.getByRole('button', { name: '다음 영역 보기' }).click();
    const flow = page.getByRole('dialog', { name: '업무 흐름' });
    await flow.getByRole('button', { name: '건너뛰기' }).click();
    await expect(flow).toHaveCount(0);
    await launch.click();
    await expect(flow).toBeVisible();
  });
  test('test_직접_자료_실제_입력_선택_종료', async ({ page }) => {
    test.skip(
      process.env.E2E_ALLOW_MUTATIONS !== '1',
      '격리 실행 및 빈 활성 슬롯 확인 후 명시 허용',
    );
    await page.goto('/');
    await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
    const direct = page.getByLabel('직접 파일 입력');
    if (!(await direct.isChecked())) await direct.check();
    for (const label of ['녹음', '자동 수집']) {
      const box = page.getByRole('checkbox', { name: new RegExp(label) });
      if (await box.isChecked()) await box.uncheck();
    }
    await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
    await page.getByLabel('직접 자료 입력').setInputFiles('tests/fixtures/report.txt');
    await page.getByLabel('선택 자료를 보고서').check();
    await page.getByRole('button', { name: /선택 파일 전송/ }).click();
    await expect(page.getByText('report.txt').first()).toBeVisible();
    await page.getByRole('button', { name: '입력 선택 종료' }).click();
    await expect(page.getByText(/선택 종료를 요청했습니다/)).toBeVisible();
  });
});
test.describe('실제 통합 환경 · 검토자', () => {
  test.use({ storageState: reviewer || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!reviewer, '독립 검토자 세션 필요'));
  test('test_배정된_검토_목록', async ({ page }) => {
    await page.goto('/review');
    await expect(page.getByRole('heading', { name: '내게 배정된 검토' })).toBeVisible();
  });
});
test.describe('실제 통합 환경 · 수신자', () => {
  test.use({ storageState: recipient || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!recipient, '수신자 세션 필요'));
  test('test_수신_보고서와_증빙_독립', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('navigation', { name: '업무 메뉴' })
      .getByRole('link', { name: '받은 보고서·증빙' })
      .click();
    await expect(page.getByRole('heading', { name: '수신 보고서' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '후속 업무 증빙' })).toBeVisible();
  });
});
test.describe('실제 통합 환경 · 관리자', () => {
  test.use({ storageState: admin || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!admin, '관리자 세션 필요'));
  test('test_확인_현황_및_단어집', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: '알림 확인과 사실 정정' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '팀 단어집' })).toBeVisible();
  });
});

test('test_가상계정_동일출처_로그인_역할전환', async ({ page }) => {
  test.skip(process.env.E2E_LOCAL_TEST_LOGIN !== '1', '로컬 테스트 Compose 전용');
  await page.goto('/');
  await page.getByText('로컬 가상 계정 (외부 연동 없음)', { exact: true }).click();
  await page.getByLabel('테스트 역할').selectOption('author');
  await page.getByRole('button', { name: '가상 계정 로그인' }).click();
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  const skip = page.getByRole('button', { name: '건너뛰기' });
  if (await skip.isVisible()) await skip.click();
  await page.getByRole('button', { name: '로그아웃' }).click();
  await page.getByText('로컬 가상 계정 (외부 연동 없음)', { exact: true }).click();
  await page.getByLabel('테스트 역할').selectOption('reviewer');
  await page.getByRole('button', { name: '가상 계정 로그인' }).click();
  await expect(page.getByText('검토자 님', { exact: true })).toBeVisible();
});
