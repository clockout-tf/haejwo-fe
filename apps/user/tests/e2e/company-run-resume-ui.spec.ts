import { expect, type Page, type Route, test } from '@playwright/test';
import type { Run } from '@/shared/api/generated/types';

const userId = '11111111-1111-4111-8111-111111111111';
const successorId = '22222222-2222-4222-8222-222222222222';
const companyId = '33333333-3333-4333-8333-333333333333';
const runId = '44444444-4444-4444-8444-444444444444';
const workflowId = '55555555-5555-4555-8555-555555555555';
const requestId = '66666666-6666-4666-8666-666666666666';

type ResumeUiOptions = {
  signedInAs?: string;
  companyStatus?: 'active' | 'admin_vacant';
  membershipActive?: boolean;
  runStatus?: 'blocked' | 'waiting_slot' | 'collecting';
  conflictOnResume?: boolean;
  holdDashboardRefresh?: boolean;
};

async function openResumeUi(page: Page, options: ResumeUiOptions = {}) {
  const signedInAs = options.signedInAs ?? successorId;
  let run = makeRun(options.runStatus ?? 'blocked');
  let runReads = 0;
  let dashboardReads = 0;
  let dashboardRefreshHeld = false;
  let releaseDashboardRefresh = () => {};
  const dashboardRefreshGate = new Promise<void>((resolve) => {
    releaseDashboardRefresh = resolve;
  });
  let resumeHeaders: Record<string, string> | undefined;

  const defaults = {
    recipients: [],
    input_source_ids: [],
    output_source_ids: [],
    input_modes: ['direct'],
  };
  const companyStatus = options.companyStatus ?? 'active';
  const membership = {
    user_id: signedInAs,
    display_name: '검증 담당자',
    active: options.membershipActive ?? true,
    is_admin: false,
    revision: 1,
  };
  const companyContext = {
    company: {
      id: companyId,
      name: '재개 검증 회사',
      status: companyStatus,
      revision: 1,
      authz_revision: 1,
      quota_bytes: 1024,
      retired_at: null,
      purge_due_at: null,
    },
    membership,
    teams: [],
  };

  await page.route('**/api/v1/**', async (route) => {
    const response = await apiResponse(route, {
      signedInAs,
      companyContext,
      defaults,
      options,
      getRun: () => {
        runReads += 1;
        return run;
      },
      setRun: (next) => {
        run = next;
      },
      setResumeHeaders: (headers) => {
        resumeHeaders = headers;
      },
      countDashboardRead: () => ++dashboardReads,
      holdDashboardRefresh: async () => {
        dashboardRefreshHeld = true;
        await dashboardRefreshGate;
      },
    });
    await route.fulfill(response);
  });

  await page.goto(`/?panel=run&id=${runId}&modes=direct`);
  await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).toBeVisible();
  return {
    getRunReads: () => runReads,
    getDashboardReads: () => dashboardReads,
    isDashboardRefreshHeld: () => dashboardRefreshHeld,
    releaseDashboardRefresh,
    getResumeHeaders: () => resumeHeaders,
  };
}

async function apiResponse(
  route: Route,
  state: {
    signedInAs: string;
    companyContext: object;
    defaults: object;
    options: ResumeUiOptions;
    getRun: () => Run;
    setRun: (run: Run) => void;
    setResumeHeaders: (headers: Record<string, string>) => void;
    countDashboardRead: () => number;
    holdDashboardRefresh: () => Promise<void>;
  },
) {
  const request = route.request();
  const url = new URL(request.url());
  const path = url.pathname.replace(/^\/api\/v1/, '');
  const envelope = (data: unknown) => ({
    status: 200,
    contentType: 'application/json',
    headers: path === '/me' ? { 'x-csrf-token': 'test-csrf' } : undefined,
    body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-15T00:00:00Z' }),
  });
  const emptyPage = { items: [], next_cursor: null };

  if (path === '/me')
    return envelope({
      id: state.signedInAs,
      display_name: '검증 담당자',
      email: 'resume-ui@example.test',
      timezone: 'Asia/Seoul',
      status: 'active',
      is_org_admin: false,
      state_version: 1,
      admin_org_ids: [],
      is_service_admin: false,
    });
  if (path === '/dashboard') {
    if (state.countDashboardRead() > 1 && state.options.holdDashboardRefresh)
      await state.holdDashboardRefresh();
    return envelope({
      active_run: null,
      checklist: [],
      review_pending: [],
      defaults: state.defaults,
      templates: [],
      company_contexts: [state.companyContext],
    });
  }
  if (path === '/settings')
    return envelope({
      settings_version: 1,
      timezone: 'Asia/Seoul',
      defaults: state.defaults,
      alarm_interval_min: 0,
      sound_enabled: false,
      all_alerts_excluded: true,
      deletion_default: 'ask',
      version_display: 'numeric',
      guide_progress: { step: 1, completed: false, skipped: true },
    });
  if (path === '/sources') return envelope(emptyPage);
  if (path === `/runs/${runId}` && request.method() === 'GET') return envelope(state.getRun());
  if (path === `/workflows/${workflowId}`)
    return envelope({
      id: workflowId,
      owner_id: null,
      active_run_id: runId,
      latest_report_id: null,
      created_at: '2026-12-15T00:00:00Z',
    });
  if (path === `/runs/${runId}/inputs` || path === `/runs/${runId}/jobs`)
    return envelope(emptyPage);
  if (path === `/runs/${runId}/resume` && request.method() === 'POST') {
    state.setResumeHeaders(request.headers());
    if (state.options.conflictOnResume) {
      state.setRun({
        ...state.getRun(),
        status: 'waiting_slot',
        blocked_stage: undefined,
        state_version: state.getRun().state_version + 1,
      } as Run);
      return {
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'REVISION_CONFLICT',
            message: '최신 실행 상태를 확인합니다.',
            request_id: requestId,
            retryable: false,
            origin: 'backend',
            resolution_owner: 'user',
            stage: 'other',
            external_result: 'not_applicable',
          },
        }),
      };
    }
    const resumed = {
      ...state.getRun(),
      status: 'waiting_slot',
      blocked_stage: undefined,
    } as Run;
    state.setRun(resumed);
    return envelope(resumed);
  }
  if (path === `/runs/${runId}/input-selection/complete` && request.method() === 'POST') {
    const closed = {
      ...state.getRun(),
      status: 'checking' as const,
      input_selection_closed_at: '2026-12-17T00:00:00Z',
      input_ready: true,
      state_version: state.getRun().state_version + 1,
    };
    state.setRun(closed);
    return envelope(closed);
  }
  return envelope({});
}

function makeRun(status: 'blocked' | 'waiting_slot' | 'collecting' | 'checking'): Run {
  return {
    id: runId,
    workflow_id: workflowId,
    kind: 'initial' as const,
    status,
    input_modes: ['direct' as const],
    period_start: '2026-12-14T00:00:00Z',
    period_end: '2026-12-15T00:00:00Z',
    deadline_at: null,
    blocked_stage: status === 'blocked' ? 'assignee_unavailable' : undefined,
    slot_held: false,
    state_version: 7,
    assignment_epoch: 3,
    input_selection_closed_at: null,
    selection_finalized_at: null,
    input_ready: false,
    actor_scope: {
      owner: { kind: 'company' as const, company_id: companyId },
      context: { kind: 'company' as const, company_id: companyId, org_id: null },
      assignee_user_id: successorId,
      created_by: userId,
      authz_revision: 1,
    },
  };
}

test('담당자 재배정 직후에는 재개만 가능하고 입력 수정은 막는다', async ({ page }) => {
  await openResumeUi(page);

  await expect(page.getByRole('button', { name: '회사 업무 재개' })).toBeVisible();
  await expect(page.getByRole('button', { name: '자료 선택 완료' })).toHaveCount(0);
  await expect(page.getByLabel(/파일 선택/)).toHaveCount(0);
});

test('관리자 공석 회사에서는 재개 버튼을 표시하지 않는다', async ({ page }) => {
  await openResumeUi(page, { companyStatus: 'admin_vacant' });

  await expect(page.getByRole('button', { name: '회사 업무 재개' })).toHaveCount(0);
});

test('활성 회사 소속이 해제되면 재개 버튼을 표시하지 않는다', async ({ page }) => {
  await openResumeUi(page, { membershipActive: false });

  await expect(page.getByRole('button', { name: '회사 업무 재개' })).toHaveCount(0);
});

test('이전 담당자는 회사 업무를 재개할 수 없다', async ({ page }) => {
  await openResumeUi(page, { signedInAs: userId });

  await expect(page.getByRole('button', { name: '회사 업무 재개' })).toHaveCount(0);
});

test('슬롯을 기다리는 회사 업무는 대기 상태를 표시한다', async ({ page }) => {
  await openResumeUi(page, { runStatus: 'waiting_slot' });

  await expect(page.locator('[data-state="waiting_slot"]')).toBeVisible();
  await expect(page.getByRole('button', { name: '회사 업무 재개' })).toHaveCount(0);
});

test('상태 버전 충돌 뒤 최신 회사 업무 상태를 다시 조회한다', async ({ page }) => {
  const ui = await openResumeUi(page, { conflictOnResume: true });
  const readsBeforeResume = ui.getRunReads();

  await page.getByRole('button', { name: '회사 업무 재개' }).click();

  await expect(page.locator('[data-state="waiting_slot"]')).toBeVisible();
  await expect(page.getByRole('button', { name: '회사 업무 재개' })).toHaveCount(0);
  expect(ui.getRunReads()).toBeGreaterThan(readsBeforeResume);
  expect(ui.getResumeHeaders()).toMatchObject({
    'x-csrf-token': 'test-csrf',
  });
  expect(ui.getResumeHeaders()).toHaveProperty('idempotency-key');
});

test('입력 종료 알림은 관련 없는 대시보드 조회를 기다리지 않고 상태 조회 후 표시한다', async ({
  page,
}) => {
  const ui = await openResumeUi(page, {
    runStatus: 'collecting',
    holdDashboardRefresh: true,
  });
  await expect.poll(ui.getDashboardReads).toBeGreaterThan(0);
  await expect.poll(ui.isDashboardRefreshHeld).toBe(true);
  const dashboardReadsBeforeClose = ui.getDashboardReads();
  const runReadsBeforeClose = ui.getRunReads();
  const completion = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/v1/runs/${runId}/input-selection/complete` &&
      response.request().method() === 'POST',
  );

  try {
    await page.getByRole('button', { name: '자료 선택 완료', exact: true }).click();
    expect((await completion).status()).toBe(200);
    await expect(page.getByText(/자료 선택을 마쳤습니다/)).toBeVisible();
    await expect(page.getByRole('button', { name: '자료 선택 완료', exact: true })).toHaveCount(0);
    expect(ui.getRunReads()).toBeGreaterThan(runReadsBeforeClose);
    expect(ui.getDashboardReads()).toBe(dashboardReadsBeforeClose);
    expect(ui.isDashboardRefreshHeld()).toBe(true);
    await expect(page.getByText(/자료 선택을 마쳤습니다/)).toBeHidden({ timeout: 6000 });
  } finally {
    ui.releaseDashboardRefresh();
  }
});
