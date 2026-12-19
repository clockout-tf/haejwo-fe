import { expect, test } from '@playwright/test';
import { contract } from '@/shared/api/generated/contract';
import type {
  InputItem,
  InputRole,
  InputRoleSelection,
  SelectionClosed,
  Source,
  StartInput,
  Template,
} from '@/shared/api/generated/types';
import { type Schema, validate } from '@/shared/api/schema';

const userId = '11111111-1111-4111-8111-111111111111';
const templateId = '22222222-2222-4222-8222-222222222222';
const sourceId = '33333333-3333-4333-8333-333333333333';
const requestId = '44444444-4444-4444-8444-444444444444';
const firstInputId = '77777777-7777-4777-8777-777777777777';
const secondInputId = '99999999-9999-4999-8999-999999999999';
const notesInputId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const roles: InputRole[] = [
  {
    id: 'ledger',
    display_name: '원장 자료',
    guidance: '원장 CSV가 있는 폴더를 선택하세요.',
    formats: ['csv'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: true,
  },
  {
    id: 'notes',
    display_name: '참고 자료',
    formats: ['text_document'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: false,
  },
];

const template: Template = {
  id: templateId,
  template_key: 'q5-role-map',
  version: 1,
  title: '역할 연결 양식',
  schema: {},
  input_roles: roles,
  definition_format: 'docx_v1',
  catalog_visibility: 'official',
  owner: { kind: 'public' },
};

const source: Source = {
  id: sourceId,
  kind: 'drive',
  purpose: 'input',
  locator: '재무/원장',
  status: 'active',
  classification_defaults: [],
};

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

test('자동 수집 시작은 역할별 폴더와 제목 매핑을 계약된 요청으로 전송한다', async ({ page }) => {
  const started: StartInput[] = [];
  const roleSelections: InputRoleSelection[] = [];
  const selectionClosures: SelectionClosed[] = [];
  const unhandled: string[] = [];
  const requests: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (message) => pageErrors.push(`${message.type()}: ${message.text()}`));
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => {
    const url = new URL(request.url());
    requests.push(`${request.method()} ${url.pathname}`);
  });
  const inputRoleIds: Record<string, string | null> = {
    [firstInputId]: null,
    [secondInputId]: null,
    [notesInputId]: null,
  };
  let inputSelectionClosed = false;
  let stateVersion = 1;
  const dashboard = {
    active_run: null,
    checklist: [],
    review_pending: [],
    defaults: {
      template_id: templateId,
      recipients: [],
      input_source_ids: [],
      output_source_ids: [],
      input_modes: ['direct'],
    },
    templates: [template],
    company_contexts: [],
  };
  const settings = {
    settings_version: 1,
    timezone: 'Asia/Seoul',
    defaults: dashboard.defaults,
    alarm_interval_min: 30,
    sound_enabled: true,
    all_alerts_excluded: false,
    deletion_default: 'ask',
    version_display: 'numeric',
    guide_progress: { step: 1, completed: false, skipped: true },
  };

  assertContract(contract.schemas.Dashboard, dashboard, 'Dashboard');
  assertContract(contract.schemas.Settings, settings, 'Settings');

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = request.method();

    if (path === '/me') {
      await route.fulfill(
        envelope(
          {
            id: userId,
            display_name: 'Q5 검증 사용자',
            email: 'q5@example.test',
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
    if (path === '/me/nickname' && method === 'GET') {
      await route.fulfill(envelope({ nickname: null }));
      return;
    }
    if (path === '/settings' && method === 'GET') {
      await route.fulfill(envelope(settings));
      return;
    }
    if (path === '/settings/absences') {
      await route.fulfill(envelope({ items: [], next_cursor: null }));
      return;
    }
    if (path === '/sync') {
      await route.fulfill(
        envelope({
          state_version: 1,
          server_time: '2026-12-18T00:00:00Z',
          active_run: null,
          requests: [],
          review_pending: [],
          pending_pc_commands: [],
        }),
      );
      return;
    }
    if (path === '/devices/heartbeat' && method === 'POST') {
      const body = request.postDataJSON() as { device_id: string };
      await route.fulfill(envelope({ id: body.device_id, last_seen_at: '2026-12-18T00:00:00Z' }));
      return;
    }
    if (/^\/devices\/[^/]+\/commands$/.test(path) && method === 'GET') {
      await route.fulfill(envelope({ items: [], next_cursor: null }));
      return;
    }
    if (path === '/dashboard') {
      await route.fulfill(envelope(dashboard));
      return;
    }
    if (path === '/templates/mine' || path === '/template-registrations') {
      await route.fulfill(envelope({ items: [], next_cursor: null }));
      return;
    }
    if (path === '/sources') {
      await route.fulfill(envelope({ items: [source], next_cursor: null }));
      return;
    }
    if (path === '/workflows' && method === 'POST') {
      const body = request.postDataJSON() as StartInput;
      assertContract(contract.schemas.StartInput, body, 'StartInput');
      started.push(body);
      await route.fulfill(
        envelope(
          {
            workflow: {
              id: '55555555-5555-4555-8555-555555555555',
              owner_id: userId,
              active_run_id: '66666666-6666-4666-8666-666666666666',
              latest_report_id: null,
              created_at: '2026-12-18T00:00:00Z',
            },
            run: {
              id: '66666666-6666-4666-8666-666666666666',
              workflow_id: '55555555-5555-4555-8555-555555555555',
              kind: 'initial',
              status: 'collecting',
              input_modes: body.input_modes,
              period_start: '2026-12-17T00:00:00Z',
              period_end: '2026-12-18T00:00:00Z',
              deadline_at: null,
              slot_held: true,
              state_version: stateVersion,
              input_selection_closed_at: null,
              selection_finalized_at: null,
              input_ready: false,
              completion_policy: 'independent_review',
              calculation_input_roles: roles,
            },
          },
          201,
        ),
      );
      return;
    }
    if (path === '/runs/66666666-6666-4666-8666-666666666666' && method === 'GET') {
      const data = {
        id: '66666666-6666-4666-8666-666666666666',
        workflow_id: '55555555-5555-4555-8555-555555555555',
        kind: 'initial',
        status: 'collecting',
        input_modes: ['direct', 'automatic'],
        period_start: '2026-12-17T00:00:00Z',
        period_end: '2026-12-18T00:00:00Z',
        deadline_at: null,
        slot_held: true,
        state_version: stateVersion,
        input_selection_closed_at: inputSelectionClosed ? '2026-12-18T00:00:00Z' : null,
        selection_finalized_at: inputSelectionClosed ? '2026-12-18T00:00:00Z' : null,
        input_ready: inputSelectionClosed && Object.values(inputRoleIds).includes('ledger'),
        ...(inputSelectionClosed && !Object.values(inputRoleIds).includes('ledger')
          ? { status: 'blocked' as const, blocked_stage: 'input_collection' }
          : {}),
        calculation_input_roles: roles,
      };
      assertContract(contract.schemas.Run, data, 'Run');
      await route.fulfill(envelope(data));
      return;
    }
    if (path === '/workflows/55555555-5555-4555-8555-555555555555' && method === 'GET') {
      const data = {
        id: '55555555-5555-4555-8555-555555555555',
        owner_id: userId,
        active_run_id: '66666666-6666-4666-8666-666666666666',
        latest_report_id: null,
        created_at: '2026-12-18T00:00:00Z',
      };
      assertContract(contract.schemas.Workflow, data, 'Workflow');
      await route.fulfill(envelope(data));
      return;
    }
    if (path === '/runs/66666666-6666-4666-8666-666666666666/inputs' && method === 'GET') {
      const data = {
        items: [firstInputId, secondInputId, notesInputId].map((id) =>
          makeInput(id, inputRoleIds[id]),
        ),
        next_cursor: null,
      };
      assertContract(contract.schemas.InputList, data, 'InputList');
      await route.fulfill(envelope(data));
      return;
    }
    if (
      path === '/runs/66666666-6666-4666-8666-666666666666/inputs/role-selection' &&
      method === 'PATCH'
    ) {
      const body = request.postDataJSON() as InputRoleSelection;
      assertContract(contract.schemas.InputRoleSelection, body, 'InputRoleSelection');
      roleSelections.push(body);
      const previousInputIds = Object.entries(inputRoleIds)
        .filter(([, roleId]) => roleId === body.role_id)
        .map(([id]) => id);
      const changed =
        previousInputIds.length !== body.input_ids.length ||
        previousInputIds.some((id, index) => body.input_ids[index] !== id);
      for (const id of previousInputIds) {
        if (!body.input_ids.includes(id)) inputRoleIds[id] = null;
      }
      for (const id of body.input_ids) inputRoleIds[id] = body.role_id;
      if (changed) stateVersion += 1;
      const changedInputIds = new Set([...previousInputIds, ...body.input_ids]);
      const result = {
        role_id: body.role_id,
        selected_input_ids: body.input_ids,
        changed_inputs: changed
          ? [...changedInputIds].map((id) => makeInput(id, inputRoleIds[id]))
          : [],
      };
      assertContract(contract.schemas.InputRoleSelectionResult, result, 'InputRoleSelectionResult');
      await route.fulfill(envelope(result));
      return;
    }
    if (
      path === '/runs/66666666-6666-4666-8666-666666666666/input-selection/complete' &&
      method === 'POST'
    ) {
      const body = request.postDataJSON() as SelectionClosed;
      assertContract(contract.schemas.SelectionClosed, body, 'SelectionClosed');
      selectionClosures.push(body);
      inputSelectionClosed = true;
      const data = {
        id: '66666666-6666-4666-8666-666666666666',
        workflow_id: '55555555-5555-4555-8555-555555555555',
        kind: 'initial',
        status: 'blocked',
        blocked_stage: 'input_collection',
        input_modes: body.input_modes,
        period_start: '2026-12-17T00:00:00Z',
        period_end: '2026-12-18T00:00:00Z',
        deadline_at: null,
        slot_held: true,
        state_version: stateVersion,
        input_selection_closed_at: '2026-12-18T00:00:00Z',
        selection_finalized_at: '2026-12-18T00:00:00Z',
        input_ready: false,
        calculation_input_roles: roles,
      };
      assertContract(contract.schemas.Run, data, 'completed Run');
      await route.fulfill(envelope(data));
      return;
    }
    if (path === '/runs/66666666-6666-4666-8666-666666666666/jobs' && method === 'GET') {
      const data = { items: [], next_cursor: null };
      assertContract(contract.schemas.JobList, data, 'JobList');
      await route.fulfill(envelope(data));
      return;
    }
    if (path === '/events') {
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body: '' });
      return;
    }

    unhandled.push(`${method} ${path}`);
    await route.fulfill({
      status: 501,
      contentType: 'application/json',
      body: '{"detail":"unhandled"}',
    });
  });

  await page.goto('/');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();
  const startInputButton = page.getByRole('button', { name: '자료로 시작', exact: true });
  try {
    await expect(startInputButton).toBeVisible({ timeout: 10_000 });
  } catch {
    throw new Error(
      `업무 시작 버튼이 표시되지 않았습니다. 화면=${((await page.locator('body').textContent()) ?? '').slice(0, 200)} 요청=${requests.join(', ')} 브라우저오류=${pageErrors.join(' | ')}`,
    );
  }
  await startInputButton.click();
  await page.getByRole('checkbox', { name: /자동 수집/ }).check();
  await page.getByRole('checkbox', { name: /Google Drive/ }).check();
  await page.getByLabel('원장 자료 수집 폴더').selectOption(sourceId);
  await page.getByLabel('원장 자료 제목 조건').fill('2026 ledger');
  await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();

  await expect.poll(() => started).toHaveLength(1);
  expect(started[0]).toMatchObject({
    input_modes: ['direct', 'automatic'],
    source_ids: [sourceId],
    role_mappings: [{ role_id: 'ledger', source_ids: [sourceId], title_query: '2026 ledger' }],
  });
  const ledgerSelection = page.getByRole('combobox', { name: '원장 자료' });
  const notesSelection = page.getByRole('combobox', { name: '참고 자료' });
  await ledgerSelection.selectOption(firstInputId);
  await expect.poll(() => roleSelections).toHaveLength(1);
  await expect(ledgerSelection).toHaveValue(firstInputId);
  expect(roleSelections[0]).toEqual({
    role_id: 'ledger',
    input_ids: [firstInputId],
    expected_state_version: 1,
  });
  await ledgerSelection.selectOption(secondInputId);
  await expect.poll(() => roleSelections).toHaveLength(2);
  await expect(ledgerSelection).toHaveValue(secondInputId);
  expect(roleSelections[1]).toEqual({
    role_id: 'ledger',
    input_ids: [secondInputId],
    expected_state_version: 2,
  });
  await expect(notesSelection.locator(`option[value="${secondInputId}"]`)).toBeDisabled();
  await notesSelection.selectOption(notesInputId);
  await expect.poll(() => roleSelections).toHaveLength(3);
  await expect(notesSelection).toHaveValue(notesInputId);
  expect(roleSelections[2]).toEqual({
    role_id: 'notes',
    input_ids: [notesInputId],
    expected_state_version: 3,
  });
  const clearLedgerRole = page.getByRole('button', { name: '이 역할의 입력 연결 해제' }).first();
  await clearLedgerRole.click();
  await expect.poll(() => roleSelections).toHaveLength(4);
  await expect(ledgerSelection).toHaveValue('');
  expect(roleSelections[3]).toEqual({
    role_id: 'ledger',
    input_ids: [],
    expected_state_version: 4,
  });
  const closeSelectionButton = page.getByRole('button', { name: '자료 선택 완료', exact: true });
  await expect(closeSelectionButton).toBeEnabled();
  await expect(page.getByText('아직 선택하지 않은 필수 자료 역할 ledger')).toBeVisible();
  await closeSelectionButton.click();
  await expect.poll(() => selectionClosures).toHaveLength(1);
  expect(selectionClosures[0]).toEqual({ input_modes: ['direct', 'automatic'] });
  await expect(
    page.getByText('서버가 입력 준비 상태를 차단했습니다. 필수 역할과 입력 상태를 확인하세요.'),
  ).toBeVisible();
  await expect(page.locator('.run-summary')).toContainText('자료 선택 완료');
  await expect(page.locator('.run-summary')).toContainText('목록 확정 · 자료 준비 미완료');
  expect(unhandled).toEqual([]);
});

function makeInput(inputId: string, roleId: string | null): InputItem {
  return {
    id: inputId,
    run_id: '66666666-6666-4666-8666-666666666666',
    source_kind: 'direct',
    status: 'valid',
    classification: {
      current_classification: 'L1',
      effective_classification: 'L1',
      confirmation_state: 'confirmed',
      owner_only_read: false,
      sole_viewer_user_id: null,
      policy_version: 1,
    },
    document_version_id:
      inputId === firstInputId
        ? '88888888-8888-4888-8888-888888888888'
        : 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    company_document_version_id: null,
    transcript_id: null,
    error_code: null,
    source_id: null,
    external_id: null,
    upload_id: null,
    recording_id: null,
    client_filename:
      inputId === firstInputId
        ? 'ledger-2026.csv'
        : inputId === secondInputId
          ? 'ledger-2025.csv'
          : 'notes.txt',
    excluded_at: null,
    excluded_by: null,
    error: null,
    ...(roleId ? { role_id: roleId } : {}),
  };
}
