import { expect, test } from '@playwright/test';

const requestId = '11111111-1111-4111-8111-111111111111';
const runId = '22222222-2222-4222-8222-222222222222';

test('직접 업로드는 최초 등급 선택을 요구하고 선택 등급을 서버에 전달한다', async ({ page }) => {
  let attachBody: unknown;
  let uploadDigest: string | undefined;
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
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
          id: requestId,
          display_name: '입력자',
          email: 'input@example.test',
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
          kind: 'initial',
          status: 'collecting',
          input_modes: ['direct'],
          period_start: '2026-12-01T00:00:00Z',
          period_end: '2026-12-17T00:00:00Z',
          deadline_at: null,
          slot_held: true,
          state_version: 1,
          input_selection_closed_at: null,
          selection_finalized_at: null,
          input_ready: false,
          workflow_id: requestId,
          actor_scope: {
            owner: { kind: 'user', user_id: requestId },
            context: { kind: 'personal' },
            assignee_user_id: requestId,
            created_by: requestId,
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
      });
    if (path === `/runs/${runId}`)
      return envelope({
        id: runId,
        workflow_id: requestId,
        kind: 'initial',
        status: 'collecting',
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
          owner: { kind: 'user', user_id: requestId },
          context: { kind: 'personal' },
          assignee_user_id: requestId,
          created_by: requestId,
          authz_revision: 1,
        },
      });
    if (path === `/workflows/${requestId}`)
      return envelope({
        id: requestId,
        owner_id: requestId,
        active_run_id: runId,
        created_at: '2026-12-01T00:00:00Z',
        latest_report_id: null,
      });
    const input = {
      id: requestId,
      run_id: runId,
      source_kind: 'direct',
      status: 'selected',
      document_version_id: null,
      company_document_version_id: null,
      transcript_id: null,
      error_code: null,
      source_id: null,
      external_id: null,
      upload_id: null,
      recording_id: null,
      client_filename: 'sample.txt',
      excluded_at: null,
      excluded_by: null,
      error: null,
      classification: {
        current_classification: 'L3',
        effective_classification: 'L3',
        confirmation_state: 'confirmed',
        owner_only_read: false,
        sole_viewer_user_id: null,
        policy_version: 1,
      },
    };
    if (path === `/runs/${runId}/inputs` && route.request().method() === 'POST') {
      return envelope(input, 201);
    }
    if (path === `/runs/${runId}/inputs` || path === `/runs/${runId}/jobs`)
      return envelope({ items: [], next_cursor: null });
    if (path === '/sources') return envelope({ items: [], next_cursor: null });
    if (path === `/inputs/${requestId}/upload` && route.request().method() === 'POST') {
      attachBody = route.request().postDataJSON();
      return envelope({ ...input, upload_id: requestId, status: 'acquiring' });
    }
    if (path === '/uploads' && route.request().method() === 'POST') {
      uploadDigest = route.request().postDataJSON().sha256;
      const body = route.request().postDataJSON();
      return envelope(
        {
          id: requestId,
          status: 'reserved',
          reserved_bytes: body.size_bytes,
          actual_bytes: null,
          sha256: null,
          expires_at: '2026-12-18T00:00:00Z',
          purpose: body.purpose,
          run_id: body.run_id,
          input_id: body.input_id,
          target_id: null,
          filename: body.filename,
          media_type: body.media_type,
          declared_bytes: body.size_bytes,
        },
        201,
      );
    }
    if (path === `/uploads/${requestId}/content`)
      return envelope({
        id: requestId,
        status: 'staged',
        reserved_bytes: 7,
        actual_bytes: 7,
        sha256: uploadDigest,
        expires_at: '2026-12-18T00:00:00Z',
        purpose: 'input',
        run_id: runId,
        input_id: requestId,
        target_id: null,
        filename: 'sample.txt',
        media_type: 'text/plain',
        declared_bytes: 7,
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
  await expect(page.getByRole('group', { name: '자료 기밀 등급', exact: true })).toBeVisible();
  const guide = page.getByRole('button', { name: '기밀 등급별 처리 기준' });
  const picker = page.locator('.file-picker');
  const levels = page.getByRole('group', { name: '자료 기밀 등급', exact: true });
  const bounds = await picker.boundingBox();
  const levelBounds = await levels.boundingBox();
  expect(bounds && levelBounds && bounds.x + bounds.width <= levelBounds.x).toBe(true);
  await guide.focus();
  await page.keyboard.press('Enter');
  const policy = page.getByText('파일과 추출 결과에 같은 등급을 적용합니다.', { exact: false });
  await expect(policy).toContainText('데이터 미보존 증빙과 보호 값 검사');
  await expect(policy).toContainText('기밀은 외부 AI 생성·검수와 외부 반출·출력이 금지');
  await expect(policy).toContainText('미확정 내부용은 등급 확인 전 외부 AI 처리와 전달을 보류');
  await page.keyboard.press('Escape');
  await expect(policy).toBeHidden();
  await expect(guide).toBeFocused();
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('fixture'),
  });
  await expect(page.getByRole('list', { name: '전송 전 파일' })).toContainText('sample.txt');
  await page.getByRole('checkbox', { name: /보고서 생성·검수용 파일 전송 동의/ }).check();
  const upload = page.getByRole('button', { name: /선택 파일 전송/ });
  await expect(upload).toBeDisabled();
  await page
    .getByRole('group', { name: '자료 기밀 등급', exact: true })
    .getByText('기밀', { exact: true })
    .click();
  await expect(upload).toBeEnabled();
  await upload.click();
  await expect
    .poll(() => attachBody)
    .toEqual({ upload_id: requestId, initial_classification: 'L3' });
});
