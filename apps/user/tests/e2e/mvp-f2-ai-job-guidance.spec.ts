import { expect, test } from '@playwright/test';

const userId = '11111111-1111-4111-8111-111111111111';
const runId = '22222222-2222-4222-8222-222222222222';
const requestId = '33333333-3333-4333-8333-333333333333';
const reportId = '77777777-7777-4777-8777-777777777777';
const revisionId = '88888888-8888-4888-8888-888888888888';
const editId = '99999999-9999-4999-8999-999999999999';
const recheckJobId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const blockedJobs = [
  {
    id: '44444444-4444-4444-8444-444444444444',
    kind: 'generate_report',
    code: 'COMPANY_AI_BUDGET_EXCEEDED',
    message: '회사 AI 일간 예산 한도를 초과했습니다.',
    resolutionOwner: 'operator',
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    kind: 'generate_report',
    code: 'COMPANY_AI_BUDGET_CONFIG_UNAVAILABLE',
    message: '회사 AI 일·월 예산 한도 설정이 필요합니다.',
    resolutionOwner: 'operator',
  },
  {
    id: '66666666-6666-4666-8666-666666666666',
    kind: 'extract_document',
    code: 'AI_POLICY_BLOCKED',
    message: '현재 자료의 기밀·외부 전송 정책으로 AI 호출을 진행할 수 없습니다.',
    resolutionOwner: 'user',
  },
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab',
    kind: 'generate_report',
    code: 'SENSITIVE_DATA_BLOCKED',
    message: '보호값-시험문자열-차단',
    resolutionOwner: 'user',
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc',
    kind: 'generate_report',
    code: 'SENSITIVE_CHECK_UNAVAILABLE',
    message: '보호값-시험문자열-검사불가',
    resolutionOwner: 'operator',
  },
] as const;

const guidance = [
  '호출을 반복하지 말고 기간 갱신 또는 승인된 운영 설정 변경 후 다시 확인합니다.',
  '검증된 운영 설정이 복구될 때까지 AI 제공자 호출을 보류합니다.',
  '금지된 입력이나 정책을 확인합니다. 정책을 우회해 자동 재시도하지 않아야 합니다.',
  '원본 값은 표시하지 않습니다. 자동 재시도하지 말고 원문·본문을 수정한 뒤 새 버전으로 다시 진행합니다.',
  '통과 처리하거나 자동 재시도하지 않습니다. 검사 모듈 복구 후 다시 진행합니다.',
];

test('비동기 예산·정책 차단 작업은 실제 오류와 안내를 표시하고 재시도하지 않는다', async ({
  page,
}) => {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown, status = 200, headers?: Record<string, string>) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
      });

    if (path === '/me')
      return envelope(
        {
          id: userId,
          display_name: 'AI 오류 확인 사용자',
          email: 'ai-errors@example.test',
          timezone: 'Asia/Seoul',
          status: 'active',
          is_org_admin: false,
          state_version: 1,
          admin_org_ids: [],
          is_service_admin: false,
        },
        200,
        { 'x-csrf-token': 'test-csrf' },
      );

    if (path === '/dashboard')
      return envelope({
        active_run: {
          id: runId,
          workflow_id: userId,
          kind: 'initial',
          status: 'blocked',
          input_modes: ['direct'],
          period_start: '2026-12-01T00:00:00Z',
          period_end: '2026-12-17T00:00:00Z',
          deadline_at: null,
          slot_held: true,
          state_version: 1,
          input_selection_closed_at: null,
          selection_finalized_at: null,
          input_ready: false,
          actor_scope: {
            owner: { kind: 'user', user_id: userId },
            context: { kind: 'personal' },
            assignee_user_id: userId,
            created_by: userId,
            authz_revision: 1,
          },
        },
        checklist: [],
        review_pending: [],
        defaults: {
          recipients: [],
          input_modes: ['direct'],
          input_source_ids: [],
          output_source_ids: [],
        },
        templates: [],
        company_contexts: [],
      });

    if (path === `/runs/${runId}`)
      return envelope({
        id: runId,
        workflow_id: userId,
        kind: 'initial',
        status: 'blocked',
        input_modes: ['direct'],
        period_start: '2026-12-01T00:00:00Z',
        period_end: '2026-12-17T00:00:00Z',
        deadline_at: null,
        slot_held: true,
        state_version: 1,
        input_selection_closed_at: null,
        selection_finalized_at: null,
        input_ready: false,
        actor_scope: {
          owner: { kind: 'user', user_id: userId },
          context: { kind: 'personal' },
          assignee_user_id: userId,
          created_by: userId,
          authz_revision: 1,
        },
      });

    if (path === `/workflows/${userId}`) return envelope({ id: userId, latest_report_id: null });

    if (path === `/runs/${runId}/jobs`)
      return envelope({
        items: blockedJobs.map((job) => ({
          id: job.id,
          kind: job.kind,
          target_id: runId,
          status: 'blocked',
          attempt_count: 1,
          next_attempt_at: null,
          error_code: job.code,
          result_ref: null,
          error: {
            code: job.code,
            message: job.message,
            request_id: requestId,
            retryable: false,
            origin: 'backend',
            resolution_owner: job.resolutionOwner,
            stage: 'other',
            external_result: 'not_applicable',
          },
        })),
        next_cursor: null,
      });

    if (path === `/runs/${runId}/inputs`) return envelope({ items: [], next_cursor: null });
    if (path === '/sync')
      return envelope({
        state_version: 1,
        server_time: '2026-12-17T00:00:00Z',
        active_run: null,
        requests: [],
        review_pending: [],
        pending_pc_commands: [],
      });
    return envelope({ items: [], next_cursor: null });
  });

  await page.goto('/');
  await page.getByRole('link', { name: '진행 중인 업무 전체 보기' }).click();
  await expect(page).toHaveURL(/view=active/);
  await page
    .getByRole('region', { name: '진행 중인 업무 목록' })
    .getByRole('button', { name: '업무 열기', exact: true })
    .click();
  const runPanel = page
    .getByRole('group')
    .filter({ has: page.getByRole('heading', { name: '처리 현황' }) });

  for (const job of blockedJobs.slice(0, 3)) {
    await expect(runPanel.getByText(job.message)).toBeVisible();
  }
  await expect(page.getByText('보호값-시험문자열-차단')).toHaveCount(0);
  await expect(page.getByText('보호값-시험문자열-검사불가')).toHaveCount(0);
  for (const text of guidance) await expect(runPanel.getByText(text)).toBeVisible();
  await expect(runPanel.getByRole('button', { name: '실패 단계 복구' })).toHaveCount(0);
  await expect(runPanel.getByText('성공', { exact: true })).toHaveCount(0);
});

for (const holdCode of ['SENSITIVE_DATA_BLOCKED', 'SENSITIVE_CHECK_UNAVAILABLE'] as const) {
  test(`${holdCode} 임시 저장 보류 후 입력을 유지하고 명시적으로 복구한다`, async ({ page }) => {
    test.setTimeout(60_000);
    let saves = 0;
    const saveStatuses: number[] = [];
    let conflictOnNextHeartbeat = false;
    let heartbeatAttempts = 0;
    const heartbeatStatuses: number[] = [];
    const policyError = {
      code: 'AI_POLICY_BLOCKED',
      message: '현재 자료의 기밀·외부 전송 정책으로 AI 호출을 진행할 수 없습니다.',
      request_id: requestId,
      retryable: false,
      origin: 'backend',
      resolution_owner: 'user',
      stage: 'other',
      external_result: 'not_applicable',
    };
    const legacyBody = {
      sections: [
        {
          id: 'summary',
          order: 1,
          title: '요약',
          text: '확인할 내용',
          source_refs: [],
          tables: [],
        },
      ],
      followups: [],
    };
    const deliveryConfig = {
      recipients: [],
      attachment_ref_ids: [],
      output_format: 'pdf',
      output_source_ids: [],
    };
    const revision = {
      id: revisionId,
      report_id: reportId,
      version_no: 1,
      display_label: null,
      title: '기밀 정책 안내 확인',
      body: legacyBody,
      delivery_config: deliveryConfig,
      parent_revision_id: null,
      expires_at: '2027-03-17T00:00:00Z',
      template_id: null,
      completion_policy: 'independent_review',
      access_mode: 'editor',
      actor_scope: {
        owner: { kind: 'user', user_id: userId },
        context: { kind: 'personal' },
        assignee_user_id: userId,
        created_by: userId,
        authz_revision: 1,
      },
    };
    const editSession = {
      id: editId,
      report_id: reportId,
      base_revision_id: revisionId,
      status: 'editing',
      draft_version: 1,
      dirty: false,
      heartbeat_expires_at: '2026-12-18T00:00:00Z',
      approval_conflict_id: null,
      draft: { title: revision.title, body: legacyBody, delivery_config: deliveryConfig },
    };
    let savedDraft = editSession.draft;
    let savedDraftVersion = editSession.draft_version;

    await page.route('**/api/v1/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, '');
      const envelope = (data: unknown, status = 200, headers?: Record<string, string>) =>
        route.fulfill({
          status,
          headers,
          contentType: 'application/json',
          body: JSON.stringify({
            data,
            request_id: requestId,
            server_time: '2026-12-17T00:00:00Z',
          }),
        });

      if (path === '/me')
        return envelope(
          {
            id: userId,
            display_name: 'AI 오류 확인 사용자',
            email: 'ai-errors@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          },
          200,
          { 'x-csrf-token': 'test-csrf' },
        );
      if (path === '/dashboard')
        return envelope({
          active_run: null,
          checklist: [],
          review_pending: [],
          defaults: {
            recipients: [],
            input_modes: ['direct'],
            input_source_ids: [],
            output_source_ids: [],
          },
          templates: [],
          company_contexts: [],
        });
      if (path === `/reports/${reportId}`)
        return envelope({
          id: reportId,
          workflow_id: userId,
          latest_revision_id: revisionId,
          current_revision: revision,
          state_version: 1,
          reviewer_assignment: null,
          classification: {
            current_classification: 'L2',
            effective_classification: 'L2',
            confirmation_state: 'confirmed',
            owner_only_read: false,
            sole_viewer_user_id: null,
            policy_version: 1,
          },
        });
      if (path === `/workflows/${userId}`)
        return envelope({
          id: userId,
          latest_report_id: reportId,
          active_run_id: runId,
          created_at: '2026-12-17T00:00:00Z',
        });
      if (path === `/runs/${runId}`)
        return envelope({
          id: runId,
          workflow_id: userId,
          kind: 'initial',
          status: 'editing',
          input_modes: ['direct'],
          period_start: '2026-12-01T00:00:00Z',
          period_end: '2026-12-17T00:00:00Z',
          deadline_at: null,
          slot_held: true,
          state_version: 1,
          input_selection_closed_at: '2026-12-17T00:00:00Z',
          selection_finalized_at: '2026-12-17T00:00:00Z',
          input_ready: true,
          actor_scope: {
            owner: { kind: 'user', user_id: userId },
            context: { kind: 'personal' },
            assignee_user_id: userId,
            created_by: userId,
            authz_revision: 1,
          },
        });
      if (path === `/reports/${reportId}/edits` && request.method() === 'POST')
        return envelope(editSession, 201);
      if (path === `/edits/${editId}/draft` && request.method() === 'PUT') {
        saves += 1;
        if (
          saves === 1 ||
          (holdCode === 'SENSITIVE_DATA_BLOCKED' && (saves === 2 || saves === 4))
        ) {
          if (saves === 4) conflictOnNextHeartbeat = true;
          const status = holdCode === 'SENSITIVE_DATA_BLOCKED' ? 422 : 503;
          saveStatuses.push(status);
          return route.fulfill({
            status,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                ...policyError,
                code: holdCode,
                message: '보호값-서버시험',
                retryable: false,
              },
            }),
          });
        }
        saveStatuses.push(200);
        savedDraft = request.postDataJSON().draft;
        savedDraftVersion += 1;
        return envelope({
          ...editSession,
          draft_version: savedDraftVersion,
          draft: savedDraft,
        });
      }
      if (path === `/edits/${editId}/heartbeat` && request.method() === 'POST') {
        heartbeatAttempts += 1;
        if (conflictOnNextHeartbeat) {
          conflictOnNextHeartbeat = false;
          heartbeatStatuses.push(409);
          return route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({
              error: {
                code: 'EDIT_VERSION_CONFLICT',
                message: '최신 저장 버전과 충돌했습니다.',
                request_id: requestId,
                retryable: false,
                origin: 'backend',
                resolution_owner: 'user',
                stage: 'editing',
                external_result: 'not_applicable',
              },
            }),
          });
        }
        heartbeatStatuses.push(200);
        return envelope({
          ...editSession,
          draft_version: savedDraftVersion,
          draft: savedDraft,
        });
      }
      if (path === `/edits/${editId}`)
        return envelope({
          ...editSession,
          draft_version: savedDraftVersion,
          draft: savedDraft,
        });
      if (path === `/reports/${reportId}/rechecks` && request.method() === 'POST')
        return envelope({ job_id: recheckJobId, status: 'blocked' }, 202);
      if (path === `/jobs/${recheckJobId}`)
        return envelope({
          id: recheckJobId,
          kind: 'check_report',
          target_id: revisionId,
          status: 'blocked',
          attempt_count: 1,
          next_attempt_at: null,
          error_code: policyError.code,
          result_ref: null,
          error: policyError,
        });
      if (path === '/sync')
        return envelope({
          state_version: 1,
          server_time: '2026-12-17T00:00:00Z',
          active_run: null,
          requests: [],
          review_pending: [],
          pending_pc_commands: [],
        });
      return envelope({ items: [], next_cursor: null });
    });

    await page.goto(`/?panel=report&id=${reportId}&stage=draft&modes=direct`);
    await page.getByRole('button', { name: '보고서 수정' }).click();
    const title = page.getByLabel('보고서 제목');
    await title.fill('보호값이 포함된 기존 입력');
    await expect.poll(() => saves, { timeout: 12_000 }).toBe(1);
    expect(saveStatuses).toEqual([holdCode === 'SENSITIVE_DATA_BLOCKED' ? 422 : 503]);
    await expect(
      page.getByText(
        holdCode === 'SENSITIVE_DATA_BLOCKED'
          ? '민감정보가 감지되어 작업이 중단되었습니다.'
          : '민감정보 검사를 완료하지 못해 작업이 보류되었습니다.',
      ),
    ).toBeVisible();
    await expect(title).toBeEnabled();
    await expect(title).toHaveValue('보호값이 포함된 기존 입력');
    await expect(page.getByText('보호값-서버시험')).toHaveCount(0);
    if (holdCode === 'SENSITIVE_CHECK_UNAVAILABLE')
      await expect(
        page.getByText(
          '민감정보 검사 서비스가 응답하지 않아 자동 저장을 중지했습니다. 검사 복구 후 다시 저장합니다.',
        ),
      ).toBeVisible();
    await page.waitForTimeout(5_500);
    expect(saves).toBe(1);

    if (holdCode === 'SENSITIVE_DATA_BLOCKED') {
      await title.fill('첫 번째 수정한 안전한 입력');
      await page.getByRole('button', { name: '수정한 내용 다시 저장' }).click();
      await expect.poll(() => saves).toBe(2);
      expect(saveStatuses).toEqual([422, 422]);
      await expect(title).toBeEnabled();
      await expect(title).toHaveValue('첫 번째 수정한 안전한 입력');
      await expect(
        page.getByText(
          '민감정보 검사로 임시 저장이 보류되었습니다. 내용을 수정한 뒤 직접 저장합니다.',
        ),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: '수정한 내용 다시 저장' })).toBeDisabled();
      await page.waitForTimeout(5_500);
      expect(saves).toBe(2);

      await title.fill('두 번째 수정한 안전한 입력');
      await page.getByRole('button', { name: '수정한 내용 다시 저장' }).click();
    } else {
      await expect(page.getByRole('button', { name: '검사 복구 후 다시 저장' })).toBeEnabled();
      await page.getByRole('button', { name: '검사 복구 후 다시 저장' }).click();
    }
    await expect.poll(() => saves).toBe(holdCode === 'SENSITIVE_DATA_BLOCKED' ? 3 : 2);
    expect(saveStatuses).toEqual(
      holdCode === 'SENSITIVE_DATA_BLOCKED' ? [422, 422, 200] : [503, 200],
    );
    await page.getByRole('button', { name: '작성 중', exact: true }).hover();
    await expect(page.getByText(/마지막 저장/)).toBeVisible();
    await expect(title).toHaveValue(
      holdCode === 'SENSITIVE_DATA_BLOCKED'
        ? '두 번째 수정한 안전한 입력'
        : '보호값이 포함된 기존 입력',
    );
    await page.getByRole('button', { name: '임시본 재검수' }).click();

    await expect(page.getByText(policyError.message)).toBeVisible();
    await expect(
      page.getByText(
        '금지된 입력이나 정책을 확인합니다. 정책을 우회해 자동 재시도하지 않아야 합니다.',
      ),
    ).toBeVisible();
    await expect(page.getByText('해결 필요')).toBeVisible();
    await expect(page.getByText('성공', { exact: true })).toHaveCount(0);

    if (holdCode === 'SENSITIVE_DATA_BLOCKED') {
      await title.fill('다시 차단되는 입력');
      await expect.poll(() => saves, { timeout: 6_000 }).toBe(4);
      expect(saveStatuses.at(-1)).toBe(422);
      await expect(title).toBeEnabled();
      await expect(
        page.getByText('서버 임시본과 충돌했습니다. 현재 입력은 유지됩니다.'),
      ).toBeVisible({ timeout: 15_000 });
      expect(heartbeatStatuses.at(-1)).toBe(409);
      await expect(
        page.getByText(
          '민감정보 검사로 임시 저장이 보류되었습니다. 내용을 수정한 뒤 직접 저장합니다.',
        ),
      ).toBeVisible();
      await expect(title).toHaveValue('다시 차단되는 입력');
      const conflictHeartbeatAttempts = heartbeatAttempts;
      await page.waitForTimeout(10_500);
      expect(heartbeatAttempts).toBe(conflictHeartbeatAttempts);
      expect(saves).toBe(4);
      expect(saveStatuses).toEqual([422, 422, 200, 422]);

      page.once('dialog', (dialog) => void dialog.accept());
      await page.getByRole('button', { name: '서버 임시본 불러오기' }).click();
      await expect(title).toHaveValue('두 번째 수정한 안전한 입력');
      await expect(
        page.getByText('서버 임시본과 충돌했습니다. 현재 입력은 유지됩니다.'),
      ).toHaveCount(0);
      await expect(
        page.getByText(
          '민감정보 검사로 임시 저장이 보류되었습니다. 내용을 수정한 뒤 직접 저장합니다.',
        ),
      ).toHaveCount(0);
      await page.waitForTimeout(5_500);
      expect(saves).toBe(4);
    }
  });
}
