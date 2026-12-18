import { expect, type Page, test } from '@playwright/test';
import { contract } from '@/shared/api/generated/contract';
import type {
  DeviceInput,
  Occurrence,
  Schedule,
  ScheduleInput,
  StartInput,
  SyncState,
  Template,
} from '@/shared/api/generated/types';
import { type Schema, validate } from '@/shared/api/schema';

const userId = '11111111-1111-4111-8111-111111111111';
const companyId = '22222222-2222-4222-8222-222222222222';
const otherCompanyId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const publicDocxId = '33333333-3333-4333-8333-333333333333';
const publicFlowId = '44444444-4444-4444-8444-444444444444';
const companyFlowId = '55555555-5555-4555-8555-555555555555';
const otherCompanyFlowId = '66666666-6666-4666-8666-666666666666';
const excludedFlowId = '77777777-7777-4777-8777-777777777777';
const personalFlowId = '88888888-8888-4888-8888-888888888888';
const requestId = '99999999-9999-4999-8999-999999999999';
const scheduleId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const occurrenceId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const workflowId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const runId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

const scopeSchema = {
  type: 'object',
  properties: {
    report_date: { type: 'string', format: 'date', title: '보고 기준일' },
  },
  required: ['report_date'],
  additionalProperties: false,
};

const editorDefinition = {
  definition_digest: 'a'.repeat(64),
  authored_schema: { type: 'object', properties: {} },
  fields: [],
  document_spec: {
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 40,
      header: '',
      footer: '',
      page_numbers: false,
    },
    groups: [{ id: 'summary', title: '요약' }],
    blocks: [
      {
        id: 'intro',
        visibility_group: 'summary',
        required_display: false,
        style: {},
        kind: 'fixed',
        text: '요약',
        level: 'paragraph',
      },
    ],
    default_style: {},
  },
  scope_schema: scopeSchema,
};

const templates: Template[] = [
  {
    id: publicDocxId,
    template_key: 'public-docx',
    version: 1,
    title: '공용 문서 양식',
    schema: {},
    definition_format: 'docx_v1',
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: publicFlowId,
    template_key: 'public-flow',
    version: 1,
    title: '공용 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: companyFlowId,
    template_key: 'company-flow',
    version: 1,
    title: '자사 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    catalog_visibility: 'official',
    owner: { kind: 'company', company_id: companyId },
  },
  {
    id: otherCompanyFlowId,
    template_key: 'other-company-flow',
    version: 1,
    title: '타사 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    catalog_visibility: 'official',
    owner: { kind: 'company', company_id: otherCompanyId },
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
    catalog_visibility: 'official',
    owner: { kind: 'user', user_id: userId },
  },
];

type MockState = {
  started: StartInput[];
  scheduleCreates: ScheduleInput[];
  scheduleUpdates: unknown[];
  schedules: Schedule[];
  occurrences: Occurrence[];
  unhandled: string[];
};

function createMockState(schedules: Schedule[] = [], occurrences: Occurrence[] = []): MockState {
  return {
    started: [],
    scheduleCreates: [],
    scheduleUpdates: [],
    schedules,
    occurrences,
    unhandled: [],
  };
}

function assertContract(schema: Schema, data: unknown, label: string) {
  const errors = validate(schema, data);
  if (errors.length) throw new Error(`${label} fixture violates OpenAPI: ${errors.join('; ')}`);
}

function envelope(data: unknown, status = 200, headers?: Record<string, string>) {
  return {
    status,
    contentType: 'application/json',
    headers,
    body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-18T00:00:00Z' }),
  };
}

function makeUser() {
  return {
    id: userId,
    display_name: 'Q2 검증 사용자',
    email: 'q2-user@example.test',
    timezone: 'Asia/Seoul',
    status: 'active',
    is_org_admin: false,
    state_version: 1,
    admin_org_ids: [],
    is_service_admin: false,
  };
}

function makeDashboard() {
  const dashboard = {
    active_run: null,
    checklist: [],
    review_pending: [],
    defaults: {
      template_id: publicDocxId,
      recipients: [],
      input_source_ids: [],
      output_source_ids: [],
      input_modes: ['direct'],
    },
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
  };
  assertContract(contract.schemas.Dashboard, dashboard, 'Dashboard');
  return dashboard;
}

function makeSettings() {
  const settings = {
    settings_version: 1,
    timezone: 'Asia/Seoul',
    defaults: makeDashboard().defaults,
    alarm_interval_min: 30,
    sound_enabled: true,
    all_alerts_excluded: false,
    deletion_default: 'ask',
    version_display: 'numeric',
    guide_progress: { step: 1, completed: false, skipped: true },
  };
  assertContract(contract.schemas.Settings, settings, 'Settings');
  return settings;
}

function makeRun(scopeValues: StartInput['scope_values'] = { report_date: '2026-12-18' }) {
  const run = {
    id: runId,
    workflow_id: workflowId,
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
    completion_policy: 'independent_review',
    scope_values: scopeValues,
  };
  assertContract(contract.schemas.Run, run, 'Run');
  return run;
}

function makeCompanySchedule(): Schedule {
  return {
    id: scheduleId,
    schedule_version: 1,
    config: {
      frequency: 'weekly',
      timezone: 'Asia/Seoul',
      local_time: '09:00',
      weekday: 0,
      period_rule: {},
      enabled: true,
      defaults: {
        template_id: publicDocxId,
        recipients: [],
        input_source_ids: [],
        output_source_ids: [],
        input_modes: ['direct'],
        work_context: { kind: 'company', company_id: companyId, org_id: null },
      },
    },
    assignee_user_id: userId,
  };
}

function makeOccurrence(): Occurrence {
  return {
    id: occurrenceId,
    schedule_id: scheduleId,
    schedule_version: 1,
    scheduled_at: '2026-12-20T00:00:00Z',
    period_start: '2026-12-19T00:00:00Z',
    period_end: '2026-12-20T00:00:00Z',
    status: 'scheduled',
    workflow_id: null,
    template_action_required: true,
  };
}

async function installApi(page: Page, state: MockState) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = request.method();

    if (path === '/me') {
      const user = makeUser();
      assertContract(contract.schemas.User, user, 'User');
      await route.fulfill(envelope(user, 200, { 'x-csrf-token': 'synthetic-csrf' }));
      return;
    }

    if (path === '/me/nickname' && method === 'GET') {
      const data = { nickname: null };
      assertContract(contract.schemas.Nickname, data, 'Nickname');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/settings' && method === 'GET') {
      await route.fulfill(envelope(makeSettings()));
      return;
    }

    if (path === '/settings/absences' && method === 'GET') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.AbsenceList, data, 'AbsenceList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/sync' && method === 'GET') {
      const data: SyncState = {
        state_version: 1,
        server_time: '2026-12-18T00:00:00Z',
        active_run: null,
        requests: [],
        review_pending: [],
        pending_pc_commands: [],
      };
      assertContract(contract.schemas.SyncState, data, 'SyncState');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/devices/heartbeat' && method === 'POST') {
      const body = request.postDataJSON() as DeviceInput;
      assertContract(contract.schemas.DeviceInput, body, 'DeviceInput');
      const device = { id: body.device_id, last_seen_at: '2026-12-18T00:00:00Z' };
      assertContract(contract.schemas.Device, device, 'Device');
      await route.fulfill(envelope(device));
      return;
    }

    if (/^\/devices\/[^/]+\/commands$/.test(path) && method === 'GET') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.PcCommandList, data, 'PcCommandList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/dashboard') {
      await route.fulfill(envelope(makeDashboard()));
      return;
    }

    if (path === '/templates/mine') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.TemplateList, data, 'TemplateList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/template-registrations' && method === 'GET') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.TemplateRegistrationList, data, 'TemplateRegistrationList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/sources') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.SourceList, data, 'SourceList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path.startsWith('/templates/')) {
      const templateId = path.split('/').at(-1);
      const template = templates.find((item) => item.id === templateId);
      if (!template) {
        state.unhandled.push(`${method} ${path}`);
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ detail: 'Unknown synthetic template' }),
        });
        return;
      }
      const detail = { ...template, editor_definition: editorDefinition };
      assertContract(contract.schemas.Template, detail, 'Template');
      await route.fulfill(envelope(detail));
      return;
    }

    if (path === '/workflows' && method === 'POST') {
      const body = request.postDataJSON() as StartInput;
      assertContract(contract.schemas.StartInput, body, 'StartInput');
      state.started.push(body);
      const result = {
        workflow: {
          id: workflowId,
          owner_id: userId,
          active_run_id: runId,
          latest_report_id: null,
          created_at: '2026-12-18T00:00:00Z',
        },
        run: makeRun(body.scope_values),
      };
      assertContract(contract.schemas.StartResult, result, 'StartResult');
      await route.fulfill(envelope(result, 201));
      return;
    }

    if (path === `/runs/${runId}` && method === 'GET') {
      await route.fulfill(envelope(makeRun()));
      return;
    }

    if (path === `/workflows/${workflowId}` && method === 'GET') {
      const data = {
        id: workflowId,
        owner_id: userId,
        active_run_id: runId,
        latest_report_id: null,
        created_at: '2026-12-18T00:00:00Z',
      };
      assertContract(contract.schemas.Workflow, data, 'Workflow');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === `/runs/${runId}/inputs` && method === 'GET') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.InputList, data, 'InputList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === `/runs/${runId}/jobs` && method === 'GET') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.JobList, data, 'JobList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/schedules' && method === 'GET') {
      const data = { items: state.schedules, next_cursor: null };
      assertContract(contract.schemas.ScheduleList, data, 'ScheduleList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/schedules' && method === 'POST') {
      const body = request.postDataJSON() as ScheduleInput;
      assertContract(contract.schemas.ScheduleInput, body, 'ScheduleInput');
      state.scheduleCreates.push(body);
      const created: Schedule = {
        id: scheduleId,
        schedule_version: 1,
        config: body,
        assignee_user_id: userId,
      };
      assertContract(contract.schemas.Schedule, created, 'Schedule');
      state.schedules.push(created);
      await route.fulfill(envelope(created, 201));
      return;
    }

    if (path === `/schedules/${scheduleId}/occurrences` && method === 'GET') {
      const data = { items: state.occurrences, next_cursor: null };
      assertContract(contract.schemas.OccurrenceList, data, 'OccurrenceList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === `/schedules/${scheduleId}` && method === 'PATCH') {
      state.scheduleUpdates.push(request.postDataJSON());
      await route.fulfill(envelope(makeCompanySchedule()));
      return;
    }

    if (path === '/events') {
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body: '' });
      return;
    }

    state.unhandled.push(`${method} ${path}`);
    await route.fulfill({
      status: 501,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Unhandled synthetic API request' }),
    });
  });
}

async function companyTemplateOptions(_page: Page, selector: import('@playwright/test').Locator) {
  await expect(selector.locator('option').filter({ hasText: '공용 계산형 양식' })).toHaveCount(1);
  await expect(selector.locator('option').filter({ hasText: '자사 계산형 양식' })).toHaveCount(1);
  await expect(selector.locator('option').filter({ hasText: '타사 계산형 양식' })).toHaveCount(0);
  await expect(selector.locator('option').filter({ hasText: '제외 계산형 양식' })).toHaveCount(0);
  await expect(selector.locator('option').filter({ hasText: '개인 계산형 양식' })).toHaveCount(0);
}

async function startCompanyFlow(page: Page, templateId: string) {
  const state = createMockState();
  await installApi(page, state);
  await page.goto('/');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();

  const ownerScope = page.getByRole('combobox', { name: '업무 소유 범위', exact: true });
  await ownerScope.selectOption(companyId);
  const templateSelect = page.getByRole('combobox', { name: '보고 양식', exact: true });
  await companyTemplateOptions(page, templateSelect);
  await expect(
    templateSelect.locator('option').filter({ hasText: '공용 계산형 양식' }),
  ).toBeEnabled();
  await expect(
    templateSelect.locator('option').filter({ hasText: '자사 계산형 양식' }),
  ).toBeEnabled();
  await templateSelect.selectOption(templateId);
  await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
  await expect(
    page.getByText('계산형 양식은 업무 범위를 확인한 뒤 자료 입력으로 시작합니다.'),
  ).toBeVisible();
  await page.getByLabel('보고 기준일 (필수)').fill('2026-12-18');
  await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
  await expect.poll(() => state.started.length).toBe(1);
  expect(state.unhandled).toEqual([]);
  return state;
}

async function openCompanyScheduleRegistration(page: Page, state: MockState) {
  await installApi(page, state);
  await page.goto('/mypage?section=report');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();
  await page.getByText('회사 일정 등록', { exact: true }).click();
  await page.getByLabel('일정 소유 회사').selectOption(companyId);
  const templateSelect = page.getByLabel('일정 공용 양식');
  await companyTemplateOptions(page, templateSelect);
  await expect(templateSelect.locator(`option[value="${publicDocxId}"]`)).toBeEnabled();
  await expect(templateSelect.locator(`option[value="${publicFlowId}"]`)).toBeDisabled();
  await expect(templateSelect.locator(`option[value="${companyFlowId}"]`)).toBeDisabled();
  const supportNote = page.getByText(
    '공용 DOCX만 회사 정기 일정으로 등록할 수 있습니다. 회사 flow_v2 계산형 예약은 서버가 아직 지원하지 않아 선택과 저장을 차단합니다.',
    { exact: true },
  );
  await expect(supportNote).toBeVisible();
  await expect(templateSelect).toHaveAttribute(
    'aria-describedby',
    'company-schedule-template-support-note',
  );
  return templateSelect;
}

test('회사 업무에서 공용 계산형 양식으로 시작한다', async ({ page }) => {
  const state = await startCompanyFlow(page, publicFlowId);
  expect(state.started[0]).toMatchObject({
    template_id: publicFlowId,
    input_modes: ['direct'],
    source_ids: [],
    work_context: { kind: 'company', company_id: companyId, org_id: null },
    scope_values: { report_date: '2026-12-18' },
    completion_policy: 'independent_review',
  });
});

test('회사 업무에서 자사 계산형 양식으로 시작한다', async ({ page }) => {
  const state = await startCompanyFlow(page, companyFlowId);
  expect(state.started[0]).toMatchObject({
    template_id: companyFlowId,
    input_modes: ['direct'],
    source_ids: [],
    work_context: { kind: 'company', company_id: companyId, org_id: null },
    scope_values: { report_date: '2026-12-18' },
    completion_policy: 'independent_review',
  });
});

test('회사 예약 등록은 계산형을 비활성화하고 공용 DOCX 등록을 유지한다', async ({ page }) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.evaluate((select, templateId) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    setValue?.call(select, templateId);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, publicFlowId);
  await expect(templateSelect).toHaveValue(publicFlowId);
  await templateSelect.locator('xpath=ancestor::form').evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(state.scheduleCreates).toHaveLength(0);

  await templateSelect.selectOption(publicDocxId);
  await page.getByRole('button', { name: '회사 정기 일정 저장' }).click();
  await expect.poll(() => state.scheduleCreates.length).toBe(1);
  expect(state.scheduleCreates[0].defaults.template_id).toBe(publicDocxId);
  expect(state.unhandled).toEqual([]);
});

test('회사 예약 수정은 계산형을 비활성화하고 저장 요청을 보내지 않는다', async ({ page }) => {
  const state = createMockState([makeCompanySchedule()], [makeOccurrence()]);
  await installApi(page, state);
  await page.goto('/mypage?section=report');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();
  await page.getByRole('button', { name: '회사 일정 회차' }).click();
  await page.getByRole('button', { name: '양식 다시 선택' }).click();

  const selection = page.getByRole('region', { name: '예약 양식 다시 선택' });
  const templateSelect = selection.getByLabel('사용할 양식');
  await companyTemplateOptions(page, templateSelect);
  await expect(templateSelect.locator(`option[value="${publicDocxId}"]`)).toBeEnabled();
  await expect(templateSelect.locator(`option[value="${publicFlowId}"]`)).toBeDisabled();
  await expect(templateSelect.locator(`option[value="${companyFlowId}"]`)).toBeDisabled();
  const supportNote = page.getByText(
    '회사 flow_v2 계산형 예약은 서버가 아직 지원하지 않아 선택과 저장을 차단합니다. 공용 DOCX를 선택할 수 있습니다.',
    { exact: true },
  );
  await expect(supportNote).toBeVisible();
  await expect(templateSelect).toHaveAttribute(
    'aria-describedby',
    'schedule-template-support-note',
  );
  await selection.getByLabel('예정·대기 중인 모든 회차에도 적용').check();
  const changeButton = selection.getByRole('button', { name: '양식 변경' });
  await expect(changeButton).toBeDisabled();
  await templateSelect.evaluate((select, templateId) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    setValue?.call(select, templateId);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, publicFlowId);
  await expect(templateSelect).toHaveValue(publicFlowId);
  await changeButton.evaluate((button) => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  expect(state.scheduleUpdates).toHaveLength(0);
  expect(state.unhandled).toEqual([]);
});

test('회사 예약 회차는 현재 일정이 아닌 서버 회차 버전과 상태를 표시한다', async ({ page }) => {
  const schedule = { ...makeCompanySchedule(), schedule_version: 9 };
  const occurrence = {
    ...makeOccurrence(),
    schedule_version: 4,
    status: 'queued' as const,
    template_action_required: false,
  };
  const state = createMockState([schedule], [occurrence]);
  await installApi(page, state);
  await page.goto('/mypage?section=report');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();

  await page.getByRole('button', { name: '회사 일정 회차' }).click();

  const occurrenceStatus = page.getByRole('region', { name: '예약 회차 상태' });
  await expect(occurrenceStatus).toBeVisible();
  await expect(occurrenceStatus).toContainText('대기 중');
  await expect(occurrenceStatus).toContainText('v4');
  await expect(occurrenceStatus).toContainText('2026-12-19T00:00:00Z – 2026-12-20T00:00:00Z');
  await expect(occurrenceStatus).not.toContainText('v9');
  await expect(occurrenceStatus).not.toContainText('계산 역할');
  expect(state.unhandled).toEqual([]);
});
