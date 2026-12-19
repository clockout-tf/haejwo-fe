import { createHash, randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import type {
  CompanyDocumentResult,
  Dashboard,
  JobList,
  MyCompanyList,
  OutputList,
  Report,
  ReviewDetail,
  ReviewSummary,
  StartResult,
  Workflow,
} from '@/shared/api/generated/types';
import { type Actor, isolatedActor, until } from './support/actor';
import { companyDocxTemplate, createCompany } from './support/company-fixture';
import { verifyIsolatedServer } from './support/isolation';

function responseFrom(page: Page, method: string, path: string, timeout = 12_000) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname === `/api/v1${path}`,
    { timeout },
  );
}

async function dismissReminders(page: Page) {
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: '업무 리마인드' }),
    async (dialog) => {
      await dialog.getByRole('button', { name: '이번 알림 닫기' }).click();
    },
  );
}

let cleanupWriter: Actor | undefined;
let cleanupReviewer: Actor | undefined;
let cleanupRunId: string | undefined;

test.afterEach(async () => {
  const writer = cleanupWriter;
  const reviewer = cleanupReviewer;
  const runId = cleanupRunId;
  cleanupWriter = undefined;
  cleanupReviewer = undefined;
  cleanupRunId = undefined;
  try {
    if (writer && runId) {
      const activeRun = (await writer.call<Dashboard>('GET', '/dashboard')).active_run;
      if (activeRun?.id === runId) {
        await writer.call('POST', `/runs/${runId}/end`, {});
        const after = await writer.call<Dashboard>('GET', '/dashboard');
        if (after.active_run?.id === runId)
          throw new Error(`C05 시험 업무 슬롯을 정리하지 못했습니다: ${runId}`);
      }
    }
  } finally {
    await Promise.allSettled([writer?.dispose(), reviewer?.dispose()]);
  }
});

test('AT-C05 회사 담당자가 고정 PDF를 요청하고 지정 검토자가 외부 전달 없이 내부 승인한다', async ({
  browser,
}, testInfo) => {
  test.setTimeout(480_000);
  const env = process.env;
  const {
    E2E_BASE_URL,
    E2E_OPERATOR_BASE_URL,
    E2E_OPS_STATE,
    E2E_COMPANY_VACANCY_OWNER_STATE,
    E2E_COMPANY_VACANCY_OWNER_EMAIL,
    E2E_COMPANY_VACANCY_READER_STATE,
    E2E_COMPANY_VACANCY_READER_EMAIL,
  } = env;
  if (
    !(
      env.E2E_COMPANY_REVIEW === '1' &&
      E2E_BASE_URL &&
      E2E_OPERATOR_BASE_URL &&
      E2E_OPS_STATE &&
      E2E_COMPANY_VACANCY_OWNER_STATE &&
      E2E_COMPANY_VACANCY_OWNER_EMAIL &&
      E2E_COMPANY_VACANCY_READER_STATE &&
      E2E_COMPANY_VACANCY_READER_EMAIL
    )
  )
    throw new Error('격리 운영자 회사 검토 전용 실행기가 필요합니다.');
  const [baseURL, operator] = await Promise.all([
    verifyIsolatedServer(E2E_BASE_URL, env.HAEJWO_E2E_RUN_ID),
    verifyIsolatedServer(E2E_OPERATOR_BASE_URL, env.HAEJWO_E2E_RUN_ID),
  ]);
  expect(baseURL).not.toBe(operator);
  const writer = await isolatedActor(
    E2E_COMPANY_VACANCY_OWNER_STATE,
    E2E_COMPANY_VACANCY_OWNER_EMAIL,
  );
  cleanupWriter = writer;
  const reviewer = await isolatedActor(
    E2E_COMPANY_VACANCY_READER_STATE,
    E2E_COMPANY_VACANCY_READER_EMAIL,
  );
  cleanupReviewer = reviewer;
  const writerContext = await browser.newContext({
    baseURL,
    storageState: E2E_COMPANY_VACANCY_OWNER_STATE,
    viewport: { width: 1366, height: 900 },
  });
  const reviewerContext = await browser.newContext({
    baseURL,
    storageState: E2E_COMPANY_VACANCY_READER_STATE,
    viewport: { width: 1366, height: 900 },
  });
  writerContext.setDefaultTimeout(90_000);
  reviewerContext.setDefaultTimeout(90_000);
  try {
    const nonce = randomUUID().slice(0, 8);
    const company = await createCompany(
      operator,
      E2E_OPS_STATE,
      `회사 내부 검토 ${nonce}`,
      writer.id,
    );
    const adminPath = `/admin/companies/${company.id}`;
    await writer.call('PUT', `${adminPath}/members/${reviewer.id}`, {
      expected_company_revision: company.revision,
      expected_member_revision: null,
      is_admin: false,
      active: true,
    });
    const currentCompany = async () =>
      (await writer.call<MyCompanyList>('GET', '/companies/mine')).items.find(
        (item) => item.company.id === company.id,
      )?.company;
    const bytes = Buffer.from('회사가 내부 승인할 주간 업무 합성 자료입니다.');
    const upload = await writer.call<{ id: string }>(
      'POST',
      '/uploads',
      {
        purpose: 'company_library',
        owner: { kind: 'company', company_id: company.id },
        filename: `review-${nonce}.txt`,
        media_type: 'text/plain',
        size_bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      },
      201,
    );
    await writer.call('PUT', `/uploads/${upload.id}/content`, bytes);
    const material = await writer.call<CompanyDocumentResult>(
      'POST',
      `${adminPath}/documents`,
      {
        upload_id: upload.id,
        org_id: null,
        title: `회사 검토 원문 ${nonce}`,
        expected_company_revision: (await currentCompany())?.revision,
      },
      201,
    );
    await writer.call('PUT', `${adminPath}/grants`, {
      expected_company_revision: (await currentCompany())?.revision,
      resource_kind: 'document',
      resource_id: material.document_id,
      user_id: writer.id,
      active: true,
      role: 'reader',
    });
    const nickname = `검토자-${nonce}`;
    await writer.call('PUT', '/me/nickname', { nickname: `작성자-${nonce}` });
    await reviewer.call('PUT', '/me/nickname', { nickname });
    await writer.call('PUT', '/settings/guide-progress', {
      step: 1,
      completed: false,
      skipped: true,
    });
    const page = await writerContext.newPage();
    const initialDashboardStartedAt = Date.now();
    const initialDashboardEvents: Array<{
      event: 'request' | 'response' | 'failed';
      method: string;
      atMs: number;
      status?: number;
    }> = [];
    const recordInitialDashboard = (
      method: string,
      event: 'request' | 'response' | 'failed',
      status?: number,
    ) => {
      initialDashboardEvents.push({
        event,
        method,
        atMs: Date.now() - initialDashboardStartedAt,
        ...(status === undefined ? {} : { status }),
      });
    };
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/dashboard')
        recordInitialDashboard(request.method(), 'request');
    });
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/v1/dashboard')
        recordInitialDashboard(response.request().method(), 'response', response.status());
    });
    page.on('requestfailed', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/dashboard')
        recordInitialDashboard(request.method(), 'failed');
    });
    const initialDashboardRequest = page
      .waitForRequest(
        (request) =>
          request.method() === 'GET' && new URL(request.url()).pathname === '/api/v1/dashboard',
        { timeout: 90_000 },
      )
      .then(() => true)
      .catch(() => false);
    const dashboardResponse = responseFrom(page, 'GET', '/dashboard', 90_000).catch(() => null);
    let initialNavigationError: string | null = null;
    try {
      await page.goto('/');
    } catch (error) {
      initialNavigationError = error instanceof Error ? error.name : 'NavigationError';
    }
    const [initialDashboardRequestIssued, renderedResponse] = await Promise.all([
      initialDashboardRequest,
      dashboardResponse,
    ]);
    const initialDashboardReadyMs = Date.now() - initialDashboardStartedAt;
    await testInfo.attach('review-initial-dashboard-network', {
      body: JSON.stringify({
        requestIssued: initialDashboardRequestIssued,
        responseStatus: renderedResponse?.status() ?? null,
        dashboardReadyMs: initialDashboardReadyMs,
        navigationError: initialNavigationError,
        events: initialDashboardEvents,
      }),
      contentType: 'application/json',
    });
    if (initialNavigationError)
      throw new Error(`회사 데스크 이동 실패 (${initialNavigationError})`);
    if (!renderedResponse) throw new Error('초기 대시보드 응답을 받지 못했습니다.');
    expect(renderedResponse.status()).toBe(200);
    const renderedDashboard = ((await renderedResponse.json()) as { data: Dashboard }).data;
    expect(renderedDashboard.active_run).toBeNull();
    const template = await companyDocxTemplate(writer, renderedDashboard);
    expect(
      renderedDashboard.company_contexts?.some(({ company: scope }) => scope.id === company.id),
    ).toBe(true);
    const scope = page.getByRole('combobox', { name: '업무 소유 범위', exact: true });
    await expect(scope.locator(`option[value="${company.id}"]`)).toHaveCount(1);
    await scope.selectOption(company.id);
    await page.getByRole('combobox', { name: '보고 양식', exact: true }).selectOption(template.id);
    await expect(page.getByRole('button', { name: '녹음으로 시작', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
    const starting = responseFrom(page, 'POST', '/workflows');
    await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
    const began = await starting;
    expect(began.status()).toBe(201);
    expect(began.request().postDataJSON()).toMatchObject({
      template_id: template.id,
      input_modes: ['direct'],
      source_ids: [],
      work_context: { kind: 'company', company_id: company.id },
    });
    const { run, workflow } = ((await began.json()) as { data: StartResult }).data;
    cleanupRunId = run.id;
    await page.getByText('회사 라이브러리 자료 선택', { exact: true }).click();
    await page
      .getByRole('combobox', { name: '회사 자료', exact: true })
      .selectOption(material.version_id);
    const selecting = responseFrom(page, 'POST', `/runs/${run.id}/inputs`);
    await page.getByRole('button', { name: '회사 자료 추가', exact: true }).click();
    const selected = await selecting;
    expect(selected.status()).toBe(201);
    expect(selected.request().postDataJSON()).toMatchObject({
      source_kind: 'company_library',
      company_document_version_id: material.version_id,
    });
    const completing = responseFrom(page, 'POST', `/runs/${run.id}/input-selection/complete`);
    await page.getByRole('button', { name: '자료 선택 완료', exact: true }).click();
    expect((await completing).ok()).toBe(true);
    const reportId = await until(
      async () => {
        const { items } = await writer.call<JobList>('GET', `/runs/${run.id}/jobs`);
        const failed = items.find((job) => job.status === 'blocked' || job.status === 'failed');
        if (failed) throw new Error(`${failed.kind}: ${failed.error_code}`);
        if (!items.some((job) => job.kind === 'check_report' && job.status === 'succeeded')) return;
        return (
          (await writer.call<Workflow>('GET', `/workflows/${workflow.id}`)).latest_report_id ||
          undefined
        );
      },
      '실제 회사 보고서 생성과 검수',
      40_000,
    );
    const revision = (await writer.call<Report>('GET', `/reports/${reportId}`)).current_revision;
    if (!revision) throw new Error('회사 보고서 버전이 없습니다.');
    const navigationStartedAt = Date.now();
    const dashboardNetwork: Array<{
      event: 'request' | 'response' | 'failed';
      method: string;
      atMs: number;
      status?: number;
    }> = [];
    const recordDashboardRequest = (
      method: string,
      event: 'request' | 'response' | 'failed',
      status?: number,
    ) => {
      dashboardNetwork.push({
        event,
        method,
        atMs: Date.now() - navigationStartedAt,
        ...(status === undefined ? {} : { status }),
      });
    };
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/dashboard')
        recordDashboardRequest(request.method(), 'request');
    });
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/v1/dashboard')
        recordDashboardRequest(response.request().method(), 'response', response.status());
    });
    page.on('requestfailed', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/dashboard')
        recordDashboardRequest(request.method(), 'failed');
    });
    const dashboardRequest = page
      .waitForRequest(
        (request) =>
          request.method() === 'GET' && new URL(request.url()).pathname === '/api/v1/dashboard',
        { timeout: 90_000 },
      )
      .then(() => true)
      .catch(() => false);
    const renderedDashboardResponse = responseFrom(page, 'GET', '/dashboard', 90_000).catch(
      () => null,
    );
    const renderedReportResponse = responseFrom(page, 'GET', `/reports/${reportId}`, 90_000).catch(
      () => null,
    );
    let navigationError: string | null = null;
    try {
      await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);
    } catch (error) {
      navigationError = error instanceof Error ? error.name : 'NavigationError';
    }
    const [dashboardRequestIssued, reviewDashboard, renderedReport] = await Promise.all([
      dashboardRequest,
      renderedDashboardResponse,
      renderedReportResponse,
    ]);
    const dashboardReadyMs = Date.now() - navigationStartedAt;
    await testInfo.attach('review-dashboard-network', {
      body: JSON.stringify({
        requestIssued: dashboardRequestIssued,
        responseStatus: reviewDashboard?.status() ?? null,
        dashboardReadyMs,
        navigationError,
        events: dashboardNetwork,
      }),
      contentType: 'application/json',
    });
    if (navigationError) throw new Error(`보고서 검토 화면 이동 실패 (${navigationError})`);
    if (!reviewDashboard) throw new Error('대시보드 응답을 받지 못했습니다.');
    if (!renderedReport) throw new Error('보고서 응답을 받지 못했습니다.');
    expect(reviewDashboard.status()).toBe(200);
    expect(renderedReport.status()).toBe(200);
    const reportData = ((await renderedReport.json()) as { data: Report }).data;
    expect(reportData.current_revision?.id).toBe(revision.id);
    const reviewerName = page.getByLabel('검토자 닉네임');
    const activePanel = page.locator('#active-panel');
    try {
      await expect(activePanel).toBeVisible();
      await expect(reviewerName).toBeVisible();
    } catch (error) {
      await testInfo.attach('review-request-render-state', {
        body: JSON.stringify({
          dashboardResponseStatus: reviewDashboard.status(),
          dashboardReadyMs,
          reportResponseStatus: renderedReport.status(),
          reportRevisionMatches: reportData.current_revision?.id === revision.id,
          activePanelCount: await activePanel.count(),
          activePanelVisible: await activePanel.isVisible().catch(() => false),
          reviewerInputCount: await reviewerName.count(),
          queryLoadingCount: await page.locator('.query-loading').count(),
          errorCount: await page.locator('.error').count(),
          reportPageMounted: await page.locator('#active-panel').count(),
        }),
        contentType: 'application/json',
      });
      throw error;
    }
    await reviewerName.fill(nickname);
    await page.getByRole('button', { name: '정확한 닉네임으로 찾기' }).click();
    await page.getByRole('button', { name: '이 검토자 선택' }).click();
    const assigning = responseFrom(page, 'PUT', `/reports/${reportId}/reviewer`);
    await page.getByRole('button', { name: '독립 검토자 지정' }).click();
    const assigned = await assigning;
    expect(assigned.status()).toBe(200);
    expect(assigned.request().postDataJSON()).toMatchObject({
      reviewer_id: reviewer.id,
      expected_revision_id: revision.id,
    });
    const preparing = responseFrom(page, 'POST', `/report-revisions/${revision.id}/outputs`);
    await page.getByRole('button', { name: '내부 검토용 PDF 준비' }).click();
    expect((await preparing).status()).toBe(202);
    const output = await until(
      async () => {
        const { items } = await writer.call<OutputList>(
          'GET',
          `/report-revisions/${revision.id}/outputs`,
        );
        return items.find((entry) => entry.audience_key === 'full' && entry.file);
      },
      '고정 회사 보고서 PDF',
      30_000,
    );
    if (!output.file) throw new Error('고정 PDF 파일 참조가 없습니다.');
    await page.reload();
    const requesting = responseFrom(page, 'POST', `/reports/${reportId}/review-requests`);
    await page.getByRole('button', { name: '독립 검토 요청' }).click();
    const requested = await requesting;
    expect(requested.status()).toBe(201);
    const review = ((await requested.json()) as { data: ReviewSummary }).data;
    expect(review.output_ids).toEqual([output.id]);
    const before = await reviewer.call<ReviewDetail>('GET', `/review-requests/${review.id}`);
    expect(before.can_approve).toBe(true);
    const reviewPage = await reviewerContext.newPage();
    await dismissReminders(reviewPage);
    await reviewPage.goto('/review');
    const reviewLink = reviewPage.locator(`a[href="/review?id=${review.id}"]`);
    await expect(reviewLink).toHaveCount(1);
    await expect(reviewLink).toHaveText(review.title);
    await reviewLink.click();
    const approve = reviewPage.getByRole('button', { name: '내부 승인', exact: true });
    await expect(approve).toBeEnabled();
    await reviewPage.screenshot({
      path: testInfo.outputPath('company-review-before-approval.png'),
      fullPage: true,
    });
    reviewPage.once('dialog', (dialog) => void dialog.accept());
    const approving = responseFrom(reviewPage, 'POST', `/review-requests/${review.id}/approve`);
    await approve.click();
    const approved = await approving;
    expect(approved.status()).toBe(201);
    expect(approved.request().postDataJSON()).toMatchObject({
      expected_revision_id: revision.id,
      expected_config_digest: review.config_digest,
    });
    const actual = await writer.api.get(`/api/v1/files/${output.file.id}`);
    expect(actual.status()).toBe(200);
    expect(
      createHash('sha256')
        .update(await actual.body())
        .digest('hex'),
    ).toBe(output.file.sha256);
    expect((await writer.call<Dashboard>('GET', '/dashboard')).active_run).toBeNull();
    await testInfo.attach('approval-evidence', {
      body: JSON.stringify({
        companyId: company.id,
        reportId,
        revisionId: revision.id,
        reviewId: review.id,
        approvedPdfSha256: output.file.sha256,
      }),
      contentType: 'application/json',
    });
  } finally {
    await Promise.allSettled([writerContext.close(), reviewerContext.close()]);
  }
});
