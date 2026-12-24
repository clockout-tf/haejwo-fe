import { expect, type Page, test } from '@playwright/test';

const requestId = '11111111-1111-4111-8111-111111111111';
const reportId = '22222222-2222-4222-8222-222222222222';
const revisionId = '33333333-3333-4333-8333-333333333333';

async function mockReportClassification(
  page: Page,
  mode: 'owner_confirmation' | 'independent_review' | 'unavailable',
  requestStatus = 201,
  options: { holdUnrelatedRefresh?: boolean; failTargetRefresh?: boolean } = {},
) {
  let requestBody: unknown;
  let requestCalls = 0;
  let settingsReads = 0;
  let reportReads = 0;
  let releaseSettingsRefresh: () => void = () => {};
  let notifySettingsRefresh: () => void = () => {};
  const heldSettingsRefresh = new Promise<void>((resolve) => {
    releaseSettingsRefresh = resolve;
  });
  const settingsRefreshStarted = new Promise<void>((resolve) => {
    notifySettingsRefresh = resolve;
  });
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
      });
    if (path === '/me')
      return route.fulfill({
        status: 200,
        headers: { 'x-csrf-token': 'test-csrf' },
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: requestId,
            display_name: '작성자',
            email: 'owner@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    if (path === '/dashboard')
      return envelope({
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
    if (path === '/devices/heartbeat')
      return envelope({ id: requestId, last_seen_at: '2026-12-17T00:00:00Z' });
    if (path === '/settings') {
      settingsReads += 1;
      if (options.holdUnrelatedRefresh && requestCalls > 0 && settingsReads > 1) {
        notifySettingsRefresh();
        await heldSettingsRefresh;
      }
      return envelope({
        settings_version: 1,
        timezone: 'Asia/Seoul',
        defaults: {
          recipients: [],
          input_source_ids: [],
          output_source_ids: [],
          input_modes: ['direct'],
        },
        alarm_interval_min: 30,
        sound_enabled: false,
        all_alerts_excluded: false,
        deletion_default: 'ask',
        version_display: 'numeric',
        guide_progress: { step: 1, completed: true, skipped: false },
      });
    }
    if (path === '/workflows')
      return envelope({
        items: [
          {
            id: requestId,
            owner_id: requestId,
            active_run_id: null,
            latest_report_id: reportId,
            created_at: '2026-12-17T00:00:00Z',
          },
        ],
        next_cursor: null,
      });
    if (path === `/workflows/${requestId}`)
      return envelope({
        id: requestId,
        owner_id: requestId,
        active_run_id: null,
        latest_report_id: reportId,
        created_at: '2026-12-17T00:00:00Z',
      });
    if (path === `/reports/${reportId}`) {
      reportReads += 1;
      if (options.failTargetRefresh && requestCalls > 0 && reportReads > 1)
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'temporary_unavailable',
              message: '최신 보고서를 불러오지 못했습니다.',
              request_id: requestId,
              retryable: false,
              origin: 'backend',
              resolution_owner: 'backend',
              stage: 'review',
              external_result: 'not_applicable',
            },
            request_id: requestId,
            server_time: '2026-12-17T00:00:00Z',
          }),
        });
      return envelope({
        id: reportId,
        workflow_id: requestId,
        latest_revision_id: revisionId,
        current_revision: {
          id: revisionId,
          report_id: reportId,
          version_no: 1,
          display_label: 'v1',
          title: '기밀 보고서',
          body: { sections: [], followups: [] },
          delivery_config: {
            recipients: [],
            attachment_ref_ids: [],
            output_format: 'pdf',
            output_source_ids: [],
          },
          parent_revision_id: null,
          expires_at: '2027-01-01T00:00:00Z',
        },
        state_version: 1,
        reviewer_assignment: null,
        classification: {
          current_classification: 'L2',
          effective_classification: 'L2',
          confirmation_state: 'confirmed',
          owner_only_read: false,
          sole_viewer_user_id: null,
          policy_version: 2,
        },
      });
    }
    if (path === `/reports/${reportId}/classification/preview`)
      return envelope({
        change_mode: mode,
        current_classification: 'L2',
        effective_classification: 'L1',
        owner_only_read: false,
        sole_viewer_user_id: null,
        policy_version: 2,
        affected_report_count: 1,
        access_loss_user_count: 0,
        decision_due_at: null,
      });
    if (path === `/reports/${reportId}/classification/requests`) {
      requestCalls += 1;
      requestBody = route.request().postDataJSON();
      if (requestStatus !== 201)
        return route.fulfill({
          status: requestStatus,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'classification_denied',
              message: '본인 확인 요청을 승인할 수 없습니다.',
              request_id: requestId,
              retryable: false,
              origin: 'backend',
              resolution_owner: 'backend',
              stage: 'review',
              external_result: 'not_applicable',
            },
            request_id: requestId,
            server_time: '2026-12-17T00:00:00Z',
          }),
        });
      return envelope(
        {
          id: requestId,
          resource_type: 'report',
          resource_id: reportId,
          requested_classification: 'L1',
          current_classification: 'L2',
          effective_classification: 'L1',
          status: mode === 'owner_confirmation' ? 'owner_confirmed' : 'pending',
          can_decide: false,
          policy_version: 2,
          decision_due_at: null,
          effective_at: mode === 'owner_confirmation' ? '2026-12-17T00:00:00Z' : null,
        },
        requestStatus,
      );
    }
    return envelope({ items: [], next_cursor: null });
  });
  return {
    getRequestBody: () => requestBody,
    getRequestCalls: () => requestCalls,
    waitForSettingsRefresh: async (timeout = 750) =>
      Promise.race([
        settingsRefreshStarted.then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeout)),
      ]),
    releaseSettingsRefresh,
  };
}

async function openReportClassification(page: Page) {
  await page.goto('/?view=history');
  await page.getByRole('button', { name: '보고서', exact: true }).click();
  await page.getByRole('button', { name: '기밀 등급 변경 요청', exact: true }).click();
}

async function mockClassificationDecisionPermission(page: Page, canDecide?: boolean) {
  let decisionCalls = 0;
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api\/v1/, '');
    const data =
      path === '/me'
        ? {
            id: requestId,
            display_name: '사용자',
            email: 'user@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          }
        : path === '/dashboard'
          ? {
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
            }
          : path === '/classification-requests'
            ? {
                items: [
                  {
                    id: requestId,
                    resource_type: 'document',
                    resource_id: requestId,
                    resource_title: '영업 실적 원본',
                    requester_name: '김민지',
                    request_reason: '거래처 단가 보호',
                    current_classification: 'L1',
                    requested_classification: 'L2',
                    effective_classification: 'L1',
                    status: 'pending',
                    ...(canDecide === undefined ? {} : { can_decide: canDecide }),
                    policy_version: 7,
                    decision_due_at: null,
                    effective_at: null,
                  },
                ],
                next_cursor: null,
              }
            : {};
    if (path.endsWith('/decision')) decisionCalls += 1;
    return route.fulfill({
      status: 200,
      headers: path === '/me' ? { 'x-csrf-token': 'test-csrf' } : undefined,
      contentType: 'application/json',
      body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
    });
  });
  return { getDecisionCalls: () => decisionCalls };
}

test('서버가 결정 불가로 응답한 요청은 읽기 전용으로 표시한다', async ({ page }) => {
  const mock = await mockClassificationDecisionPermission(page, false);
  await page.goto('/review');
  await page.getByRole('tab', { name: /기밀 등급 승인/ }).click();

  await page.getByText('읽기 전용', { exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '문서 기밀 등급 변경' });
  await expect(dialog.getByText('영업 실적 원본')).toBeVisible();
  await expect(dialog.getByText('김민지')).toBeVisible();
  await expect(dialog.getByText('거래처 단가 보호')).toBeVisible();
  await expect(
    page.getByText('현재 계정에는 이 요청의 결정 권한이 없어 읽기 전용으로 표시합니다.'),
  ).toBeVisible();
  await expect(page.locator('.grade-request form')).toHaveCount(0);
  expect(mock.getDecisionCalls()).toBe(0);
});

test('can_decide 누락 계약 응답은 결정 UI를 렌더링하지 않는다', async ({ page }) => {
  const mock = await mockClassificationDecisionPermission(page);
  await page.goto('/review');
  await page.getByRole('tab', { name: /기밀 등급 승인/ }).click();

  await expect(
    page.getByRole('tabpanel').getByText('서버 응답을 확인하지 못했습니다.'),
  ).toBeVisible();
  await expect(page.locator('.grade-request form')).toHaveCount(0);
  expect(mock.getDecisionCalls()).toBe(0);
});

test('분류 승인 요청은 한 번 결정하고 성공 후 대기 목록을 갱신한다', async ({ page }) => {
  let listReads = 0;
  let dashboardReads = 0;
  let releaseDashboardRefresh = () => {};
  const dashboardRefresh = new Promise<void>((resolve) => {
    releaseDashboardRefresh = resolve;
  });
  let decisionCalls = 0;
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown, headers?: Record<string, string>) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers,
        body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
      });
    if (path === '/me')
      return envelope(
        {
          id: requestId,
          display_name: '검토자',
          email: 'review@example.test',
          timezone: 'Asia/Seoul',
          status: 'active',
          is_org_admin: false,
          state_version: 1,
          admin_org_ids: [],
          is_service_admin: false,
        },
        { 'x-csrf-token': 'test-csrf' },
      );
    if (path === '/dashboard') {
      dashboardReads += 1;
      if (dashboardReads > 1) await dashboardRefresh;
      return envelope({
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
      });
    }
    if (path === '/classification-requests') {
      listReads += 1;
      return envelope({
        items:
          listReads === 1
            ? [
                {
                  id: requestId,
                  resource_type: 'document',
                  resource_id: requestId,
                  current_classification: 'L1',
                  requested_classification: 'L2',
                  effective_classification: 'L1',
                  status: 'pending',
                  can_decide: true,
                  policy_version: 7,
                  decision_due_at: null,
                  effective_at: null,
                },
              ]
            : [],
        next_cursor: null,
      });
    }
    if (path === `/classification-requests/${requestId}/decision`) {
      decisionCalls += 1;
      return envelope({
        id: requestId,
        resource_type: 'document',
        resource_id: requestId,
        current_classification: 'L2',
        requested_classification: 'L2',
        effective_classification: 'L2',
        status: 'approved',
        can_decide: false,
        policy_version: 8,
        decision_due_at: null,
        effective_at: '2026-12-17T00:00:00Z',
      });
    }
    return envelope({ items: [], next_cursor: null });
  });

  try {
    await page.goto('/review');
    await page.getByRole('tab', { name: /기밀 등급 승인/ }).click();
    await expect(page.getByRole('tab', { name: /기밀 등급 승인/ })).toBeVisible();
    await page.getByText('검토하기', { exact: true }).click();
    await page.getByRole('combobox', { name: '결정' }).selectOption('approve');
    await page.getByLabel('결정 사유').fill('정책 검토 완료');
    await page.getByRole('button', { name: '승인하기' }).click();
    const toast = page.locator('.toast').filter({ hasText: '등급 변경 요청을 승인했습니다.' });
    await expect(toast).toBeVisible({ timeout: 2_000 });
    await expect(toast).toHaveCount(0, { timeout: 6000 });
    await expect(page.getByText('승인 대기 요청이 없습니다.')).toBeVisible();
    expect(decisionCalls).toBe(1);
    expect(listReads).toBeGreaterThanOrEqual(2);
    expect(dashboardReads).toBe(1);
  } finally {
    releaseDashboardRefresh();
  }
});

test('분류 결정 저장 성공과 대기 목록 갱신 실패를 구분하고 중복 결정을 막는다', async ({
  page,
}) => {
  let listReads = 0;
  let decisionCalls = 0;
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown, headers?: Record<string, string>) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers,
        body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
      });
    if (path === '/me')
      return envelope(
        {
          id: requestId,
          display_name: '검토자',
          email: 'review@example.test',
          timezone: 'Asia/Seoul',
          status: 'active',
          is_org_admin: false,
          state_version: 1,
          admin_org_ids: [],
          is_service_admin: false,
        },
        { 'x-csrf-token': 'test-csrf' },
      );
    if (path === '/dashboard')
      return envelope({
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
      });
    if (path === '/classification-requests') {
      listReads += 1;
      if (listReads > 1)
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'SENSITIVE_CHECK_UNAVAILABLE',
              message: '최신 목록을 확인할 수 없습니다.',
              request_id: requestId,
              retryable: false,
              origin: 'backend',
              resolution_owner: 'operator',
              stage: 'settings',
              external_result: 'not_applicable',
            },
            request_id: requestId,
            server_time: '2026-12-17T00:00:00Z',
          }),
        });
      return envelope({
        items: [
          {
            id: requestId,
            resource_type: 'document',
            resource_id: requestId,
            current_classification: 'L1',
            requested_classification: 'L2',
            effective_classification: 'L1',
            status: 'pending',
            can_decide: true,
            policy_version: 7,
            decision_due_at: null,
            effective_at: null,
          },
        ],
        next_cursor: null,
      });
    }
    if (path === `/classification-requests/${requestId}/decision`) {
      decisionCalls += 1;
      return envelope({
        id: requestId,
        resource_type: 'document',
        resource_id: requestId,
        current_classification: 'L2',
        requested_classification: 'L2',
        effective_classification: 'L2',
        status: 'approved',
        can_decide: false,
        policy_version: 8,
        decision_due_at: null,
        effective_at: '2026-12-17T00:00:00Z',
      });
    }
    return envelope({ items: [], next_cursor: null });
  });

  await page.goto('/review');
  await page.getByRole('tab', { name: /기밀 등급 승인/ }).click();
  await page.getByText('검토하기', { exact: true }).click();
  await page.getByRole('combobox', { name: '결정' }).selectOption('approve');
  await page.getByLabel('결정 사유').fill('정책 검토 완료');
  await page.getByRole('button', { name: '승인하기' }).click();
  await expect(page.getByText('등급 변경 요청을 승인했습니다.')).toBeVisible();
  await expect(page.getByText(/결정은 저장됐지만 대기 목록을 갱신하지 못했습니다/)).toBeVisible();
  await expect(page.getByRole('button', { name: '승인하기' })).toHaveCount(0);
  expect(decisionCalls).toBe(1);
  expect(listReads).toBe(2);
});

test('분류 결정의 409 충돌은 재요청 없이 오류로 표시한다', async ({ page }) => {
  let decisionCalls = 0;
  let listReads = 0;
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    if (path === '/me')
      return route.fulfill({
        status: 200,
        headers: { 'x-csrf-token': 'test-csrf' },
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: requestId,
            display_name: '검토자',
            email: 'review@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    if (path === '/dashboard')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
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
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    if (path === '/classification-requests') {
      listReads += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            items:
              listReads === 1
                ? [
                    {
                      id: requestId,
                      resource_type: 'document',
                      resource_id: requestId,
                      current_classification: 'L1',
                      requested_classification: 'L2',
                      effective_classification: 'L1',
                      status: 'pending',
                      can_decide: true,
                      policy_version: 7,
                      decision_due_at: null,
                      effective_at: null,
                    },
                  ]
                : [],
            next_cursor: null,
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    }
    if (path.endsWith('/decision')) {
      decisionCalls += 1;
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'CLASSIFICATION_CONFLICT',
            message: '정책 버전이 변경되었습니다.',
            request_id: requestId,
            retryable: false,
            origin: 'backend',
            resolution_owner: 'backend',
            stage: 'review',
            external_result: 'not_applicable',
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {},
        request_id: requestId,
        server_time: '2026-12-17T00:00:00Z',
      }),
    });
  });
  await page.goto('/review');
  await page.getByRole('tab', { name: /기밀 등급 승인/ }).click();
  await page.getByText('검토하기', { exact: true }).click();
  await page.getByRole('combobox', { name: '결정' }).selectOption('approve');
  await page.getByLabel('결정 사유').fill('정책 검토 완료');
  await page.getByRole('button', { name: '승인하기' }).click();
  await expect(page.getByText(/정책 버전이 변경되었습니다/)).toBeVisible();
  await expect(page.getByText('승인 대기 요청이 없습니다.')).toBeVisible();
  expect(decisionCalls).toBe(1);
  expect(listReads).toBeGreaterThanOrEqual(2);
});

test('보고서 등급 변경 409는 미리보기를 폐기하고 최신 보고서를 재조회하며 요청을 반복하지 않는다', async ({
  page,
}) => {
  const reportId = '22222222-2222-4222-8222-222222222222';
  const revisionId = '33333333-3333-4333-8333-333333333333';
  let reportReads = 0;
  let previewCalls = 0;
  let requestCalls = 0;
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
      });
    if (path === '/me')
      return route.fulfill({
        status: 200,
        headers: { 'x-csrf-token': 'test-csrf' },
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: requestId,
            display_name: '작성자',
            email: 'owner@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    if (path === '/dashboard')
      return envelope({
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
      });
    if (path === '/settings')
      return envelope({
        settings_version: 1,
        timezone: 'Asia/Seoul',
        defaults: {
          recipients: [],
          input_source_ids: [],
          output_source_ids: [],
          input_modes: ['direct'],
        },
        alarm_interval_min: 30,
        sound_enabled: false,
        all_alerts_excluded: false,
        deletion_default: 'ask',
        version_display: 'numeric',
        guide_progress: { step: 1, completed: true, skipped: false },
      });
    if (path === '/workflows')
      return envelope({
        items: [
          {
            id: requestId,
            owner_id: requestId,
            active_run_id: null,
            latest_report_id: reportId,
            created_at: '2026-12-17T00:00:00Z',
          },
        ],
        next_cursor: null,
      });
    if (path === `/reports/${reportId}`) {
      reportReads += 1;
      return envelope({
        id: reportId,
        workflow_id: requestId,
        latest_revision_id: revisionId,
        current_revision: {
          id: revisionId,
          report_id: reportId,
          version_no: 1,
          display_label: 'v1',
          title: '기밀 보고서',
          body: { sections: [], followups: [] },
          delivery_config: {
            recipients: [],
            attachment_ref_ids: [],
            output_format: 'pdf',
            output_source_ids: [],
          },
          parent_revision_id: null,
          expires_at: '2027-01-01T00:00:00Z',
        },
        state_version: 1,
        reviewer_assignment: null,
        classification: {
          current_classification: 'L2',
          effective_classification: 'L2',
          confirmation_state: 'confirmed',
          owner_only_read: false,
          sole_viewer_user_id: null,
          policy_version: 2,
        },
      });
    }
    if (path === `/reports/${reportId}/classification/preview`) {
      previewCalls += 1;
      if (previewCalls === 1) {
        return route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'CLASSIFICATION_CONFLICT',
              message: '미리보기 정책 버전이 변경되었습니다.',
              request_id: requestId,
              retryable: false,
              origin: 'backend',
              resolution_owner: 'backend',
              stage: 'review',
              external_result: 'not_applicable',
            },
            request_id: requestId,
            server_time: '2026-12-17T00:00:00Z',
          }),
        });
      }
      return envelope({
        change_mode: 'independent_review',
        current_classification: 'L2',
        effective_classification: 'L1',
        owner_only_read: false,
        sole_viewer_user_id: null,
        policy_version: 2,
        affected_report_count: 1,
        access_loss_user_count: 0,
        decision_due_at: null,
      });
    }
    if (path === `/reports/${reportId}/classification/requests`) {
      requestCalls += 1;
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'CLASSIFICATION_CONFLICT',
            message: '정책 버전이 변경되었습니다.',
            request_id: requestId,
            retryable: false,
            origin: 'backend',
            resolution_owner: 'backend',
            stage: 'review',
            external_result: 'not_applicable',
          },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    }
    return envelope({ items: [], next_cursor: null });
  });
  await page.goto('/?view=history');
  await page.getByRole('button', { name: '보고서', exact: true }).click();
  await page.getByRole('button', { name: '기밀 등급 변경 요청', exact: true }).click();
  await page.getByLabel('변경할 등급').selectOption('L1');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await expect(page.getByText('미리보기 정책 버전이 변경되었습니다.')).toBeVisible();
  expect(reportReads).toBeGreaterThanOrEqual(2);
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await expect(page.getByText('보고서 1건에 영향을 줍니다.')).toBeVisible();
  await page.getByLabel('변경 사유').fill('정책 검토 요청');
  await page.getByRole('button', { name: '변경 요청' }).click();
  await expect(page.getByText('정책 버전이 변경되었습니다.')).toBeVisible();
  await expect(page.getByText('보고서 1건에 영향을 줍니다.')).not.toBeVisible();
  expect(previewCalls).toBe(2);
  expect(requestCalls).toBe(1);
  expect(reportReads).toBeGreaterThanOrEqual(2);
});

test('본인 확인 모드는 선택·사유·미리보기를 유지하고 명시 확인한 뒤 owner_confirmation을 보낸다', async ({
  page,
}) => {
  const mock = await mockReportClassification(page, 'owner_confirmation');
  await openReportClassification(page);
  await page.getByLabel('변경할 등급').selectOption('L1');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await expect(page.getByText('본인 확인으로 등급 변경')).toHaveCount(0);
  await page.getByLabel('변경 사유').fill('개인 분류 조정');
  await expect(page.getByLabel(/이 자료의 기밀 등급만 변경합니다/)).toBeVisible();
  await expect(page.getByRole('button', { name: '직접 변경' })).toBeDisabled();
  await page.getByLabel(/이 자료의 기밀 등급만 변경합니다/).check();
  await page.getByRole('button', { name: '직접 변경' }).click();
  await expect(
    page.getByText('등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인합니다.'),
  ).toBeVisible();
  await expect(page.getByLabel('변경 사유')).toHaveValue('');
  expect(mock.getRequestBody()).toMatchObject({
    target_classification: 'L1',
    reason: '개인 분류 조정',
    expected_policy_version: 2,
    owner_confirmation: true,
  });
  expect(mock.getRequestCalls()).toBe(1);
});

test('본인 확인 API 실패는 오류로 표시하고 성공 상태로 바꾸지 않는다', async ({ page }) => {
  const mock = await mockReportClassification(page, 'owner_confirmation', 403);
  await openReportClassification(page);
  await page.getByLabel('변경할 등급').selectOption('L1');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await page.getByLabel('변경 사유').fill('개인 분류 조정');
  await page.getByLabel(/이 자료의 기밀 등급만 변경합니다/).check();
  await page.getByRole('button', { name: '직접 변경' }).click();
  await expect(page.getByText('본인 확인 요청을 승인할 수 없습니다.')).toBeVisible();
  await expect(page.getByText('직접 변경')).toBeVisible();
  expect(mock.getRequestCalls()).toBe(1);
});

test('불가 모드는 선택·사유·미리보기를 유지하고 변경 제출 동작을 노출하지 않는다', async ({
  page,
}) => {
  const mock = await mockReportClassification(page, 'unavailable');
  await openReportClassification(page);
  await page.getByLabel('변경할 등급').selectOption('L1');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await page.getByLabel('변경 사유').fill('정책 검토');
  await expect(page.getByText('현재 등급 변경 불가')).toBeVisible();
  await expect(page.getByRole('button', { name: '등급 변경 불가' })).toHaveCount(0);
  await expect(page.getByLabel('변경할 등급')).toHaveValue('L1');
  await expect(page.getByLabel('변경 사유')).toHaveValue('정책 검토');
  expect(mock.getRequestCalls()).toBe(0);
});

test('독립 검토 모드는 기존 요청 동작을 사용하고 owner 확인 필드를 생략한다', async ({ page }) => {
  const mock = await mockReportClassification(page, 'independent_review');
  await openReportClassification(page);
  await page.getByLabel('변경할 등급').selectOption('L1');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await page.getByLabel('변경 사유').fill('독립 검토 요청');
  await page.getByRole('button', { name: '변경 요청' }).click();
  await expect(
    page.getByText('등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인합니다.'),
  ).toBeVisible();
  expect(mock.getRequestBody()).toMatchObject({
    target_classification: 'L1',
    reason: '독립 검토 요청',
  });
  expect(mock.getRequestBody()).not.toHaveProperty('owner_confirmation');
  expect(mock.getRequestCalls()).toBe(1);
});

test('등급 요청 성공 안내는 무관한 조회 완료를 기다리지 않고 대상 갱신 실패를 별도로 알린다', async ({
  page,
}) => {
  const mock = await mockReportClassification(page, 'independent_review', 201, {
    holdUnrelatedRefresh: true,
  });
  try {
    await openReportClassification(page);
    await page.getByLabel('변경할 등급').selectOption('L1');
    await page.getByRole('button', { name: '영향 미리보기' }).click();
    await page.getByLabel('변경 사유').fill('독립 검토 요청');
    const requestResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.endsWith(`/reports/${reportId}/classification/requests`),
    );
    await page.getByRole('button', { name: '변경 요청' }).click();
    expect((await requestResponse).status()).toBe(201);
    await expect(
      page.getByText('등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인합니다.'),
    ).toBeVisible();
    expect(await mock.waitForSettingsRefresh()).toBe(false);
    expect(mock.getRequestCalls()).toBe(1);
  } finally {
    mock.releaseSettingsRefresh();
  }

  const failedRefreshMock = await mockReportClassification(page, 'independent_review', 201, {
    failTargetRefresh: true,
  });
  await openReportClassification(page);
  await page.getByLabel('변경할 등급').selectOption('L1');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await page.getByLabel('변경 사유').fill('독립 검토 요청');
  await page.getByRole('button', { name: '변경 요청' }).click();
  await expect(
    page.getByText('등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인합니다.'),
  ).toBeVisible();
  await expect(
    page.getByText(
      '등급 변경 요청은 저장됐습니다. 최신 상태를 불러오지 못했습니다. 목록에서 적용 상태를 확인합니다.',
    ),
  ).toBeVisible();
  expect(failedRefreshMock.getRequestCalls()).toBe(1);
});
