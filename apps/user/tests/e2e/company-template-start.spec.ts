import { expect, type Page, test } from '@playwright/test';
import type { StartInput, Template } from '@/shared/api/generated/types';

const userId = '11111111-1111-4111-8111-111111111111';
const companyId = '22222222-2222-4222-8222-222222222222';
const publicDocxId = '33333333-3333-4333-8333-333333333333';
const publicFlowId = '44444444-4444-4444-8444-444444444444';
const companyFlowId = '55555555-5555-4555-8555-555555555555';
const otherCompanyFlowId = '66666666-6666-4666-8666-666666666666';
const excludedFlowId = '77777777-7777-4777-8777-777777777777';
const personalFlowId = '88888888-8888-4888-8888-888888888888';
const requestId = '99999999-9999-4999-8999-999999999999';

const templates: Template[] = [
  {
    id: publicDocxId,
    template_key: 'public-docx',
    version: 1,
    title: '공용 문서 양식',
    schema: {},
    owner: { kind: 'public' },
  },
  {
    id: publicFlowId,
    template_key: 'public-flow',
    version: 1,
    title: '공용 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    owner: { kind: 'public' },
  },
  {
    id: companyFlowId,
    template_key: 'company-flow',
    version: 1,
    title: '자사 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    owner: { kind: 'company', company_id: companyId },
  },
  {
    id: otherCompanyFlowId,
    template_key: 'other-company-flow',
    version: 1,
    title: '타사 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    owner: { kind: 'company', company_id: 'other-company' },
  },
  {
    id: excludedFlowId,
    template_key: 'excluded-flow',
    version: 1,
    title: '제외 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    catalog_visibility: 'excluded',
    owner: { kind: 'public' },
  },
  {
    id: personalFlowId,
    template_key: 'personal-flow',
    version: 1,
    title: '개인 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    owner: { kind: 'user', user_id: userId },
  },
];

const scopeSchema = {
  type: 'object',
  properties: {
    report_date: { type: 'string', format: 'date', title: '보고 기준일' },
  },
  required: ['report_date'],
  additionalProperties: false,
};

function envelope(data: unknown, status = 200, headers?: Record<string, string>) {
  return {
    status,
    contentType: 'application/json',
    headers,
    body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-18T00:00:00Z' }),
  };
}

async function installApi(page: Page, started: StartInput[]) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const defaults = {
      template_id: publicDocxId,
      recipients: [],
      input_source_ids: [],
      output_source_ids: [],
      input_modes: ['direct'],
    };

    if (path === '/me') {
      await route.fulfill(
        envelope(
          {
            id: userId,
            display_name: 'Q2 검증 사용자',
            email: 'q2-user@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          },
          200,
          { 'x-csrf-token': 'synthetic-csrf' },
        ),
      );
      return;
    }

    if (path === '/dashboard') {
      await route.fulfill(
        envelope({
          active_run: null,
          checklist: [],
          review_pending: [],
          defaults,
          templates,
          company_contexts: [
            {
              company: {
                id: companyId,
                name: 'Q2 합성 회사',
                status: 'active',
                revision: 1,
                authz_revision: 1,
                quota_bytes: 1024,
                retired_at: null,
                purge_due_at: null,
              },
              membership: {
                user_id: userId,
                display_name: 'Q2 검증 사용자',
                active: true,
                is_admin: false,
                revision: 1,
              },
              teams: [],
            },
          ],
        }),
      );
      return;
    }

    if (path === '/templates/mine') {
      await route.fulfill(envelope({ items: [], next_cursor: null }));
      return;
    }

    if (path === '/sources') {
      await route.fulfill(envelope({ items: [], next_cursor: null }));
      return;
    }

    if (path.startsWith('/templates/')) {
      const templateId = path.split('/').at(-1);
      const template = templates.find((item) => item.id === templateId);
      await route.fulfill(
        envelope(template ? { ...template, editor_definition: { scope_schema: scopeSchema } } : {}),
      );
      return;
    }

    if (path === '/workflows' && request.method() === 'POST') {
      started.push(request.postDataJSON() as StartInput);
      await route.fulfill(
        envelope(
          {
            workflow: {
              id: 'workflow-q2',
              owner_id: userId,
              active_run_id: 'run-q2',
              latest_report_id: null,
              created_at: '2026-12-18T00:00:00Z',
            },
            run: {
              id: 'run-q2',
              workflow_id: 'workflow-q2',
              kind: 'initial',
              status: 'collecting',
              input_modes: ['direct'],
              period_start: '2026-12-17T00:00:00Z',
              period_end: '2026-12-18T00:00:00Z',
              deadline_at: null,
              slot_held: true,
              state_version: 1,
              input_selection_closed_at: null,
              selection_finalized_at: null,
              input_ready: false,
            },
          },
          201,
        ),
      );
      return;
    }

    if (path === '/events') {
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body: '' });
      return;
    }

    await route.fulfill(envelope({}));
  });
}

async function startCompanyFlow(page: Page, templateId: string, started: StartInput[]) {
  await installApi(page, started);
  await page.goto('/');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();

  const ownerScope = page.getByRole('combobox', { name: '업무 소유 범위', exact: true });
  await ownerScope.selectOption(companyId);
  const templateSelect = page.getByRole('combobox', { name: '보고 양식', exact: true });
  await expect(templateSelect.locator('option')).toContainText('공용 계산형 양식');
  await expect(templateSelect.locator('option')).toContainText('자사 계산형 양식');
  await expect(templateSelect.locator('option')).not.toContainText('타사 계산형 양식');
  await expect(templateSelect.locator('option')).not.toContainText('제외 계산형 양식');
  await expect(templateSelect.locator('option')).not.toContainText('개인 계산형 양식');
  await templateSelect.selectOption(templateId);
  await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
  await expect(
    page.getByText('계산형 양식은 업무 범위를 확인한 뒤 자료 입력으로 시작합니다.'),
  ).toBeVisible();
  await page.getByLabel('보고 기준일 (필수)').fill('2026-12-18');
  await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
  await expect.poll(() => started.length).toBe(1);
}

test('회사 업무에서 공용 계산형 양식을 선택해 업무를 시작한다', async ({ page }) => {
  const started: StartInput[] = [];
  await startCompanyFlow(page, publicFlowId, started);
  expect(started[0]).toMatchObject({
    template_id: publicFlowId,
    input_modes: ['direct'],
    work_context: { kind: 'company', company_id: companyId, org_id: null },
    scope_values: { report_date: '2026-12-18' },
    completion_policy: 'independent_review',
  });
});

test('선택한 회사의 계산형 양식으로 업무를 시작한다', async ({ page }) => {
  const started: StartInput[] = [];
  await startCompanyFlow(page, companyFlowId, started);
  expect(started[0]).toMatchObject({
    template_id: companyFlowId,
    input_modes: ['direct'],
    work_context: { kind: 'company', company_id: companyId, org_id: null },
    scope_values: { report_date: '2026-12-18' },
    completion_policy: 'independent_review',
  });
});
