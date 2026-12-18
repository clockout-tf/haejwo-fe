import { expect, type Route, test } from '@playwright/test';
import type {
  Dashboard,
  EditDraft,
  EditSession,
  Output,
  Report,
  ReportDefaults,
  ReviewDetail,
  ReviewReject,
  ReviewSummary,
  Revision,
  Run,
  Settings,
  User,
  Workflow,
} from '@/shared/api/generated/types';

type LegacyBody = Extract<NonNullable<Revision['body']>, { sections: unknown }>;

const reportId = '00000000-0000-4000-8000-000000000001';
const workflowId = '00000000-0000-4000-8000-000000000002';
const runId = '00000000-0000-4000-8000-000000000003';
const revisionId = '00000000-0000-4000-8000-000000000004';
const nextRevisionId = '00000000-0000-4000-8000-000000000005';
const reviewerId = '00000000-0000-4000-8000-000000000006';
// API 계약의 UUID 검증을 통과하도록 결정적인 테스트 식별자를 고정합니다.
const fileId = '00000000-0000-4000-8000-000000000007';
const memberId = '00000000-0000-4000-8000-000000000008';
const flowId = '00000000-0000-4000-8000-000000000009';
const editId = '00000000-0000-4000-8000-000000000010';
const outputId = '00000000-0000-4000-8000-000000000011';
const reviewId = '00000000-0000-4000-8000-000000000012';
const jobId = '00000000-0000-4000-8000-000000000013';
const deviceId = '00000000-0000-4000-8000-000000000014';
const assignedUserId = '8cf6d1c4-47c3-551c-9647-172783c5d50c';
const now = '2026-12-16T00:00:00Z';
const pdf = {
  id: fileId,
  filename: '검토용 보고서.pdf',
  size_bytes: 1024,
  sha256: 'a'.repeat(64),
  media_type: 'application/pdf',
  expires_at: '2027-03-16T00:00:00Z',
};

type Persona = { label: string; email: string; userId: string; reviewerNickname: string };

// 실제 회원과 Flow 실습 계정은 같은 화면 경로를 사용하고, 인증된 계정 정보만 다르게 둡니다.
const personas: Persona[] = [
  {
    label: '일반 회원',
    email: 'member@example.test',
    userId: memberId,
    reviewerNickname: '독립 검토자',
  },
  {
    label: 'Flow 실습 계정',
    email: 'flow@example.test',
    userId: flowId,
    reviewerNickname: '검토자_실습',
  },
];

function makeRevision(id: string, version: number, title: string, body: LegacyBody): Revision {
  return {
    id,
    report_id: reportId,
    version_no: version,
    display_label: `v${version}`,
    title,
    body,
    delivery_config: {
      recipients: [],
      attachment_ref_ids: [],
      output_format: 'pdf',
      output_source_ids: [],
    },
    parent_revision_id: version > 1 ? revisionId : null,
    expires_at: '2027-03-16T00:00:00Z',
    completion_policy: 'independent_review',
  };
}

function invalidFollowupBody(): LegacyBody {
  return {
    sections: [
      {
        id: 'section-1',
        order: 1,
        title: '진행 내용',
        text: '이번 주 작업을 정리했습니다.',
        source_refs: [],
      },
    ],
    followups: [
      {
        action_key: 'practice-guide',
        description: '사용 안내 문서 작성',
        assignee_id: null,
        deadline_at: null,
        conditions: null,
        judge_id: null,
        assignee_candidates: ['담당자 후보'],
        deadline_candidate: '기한 후보',
        condition_candidate: '증빙 후보',
        source_refs: [],
      },
    ],
  };
}

class ReviewFlowApi {
  report: Report;
  run: Run;
  session: EditSession;
  outputs: Output[] = [];
  reportReads = 0;
  outputReads = 0;
  recheckRequests = 0;
  reviewReads = 0;
  approveAttempts = 0;
  rejectAttempts = 0;
  rejectBodies: ReviewReject[] = [];
  refreshToNewRevision = false;
  reviewPermissions?: { can_approve: boolean; can_reject: boolean };
  denyApprovalByClassification = false;
  outputPrepareAttempts = 0;
  personalFinalized = false;
  commitAttempts = 0;
  reviewDetail: ReviewDetail;
  requestReviewBodies: Array<{ expected_revision_id: string; output_ids: string[] }> = [];
  confirmedDraft?: EditDraft;
  failStartEdit = false;
  failReportReadAfterCommit = false;
  failNextReportRead = false;
  holdDashboardRefresh = false;
  private releaseDashboardRefresh?: () => void;
  private dashboardRefreshHeld?: Promise<void>;
  private stateVersion = 1;

  constructor(private readonly persona: Persona) {
    const initialRevision = makeRevision(revisionId, 1, '주간 운영 보고서', invalidFollowupBody());
    this.report = {
      id: reportId,
      workflow_id: workflowId,
      latest_revision_id: revisionId,
      current_revision: initialRevision,
      state_version: 1,
      reviewer_assignment: null,
      classification: {
        current_classification: 'L1',
        effective_classification: 'L1',
        confirmation_state: 'confirmed',
        owner_only_read: false,
        sole_viewer_user_id: null,
        policy_version: 1,
      },
    };
    this.reviewDetail = {
      review: {
        id: reviewId,
        workflow_id: workflowId,
        report_id: reportId,
        revision_id: revisionId,
        title: '주간 운영 보고서',
        reviewer_id: this.persona.userId,
        editing: false,
        requested_at: now,
        status: 'pending',
        config_digest: 'c'.repeat(64),
        output_ids: [outputId],
        decision_reason: null,
        rejected_section_ids: [],
        decided_by: null,
        decided_at: null,
      },
      revision: this.report.current_revision as Revision,
      findings: [],
      permitted_attachments: [],
      outputs: [
        {
          id: outputId,
          revision_id: revisionId,
          audience_key: 'default',
          config_digest: 'c'.repeat(64),
          file: pdf,
          author_name: '작성자',
          purpose: 'review',
        },
      ],
      can_approve: true,
      can_reject: true,
      blocking_codes: [],
      sensitive_warning_acknowledgement: {
        status: 'not_required',
        can_acknowledge: false,
        revision_id: revisionId,
        warning_set_digest: null,
        warning_summary: [],
        rule_version: 'vul01-r3',
        acknowledged_by: null,
        acknowledged_at: null,
      },
    };
    this.run = {
      id: runId,
      workflow_id: workflowId,
      kind: 'initial',
      status: 'editing',
      input_modes: ['direct' as const],
      period_start: '2026-12-09T00:00:00Z',
      period_end: now,
      deadline_at: null,
      slot_held: true,
      state_version: 1,
      input_selection_closed_at: now,
      selection_finalized_at: now,
      input_ready: true,
    };
    const draft: EditDraft = {
      title: initialRevision.title,
      body: invalidFollowupBody(),
      delivery_config: initialRevision.delivery_config,
    };
    this.session = {
      id: editId,
      report_id: reportId,
      base_revision_id: revisionId,
      status: 'editing',
      draft_version: 1,
      dirty: false,
      heartbeat_expires_at: '2026-12-16T01:00:00Z',
      approval_conflict_id: null,
      draft,
    };
  }

  private envelope(data: unknown, csrf = false) {
    return {
      status: 200,
      contentType: 'application/json',
      headers: csrf ? { 'X-CSRF-Token': 'test-csrf-token' } : undefined,
      body: JSON.stringify({
        data,
        request_id: '00000000-0000-4000-8000-000000000001',
        server_time: now,
        state_version: this.stateVersion,
      }),
    };
  }

  releaseHeldDashboardRefresh() {
    this.releaseDashboardRefresh?.();
    this.releaseDashboardRefresh = undefined;
    this.dashboardRefreshHeld = undefined;
  }

  async handle(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const reply = async (data: unknown, csrf = false) => route.fulfill(this.envelope(data, csrf));
    const defaults: ReportDefaults = {
      recipients: [],
      input_source_ids: [],
      output_source_ids: [],
      input_modes: ['direct'],
    };

    if (path === '/api/v1/me' && method === 'GET') {
      const user: User = {
        id: this.persona.userId,
        display_name: this.persona.label,
        email: this.persona.email,
        timezone: 'Asia/Seoul',
        status: 'active',
        is_org_admin: false,
        state_version: this.stateVersion,
        admin_org_ids: [],
        is_service_admin: false,
      };
      return reply(user, true);
    }
    if (path === '/api/v1/settings' && method === 'GET') {
      const settings: Settings = {
        settings_version: 1,
        timezone: 'Asia/Seoul',
        defaults,
        alarm_interval_min: 5,
        sound_enabled: false,
        all_alerts_excluded: false,
        deletion_default: 'ask',
        version_display: 'numeric',
        guide_progress: { step: 1, completed: true, skipped: false },
      };
      return reply(settings);
    }
    if (path === '/api/v1/dashboard' && method === 'GET') {
      if (this.holdDashboardRefresh) {
        this.holdDashboardRefresh = false;
        this.dashboardRefreshHeld = new Promise((resolve) => {
          this.releaseDashboardRefresh = resolve;
        });
        await this.dashboardRefreshHeld;
      }
      const dashboard: Dashboard = {
        active_run: this.run,
        checklist: [],
        review_pending: [],
        defaults,
        templates: [],
      };
      return reply(dashboard);
    }
    if (path === `/api/v1/reports/${reportId}` && method === 'GET') {
      this.reportReads += 1;
      if (this.failNextReportRead) {
        this.failNextReportRead = false;
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ detail: '일시적인 보고서 조회 실패' }),
        });
      }
      return reply(this.report);
    }
    if (path === `/api/v1/review-requests/${reviewId}` && method === 'GET') {
      this.reviewReads += 1;
      if (this.refreshToNewRevision && this.reviewReads > 1) {
        const revision = makeRevision(nextRevisionId, 2, '주간 운영 보고서 v2', {
          sections: [
            {
              id: 'section-2',
              order: 1,
              title: '새 버전의 변경 내용',
              text: '갱신된 검토 대상입니다.',
              source_refs: [],
            },
          ],
          followups: [],
        });
        this.reviewDetail = {
          ...this.reviewDetail,
          review: {
            ...this.reviewDetail.review,
            revision_id: nextRevisionId,
            title: revision.title,
          },
          revision,
          outputs: this.reviewDetail.outputs.map((output) => ({
            ...output,
            revision_id: nextRevisionId,
          })),
          sensitive_warning_acknowledgement: {
            ...this.reviewDetail.sensitive_warning_acknowledgement,
            revision_id: nextRevisionId,
          },
        };
      }
      return reply({
        ...this.reviewDetail,
        can_approve: this.reviewPermissions?.can_approve ?? this.reviewReads === 1,
        can_reject: this.reviewPermissions?.can_reject ?? this.reviewDetail.can_reject,
      });
    }
    if (path === `/api/v1/review-requests/${reviewId}/approve` && method === 'POST') {
      this.approveAttempts += 1;
      if (this.denyApprovalByClassification) {
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'CLASSIFICATION_DENIED',
              message: '요청 조건을 확인하세요.',
              request_id: '00000000-0000-4000-8000-000000000021',
              retryable: false,
              origin: 'backend',
              resolution_owner: 'user',
              stage: 'review',
              external_result: 'not_applicable',
            },
          }),
        });
      }
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({ detail: '검토 상태가 변경되었습니다.' }),
      });
    }
    if (path === `/api/v1/review-requests/${reviewId}/reject` && method === 'POST') {
      this.rejectAttempts += 1;
      this.rejectBodies.push(request.postDataJSON() as ReviewReject);
      if (this.rejectAttempts === 1) {
        return route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({ detail: '검토 상태가 변경되었습니다.' }),
        });
      }
      return reply({
        ...this.reviewDetail.review,
        status: 'rejected',
        revision_id: nextRevisionId,
        rejected_section_ids: ['section-2'],
        decision_reason: '새 버전 기준으로 다시 확인한 사유',
        decided_by: this.persona.userId,
        decided_at: now,
      });
    }
    if (path === `/api/v1/workflows/${workflowId}` && method === 'GET') {
      const workflow: Workflow = {
        id: workflowId,
        owner_id: this.persona.userId,
        active_run_id: this.personalFinalized ? null : runId,
        latest_report_id: reportId,
        created_at: now,
      };
      return reply(workflow);
    }
    if (path === `/api/v1/workflows/${workflowId}/runs` && method === 'GET') {
      return reply({
        items: this.personalFinalized
          ? [{ ...this.run, status: 'finalized', slot_held: false }]
          : [],
        next_cursor: null,
      });
    }
    if (path === `/api/v1/runs/${runId}` && method === 'GET') return reply(this.run);
    if (path === `/api/v1/reports/${reportId}/finalize` && method === 'POST') {
      this.personalFinalized = true;
      this.run = { ...this.run, status: 'finalized', slot_held: false };
      return reply({
        id: reviewId,
        run_id: runId,
        revision_id: revisionId,
        finalized_by: this.persona.userId,
        finalized_at: now,
        snapshot_sha256: 'd'.repeat(64),
      });
    }
    if (path === '/api/v1/me/nickname' && method === 'GET') {
      return reply({ nickname: this.persona.label });
    }
    if (path === `/api/v1/reports/${reportId}/approvals` && method === 'GET') {
      return reply({ items: [], next_cursor: null });
    }
    if (path === '/api/v1/reviewers/lookup' && method === 'GET') {
      return reply({ user_id: reviewerId, nickname: url.searchParams.get('nickname') });
    }
    if (path === `/api/v1/reports/${reportId}/edits` && method === 'POST') {
      if (this.failStartEdit)
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ detail: '편집 시작 실패' }),
        });
      this.stateVersion += 1;
      return reply(this.session);
    }
    if (path === `/api/v1/edits/${editId}` && method === 'GET') return reply(this.session);
    if (path === `/api/v1/edits/${editId}/heartbeat` && method === 'POST') {
      return reply(this.session);
    }
    if (path === `/api/v1/edits/${editId}/draft` && method === 'PUT') {
      const payload = request.postDataJSON() as { draft: EditDraft };
      this.confirmedDraft = payload.draft;
      this.session = {
        ...this.session,
        draft: payload.draft,
        draft_version: this.session.draft_version + 1,
        dirty: false,
      };
      this.stateVersion += 1;
      return reply(this.session);
    }
    if (path === `/api/v1/edits/${editId}/commit` && method === 'POST') {
      this.commitAttempts += 1;
      if (!this.confirmedDraft) throw new Error('임시본 저장 없이 정식 확정을 요청했습니다.');
      const confirmedBody = this.confirmedDraft.body;
      if (!('sections' in confirmedBody)) throw new Error('예상하지 않은 문서 형식입니다.');
      // 정식 확정 뒤 보고서 재조회가 새 버전을 반환하는지 화면에서 확인합니다.
      const nextRevision = makeRevision(
        nextRevisionId,
        2,
        this.confirmedDraft.title,
        confirmedBody,
      );
      this.report = {
        ...this.report,
        latest_revision_id: nextRevisionId,
        current_revision: nextRevision,
        reviewer_assignment: null,
        state_version: this.stateVersion + 1,
      };
      this.outputs = [];
      this.session = { ...this.session, status: 'committed' };
      this.stateVersion += 1;
      this.failNextReportRead = this.failReportReadAfterCommit;
      return reply(nextRevision);
    }
    if (
      path.startsWith('/api/v1/report-revisions/') &&
      path.endsWith('/outputs') &&
      method === 'GET'
    ) {
      this.outputReads += 1;
      return reply({ items: this.outputs, next_cursor: null });
    }
    if (
      path.startsWith('/api/v1/report-revisions/') &&
      path.endsWith('/checks') &&
      method === 'GET'
    ) {
      return reply({ items: [], next_cursor: null });
    }
    if (path === `/api/v1/reports/${reportId}/rechecks` && method === 'POST') {
      this.recheckRequests += 1;
      return route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { job_id: jobId, status: 'pending' },
          request_id: '00000000-0000-4000-8000-000000000001',
          server_time: now,
          state_version: this.stateVersion,
        }),
      });
    }
    if (path === `/api/v1/reports/${reportId}/reviewer` && method === 'PUT') {
      const body = request.postDataJSON() as { reviewer_id: string; expected_revision_id: string };
      this.report = {
        ...this.report,
        reviewer_assignment: {
          report_id: reportId,
          reviewer_id: body.reviewer_id,
          revision_id: body.expected_revision_id,
          pending_review_id: null,
        },
      };
      this.stateVersion += 1;
      return reply(this.report.reviewer_assignment);
    }
    if (
      path.startsWith('/api/v1/report-revisions/') &&
      path.endsWith('/outputs') &&
      method === 'POST'
    ) {
      this.outputPrepareAttempts += 1;
      this.outputs = [
        {
          id: outputId,
          revision_id: nextRevisionId,
          audience_key: 'default',
          config_digest: 'b'.repeat(64),
          file: pdf,
          author_name: this.persona.label,
          purpose: 'review',
        },
      ];
      this.stateVersion += 1;
      return route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { job_id: jobId, status: 'pending' },
          request_id: '00000000-0000-4000-8000-000000000001',
          server_time: now,
          state_version: this.stateVersion,
        }),
      });
    }
    if (path === `/api/v1/reports/${reportId}/review-requests` && method === 'POST') {
      const body = request.postDataJSON() as {
        expected_revision_id: string;
        output_ids: string[];
      };
      this.requestReviewBodies.push(body);
      const review: ReviewSummary = {
        id: reviewId,
        workflow_id: workflowId,
        report_id: reportId,
        revision_id: body.expected_revision_id,
        title: this.report.current_revision?.title || '',
        reviewer_id: this.report.reviewer_assignment?.reviewer_id || null,
        editing: false,
        requested_at: now,
        status: 'pending',
        config_digest: 'c'.repeat(64),
        output_ids: body.output_ids,
        decision_reason: null,
        rejected_section_ids: [],
        decided_by: null,
        decided_at: null,
      };
      this.report = {
        ...this.report,
        reviewer_assignment: this.report.reviewer_assignment
          ? { ...this.report.reviewer_assignment, pending_review_id: review.id }
          : null,
      };
      this.run = { ...this.run, status: 'review_pending' };
      this.stateVersion += 1;
      return reply(review);
    }
    if (path === '/api/v1/sync' && method === 'GET') {
      return reply({
        state_version: this.stateVersion,
        server_time: now,
        active_run: this.run,
        requests: [],
        review_pending: [],
        pending_pc_commands: [],
      });
    }
    if (path === '/api/v1/devices/heartbeat' && method === 'POST') {
      return reply({ id: deviceId, last_seen_at: now });
    }

    // The screen may query secondary read panels. Empty contract-shaped pages keep this
    // focused test isolated from unrelated data while making unexpected writes visible.
    if (method === 'GET') return reply({ items: [], next_cursor: null });
    throw new Error(`예상하지 않은 API 변경 요청: ${method} ${path}`);
  }
}

test.describe('후속 업무 확정 화면 흐름', () => {
  test('승인과 반려 버튼은 서버 권한을 서로 독립적으로 따른다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.reviewPermissions = { can_approve: false, can_reject: true };
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/review?id=${reviewId}`);
    await expect(page.getByRole('heading', { name: '주간 운영 보고서' })).toBeVisible();

    await expect(page.getByRole('button', { name: '내부 승인', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: '반려', exact: true }).click();
    await expect(page.getByRole('button', { name: '반려 확정' })).toBeDisabled();
    await page.getByRole('checkbox').check();
    await page.getByLabel('반려 사유').fill('검토 의견');
    await expect(page.getByRole('button', { name: '반려 확정' })).toBeEnabled();
    expect(api.approveAttempts).toBe(0);
    expect(api.rejectAttempts).toBe(0);
  });

  test('반려 불가 응답이어도 서버가 허용한 승인은 가능하다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.reviewPermissions = { can_approve: true, can_reject: false };
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/review?id=${reviewId}`);
    await expect(page.getByRole('heading', { name: '주간 운영 보고서' })).toBeVisible();

    await expect(page.getByRole('button', { name: '내부 승인', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: '반려', exact: true })).toBeDisabled();
    expect(api.approveAttempts).toBe(0);
    expect(api.rejectAttempts).toBe(0);
  });

  test('서버의 CLASSIFICATION_DENIED 뒤 승인을 잠그고 반려 권한은 유지한다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.reviewPermissions = { can_approve: true, can_reject: true };
    api.denyApprovalByClassification = true;
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/review?id=${reviewId}`);
    await expect(page.getByRole('heading', { name: '주간 운영 보고서' })).toBeVisible();

    const approve = page.getByRole('button', { name: '내부 승인', exact: true });
    await expect(approve).toBeEnabled();
    page.once('dialog', (dialog) => dialog.accept());
    await approve.click();
    const classificationNotice = page
      .locator('.review-detail [role="alert"]')
      .filter({ hasText: '보고서의 기밀 분류 또는 확인 상태에 따라 서버가 승인을 차단했습니다.' })
      .first();
    await expect(classificationNotice).toContainText(
      '보고서의 기밀 분류 또는 확인 상태에 따라 서버가 승인을 차단했습니다. 최신 승인 권한을 확인한 뒤 다시 진행하세요.',
    );
    await expect(approve).toBeDisabled();
    await expect(page.getByRole('button', { name: '반려', exact: true })).toBeEnabled();
    expect(api.approveAttempts).toBe(1);
    expect(api.rejectAttempts).toBe(0);
    await expect(page.getByText('승인 및 전달이 완료되었습니다.')).toHaveCount(0);

    api.reviewPermissions = { can_approve: false, can_reject: true };
    await page.getByRole('button', { name: '최신 승인 권한 다시 확인' }).click();
    await expect.poll(() => api.reviewReads).toBe(2);
    await expect(approve).toBeDisabled();
    await expect(
      page
        .locator('.review-detail [role="alert"]')
        .filter({ hasText: '현재 승인 권한이 확인되지 않았습니다.' }),
    ).toContainText('현재 승인 권한이 확인되지 않았습니다.');
    expect(api.approveAttempts).toBe(1);

    api.reviewPermissions = { can_approve: true, can_reject: true };
    await page.getByRole('button', { name: '최신 승인 권한 다시 확인' }).click();
    await expect.poll(() => api.reviewReads).toBe(3);
    await expect(
      page
        .locator('.review-detail [role="alert"]')
        .filter({ hasText: '현재 승인 권한이 확인되지 않았습니다.' }),
    ).toHaveCount(0);
    await expect(approve).toBeEnabled();
    expect(api.approveAttempts).toBe(1);
  });

  test('검토 결정 409는 승인·반려를 막고 명시적 최신 조회 뒤 서버 상태를 반영한다', async ({
    page,
  }) => {
    const api = new ReviewFlowApi(personas[0]);
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/review?id=${reviewId}`);
    await expect(page.getByRole('heading', { name: '주간 운영 보고서' })).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    const approve = page.getByRole('button', { name: '내부 승인', exact: true });
    await approve.click();

    await expect(page.locator('.review-detail > [role="status"]')).toContainText(
      '검토 상태가 변경되었습니다. 최신 검토 상세를 확인한 뒤 다시 판단하세요.',
    );
    await expect(approve).toBeDisabled();
    await expect(page.getByRole('button', { name: '반려', exact: true })).toBeDisabled();
    await expect(approve).toHaveAttribute('id', 'flow-practice-review-approve');
    await expect(page.locator('.error[role="alert"]')).toContainText('서비스 응답 오류 (409)');
    expect(api.approveAttempts).toBe(1);
    expect(api.reviewReads).toBe(1);

    await page.getByRole('button', { name: '최신 검토 상태 다시 조회' }).click();
    await expect.poll(() => api.reviewReads).toBe(2);
    await expect(page.locator('.review-detail > [role="status"]')).toHaveCount(0);
    await expect(approve).toBeDisabled();
    expect(api.approveAttempts).toBe(1);
  });

  test('반려 409 뒤 최신 버전을 조회하면 이전 반려 대상과 사유를 지우고 새 판단을 요구한다', async ({
    page,
  }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.refreshToNewRevision = true;
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/review?id=${reviewId}`);
    await expect(page.getByRole('heading', { name: '주간 운영 보고서' })).toBeVisible();

    await page.getByRole('button', { name: '반려', exact: true }).click();
    await page.getByRole('checkbox').check();
    await page.getByLabel('반려 사유').fill('이전 버전의 반려 사유');
    await page.getByRole('button', { name: '반려 확정' }).click();

    await expect(page.locator('.error[role="alert"]')).toContainText('서비스 응답 오류 (409)');
    expect(api.rejectAttempts).toBe(1);
    expect(api.rejectBodies[0]).toEqual({
      expected_revision_id: revisionId,
      section_ids: ['section-1'],
      reason: '이전 버전의 반려 사유',
    });
    await expect(page.getByRole('button', { name: '반려', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: '최신 검토 상태 다시 조회' }).click();
    await expect(page.getByRole('heading', { name: '주간 운영 보고서 v2' })).toBeVisible();

    await page.getByRole('button', { name: '반려', exact: true }).click();
    const newTarget = page.getByRole('checkbox');
    await expect(newTarget).toHaveCount(1);
    await expect(newTarget).not.toBeChecked();
    const reason = page.getByLabel('반려 사유');
    await expect(reason).toHaveValue('');
    await expect(page.getByRole('button', { name: '반려 확정' })).toBeDisabled();

    await newTarget.check();
    await reason.fill('새 버전 기준으로 다시 확인한 사유');
    await page.getByRole('button', { name: '반려 확정' }).click();
    await expect.poll(() => api.rejectAttempts).toBe(2);
    expect(api.rejectBodies[1]).toEqual({
      expected_revision_id: nextRevisionId,
      section_ids: ['section-2'],
      reason: '새 버전 기준으로 다시 확인한 사유',
    });
  });

  test('L3 개인 보고서는 완료할 수 있지만 개인 PDF 출력은 차단한다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.report.classification = {
      ...api.report.classification,
      current_classification: 'L3',
      effective_classification: 'L3',
    };
    const revision = api.report.current_revision;
    if (!revision) throw new Error('개인 완료 회귀 시험에 보고서 버전이 없습니다.');
    api.report.current_revision = { ...revision, completion_policy: 'private_finalize' };
    api.run = { ...api.run, completion_policy: 'private_finalize' };
    api.outputs = [
      {
        id: outputId,
        revision_id: revision.id,
        audience_key: 'personal',
        config_digest: 'd'.repeat(64),
        file: pdf,
        author_name: personas[0].label,
        purpose: 'personal_export',
      },
    ];
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    const finalize = page.getByRole('button', { name: '개인 보고서 확정', exact: true });
    await expect(finalize).toBeEnabled();
    await finalize.click();
    await expect.poll(() => api.personalFinalized).toBe(true);
    await expect(page.getByText('개인 보고서가 완료되었습니다.')).toBeVisible();
    const personalPdf = page.getByRole('button', { name: '개인 PDF 만들기', exact: true });
    await expect(personalPdf).toBeDisabled();
    await expect(page.getByText('L3 기밀 보고서는 개인 PDF로 출력할 수 없습니다.')).toBeVisible();
    await expect(page.getByText('L3 기밀 보고서의 개인 PDF 다운로드는 제한됩니다.')).toBeVisible();
    await expect(page.getByRole('button', { name: `다운로드 · ${pdf.filename}` })).toHaveCount(0);
    expect(api.outputPrepareAttempts).toBe(0);
  });

  test('미확정 L2 개인 보고서는 완료 상태를 유지하고 개인 PDF와 기존 파일을 차단한다', async ({
    page,
  }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.report.classification = {
      ...api.report.classification,
      current_classification: 'L2',
      effective_classification: 'L2',
      confirmation_state: 'unconfirmed',
    };
    const revision = api.report.current_revision;
    if (!revision) throw new Error('개인 완료 회귀 시험에 보고서 버전이 없습니다.');
    api.report.current_revision = { ...revision, completion_policy: 'private_finalize' };
    api.run = { ...api.run, completion_policy: 'private_finalize' };
    api.outputs = [
      {
        id: outputId,
        revision_id: revisionId,
        audience_key: 'personal',
        config_digest: 'd'.repeat(64),
        file: pdf,
        author_name: personas[0].label,
        purpose: 'personal_export',
      },
    ];
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    await page.getByRole('button', { name: '개인 보고서 확정', exact: true }).click();
    await expect.poll(() => api.personalFinalized).toBe(true);
    await expect(page.getByText('개인 보고서가 완료되었습니다.')).toBeVisible();
    await expect(page.getByRole('button', { name: '개인 PDF 만들기', exact: true })).toBeDisabled();
    await expect(
      page.getByText('등급 확인이 끝날 때까지 개인 PDF 출력이 제한됩니다.'),
    ).toBeVisible();
    await expect(
      page.getByText('등급 확인이 끝날 때까지 개인 PDF 다운로드가 제한됩니다.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: `다운로드 · ${pdf.filename}` })).toHaveCount(0);
    expect(api.outputReads).toBe(0);
    expect(api.outputPrepareAttempts).toBe(0);
  });

  test('확정 L2 개인 보고서는 PDF 준비를 허용하지만 기존 파일 다운로드를 막는다', async ({
    page,
  }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.report.classification = {
      ...api.report.classification,
      current_classification: 'L2',
      effective_classification: 'L2',
      confirmation_state: 'confirmed',
    };
    const revision = api.report.current_revision;
    if (!revision) throw new Error('개인 완료 회귀 시험에 보고서 버전이 없습니다.');
    api.report.current_revision = { ...revision, completion_policy: 'private_finalize' };
    api.run = { ...api.run, completion_policy: 'private_finalize' };
    api.outputs = [
      {
        id: outputId,
        revision_id: revision.id,
        audience_key: 'personal',
        config_digest: 'd'.repeat(64),
        file: pdf,
        author_name: personas[0].label,
        purpose: 'personal_export',
      },
    ];
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    await page.getByRole('button', { name: '개인 보고서 확정', exact: true }).click();
    await expect.poll(() => api.personalFinalized).toBe(true);
    await expect(page.getByRole('button', { name: '개인 PDF 만들기', exact: true })).toBeEnabled();
    await expect(
      page.getByText('L2 내부용 보고서의 개인 PDF 다운로드는 제한됩니다.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: `다운로드 · ${pdf.filename}` })).toHaveCount(0);
    expect(api.outputReads).toBe(0);
  });

  for (const persona of personas) {
    test(`${persona.label}에서 미확정 차단부터 검토 요청까지 동일하게 동작한다`, async ({
      page,
    }) => {
      const api = new ReviewFlowApi(persona);
      await page.addInitScript(() => {
        Object.defineProperty(window, 'EventSource', {
          configurable: true,
          value: class extends EventTarget {
            static readonly CONNECTING = 0;
            static readonly OPEN = 1;
            static readonly CLOSED = 2;
            readonly CONNECTING = 0;
            readonly OPEN = 1;
            readonly CLOSED = 2;
            readonly readyState = 1;
            readonly url = '/api/v1/events';
            readonly withCredentials = false;
            close() {}
          },
        });
        localStorage.setItem('haejwo.flow-practice-reviewer-ready', 'ready');
        localStorage.setItem(
          'haejwo.flow-practice-tour:review-preparation-00000000-0000-4000-8000-000000000001-setup',
          'seen',
        );
        localStorage.setItem(
          'haejwo.flow-practice-tour:review-preparation-00000000-0000-4000-8000-000000000001-ready',
          'seen',
        );
      });
      await page.route('**/api/v1/**', (route) => api.handle(route));
      await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

      const requestButton = page.getByRole('button', { name: '검토 요청 보내기', exact: true });
      await expect(requestButton).toBeDisabled();
      await expect(
        page.getByText('후속 업무 1건의 담당자와 증빙 조건을 확정해야 검토를 요청할 수 있습니다.'),
      ).toBeVisible();
      expect(api.requestReviewBodies).toHaveLength(0);

      const reportReadsBeforeEdit = api.reportReads;
      await page.getByRole('button', { name: '후속 업무 수정하기', exact: true }).click();
      await expect(page.getByRole('tab', { name: '후속 업무', exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      // 편집 시작 응답의 세션으로 편집기를 열고, 보고서 조회 캐시는 다시 요청하지 않습니다.
      expect(api.reportReads).toBe(reportReadsBeforeEdit);
      await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();
      await expect(
        page.getByText(
          '정식 버전을 확정할 수 없습니다. 후속 업무별 담당자와 증빙 조건을 확인하세요.',
        ),
      ).toBeVisible();
      await expect(page.getByText('서버 응답을 받았습니다. 최신 상태를 확인하세요.')).toHaveCount(
        0,
      );
      expect(api.commitAttempts).toBe(0);
      await page.getByLabel('보고서 제목', { exact: true }).fill('후속 업무 확정 보고서');
      await page.getByLabel('담당자 가입 ID', { exact: true }).fill(assignedUserId);
      await page.getByRole('button', { name: '증빙 조건 추가', exact: true }).click();
      await page.getByText('증빙 조건 · 조건 설명 추가', { exact: true }).click();
      await page.getByLabel('증빙 조건 설명', { exact: true }).fill('사용 안내 문서를 제출합니다.');
      await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();

      await expect(page.getByRole('heading', { name: '후속 업무 확정 보고서' })).toBeVisible();
      await expect.poll(() => api.reportReads).toBeGreaterThan(1);
      await expect(page.getByRole('button', { name: /다음: 검토 요청 준비/ })).toBeEnabled();
      expect(api.report.current_revision?.id).toBe(nextRevisionId);
      expect(api.confirmedDraft?.body.followups[0]).not.toHaveProperty('assignee_candidates');
      expect(api.confirmedDraft?.body.followups[0]).not.toHaveProperty('deadline_candidate');
      expect(api.confirmedDraft?.body.followups[0]).not.toHaveProperty('condition_candidate');

      await page.getByRole('button', { name: /다음: 검토 요청 준비/ }).click();
      await page.getByLabel('검토자 닉네임', { exact: true }).fill(persona.reviewerNickname);
      await page.getByRole('button', { name: '정확한 닉네임으로 찾기', exact: true }).click();
      await page.getByRole('button', { name: '이 검토자 선택', exact: true }).click();
      await page.getByRole('button', { name: '검토자 지정', exact: true }).click();
      await page.getByRole('button', { name: '전달용 PDF 준비', exact: true }).click();
      await expect(page.getByText('검토용 보고서.pdf')).toBeVisible();
      await expect(requestButton).toBeEnabled();
      await requestButton.click();

      await expect(
        page.getByText('검토 요청이 접수되어 검토자 응답을 기다리고 있습니다.'),
      ).toBeVisible();
      expect(api.requestReviewBodies).toEqual([
        { expected_revision_id: nextRevisionId, output_ids: [outputId] },
      ]);
    });
  }

  test('L3 기밀 보고서는 PDF 준비와 검토 요청을 모두 차단한다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.report.classification = {
      ...api.report.classification,
      current_classification: 'L3',
      effective_classification: 'L3',
    };
    await page.addInitScript(() => {
      Object.defineProperty(window, 'EventSource', {
        configurable: true,
        value: class extends EventTarget {
          static readonly CONNECTING = 0;
          static readonly OPEN = 1;
          static readonly CLOSED = 2;
          readonly readyState = 1;
          close() {}
        },
      });
    });
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    await expect(page.getByRole('button', { name: '전달용 PDF 준비', exact: true })).toBeDisabled();
    await expect(
      page.getByRole('button', { name: '검토 요청 보내기', exact: true }),
    ).toBeDisabled();
    const policyGuidance = page.getByText(
      'L3 기밀 보고서는 검토용 PDF 준비와 검토 요청을 진행할 수 없습니다.',
      { exact: true },
    );
    await expect(policyGuidance).toHaveCount(2);
    await expect(policyGuidance.first()).toBeVisible();
    expect(api.requestReviewBodies).toHaveLength(0);
  });

  test('미확정 L2는 검토용 PDF 준비·기존 파일·검토 요청을 차단한다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.report.classification = {
      ...api.report.classification,
      current_classification: 'L2',
      effective_classification: 'L2',
      confirmation_state: 'unconfirmed',
    };
    api.outputs = [
      {
        id: outputId,
        revision_id: revisionId,
        audience_key: 'recipient@example.test',
        config_digest: 'd'.repeat(64),
        file: pdf,
        author_name: personas[0].label,
        purpose: 'review',
      },
    ];
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    await expect(page.getByRole('button', { name: '전달용 PDF 준비', exact: true })).toBeDisabled();
    await expect(
      page.getByRole('button', { name: '검토 요청 보내기', exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByText(
        '등급 확인이 완료되기 전에는 검토용 PDF 준비와 검토 요청을 진행할 수 없습니다.',
        { exact: true },
      ),
    ).toHaveCount(2);
    await expect(page.getByRole('button', { name: `다운로드 · ${pdf.filename}` })).toHaveCount(0);
    expect(api.outputReads).toBe(0);
    expect(api.outputPrepareAttempts).toBe(0);
    expect(api.requestReviewBodies).toHaveLength(0);
  });

  test('확정 L2 검토용 PDF는 준비할 수 있지만 파일 다운로드 링크는 숨긴다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.report.classification = {
      ...api.report.classification,
      current_classification: 'L2',
      effective_classification: 'L2',
      confirmation_state: 'confirmed',
    };
    api.outputs = [
      {
        id: outputId,
        revision_id: revisionId,
        audience_key: 'recipient@example.test',
        config_digest: 'd'.repeat(64),
        file: pdf,
        author_name: personas[0].label,
        purpose: 'review',
      },
    ];
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    await expect(page.getByRole('button', { name: '전달용 PDF 준비', exact: true })).toBeEnabled();
    await expect(
      page.getByText(
        'L2 내부용 PDF는 검토용으로 준비할 수 있지만 파일 다운로드는 허용되지 않습니다.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: `다운로드 · ${pdf.filename}` })).toHaveCount(0);
    await expect.poll(() => api.outputReads).toBeGreaterThan(0);
    expect(api.outputPrepareAttempts).toBe(0);
    expect(api.requestReviewBodies).toHaveLength(0);
  });

  test('PDF 준비 202 응답은 대시보드 재조회와 분리하고 출력 목록을 갱신한다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'EventSource', {
        configurable: true,
        value: class extends EventTarget {
          static readonly CONNECTING = 0;
          static readonly OPEN = 1;
          static readonly CLOSED = 2;
          readonly readyState = 1;
          close() {}
        },
      });
    });
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);
    await expect(page.getByRole('button', { name: '전달용 PDF 준비', exact: true })).toBeEnabled();
    const initialOutputReads = api.outputReads;
    api.holdDashboardRefresh = true;

    await page.getByRole('button', { name: '전달용 PDF 준비', exact: true }).click();

    await expect(
      page.getByText('PDF 준비 작업을 접수했습니다. 준비된 파일을 확인하세요.'),
    ).toBeVisible();
    await expect.poll(() => api.outputReads).toBeGreaterThan(initialOutputReads);
    await expect(page.getByText('검토용 보고서.pdf')).toBeVisible();
    api.releaseHeldDashboardRefresh();
  });

  test('재검수 요청 202 응답은 대시보드 재조회를 기다리지 않고 접수 상태를 보여준다', async ({
    page,
  }) => {
    const api = new ReviewFlowApi(personas[0]);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'EventSource', {
        configurable: true,
        value: class extends EventTarget {
          static readonly CONNECTING = 0;
          static readonly OPEN = 1;
          static readonly CLOSED = 2;
          readonly readyState = 1;
          close() {}
        },
      });
    });
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);
    await page.getByRole('button', { name: '후속 업무 수정하기', exact: true }).click();
    await page.getByLabel('보고서 제목', { exact: true }).fill('재검수 접수 확인');
    api.holdDashboardRefresh = true;

    await page.getByRole('button', { name: '임시본 재검수', exact: true }).click();

    await expect(page.getByText('저장된 임시본 재검수 요청을 접수했습니다.')).toBeVisible();
    expect(api.recheckRequests).toBe(1);
    api.releaseHeldDashboardRefresh();
  });

  test('편집 시작 요청이 실패하면 보고서 화면과 기존 조회 상태를 유지한다', async ({ page }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.failStartEdit = true;
    await page.addInitScript(() => {
      Object.defineProperty(window, 'EventSource', {
        configurable: true,
        value: class extends EventTarget {
          static readonly CONNECTING = 0;
          static readonly OPEN = 1;
          static readonly CLOSED = 2;
          readonly readyState = 1;
          close() {}
        },
      });
    });
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=draft`);

    await expect(page.getByRole('button', { name: '보고서 수정', exact: true })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const reportReadsBeforeEdit = api.reportReads;
    await page.getByRole('button', { name: '보고서 수정', exact: true }).click();

    await expect(page.locator('.error[role="alert"]')).toContainText('서비스 응답 오류 (503)');
    await expect(page.getByRole('heading', { name: '주간 운영 보고서' })).toBeVisible();
    await expect(page.getByRole('tab', { name: '후속 업무', exact: true })).toHaveCount(0);
    expect(api.reportReads).toBe(reportReadsBeforeEdit);
  });

  test('정식 확정 후 보고서 재조회가 실패하면 오류와 다시 조회 동작을 보여준다', async ({
    page,
  }) => {
    const api = new ReviewFlowApi(personas[0]);
    api.failReportReadAfterCommit = true;
    await page.addInitScript(() => {
      Object.defineProperty(window, 'EventSource', {
        configurable: true,
        value: class extends EventTarget {
          static readonly CONNECTING = 0;
          static readonly OPEN = 1;
          static readonly CLOSED = 2;
          readonly readyState = 1;
          close() {}
        },
      });
    });
    await page.route('**/api/v1/**', (route) => api.handle(route));
    await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

    await page.getByRole('button', { name: '후속 업무 수정하기', exact: true }).click();
    await page.getByLabel('보고서 제목', { exact: true }).fill('재조회 실패 보고서');
    await page.getByLabel('담당자 가입 ID', { exact: true }).fill(assignedUserId);
    await page.getByRole('button', { name: '증빙 조건 추가', exact: true }).click();
    await page.getByText('증빙 조건 · 조건 설명 추가', { exact: true }).click();
    await page.getByLabel('증빙 조건 설명', { exact: true }).fill('사용 안내 문서를 제출합니다.');
    await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();

    await expect(page.getByRole('button', { name: '다시 조회', exact: true })).toBeVisible();
    await expect(page.locator('.error[role="alert"]')).toContainText('서비스 응답 오류 (503)');
    expect(api.report.current_revision?.id).toBe(nextRevisionId);
    expect(api.reportReads).toBeGreaterThan(1);

    await page.getByRole('button', { name: '다시 조회', exact: true }).click();
    await expect(page.getByRole('heading', { name: '재조회 실패 보고서' })).toBeVisible();
    await expect(page.getByRole('button', { name: /다음: 검토 요청 준비/ })).toBeEnabled();
  });
});
