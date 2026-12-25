import { expect, test } from '@playwright/test';
import type {
  Dashboard,
  Report,
  StartResult,
  TemplateDataV2,
  Workflow,
} from '@/shared/api/generated/types';
import { isolatedActor, until } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

test('D04-03 기업 업데이트의 공식 목록 제외·범위 입력과 실제 회사 판단값 생성', async ({
  browser,
}, testInfo) => {
  test.setTimeout(100_000);
  const {
    E2E_BASE_URL,
    HAEJWO_E2E_RUN_ID,
    E2E_REPORT_EDITOR_STATE,
    E2E_REPORT_EDITOR_EMAIL,
    E2E_REPORT_FLOW_TEMPLATE_ID,
    E2E_REPORT_FLOW_INPUT,
  } = process.env;
  if (
    !(
      E2E_BASE_URL &&
      E2E_REPORT_EDITOR_STATE &&
      E2E_REPORT_EDITOR_EMAIL &&
      E2E_REPORT_FLOW_TEMPLATE_ID &&
      E2E_REPORT_FLOW_INPUT
    )
  )
    throw new Error('격리 D04-03 양식·원자료·전용 작성자 상태가 필요합니다.');
  const baseURL = await verifyIsolatedServer(E2E_BASE_URL, HAEJWO_E2E_RUN_ID);
  const actor = await isolatedActor(E2E_REPORT_EDITOR_STATE, E2E_REPORT_EDITOR_EMAIL);
  const context = await browser.newContext({
    baseURL,
    storageState: E2E_REPORT_EDITOR_STATE,
    timezoneId: 'Asia/Seoul',
    viewport: { width: 1366, height: 900 },
  });
  context.setDefaultTimeout(12_000);
  let runId: string | undefined;
  try {
    await actor.call('PUT', '/settings/guide-progress', {
      step: 1,
      completed: false,
      skipped: true,
    });
    const dashboard = await actor.call<Dashboard>('GET', '/dashboard');
    expect(dashboard.active_run).toBeNull();
    const template = dashboard.templates.find((item) => item.id === E2E_REPORT_FLOW_TEMPLATE_ID);
    expect(template).toMatchObject({
      template_key: 'D04-03',
      catalog_visibility: 'template_only',
      definition_format: 'flow_v2',
    });
    if (!template) throw new Error('등록된 D04-03을 찾지 못했습니다.');
    const page = await context.newPage();
    await page.goto('/mypage?section=report&focus=templates');
    const publicCatalog = page
      .locator('section.panel')
      .filter({ has: page.getByRole('heading', { name: '공용 양식', exact: true }) });
    await expect(publicCatalog.getByText(/공용 양식 · v/).first()).toBeVisible();
    await expect(publicCatalog.getByText(template.title, { exact: true })).toHaveCount(0);
    await page.goto('/');
    await page.getByRole('combobox', { name: '보고 양식', exact: true }).selectOption(template.id);
    await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '입력 방식 선택' });
    const start = dialog.getByRole('button', { name: '선택한 업무 시작' });
    await expect(start).toBeDisabled();
    await dialog.getByLabel('보고 기준일 (필수)', { exact: true }).fill('2025-04-01');
    await expect(start).toBeDisabled();
    await dialog.getByLabel('기업 (필수)', { exact: true }).fill(' 삼성전자 ');
    await expect(start).toBeEnabled();
    await expect(dialog.getByLabel('테마', { exact: true })).toHaveValue('');
    await dialog.getByText('보고 기간 및 마감 설정', { exact: true }).click();
    await dialog.getByLabel('보고 시작', { exact: true }).fill('2025-01-01T00:00');
    await dialog.getByLabel('보고 종료', { exact: true }).fill('2025-04-01T08:00');
    await dialog.getByRole('checkbox', { name: '개인 보고서로 완료' }).check();
    await page.screenshot({
      path: testInfo.outputPath('d04-03-company-and-theme.png'),
      fullPage: true,
    });
    const starting = page.waitForResponse(
      (reply) =>
        reply.request().method() === 'POST' &&
        new URL(reply.url()).pathname === '/api/v1/workflows',
    );
    await start.click();
    const started = await starting;
    expect(started.status()).toBe(201);
    expect(started.request().postDataJSON()).toMatchObject({
      template_id: template.id,
      scope_values: { report_date: '2025-04-01', company: '삼성전자' },
      completion_policy: 'private_finalize',
      period_start: '2024-12-31T15:00:00.000Z',
      period_end: '2025-03-31T23:00:00.000Z',
    });
    expect(started.request().postDataJSON().scope_values).not.toHaveProperty('theme');
    const { run, workflow } = ((await started.json()) as { data: StartResult }).data;
    runId = run.id;
    await page
      .getByRole('combobox', { name: '계산 자료 역할', exact: true })
      .selectOption('investment_documents_dataset');
    await page.getByLabel(/직접 자료 입력/).setInputFiles(E2E_REPORT_FLOW_INPUT);
    await page
      .getByRole('group', { name: '자료 기밀 등급', exact: true })
      .getByRole('radio', { name: '일반', exact: true })
      .check();
    await page.getByRole('checkbox', { name: /보고서 생성·검수용 파일 전송 동의/ }).check();
    await page.getByRole('button', { name: '선택 파일 전송 (1)' }).click();
    await expect(page.getByText('파일 전송을 접수했습니다.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: '자료 선택 완료' }).click();
    const id = await until(
      async () =>
        (await actor.call<Workflow>('GET', `/workflows/${workflow.id}`)).latest_report_id ||
        undefined,
      'D04-03 회사 판단값 Worker',
      40_000,
    );
    const result = await actor.call<Report>('GET', `/reports/${id}`);
    const body = result.current_revision?.body;
    expect(body).toMatchObject({
      body_format: 'template_data_v2',
      data: {
        facts: {
          documents: { order: ['DOC_0065', 'DOC_0041', 'DOC_0231'] },
          document_count: { value: 3 },
          judgment_change_count: { value: 2 },
        },
      },
    });
    await page.goto(`/?panel=report&id=${id}`);
    await expect(page.getByText('DOC_0041', { exact: true }).first()).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('d04-03-generated-report.png'),
      fullPage: true,
    });
    await testInfo.attach('d04-03-scope-and-facts', {
      contentType: 'application/json',
      body: JSON.stringify({
        scope: started.request().postDataJSON().scope_values,
        templateId: template.id,
        revisionId: result.current_revision?.id,
        documentIds: ((body as TemplateDataV2).data.facts.documents as { order: string[] }).order,
        judgmentChangeCount: 2,
      }),
    });
  } finally {
    try {
      if (runId) await actor.call('POST', `/runs/${runId}/end`, {});
    } finally {
      await Promise.allSettled([context.close(), actor.dispose()]);
    }
  }
});
