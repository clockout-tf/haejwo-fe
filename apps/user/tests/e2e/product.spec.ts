import { type APIRequestContext, type Browser, expect, type Page, test } from '@playwright/test';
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
// 준비 스크립트가 검토자를 대기 중인 검토에 사용하므로 이 흐름에는 다른 검토자를 사용한다.
const reviewer = process.env.E2E_ASSIGNEE_STATE || process.env.E2E_REVIEWER_STATE;
const reviewerRole: TestActorRole = process.env.E2E_ASSIGNEE_STATE ? 'assignee' : 'reviewer';
const recipient = process.env.E2E_RECIPIENT_STATE;
const testKey = 'local-test-only';

async function dismissWorkReminder(page: Page) {
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: '업무 리마인드' }),
    async (dialog) => {
      await dialog.getByRole('button', { name: '이번 알림 닫기' }).click();
    },
  );
}

async function verifyIsolatedActors(
  browser: Browser,
  baseURL: string | undefined,
  authorRequest: APIRequestContext,
  reviewerRole: TestActorRole,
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
    [reviewerRole, reviewer],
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
    // 보고서 생성과 전달 PDF 준비가 각각 120초까지 걸릴 수 있어 후속 승인·수신 시간을 추가한다.
    test.setTimeout(300_000);
    test.skip(
      process.env.E2E_ALLOW_MUTATIONS !== '1' || !reviewer || !recipient,
      '격리된 작성자·검토자·수신자 세션이 필요합니다.',
    );
    await verifyIsolatedActors(browser, baseURL, page.request, reviewerRole);
    const reviewerContext = await browser.newContext({ storageState: reviewer });
    const recipientContext = await browser.newContext({ storageState: recipient });
    // 중간에 실패해도 공유 작성자 슬롯을 다음 시나리오에 넘기지 않도록 만든 업무를 기록해 정리한다.
    try {
      await page.addLocatorHandler(
        page.getByRole('dialog').filter({ has: page.getByRole('button', { name: '건너뛰기' }) }),
        async (dialog) => {
          await dialog.getByRole('button', { name: '건너뛰기' }).click();
        },
      );
      const recipientIdentity = await recipientContext.request.get(`${baseURL}/api/v1/me`);
      expect(recipientIdentity.status()).toBe(200);
      const recipientEmail = ((await recipientIdentity.json()).data as { email: string }).email;
      expect(recipientEmail).toBeTruthy();
      const reviewerPage = await reviewerContext.newPage();
      await dismissWorkReminder(reviewerPage);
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
      await page.getByLabel('보고 양식').selectOption({ label: '주간 업무 보고서 · v1' });
      await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
      const direct = page.getByLabel('직접 파일 입력');
      if (!(await direct.isChecked())) await direct.check();
      for (const label of ['녹음', '자동 수집']) {
        const box = page.getByRole('checkbox', { name: new RegExp(label) });
        if (await box.isChecked()) await box.uncheck();
      }
      const workflowStarted = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/v1/workflows' &&
          response.request().method() === 'POST',
      );
      await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
      const workflowResponse = await workflowStarted;
      expect(workflowResponse.status()).toBe(201);
      expect(workflowResponse.request().postDataJSON().input_modes).toEqual(['direct']);
      createdRunId = ((await workflowResponse.json()).data as { run?: { id?: string } }).run?.id;
      await page.getByLabel('직접 자료 입력').setInputFiles('tests/fixtures/report.txt');
      await page
        .getByRole('group', { name: '자료 기밀 등급', exact: true })
        .getByText('일반', { exact: true })
        .click();
      await page.getByLabel('보고서 생성·검수용 파일 전송 동의').check();
      await page.getByRole('button', { name: /선택 파일 전송/ }).click();
      await expect(page.getByText('report.txt').first()).toBeVisible();
      await page.getByRole('button', { name: '자료 선택 완료' }).click();
      await expect(page.getByText(/자료 선택을 마쳤습니다/)).toBeVisible();

      const openReport = page
        .getByRole('main')
        .getByRole('button', { name: '보고서 작성', exact: true });
      await expect(openReport).toBeVisible({ timeout: 120_000 });
      await openReport.click();
      await page.getByRole('button', { name: '보고서 수정', exact: true }).click();
      const title = `통합 보고서 ${Date.now()}`;
      await page.getByLabel('보고서 제목', { exact: true }).fill(title);
      await page.getByRole('button', { name: '전달 대상 추가' }).click();
      const target = page.getByRole('dialog', { name: '전달 대상 추가' });
      await target.getByLabel('이메일').fill(recipientEmail);
      await target
        .getByRole('group', { name: '공개할 보고서 항목' })
        .getByRole('checkbox')
        .first()
        .check();
      await target.getByRole('button', { name: '추가', exact: true }).click();
      await expect(target).toBeHidden();
      const reportId = new URL(page.url()).searchParams.get('id');
      expect(reportId).toBeTruthy();
      if (!reportId) throw new Error('보고서 편집 경로에 report ID가 없습니다.');
      const commitResponsePromise = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          /^\/api\/v1\/edits\/[^/]+\/commit$/.test(new URL(response.url()).pathname),
      );
      const refreshedReportPromise = page.waitForResponse(async (response) => {
        if (
          response.request().method() !== 'GET' ||
          new URL(response.url()).pathname !== `/api/v1/reports/${reportId}` ||
          response.status() !== 200
        )
          return false;
        const payload = (await response.json()) as {
          data?: { current_revision?: { title?: string } | null };
        };
        return payload.data?.current_revision?.title === title;
      });
      await page.getByRole('button', { name: '정식 버전 확정' }).click();
      const commitResponse = await commitResponsePromise;
      expect(commitResponse.status()).toBe(201);
      const committedRevision = (await commitResponse.json()).data as {
        id: string;
        title: string;
        delivery_config: { recipients: Array<{ email: string }> };
      };
      expect(committedRevision.title).toBe(title);
      expect(committedRevision.delivery_config.recipients.map((item) => item.email)).toContain(
        recipientEmail,
      );
      const refreshedReportResponse = await refreshedReportPromise;
      expect(refreshedReportResponse.status()).toBe(200);
      const refreshedReport = (await refreshedReportResponse.json()).data as {
        current_revision: {
          id: string;
          title: string;
          delivery_config: { recipients: Array<{ email: string }> };
        };
      };
      expect(refreshedReport.current_revision.id).toBe(committedRevision.id);
      expect(refreshedReport.current_revision.title).toBe(title);
      expect(
        refreshedReport.current_revision.delivery_config.recipients.map((item) => item.email),
      ).toContain(recipientEmail);
      await expect(page.getByRole('heading', { name: title })).toBeVisible();

      await page.getByRole('button', { name: '다음: 검토자 지정 →', exact: true }).click();

      const preparation = page.getByRole('region', { name: '독립 검토 요청 준비', exact: true });
      const picker = preparation.getByRole('group', { name: '검토자 찾기', exact: true });
      await picker.getByLabel('검토자 닉네임').fill(reviewerNickname);
      await picker.getByRole('button', { name: '검토자 검색' }).click();
      await picker.getByRole('button', { name: '검토자로 지정' }).click();
      const requestReview = preparation.getByRole('button', {
        name: '검토 요청 보내기',
        exact: true,
      });
      await expect(requestReview).toBeEnabled({ timeout: 120_000 });
      const reviewResponse = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' && response.url().endsWith('/review-requests'),
      );
      await requestReview.click();
      expect((await reviewResponse).status()).toBe(201);

      const reviewerIdentity = await reviewerContext.request.get(
        new URL('/api/v1/me', baseURL).toString(),
        { timeout: 10_000, maxRedirects: 0 },
      );
      expect(reviewerIdentity.status()).toBe(200);
      const reviewerId = assertVirtualActor(
        reviewerRole,
        (await reviewerIdentity.json()).data as { id: string; email: string },
      );
      const reviewerDashboard = await reviewerContext.request.get(
        new URL('/api/v1/dashboard', baseURL).toString(),
        { headers: { 'X-Haejwo-User': reviewerId }, timeout: 10_000, maxRedirects: 0 },
      );
      expect(reviewerDashboard.status()).toBe(200);
      const assignedReviews = (await reviewerDashboard.json()).data as {
        review_pending: Array<{ title: string }>;
      };
      expect(
        assignedReviews.review_pending.some((review) => review.title === title),
        '생성한 검토 요청이 지정한 검토자의 대기함에 나타나야 합니다.',
      ).toBe(true);

      await reviewerPage.goto('/review');
      const assignedReview = reviewerPage.getByRole('link', { name: title, exact: true });
      await expect(assignedReview).toBeVisible({ timeout: 15_000 });
      await assignedReview.click();
      const approveButton = reviewerPage.getByRole('button', { name: '승인 및 전달' });
      await expect(approveButton).toBeEnabled({ timeout: 15_000 });
      reviewerPage.once('dialog', (dialog) => void dialog.accept());
      const approval = reviewerPage.waitForResponse(
        (response) => response.request().method() === 'POST' && response.url().endsWith('/approve'),
        { timeout: 15_000 },
      );
      await approveButton.click({ timeout: 15_000 });
      expect((await approval).status()).toBe(201);

      const recipientPage = await recipientContext.newPage();
      await dismissWorkReminder(recipientPage);
      const recipientMePromise = recipientPage.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          new URL(response.url()).pathname === '/api/v1/me',
      );
      await recipientPage.goto('/');
      const recipientMe = await recipientMePromise;
      expect(recipientMe.status()).toBe(200);
      assertVirtualActor(
        'recipient',
        (await recipientMe.json()).data as { id: string; email: string },
      );

      const receivedResponsePromise = recipientPage.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          new URL(response.url()).pathname === '/api/v1/received-reports',
      );
      await recipientPage
        .getByRole('navigation', { name: '주 메뉴' })
        .getByRole('link', { name: '보고서 보관함' })
        .click();
      const receivedResponse = await receivedResponsePromise;
      expect(receivedResponse.status()).toBe(200);
      await expect
        .poll(
          async () => {
            const response = await recipientContext.request.get(
              new URL('/api/v1/received-reports', baseURL).toString(),
            );
            if (!response.ok()) return false;
            const data = (await response.json()).data as { items: Array<{ title: string }> };
            return data.items.some((report) => report.title === title);
          },
          {
            timeout: 60_000,
            intervals: [250, 500, 1_000, 2_000],
            message: '승인된 보고서가 수신자 서버 목록에 반영될 때까지 확인해야 합니다.',
          },
        )
        .toBe(true);

      await recipientPage.reload();
      const received = recipientPage.locator('ul[aria-label="받은 보고서 목록"]');
      await expect(received).toHaveCount(1);
      await expect(received.getByRole('button', { name: title })).toBeVisible({ timeout: 30_000 });
      await received.getByRole('button', { name: title }).click();
      const confirmed = recipientPage.waitForResponse(
        (response) => response.request().method() === 'POST' && response.url().endsWith('/confirm'),
      );
      await recipientPage
        .getByRole('region', { name: title })
        .getByRole('button', { name: '수신 확인', exact: true })
        .click();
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
  const reviewerMe = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' && new URL(response.url()).pathname === '/api/v1/me',
  );
  await page.getByRole('button', { name: '가상 계정 로그인' }).click();
  const reviewerResponse = await reviewerMe;
  expect(reviewerResponse.status()).toBe(200);
  expect(((await reviewerResponse.json()) as { data: { email: string } }).data.email).toBe(
    'reviewer@example.test',
  );
  await expect(
    page.getByRole('navigation', { name: 'Flow 실습 역할' }).getByRole('button', {
      name: '검토 현재 역할',
      exact: true,
    }),
  ).toBeVisible();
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
    const workspaceGuide = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('button', { name: '건너뛰기' }) });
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
