import { expect, type Page, test } from '@playwright/test';
import { contract } from '@/shared/api/generated/contract';
import type {
  DeviceInput,
  Occurrence,
  Schedule,
  ScheduleInput,
  SchedulePatch,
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
const domainFlowId = '99999999-9999-4999-8999-999999999991';
const missingModeFlowId = '99999999-9999-4999-8999-999999999992';
const legacyTemplateId = '99999999-9999-4999-8999-999999999993';
const constrainedFlowId = '99999999-9999-4999-8999-999999999994';
const oversizedScopeFlowId = '99999999-9999-4999-8999-999999999995';
const manyOptionalScopeFlowId = '99999999-9999-4999-8999-999999999996';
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
} satisfies NonNullable<Template['editor_definition']>;

const constrainedEditorDefinition = {
  ...editorDefinition,
  scope_schema: {
    type: 'object',
    properties: {
      report_date: {
        type: 'string',
        format: 'date',
        pattern: '^2026-',
        minLength: 10,
        maxLength: 10,
        title: '보고 기준일',
      },
      fiscal_year: { type: 'integer', minimum: 2020, maximum: 2030, title: '회계연도' },
      period: { type: 'string', enum: ['quarter', 'annual'], title: '보고 주기' },
    },
    required: ['report_date', 'fiscal_year', 'period'],
    additionalProperties: false,
  },
} satisfies NonNullable<Template['editor_definition']>;

const oversizedScopeEditorDefinition = {
  ...editorDefinition,
  scope_schema: {
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length: 33 }, (_, index) => [`scope_${index}`, { type: 'string' }]),
    ),
    required: Array.from({ length: 33 }, (_, index) => `scope_${index}`),
  },
} satisfies NonNullable<Template['editor_definition']>;

const manyOptionalScopeEditorDefinition = {
  ...editorDefinition,
  scope_schema: {
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length: 33 }, (_, index) => [`scope_${index}`, { type: 'string' }]),
    ),
  },
} satisfies NonNullable<Template['editor_definition']>;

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
    calculation_mode: 'none',
    editor_definition: editorDefinition,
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
    calculation_mode: 'declarative',
    editor_definition: editorDefinition,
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
    calculation_mode: 'domain',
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
    calculation_mode: 'domain',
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
  {
    id: domainFlowId,
    template_key: 'public-domain-flow',
    version: 1,
    title: '공용 domain 양식',
    schema: {},
    definition_format: 'flow_v2',
    calculation_mode: 'domain',
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: missingModeFlowId,
    template_key: 'public-missing-mode-flow',
    version: 1,
    title: '공용 모드 미확인 양식',
    schema: {},
    definition_format: 'flow_v2',
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: legacyTemplateId,
    template_key: 'public-legacy',
    version: 1,
    title: '공용 구형 양식',
    schema: {},
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: constrainedFlowId,
    template_key: 'public-constrained-flow',
    version: 1,
    title: '범위 제한 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    calculation_mode: 'none',
    editor_definition: constrainedEditorDefinition,
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: oversizedScopeFlowId,
    template_key: 'public-oversized-scope-flow',
    version: 1,
    title: '속성 초과 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    calculation_mode: 'none',
    editor_definition: oversizedScopeEditorDefinition,
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
  {
    id: manyOptionalScopeFlowId,
    template_key: 'public-many-optional-scope-flow',
    version: 1,
    title: '선택 범위 항목이 많은 계산형 양식',
    schema: {},
    definition_format: 'flow_v2',
    calculation_mode: 'none',
    editor_definition: manyOptionalScopeEditorDefinition,
    catalog_visibility: 'official',
    owner: { kind: 'public' },
  },
];

type MockState = {
  started: StartInput[];
  scheduleCreates: ScheduleInput[];
  scheduleCreateIdempotencyKeys: string[];
  scheduleCreateAmbiguousFailuresRemaining: number;
  scheduleUpdates: SchedulePatch[];
  scheduleUpdateIdempotencyKeys: string[];
  scheduleUpdateResults: Map<string, Schedule>;
  scheduleUpdateApplications: number;
  scheduleUpdateApplyAndLoseResponse: boolean;
  scheduleUpdateAmbiguousFailuresRemaining: number;
  scheduleUpdateConflictOnce: boolean;
  scheduleListReads: number;
  schedules: Schedule[];
  occurrences: Occurrence[];
  unhandled: string[];
};

function createMockState(schedules: Schedule[] = [], occurrences: Occurrence[] = []): MockState {
  return {
    started: [],
    scheduleCreates: [],
    scheduleCreateIdempotencyKeys: [],
    scheduleCreateAmbiguousFailuresRemaining: 0,
    scheduleUpdates: [],
    scheduleUpdateIdempotencyKeys: [],
    scheduleUpdateResults: new Map(),
    scheduleUpdateApplications: 0,
    scheduleUpdateApplyAndLoseResponse: false,
    scheduleUpdateAmbiguousFailuresRemaining: 0,
    scheduleUpdateConflictOnce: false,
    scheduleListReads: 0,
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

function errorResponse(code: string, message: string, status: number) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({
      error: {
        code,
        message,
        request_id: requestId,
        retryable: false,
        origin: 'backend',
        resolution_owner: 'user',
        stage: 'scheduling',
        external_result: 'not_applicable',
      },
    }),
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
      state.scheduleListReads += 1;
      const data = { items: state.schedules, next_cursor: null };
      assertContract(contract.schemas.ScheduleList, data, 'ScheduleList');
      await route.fulfill(envelope(data));
      return;
    }

    if (path === '/schedules' && method === 'POST') {
      const body = request.postDataJSON() as ScheduleInput;
      assertContract(contract.schemas.ScheduleInput, body, 'ScheduleInput');
      state.scheduleCreates.push(body);
      state.scheduleCreateIdempotencyKeys.push(request.headers()['idempotency-key'] ?? '');
      if (state.scheduleCreateAmbiguousFailuresRemaining > 0) {
        state.scheduleCreateAmbiguousFailuresRemaining -= 1;
        await route.abort('failed');
        return;
      }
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
      const body = request.postDataJSON() as SchedulePatch;
      const key = request.headers()['idempotency-key'] ?? '';
      assertContract(contract.schemas.SchedulePatch, body, 'SchedulePatch');
      state.scheduleUpdates.push(body);
      state.scheduleUpdateIdempotencyKeys.push(key);
      const priorResult = state.scheduleUpdateResults.get(key);
      if (priorResult) {
        await route.fulfill(envelope(priorResult));
        return;
      }
      if (state.scheduleUpdateConflictOnce) {
        state.scheduleUpdateConflictOnce = false;
        const conflictIndex = state.schedules.findIndex((item) => item.id === scheduleId);
        const conflictedSchedule = state.schedules[conflictIndex];
        if (conflictedSchedule) {
          state.schedules[conflictIndex] = {
            ...conflictedSchedule,
            schedule_version: conflictedSchedule.schedule_version + 1,
          };
        }
        await route.fulfill(
          errorResponse('SCHEDULE_VERSION_CONFLICT', '최신 일정과 변경 범위를 확인합니다.', 409),
        );
        return;
      }
      const scheduleIndex = state.schedules.findIndex((item) => item.id === scheduleId);
      const current = state.schedules[scheduleIndex];
      if (!current || body.expected_schedule_version !== current.schedule_version) {
        await route.fulfill(
          errorResponse('SCHEDULE_VERSION_CONFLICT', '최신 일정과 변경 범위를 확인합니다.', 409),
        );
        return;
      }
      const updated: Schedule = {
        ...current,
        schedule_version: current.schedule_version + 1,
        config: body.config,
      };
      assertContract(contract.schemas.Schedule, updated, 'Schedule');
      state.schedules[scheduleIndex] = updated;
      state.scheduleUpdateApplications += 1;
      state.scheduleUpdateResults.set(key, updated);
      if (state.scheduleUpdateApplyAndLoseResponse) {
        state.scheduleUpdateApplyAndLoseResponse = false;
        await route.abort('failed');
        return;
      }
      if (state.scheduleUpdateAmbiguousFailuresRemaining > 0) {
        state.scheduleUpdateAmbiguousFailuresRemaining -= 1;
        await route.abort('failed');
        return;
      }
      await route.fulfill(envelope(updated));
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
  await expect(selector.locator(`option[value="${domainFlowId}"]`)).toHaveCount(1);
  await expect(selector.locator(`option[value="${missingModeFlowId}"]`)).toHaveCount(1);
  await expect(selector.locator(`option[value="${legacyTemplateId}"]`)).toHaveCount(1);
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
  await expect(templateSelect.locator(`option[value="${publicFlowId}"]`)).toBeEnabled();
  await expect(templateSelect.locator(`option[value="${companyFlowId}"]`)).toBeEnabled();
  await expect(templateSelect.locator(`option[value="${domainFlowId}"]`)).toBeDisabled();
  await expect(templateSelect.locator(`option[value="${missingModeFlowId}"]`)).toBeDisabled();
  await expect(templateSelect.locator(`option[value="${legacyTemplateId}"]`)).toBeDisabled();
  const supportNote = page.locator('#company-schedule-template-support-note');
  await expect(supportNote).toBeVisible();
  await expect(templateSelect).toHaveAttribute(
    'aria-describedby',
    'company-schedule-template-support-note',
  );
  return templateSelect;
}

async function openCompanyScheduleTemplateChange(page: Page, state: MockState) {
  await installApi(page, state);
  await page.goto('/mypage?section=report');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();
  await page.getByRole('button', { name: '회사 일정 회차' }).click();
  await page.getByRole('button', { name: '양식 다시 선택' }).click();
  const selection = page.getByRole('region', { name: '예약 양식 다시 선택' });
  await selection.getByLabel('사용할 양식').selectOption(companyFlowId);
  await selection.getByLabel('보고 기준일 (필수)').fill('2026-12-18');
  await selection.getByLabel('앞으로 생성할 회차에만 적용').check();
  return {
    selection,
    changeButton: selection.getByRole('button', { name: '양식 변경' }),
  };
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

test('회사 예약 등록은 none 계산형에 직접 입력 범위를 보내고 DOCX 등록도 유지한다', async ({
  page,
}) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(publicFlowId);
  const reportDate = page.getByLabel('보고 기준일 (필수)');
  await expect(reportDate).toBeVisible();
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });
  await expect(save).toBeDisabled();
  await reportDate.fill('2026-12-18');
  await expect(save).toBeEnabled();
  await save.click();
  await expect.poll(() => state.scheduleCreates.length).toBe(1);
  expect(state.scheduleCreates[0].defaults).toMatchObject({
    template_id: publicFlowId,
    input_modes: ['direct'],
    input_source_ids: [],
    output_source_ids: [],
    role_mappings: [],
    recipients: [],
    work_context: { kind: 'company', company_id: companyId, org_id: null },
    completion_policy: 'independent_review',
    scope_values: { report_date: '2026-12-18' },
  });
  expect(state.scheduleCreateIdempotencyKeys[0]).toMatch(/^[0-9a-f-]{36}$/i);
  expect(state.unhandled).toEqual([]);
});

test('일정 생성 결과가 불명확하면 같은 입력 재시도에 같은 멱등성 키를 쓴다', async ({ page }) => {
  const state = createMockState();
  state.scheduleCreateAmbiguousFailuresRemaining = 1;
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(publicFlowId);
  const reportDate = page.getByLabel('보고 기준일 (필수)');
  await reportDate.fill('2026-12-18');
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });

  await save.click();
  await expect.poll(() => state.scheduleCreates.length).toBe(1);
  await expect(page.locator('.error')).toContainText(
    '결과를 확인하기 전에는 변경 요청을 반복하지 않아야 합니다.',
  );
  await save.click();
  await expect.poll(() => state.scheduleCreates.length).toBe(2);

  expect(state.scheduleCreateIdempotencyKeys[1]).toBe(state.scheduleCreateIdempotencyKeys[0]);
  expect(state.scheduleCreates[1]).toEqual(state.scheduleCreates[0]);
  expect(state.unhandled).toEqual([]);
});

test('일정 생성 입력이 바뀌면 새 멱등성 키로 요청한다', async ({ page }) => {
  const state = createMockState();
  state.scheduleCreateAmbiguousFailuresRemaining = 1;
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(publicFlowId);
  const reportDate = page.getByLabel('보고 기준일 (필수)');
  await reportDate.fill('2026-12-18');
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });

  await save.click();
  await expect.poll(() => state.scheduleCreates.length).toBe(1);
  await expect(page.locator('.error')).toContainText(
    '결과를 확인하기 전에는 변경 요청을 반복하지 않아야 합니다.',
  );
  await reportDate.fill('2026-12-19');
  await save.click();
  await expect.poll(() => state.scheduleCreates.length).toBe(2);

  expect(state.scheduleCreateIdempotencyKeys[1]).not.toBe(state.scheduleCreateIdempotencyKeys[0]);
  expect(state.scheduleCreates[0].defaults.scope_values).toEqual({ report_date: '2026-12-18' });
  expect(state.scheduleCreates[1].defaults.scope_values).toEqual({ report_date: '2026-12-19' });
  expect(state.unhandled).toEqual([]);
});

test('회사 정기 일정은 기존 공용 DOCX 등록을 유지한다', async ({ page }) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(publicDocxId);
  await page.getByRole('button', { name: '회사 정기 일정 저장' }).click();
  await expect.poll(() => state.scheduleCreates.length).toBe(1);
  expect(state.scheduleCreates[0].defaults.template_id).toBe(publicDocxId);
  expect(state.scheduleCreates[0].defaults.scope_values).toBeUndefined();
  expect(state.unhandled).toEqual([]);
});

test('회사 일정 범위 enum과 정수 최소·최대 조건을 적용한다', async ({ page }) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(constrainedFlowId);

  const reportDate = page.getByLabel('보고 기준일 (필수)');
  const fiscalYear = page.getByLabel('회계연도 (필수)');
  const period = page.getByLabel('보고 주기 (필수)');
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });
  await reportDate.fill('2026-12-18');
  await period.selectOption('0');
  await expect(fiscalYear).toHaveAttribute('min', '2020');
  await expect(fiscalYear).toHaveAttribute('max', '2030');
  await expect(fiscalYear).toHaveAttribute('step', '1');
  await expect(period.locator('option')).toHaveCount(3);
  await fiscalYear.fill('2019');
  await expect(save).toBeDisabled();
  await fiscalYear.fill('2025');
  await expect(save).toBeEnabled();
  await save.click();
  await expect.poll(() => state.scheduleCreates.length).toBe(1);
  expect(state.scheduleCreates[0].defaults.scope_values).toEqual({
    report_date: '2026-12-18',
    fiscal_year: 2025,
    period: 'quarter',
  });
  expect(state.unhandled).toEqual([]);
});

test('날짜 입력이 ISO 형식이어도 pattern 조건에 어긋나면 예약 요청을 차단한다', async ({
  page,
}) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(constrainedFlowId);
  await page.getByLabel('보고 기준일 (필수)').fill('2027-12-18');
  await page.getByLabel('회계연도 (필수)').fill('2027');
  await page.getByLabel('보고 주기 (필수)').selectOption('0');

  await expect(
    page.getByText(
      '업무 범위 필수 조건을 충족하지 않거나 입력값이 32개 제한을 초과해 예약을 차단했습니다.',
    ),
  ).toBeVisible();
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });
  await expect(save).toBeDisabled();
  await templateSelect.locator('xpath=ancestor::form').evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(state.scheduleCreates).toHaveLength(0);
  expect(state.unhandled).toEqual([]);
});

test('필수 범위 값이 32개를 넘으면 안내하고 요청을 차단한다', async ({ page }) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(oversizedScopeFlowId);
  await expect(
    page.getByText('업무 범위 조건을 화면에서 검증할 수 없어 예약을 차단했습니다.'),
  ).toBeVisible();
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });
  await expect(save).toBeDisabled();
  await templateSelect.locator('xpath=ancestor::form').evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(state.scheduleCreates).toHaveLength(0);
  expect(state.unhandled).toEqual([]);
});

test('선택 범위 값 33개는 사유를 표시하고 예약 요청을 차단한다', async ({ page }) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  await templateSelect.selectOption(manyOptionalScopeFlowId);
  const save = page.getByRole('button', { name: '회사 정기 일정 저장' });
  await expect(save).toBeEnabled();
  for (let index = 0; index < 33; index += 1) {
    await page.getByLabel(`scope_${index}`, { exact: true }).fill(`value-${index}`);
  }
  await expect(
    page.getByText(
      '업무 범위 필수 조건을 충족하지 않거나 입력값이 32개 제한을 초과해 예약을 차단했습니다.',
    ),
  ).toBeVisible();
  await expect(save).toBeDisabled();
  await templateSelect.locator('xpath=ancestor::form').evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(state.scheduleCreates).toHaveLength(0);
  expect(state.unhandled).toEqual([]);
});

test('회사 예약 등록은 domain·모드 누락·구형 양식을 차단하고 요청을 보내지 않는다', async ({
  page,
}) => {
  const state = createMockState();
  const templateSelect = await openCompanyScheduleRegistration(page, state);
  const unsupportedTemplates = [
    [domainFlowId, 'domain 계산 모드는 회사 정기 일정에서 지원하지 않습니다.'],
    [missingModeFlowId, '서버가 계산 모드를 제공하지 않아 회사 정기 일정 등록을 차단했습니다.'],
    [legacyTemplateId, '서버가 양식 형식을 제공하지 않아 회사 정기 일정 등록을 차단했습니다.'],
  ] as const;
  for (const [unsupportedTemplateId, message] of unsupportedTemplates) {
    await templateSelect.evaluate((select, templateId) => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setValue?.call(select, templateId);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, unsupportedTemplateId);
    await expect(templateSelect).toHaveValue(unsupportedTemplateId);
    await expect(page.locator('p[role="alert"]')).toContainText(message);
    await expect(page.getByRole('button', { name: '회사 정기 일정 저장' })).toBeDisabled();
    await templateSelect.locator('xpath=ancestor::form').evaluate((form) => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  }
  expect(state.scheduleCreates).toHaveLength(0);
  expect(state.unhandled).toEqual([]);
});

test('회사 예약 수정은 declarative 범위와 독립 검토를 저장하고 미지원 모드는 차단한다', async ({
  page,
}) => {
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
  await expect(templateSelect.locator(`option[value="${publicFlowId}"]`)).toBeEnabled();
  await expect(templateSelect.locator(`option[value="${companyFlowId}"]`)).toBeEnabled();
  await expect(templateSelect.locator(`option[value="${domainFlowId}"]`)).toBeDisabled();
  await expect(templateSelect.locator(`option[value="${missingModeFlowId}"]`)).toBeDisabled();
  await expect(templateSelect.locator(`option[value="${legacyTemplateId}"]`)).toBeDisabled();
  const supportNote = selection.getByText(
    '공용 DOCX와 서버가 none 또는 declarative로 표시한 flow_v2 직접 입력 양식만 예약할 수 있습니다. 계산 모드가 없거나 domain인 양식은 선택과 저장을 차단합니다.',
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
  }, domainFlowId);
  await expect(templateSelect).toHaveValue(domainFlowId);
  await changeButton.evaluate((button) => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  expect(state.scheduleUpdates).toHaveLength(0);

  await templateSelect.selectOption(companyFlowId);
  await selection.getByLabel('보고 기준일 (필수)').fill('2026-12-19');
  await expect(changeButton).toBeEnabled();
  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(1);
  expect(state.scheduleUpdates[0]).toMatchObject({
    expected_schedule_version: 1,
    apply_template_to_pending: true,
    config: {
      defaults: {
        template_id: companyFlowId,
        input_modes: ['direct'],
        input_source_ids: [],
        output_source_ids: [],
        role_mappings: [],
        recipients: [],
        work_context: { kind: 'company', company_id: companyId, org_id: null },
        completion_policy: 'independent_review',
        scope_values: { report_date: '2026-12-19' },
      },
    },
  });
  expect(state.scheduleUpdateIdempotencyKeys[0]).toMatch(/^[0-9a-f-]{36}$/i);
  expect(state.unhandled).toEqual([]);
});

test('양식 변경 결과가 불명확하면 같은 입력 재시도에 같은 멱등성 키를 쓴다', async ({ page }) => {
  const state = createMockState([makeCompanySchedule()], [makeOccurrence()]);
  state.scheduleUpdateAmbiguousFailuresRemaining = 1;
  const { selection, changeButton } = await openCompanyScheduleTemplateChange(page, state);

  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(1);
  await expect(selection.locator('.error')).toContainText(
    '결과를 확인하기 전에는 변경 요청을 반복하지 않아야 합니다.',
  );
  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(2);

  expect(state.scheduleUpdateIdempotencyKeys[1]).toBe(state.scheduleUpdateIdempotencyKeys[0]);
  expect(state.scheduleUpdates[1]).toEqual(state.scheduleUpdates[0]);
  expect(state.unhandled).toEqual([]);
});

test('양식 변경 입력이 바뀌면 새 멱등성 키로 요청한다', async ({ page }) => {
  const state = createMockState([makeCompanySchedule()], [makeOccurrence()]);
  state.scheduleUpdateAmbiguousFailuresRemaining = 1;
  const { selection, changeButton } = await openCompanyScheduleTemplateChange(page, state);

  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(1);
  await expect(selection.locator('.error')).toContainText(
    '결과를 확인하기 전에는 변경 요청을 반복하지 않아야 합니다.',
  );
  await selection.getByLabel('보고 기준일 (필수)').fill('2026-12-19');
  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(2);

  expect(state.scheduleUpdateIdempotencyKeys[1]).not.toBe(state.scheduleUpdateIdempotencyKeys[0]);
  expect(state.scheduleUpdates[0]).toMatchObject({
    config: { defaults: { scope_values: { report_date: '2026-12-18' } } },
  });
  expect(state.scheduleUpdates[1]).toMatchObject({
    config: { defaults: { scope_values: { report_date: '2026-12-19' } } },
  });
  expect(state.unhandled).toEqual([]);
});

test('변경은 서버에서 적용됐지만 응답이 유실되면 새 버전을 읽고 같은 키로 결과를 재확인한다', async ({
  page,
}) => {
  const state = createMockState([makeCompanySchedule()], [makeOccurrence()]);
  state.scheduleUpdateApplyAndLoseResponse = true;
  const { selection, changeButton } = await openCompanyScheduleTemplateChange(page, state);
  const initialListReads = state.scheduleListReads;

  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(1);
  await expect(selection.locator('.error')).toContainText(
    '결과를 확인하기 전에는 변경 요청을 반복하지 않아야 합니다.',
  );
  await expect.poll(() => state.scheduleListReads).toBeGreaterThan(initialListReads);
  expect(state.schedules[0].schedule_version).toBe(2);
  expect(state.scheduleUpdateApplications).toBe(1);

  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(2);
  expect(state.scheduleUpdates[1]).toEqual(state.scheduleUpdates[0]);
  expect(state.scheduleUpdateIdempotencyKeys[1]).toBe(state.scheduleUpdateIdempotencyKeys[0]);
  expect(state.scheduleUpdateApplications).toBe(1);
  expect(state.schedules[0].schedule_version).toBe(2);
  expect(state.unhandled).toEqual([]);
});

test('일정 버전 충돌 후 최신 버전으로 명시 재시도하고 자동 재시도는 하지 않는다', async ({
  page,
}) => {
  const state = createMockState([makeCompanySchedule()], [makeOccurrence()]);
  state.scheduleUpdateConflictOnce = true;
  const { selection, changeButton } = await openCompanyScheduleTemplateChange(page, state);
  const initialListReads = state.scheduleListReads;

  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(1);
  await expect(selection.getByRole('alert')).toContainText('최신 일정과 변경 범위를 확인합니다.');
  await expect(selection).toBeVisible();
  await expect(selection.getByRole('status').filter({ hasText: '양식 변경' })).toHaveCount(0);
  await expect.poll(() => state.scheduleListReads).toBeGreaterThan(initialListReads);
  expect(state.schedules[0].schedule_version).toBe(2);
  await page.waitForTimeout(300);
  expect(state.scheduleUpdates).toHaveLength(1);

  await changeButton.click();
  await expect.poll(() => state.scheduleUpdates.length).toBe(2);
  expect(state.scheduleUpdates[0].expected_schedule_version).toBe(1);
  expect(state.scheduleUpdates[1].expected_schedule_version).toBe(2);
  expect(state.scheduleUpdateIdempotencyKeys[1]).not.toBe(state.scheduleUpdateIdempotencyKeys[0]);
  expect(state.scheduleUpdateApplications).toBe(1);
  expect(state.schedules[0].schedule_version).toBe(3);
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
