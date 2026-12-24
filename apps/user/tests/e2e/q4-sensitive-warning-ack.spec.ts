import { expect, type Page, test } from '@playwright/test';
import { contract } from '@/shared/api/generated/contract';
import type {
  Approval,
  ReviewDetail,
  SensitiveWarningAcknowledgement,
  SensitiveWarningAcknowledgementInput,
} from '@/shared/api/generated/types';
import { type Schema, validate } from '@/shared/api/schema';

const userId = '00000000-0000-4000-8000-000000000001';
const reviewId = '00000000-0000-4000-8000-000000000002';
const reportId = '00000000-0000-4000-8000-000000000003';
const workflowId = '00000000-0000-4000-8000-000000000004';
const revisionId = '00000000-0000-4000-8000-000000000005';
const nextRevisionId = '00000000-0000-4000-8000-000000000006';
const outputId = '00000000-0000-4000-8000-000000000007';
const digest = 'a'.repeat(64);
const nextDigest = 'b'.repeat(64);
const now = '2026-12-18T00:00:00Z';
const syntheticProtectedValue = 'SYNTHETIC_PROTECTED_VALUE_DO_NOT_RENDER';
const syntheticSourceLocator = 'SYNTHETIC_SOURCE_LOCATOR_DO_NOT_RENDER';

type State = {
  detail: ReviewDetail;
  reviewReads: number;
  acknowledgements: Array<{ body: SensitiveWarningAcknowledgementInput; key: string | null }>;
  approvals: number;
  sideEffects: string[];
  staleOnAck: boolean;
  unavailableOnAck: boolean;
  forbiddenOnAck: boolean;
  failRefresh: boolean;
  denyRefresh: boolean;
  unhandled: string[];
};

function assertContract(schema: Schema, value: unknown, label: string) {
  const errors = validate(schema, value);
  if (errors.length) throw new Error(`${label} fixture violates OpenAPI: ${errors.join('; ')}`);
}

function envelope(data: unknown, status = 200, headers?: Record<string, string>) {
  return {
    status,
    contentType: 'application/json',
    headers,
    body: JSON.stringify({ data, request_id: reviewId, server_time: now, state_version: 1 }),
  };
}

function makeAcknowledgement(
  status: SensitiveWarningAcknowledgement['status'] = 'required',
  canAcknowledge = true,
  revision = revisionId,
  warningDigest: string | null = digest,
): SensitiveWarningAcknowledgement {
  return {
    status,
    can_acknowledge: canAcknowledge,
    revision_id: revision,
    warning_set_digest: warningDigest,
    warning_summary:
      status === 'not_required'
        ? []
        : [
            { kind: 'resident_id', count: 1 },
            { kind: 'card_number', count: 1 },
            { kind: 'untrusted_private_code', count: 1 },
          ],
    rule_version: 'safe-rules-v4',
    acknowledged_by: status === 'acknowledged' ? userId : null,
    acknowledged_at: status === 'acknowledged' ? now : null,
  };
}

function makeDetail(
  options: {
    revision?: string;
    warningDigest?: string;
    status?: SensitiveWarningAcknowledgement['status'];
    canAcknowledge?: boolean;
    reviewStatus?: ReviewDetail['review']['status'];
    blockingCodes?: string[];
  } = {},
): ReviewDetail {
  const revision = options.revision ?? revisionId;
  const acknowledgement = makeAcknowledgement(
    options.status ?? 'required',
    options.canAcknowledge ?? true,
    revision,
    options.warningDigest ?? digest,
  );
  const detail: ReviewDetail = {
    review: {
      id: reviewId,
      workflow_id: workflowId,
      report_id: reportId,
      revision_id: revision,
      title: '검토 대상 보고서',
      reviewer_id: userId,
      editing: false,
      requested_at: now,
      status: options.reviewStatus ?? 'pending',
      config_digest: 'c'.repeat(64),
      output_ids: [outputId],
      decision_reason: null,
      rejected_section_ids: [],
      decided_by: null,
      decided_at: options.reviewStatus === 'approved' ? now : null,
    },
    revision: {
      id: revision,
      report_id: reportId,
      version_no: revision === revisionId ? 1 : 2,
      display_label: revision === revisionId ? 'v1' : 'v2',
      title: '검토 대상 보고서',
      body: { sections: [], followups: [] },
      delivery_config: {
        recipients: [],
        attachment_ref_ids: [],
        output_format: 'pdf',
        output_source_ids: [],
      },
      parent_revision_id: revision === revisionId ? null : revisionId,
      expires_at: '2027-03-18T00:00:00Z',
    },
    findings: [
      {
        section_id: 'section-1',
        kind: 'sensitive_warning',
        message: syntheticProtectedValue,
        source_refs: [
          {
            kind: 'document',
            version_id: '00000000-0000-4000-8000-000000000008',
            locator: syntheticSourceLocator,
          },
        ],
      },
    ],
    permitted_attachments: [],
    outputs: [
      {
        id: outputId,
        revision_id: revision,
        audience_key: 'review',
        config_digest: 'c'.repeat(64),
        file: null,
        author_name: '작성자',
        purpose: 'review',
      },
    ],
    can_approve: options.reviewStatus !== 'approved',
    can_reject: options.reviewStatus !== 'approved',
    blocking_codes: options.blockingCodes ?? [],
    sensitive_warning_acknowledgement: acknowledgement,
  };
  assertContract(contract.schemas.ReviewDetail, detail, 'ReviewDetail');
  return detail;
}

function createState(options: Parameters<typeof makeDetail>[0] = {}): State {
  return {
    detail: makeDetail(options),
    reviewReads: 0,
    acknowledgements: [],
    approvals: 0,
    sideEffects: [],
    staleOnAck: false,
    unavailableOnAck: false,
    forbiddenOnAck: false,
    failRefresh: false,
    denyRefresh: false,
    unhandled: [],
  };
}

async function installApi(page: Page, state: State) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === '/api/v1/me' && method === 'GET') {
      const user = {
        id: userId,
        display_name: 'Q4 검토자',
        email: 'q4-reviewer@example.test',
        timezone: 'Asia/Seoul',
        status: 'active',
        is_org_admin: false,
        state_version: 1,
        admin_org_ids: [],
        is_service_admin: false,
      };
      assertContract(contract.schemas.User, user, 'User');
      await route.fulfill(envelope(user, 200, { 'X-CSRF-Token': 'q4-test-csrf' }));
      return;
    }

    if (path === '/api/v1/settings' && method === 'GET') {
      const settings = {
        settings_version: 1,
        timezone: 'Asia/Seoul',
        defaults: {
          recipients: [],
          input_source_ids: [],
          output_source_ids: [],
          input_modes: ['direct'],
        },
        alarm_interval_min: 5,
        sound_enabled: false,
        all_alerts_excluded: false,
        deletion_default: 'ask',
        version_display: 'numeric',
        guide_progress: { step: 1, completed: true, skipped: false },
      };
      assertContract(contract.schemas.Settings, settings, 'Settings');
      await route.fulfill(envelope(settings));
      return;
    }

    // 사이드 메뉴의 검토 대기 숫자는 대시보드를 읽는다. 업무 상태는 바꾸지 않는 조회다.
    if (path === '/api/v1/dashboard' && method === 'GET') {
      const dashboard = {
        active_run: null,
        checklist: [],
        review_pending: [],
        defaults: {
          recipients: [],
          input_source_ids: [],
          output_source_ids: [],
          input_modes: ['direct'],
        },
        templates: [],
      };
      assertContract(contract.schemas.Dashboard, dashboard, 'Dashboard');
      await route.fulfill(envelope(dashboard));
      return;
    }

    if (path === '/api/v1/settings/absences' && method === 'GET') {
      const absences = { items: [], next_cursor: null };
      assertContract(contract.schemas.AbsenceList, absences, 'AbsenceList');
      await route.fulfill(envelope(absences));
      return;
    }

    if (path === '/api/v1/sync' && method === 'GET') {
      const sync = {
        state_version: 1,
        server_time: now,
        active_run: null,
        requests: [],
        review_pending: [],
        pending_pc_commands: [],
      };
      assertContract(contract.schemas.SyncState, sync, 'SyncState');
      await route.fulfill(envelope(sync));
      return;
    }

    if (path === '/api/v1/events' && method === 'GET') {
      await route.fulfill({ status: 200, contentType: 'text/event-stream', body: '' });
      return;
    }

    if (path === `/api/v1/review-requests/${reviewId}` && method === 'GET') {
      state.reviewReads += 1;
      if (state.failRefresh && state.reviewReads > 1) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: mockError('INTERNAL_ERROR') }),
        });
        return;
      }
      if (state.denyRefresh && state.reviewReads > 1) {
        await route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ error: mockError('FORBIDDEN') }),
        });
        return;
      }
      assertContract(contract.schemas.ReviewDetail, state.detail, 'ReviewDetail');
      await route.fulfill(envelope(state.detail));
      return;
    }

    if (
      path === `/api/v1/review-requests/${reviewId}/sensitive-warning-acknowledgements` &&
      method === 'POST'
    ) {
      const body = request.postDataJSON() as SensitiveWarningAcknowledgementInput;
      assertContract(
        contract.schemas.SensitiveWarningAcknowledgementInput,
        body,
        'AcknowledgementInput',
      );
      state.acknowledgements.push({ body, key: request.headers()['idempotency-key'] ?? null });
      if (state.forbiddenOnAck) {
        await route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ error: mockError('FORBIDDEN') }),
        });
        return;
      }
      if (state.staleOnAck) {
        state.staleOnAck = false;
        state.detail = makeDetail({ revision: nextRevisionId, warningDigest: nextDigest });
        const error = {
          code: 'SENSITIVE_WARNING_ACK_REQUIRED',
          message: '검토 상태가 변경되었습니다.',
          request_id: reviewId,
          retryable: false,
          origin: 'backend',
          resolution_owner: 'user',
          stage: 'review',
          external_result: 'not_applicable',
        };
        assertContract(contract.schemas.Error, error, 'AcknowledgementConflict');
        await route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({ error }),
        });
        return;
      }
      if (state.unavailableOnAck) {
        const error = {
          code: 'SENSITIVE_CHECK_UNAVAILABLE',
          message: '검사 상태를 확인할 수 없습니다.',
          request_id: reviewId,
          retryable: false,
          origin: 'backend',
          resolution_owner: 'operator',
          stage: 'review',
          external_result: 'not_started',
        };
        assertContract(contract.schemas.Error, error, 'AcknowledgementOutage');
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error }),
        });
        return;
      }

      state.detail = {
        ...state.detail,
        sensitive_warning_acknowledgement: {
          ...state.detail.sensitive_warning_acknowledgement,
          status: 'acknowledged',
          can_acknowledge: false,
          acknowledged_by: userId,
          acknowledged_at: now,
        },
      };
      assertContract(
        contract.schemas.SensitiveWarningAcknowledgement,
        state.detail.sensitive_warning_acknowledgement,
        'Acknowledgement',
      );
      await route.fulfill(envelope(state.detail.sensitive_warning_acknowledgement, 201));
      return;
    }

    if (path === `/api/v1/review-requests/${reviewId}/approve` && method === 'POST') {
      state.approvals += 1;
      state.sideEffects.push(path);
      const approval: Approval = {
        id: '00000000-0000-4000-8000-000000000009',
        revision_id: state.detail.revision.id,
        approved_at: now,
        reviewer_id: userId,
        output_ids: [outputId],
        delivery_message_ids: [],
        storage_task_ids: [],
      };
      assertContract(contract.schemas.Approval, approval, 'Approval');
      state.detail = {
        ...state.detail,
        review: { ...state.detail.review, status: 'approved', decided_by: userId, decided_at: now },
        can_approve: false,
        can_reject: false,
      };
      await route.fulfill(envelope(approval));
      return;
    }

    if (method !== 'GET') state.sideEffects.push(`${method} ${path}`);
    state.unhandled.push(`${method} ${path}`);
    await route.fulfill({
      status: 501,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Unhandled Q4 mock API request' }),
    });
  });
}

function mockError(code: string) {
  return {
    code,
    message: '요청을 처리할 수 없습니다.',
    request_id: reviewId,
    retryable: false,
    origin: 'backend',
    resolution_owner: 'user',
    stage: 'review',
    external_result: 'not_applicable',
  };
}

async function openReview(page: Page, state: State) {
  await installApi(page, state);
  await page.goto(`/review?id=${reviewId}`);
  await expect(page.getByRole('heading', { name: '검토 대상 보고서' })).toBeVisible();
}

test('검토자는 안전 요약과 서버 권한에 따라 전체 경고를 한 번 확인한다', async ({ page }) => {
  const state = createState();
  await openReview(page, state);

  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await expect(panel).toContainText('주민등록번호 1건');
  await expect(panel).toContainText('카드번호 1건');
  await expect(panel).toContainText('보호 정보 경고 1건');
  await expect(panel).not.toContainText('untrusted_private_code');
  await expect(panel).toContainText('safe-rules-v4');
  await expect(page.getByText(syntheticProtectedValue)).toHaveCount(0);
  await expect(page.getByText(syntheticSourceLocator)).toHaveCount(0);
  await expect(panel.getByRole('button', { name: '현재 버전의 경고 확인' })).toBeEnabled();

  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();
  await expect.poll(() => state.acknowledgements.length).toBe(1);
  await expect(panel).toContainText('확인됨');
  expect(state.acknowledgements[0].body).toEqual({
    expected_revision_id: revisionId,
    expected_warning_set_digest: digest,
  });
  expect(state.acknowledgements[0].key).toMatch(/^[0-9a-f-]{36}$/i);
  expect(state.approvals).toBe(0);
  expect(state.sideEffects).toEqual([]);
  expect(state.unhandled).toEqual([]);

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '내부 승인' }).click();
  await expect.poll(() => state.approvals).toBe(1);
  expect(state.acknowledgements).toHaveLength(1);
  expect(state.sideEffects).toEqual([`/api/v1/review-requests/${reviewId}/approve`]);
});

test('승인된 보고서도 첫 전달 전이면 배정 검토자가 경고를 확인할 수 있다', async ({ page }) => {
  const state = createState({ reviewStatus: 'approved', canAcknowledge: true });
  await openReview(page, state);

  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await expect(panel.getByRole('button', { name: '현재 버전의 경고 확인' })).toBeEnabled();
  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();
  await expect.poll(() => state.acknowledgements.length).toBe(1);

  expect(state.approvals).toBe(0);
  expect(state.sideEffects).toEqual([]);
  expect(state.unhandled).toEqual([]);
});

test('승인 뒤 남은 WARN 확인을 별도로 완료하고 전송 재시도를 요청하지 않는다', async ({ page }) => {
  const state = createState();
  await openReview(page, state);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '내부 승인' }).click();

  await expect(
    page.locator('.review-detail [role="status"]').filter({ hasText: '승인은 저장되었습니다' }),
  ).toBeVisible();
  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();
  await expect.poll(() => state.acknowledgements.length).toBe(1);

  expect(state.approvals).toBe(1);
  expect(state.sideEffects).toEqual([`/api/v1/review-requests/${reviewId}/approve`]);
  expect(state.unhandled).toEqual([]);
});

test('경고 확인 409는 최신 버전만 조회하고 확인 요청을 자동 반복하지 않는다', async ({ page }) => {
  const state = createState();
  state.staleOnAck = true;
  await openReview(page, state);
  await page
    .getByRole('region', { name: '보호 정보 경고 확인' })
    .getByRole('button', { name: '현재 버전의 경고 확인' })
    .click();

  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await expect(panel).toContainText('최신 검토 상세를 불러왔습니다');
  await expect(page.getByText('v2', { exact: true })).toBeVisible();
  await expect.poll(() => state.reviewReads).toBe(2);
  await expect.poll(() => state.acknowledgements.length).toBe(1);
  await expect(panel.getByRole('button', { name: '현재 버전의 경고 확인' })).toBeEnabled();
  expect(state.acknowledgements[0].body).toEqual({
    expected_revision_id: revisionId,
    expected_warning_set_digest: digest,
  });
  const staleRequestKey = state.acknowledgements[0].key;
  expect(state.approvals).toBe(0);
  expect(state.sideEffects).toEqual([]);
  expect(state.unhandled).toEqual([]);

  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();
  await expect.poll(() => state.acknowledgements.length).toBe(2);
  expect(state.acknowledgements[1].body).toEqual({
    expected_revision_id: nextRevisionId,
    expected_warning_set_digest: nextDigest,
  });
  expect(state.acknowledgements[1].key).not.toBe(staleRequestKey);
  expect(state.approvals).toBe(0);
  expect(state.sideEffects).toEqual([]);
  expect(state.unhandled).toEqual([]);
});

test('403은 확인 완료로 표시하지 않고 자동 재요청하지 않는다', async ({ page }) => {
  const state = createState();
  state.forbiddenOnAck = true;
  await openReview(page, state);
  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();
  await expect(panel).toContainText('확인 요청은 기록되지 않았습니다.');
  await expect(panel).not.toContainText('확인됨');
  await expect(panel).not.toContainText('확인 기록됨');
  await page.waitForTimeout(400);
  expect(state.acknowledgements).toHaveLength(1);
  expect(state.reviewReads).toBe(1);
});

test('409 조회 실패는 확인 완료로 표시하지 않고 수동 조회만 제공한다', async ({ page }) => {
  const state = createState();
  state.staleOnAck = true;
  state.failRefresh = true;
  await openReview(page, state);
  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();
  await expect(panel).toContainText('최신 확인 상태를 불러오지 못했습니다.');
  await expect(panel).not.toContainText('확인됨');
  await expect(panel).not.toContainText('확인 기록됨');
  await expect(panel.getByRole('button', { name: '현재 버전의 경고 확인' })).toBeDisabled();
  await page.waitForTimeout(400);
  expect(state.acknowledgements).toHaveLength(1);
  expect(state.reviewReads).toBe(2);
});

test('409 뒤 403이면 캐시된 보고서와 조작을 숨기고 확인을 반복하지 않는다', async ({ page }) => {
  const state = createState();
  state.staleOnAck = true;
  state.denyRefresh = true;
  await openReview(page, state);
  await page
    .getByRole('region', { name: '보호 정보 경고 확인' })
    .getByRole('button', { name: '현재 버전의 경고 확인' })
    .click();

  await expect(page.locator('.review-detail [role="alert"]')).toContainText('조회할 권한이 없거나');
  await expect(page.getByRole('heading', { name: '검토 대상 보고서' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '내부 승인' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '현재 버전의 경고 확인' })).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(state.acknowledgements).toHaveLength(1);
  expect(state.reviewReads).toBe(2);
});

test('서버가 확인 불가라고 응답하면 확인 버튼을 제공하지 않는다', async ({ page }) => {
  const ineligible = createState({
    canAcknowledge: false,
    blockingCodes: ['SENSITIVE_DATA_BLOCKED'],
  });
  await openReview(page, ineligible);
  const ineligiblePanel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await expect(ineligiblePanel).toContainText(
    '현재 배정과 권한 상태에서는 이 경고를 확인할 수 없습니다.',
  );
  await expect(ineligiblePanel.getByRole('button', { name: '현재 버전의 경고 확인' })).toHaveCount(
    0,
  );
  expect(ineligible.acknowledgements).toHaveLength(0);
});

test('이미 확인된 상태에서는 확인 버튼을 제공하지 않는다', async ({ page }) => {
  const acknowledged = createState({ status: 'acknowledged', canAcknowledge: false });
  await openReview(page, acknowledged);
  const acknowledgedPanel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await expect(acknowledgedPanel).toContainText('확인됨');
  await expect(
    acknowledgedPanel.getByRole('button', { name: '현재 버전의 경고 확인' }),
  ).toHaveCount(0);
  expect(acknowledged.acknowledgements).toHaveLength(0);
});

test('검사 장애 503은 확인을 보류하고 자동 요청을 반복하지 않는다', async ({ page }) => {
  const state = createState();
  state.unavailableOnAck = true;
  await openReview(page, state);
  const panel = page.getByRole('region', { name: '보호 정보 경고 확인' });
  await panel.getByRole('button', { name: '현재 버전의 경고 확인' }).click();

  await expect(panel).toContainText(
    '보호 정보 확인을 완료하지 못해 보류했습니다. 자동으로 다시 시도하지 않았습니다.',
  );
  await expect(panel.getByRole('button', { name: '현재 버전의 경고 확인' })).toBeEnabled();
  await page.waitForTimeout(1_100);
  expect(state.acknowledgements).toHaveLength(1);
  expect(state.approvals).toBe(0);
  expect(state.sideEffects).toEqual([]);
  expect(state.unhandled).toEqual([]);
});
