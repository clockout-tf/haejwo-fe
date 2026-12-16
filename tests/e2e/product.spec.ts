import { type APIRequestContext, type Browser, expect, test } from '@playwright/test';
import type { StartResult } from '@/shared/api/generated/types';
import {
  assertDistinctActors,
  assertExecutionRunId,
  assertVirtualActor,
  type TestActorRole,
  validateReportTestTarget,
} from './report-isolation';
import { releaseActiveRun } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

const author = process.env.E2E_AUTHOR_STATE;
const reviewer = process.env.E2E_REVIEWER_STATE;
const recipient = process.env.E2E_RECIPIENT_STATE;
const testKey = 'local-test-only';

async function verifyIsolatedActors(
  browser: Browser,
  baseURL: string | undefined,
  authorRequest: APIRequestContext,
) {
  const runId = process.env.HAEJWO_E2E_RUN_ID || '';
  const backendProject = process.env.HAEJWO_BACKEND_PROJECT || '';
  if (!baseURL) throw new Error('격리 프런트엔드 주소가 없습니다.');
  const base = validateReportTestTarget(baseURL, runId, backendProject);
  if (!author || !reviewer || !recipient) {
    throw new Error('격리된 작성자·검토자·수신자 세션이 필요합니다.');
  }

  const isolation = await authorRequest.get(new URL('/test/isolation', base).toString(), {
    headers: { 'X-Test-Key': testKey },
    maxRedirects: 0,
  });
  expect(isolation.status()).toBe(200);
  assertExecutionRunId((await isolation.json()).run_id, runId);

  const identities: string[] = [];
  const actors: Array<[TestActorRole, string]> = [
    ['author', author],
    ['reviewer', reviewer],
    ['recipient', recipient],
  ];
  for (const [role, state] of actors) {
    const context = await browser.newContext({ storageState: state });
    try {
      const response = await context.request.get(new URL('/api/v1/me', base).toString(), {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(200);
      identities.push(assertVirtualActor(role, (await response.json()).data));
    } finally {
      await context.close();
    }
  }
  assertDistinctActors(identities);
}

test('test_인증_없이_업무_접근_차단', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '새 업무' })).toHaveCount(0);
});
test.describe('실제 통합 환경 · 작성자', () => {
  test.use({ storageState: author || { cookies: [], origins: [] } });
  test.beforeEach(() => test.skip(!author, '백엔드에서 발급한 격리 테스트 계정 세션 필요'));
  let createdRunId: string | undefined;
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture argument.
  test.afterEach(async ({}, testInfo) => {
    testInfo.setTimeout(testInfo.timeout + 30_000);
    if (author && createdRunId) await releaseActiveRun(author, 'author', createdRunId);
    createdRunId = undefined;
  });
  test('작성자가 자료로 보고서를 만들고 독립 검토 후 수신자가 확인한다', async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      process.env.E2E_ALLOW_MUTATIONS !== '1' || !reviewer || !recipient,
      '격리된 작성자·검토자·수신자 세션이 필요합니다.',
    );
    await verifyIsolatedActors(browser, baseURL, page.request);
    const reviewerContext = await browser.newContext({ storageState: reviewer });
    const recipientContext = await browser.newContext({ storageState: recipient });
    // 중간에 실패해도 공유 작성자 슬롯을 다음 시나리오에 넘기지 않도록 만든 업무를 기록해 정리한다.
    try {
      await page.addLocatorHandler(
        page.getByRole('dialog', { name: '작업 공간' }),
        async (dialog) => {
          await dialog.getByRole('button', { name: '건너뛰기' }).click();
        },
      );
      const recipientIdentity = await recipientContext.request.get(`${baseURL}/api/v1/me`);
      expect(recipientIdentity.status()).toBe(200);
      const recipientEmail = ((await recipientIdentity.json()).data as { email: string }).email;
      expect(recipientEmail).toBeTruthy();
      const reviewerPage = await reviewerContext.newPage();
      const reviewerNickname = `검토_${Date.now().toString(36)}`;
      await reviewerPage.goto('/mypage?section=account');
      await reviewerPage.getByLabel('검토자로 검색될 닉네임').fill(reviewerNickname);
      await reviewerPage.getByRole('button', { name: '닉네임 저장' }).click();
      await expect(reviewerPage.getByText('닉네임을 저장했습니다.')).toBeVisible();

      await page.goto('/mypage?section=account');
      await page.getByLabel('검토자로 검색될 닉네임').fill(`작성_${Date.now().toString(36)}`);
      await page.getByRole('button', { name: '닉네임 저장' }).click();
      await expect(page.getByText('닉네임을 저장했습니다.')).toBeVisible();

      await page.goto('/');
      const reportTemplate = page.getByRole('combobox', { name: '보고 양식', exact: true });
      const weeklyTemplateId = await reportTemplate
        .locator('option')
        .filter({ hasText: /^주간 업무 보고서/ })
        .first()
        .getAttribute('value');
      if (!weeklyTemplateId) throw new Error('일반 주간 업무 보고서 양식을 찾지 못했습니다.');
      await reportTemplate.selectOption(weeklyTemplateId);
      const workspaceGuide = page.getByRole('dialog', { name: '작업 공간' });
      if (await workspaceGuide.isVisible()) {
        await workspaceGuide.getByRole('button', { name: '건너뛰기' }).click();
      }
      await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
      const workflowStarted = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/v1/workflows' &&
          response.request().method() === 'POST',
      );
      await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
      const workflowResponse = await workflowStarted;
      expect(workflowResponse.status()).toBe(201);
      createdRunId = ((await workflowResponse.json()).data as { run?: { id?: string } }).run?.id;
      await page.getByLabel('직접 자료 입력').setInputFiles('tests/fixtures/report.txt');
      await page.getByLabel('선택 자료를 보고서').check();
      await page.getByRole('button', { name: /선택 파일 전송/ }).click();
      await expect(page.getByText('report.txt').first()).toBeVisible();
      await page.getByRole('button', { name: '입력 선택 종료' }).click();
      await expect(page.getByText(/선택 종료를 요청했습니다/)).toBeVisible();

      const openReport = page.getByRole('button', { name: '보고서 열기' });
      await expect(openReport).toBeVisible({ timeout: 120_000 });
      await openReport.click();
      await page.getByRole('button', { name: '보고서 수정', exact: true }).click();
      const title = `통합 보고서 ${Date.now()}`;
      await page.getByLabel('보고서 제목').fill(title);
      await page.getByRole('button', { name: '전달 대상 추가' }).click();
      const target = page.getByRole('group', { name: '전달 대상 1' });
      await target.getByLabel('이메일').fill(recipientEmail);
      await target
        .getByRole('group', { name: '공개할 보고서 항목' })
        .getByRole('checkbox')
        .first()
        .check();
      await page.getByRole('button', { name: '정식 버전 확정' }).click();
      await expect(page.getByRole('heading', { name: title })).toBeVisible();

      await page.getByRole('button', { name: '다음: 검토 요청 준비 →', exact: true }).click();

      const picker = page.getByRole('group', { name: '독립 검토자', exact: true });
      await picker.getByLabel('검토자 닉네임').fill(reviewerNickname);
      await picker.getByRole('button', { name: '정확한 닉네임으로 찾기' }).click();
      await picker.getByRole('button', { name: '이 검토자 선택' }).click();
      await page.getByRole('button', { name: '독립 검토자 지정' }).click();
      await page.getByRole('button', { name: '전달용 PDF 준비' }).click();
      const requestReview = page.getByRole('button', { name: '독립 검토 요청' });
      await expect(requestReview).toBeEnabled({ timeout: 120_000 });
      const reviewResponse = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' && response.url().endsWith('/review-requests'),
      );
      await requestReview.click();
      expect((await reviewResponse).status()).toBe(201);

      await reviewerPage.goto('/review');
      await reviewerPage.getByRole('link', { name: title }).click();
      reviewerPage.once('dialog', (dialog) => void dialog.accept());
      const approval = reviewerPage.waitForResponse(
        (response) => response.request().method() === 'POST' && response.url().endsWith('/approve'),
      );
      await reviewerPage.getByRole('button', { name: '승인 및 전달' }).click();
      expect((await approval).status()).toBe(201);

      const recipientPage = await recipientContext.newPage();
      await recipientPage.goto('/?view=library');
      const received = recipientPage
        .getByRole('heading', { name: '수신 보고서', exact: true })
        .locator('..')
        .locator('..');
      await expect(received.getByRole('button', { name: title })).toBeVisible({ timeout: 30_000 });
      await received.getByRole('button', { name: title }).click();
      const confirmed = recipientPage.waitForResponse(
        (response) => response.request().method() === 'POST' && response.url().endsWith('/confirm'),
      );
      await received.getByRole('button', { name: '확인했습니다' }).click();
      expect((await confirmed).ok()).toBe(true);
      await expect(received.getByText('수신 확인 완료').first()).toBeVisible();
    } finally {
      await reviewerContext.close().catch(() => undefined);
      await recipientContext.close().catch(() => undefined);
    }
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
  await expect(page.getByRole('navigation', { name: 'Flow 실습 역할' })).toBeVisible();
  await expect(page.getByRole('button', { name: /검토 현재 역할/ })).toBeVisible();
});

test('실제 통합 환경 · 추가 공개 양식 D01-02를 골라 업무를 시작한다', async ({
  browser,
  baseURL,
}) => {
  const runId = process.env.HAEJWO_E2E_RUN_ID;
  test.skip(
    !author || !baseURL || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리 작성자 세션과 업무 생성 허용이 필요합니다.',
  );
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await browser.newContext({ baseURL: base, storageState: author });
  let createdRunId: string | undefined;

  try {
    const page = await context.newPage();
    await page.goto('/');
    const workspaceGuide = page.getByRole('dialog', { name: '작업 공간' });
    if (await workspaceGuide.isVisible()) {
      await workspaceGuide.getByRole('button', { name: '건너뛰기' }).click();
    }

    const reportTemplate = page.getByRole('combobox', { name: '보고 양식', exact: true });
    const addedTemplate = reportTemplate
      .locator('option')
      .filter({ hasText: /^밀크T 원픽짤강 질문형 시리즈 기획안/ })
      .first();
    const templateId = await addedTemplate.getAttribute('value');
    expect(templateId, 'D01-02 추가 양식이 목록에 있어야 합니다.').toBeTruthy();
    await reportTemplate.selectOption(templateId || '');
    await page.getByRole('button', { name: '자료로 시작', exact: true }).click();

    const startDialog = page.getByRole('dialog', { name: '입력 방식 선택' });
    await expect(startDialog).toContainText('밀크T 원픽짤강 질문형 시리즈 기획안');
    const workflowStarted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/workflows' &&
        response.request().method() === 'POST',
    );
    await startDialog.getByRole('button', { name: '선택한 업무 시작' }).click();
    const response = await workflowStarted;
    expect(response.status()).toBe(201);

    const { run } = ((await response.json()) as { data: StartResult }).data;
    createdRunId = run.id;
    expect(run.calculation_input_roles).toContainEqual(
      expect.objectContaining({ id: 'benchmark_300', required: true }),
    );
    const roleSelect = page.getByRole('combobox', { name: '계산 자료 역할', exact: true });
    await expect(
      roleSelect.locator('option').filter({ hasText: 'benchmark_300 (필수)' }),
    ).toHaveCount(1);
  } finally {
    if (createdRunId && author) await releaseActiveRun(author, 'author', createdRunId);
    await context.close();
  }
});
