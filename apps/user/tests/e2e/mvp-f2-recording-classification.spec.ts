import { expect, test } from '@playwright/test';

const userId = '11111111-1111-4111-8111-111111111111';
const runId = '22222222-2222-4222-8222-222222222222';

test('녹음은 최초 등급과 동의를 요구하고 마이크 거절 시 서버 기록을 만들지 않는다', async ({
  page,
}) => {
  let recordingRequests = 0;
  let completed: unknown;
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          throw new DOMException('denied by test', 'NotAllowedError');
        },
      },
    });
  });
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown, status = 200, headers?: Record<string, string>) =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify({ data, request_id: userId, server_time: '2026-12-17T00:00:00Z' }),
      });
    if (path === '/me')
      return envelope(
        {
          id: userId,
          display_name: '녹음 사용자',
          email: 'recording@example.test',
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
          status: 'collecting',
          input_modes: ['recording'],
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
      });
    if (path === `/runs/${runId}/input-selection/complete`)
      completed = route.request().postDataJSON();
    if (path === `/runs/${runId}` || path === `/runs/${runId}/input-selection/complete`)
      return envelope({
        id: runId,
        workflow_id: userId,
        kind: 'initial',
        status: 'collecting',
        input_modes: ['recording'],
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
    if (path === `/runs/${runId}/inputs` || path === `/runs/${runId}/jobs`)
      return envelope({ items: [], next_cursor: null });
    if (path === '/sources') return envelope({ items: [], next_cursor: null });
    if (path === `/workflows/${userId}`)
      return envelope({
        id: userId,
        owner_id: userId,
        active_run_id: runId,
        latest_report_id: null,
        created_at: '2026-12-17T00:00:00Z',
      });
    if (path === `/runs/${runId}/recordings`) {
      recordingRequests += 1;
      return envelope({ id: userId }, 201);
    }
    return envelope({ items: [], next_cursor: null });
  });

  await page.goto('/');
  await expect(page.getByRole('button', { name: '녹음으로 시작' })).toBeVisible();
  await expect(page.getByRole('button', { name: '자료로 시작', exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('link', { name: '진행 중인 업무' })
    .click();
  await page.getByRole('button', { name: '업무 열기', exact: true }).click();
  await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('link', { name: '업무 데스크' })
    .click();
  await expect(page.getByRole('heading', { name: '새 업무' })).toBeVisible();
  await page.goto(`/?panel=run&id=${runId}&modes=direct`);
  const recordingMode = page.getByRole('checkbox', { name: '녹음', exact: true });
  await expect(recordingMode).toBeChecked();
  await expect(recordingMode).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: '직접 파일 입력' })).toHaveCount(0);
  const policyToggle = page.getByText('기밀 등급별 처리 기준', { exact: true });
  const consent = page.getByRole('checkbox', { name: '녹음·서버 전송 및 음성 처리에 동의' });
  const consentTop = () =>
    consent.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
  const initialTop = await consentTop();
  await expect(page.getByRole('radio', { name: '개인', exact: true })).toBeChecked();
  await page.getByRole('group', { name: '녹음 모드' }).getByText('회의', { exact: true }).click();
  await expect(page.getByRole('radio', { name: '회의', exact: true })).toBeChecked();
  await policyToggle.focus();
  await page.keyboard.press('Enter');
  const policy = page.getByText('전사 결과도 같은 등급을 상속합니다.', { exact: false });
  await expect(policy).toBeVisible();
  expect(await consentTop()).toBe(initialTop);
  const bubbleBottom = await policy.evaluate(
    (element) => element.getBoundingClientRect().bottom + window.scrollY,
  );
  expect(bubbleBottom).toBeLessThan(initialTop);
  await expect(policy).toContainText('데이터 미보존 증빙과 보호 값 검사');
  await expect(policy).toContainText('내부 음성 변환과 직접 작성은 허용');
  await expect(policy).toContainText('미확정 내부용은 등급 확인 전 외부 AI 처리와 전달을 보류');
  await page.keyboard.press('Escape');
  await expect(policy).toBeHidden();
  await policyToggle.click();
  await policyToggle.click();
  await expect(policy).toBeHidden();
  await expect(page.getByRole('button', { name: '녹음 시작' })).toBeDisabled();
  await page
    .getByRole('group', { name: '녹음 자료 기밀 등급', exact: true })
    .getByText('내부용', { exact: true })
    .click();
  await expect(page.getByText('외부 AI 처리 전 보호 값 검사', { exact: false })).toBeVisible();
  await consent.check();
  await page.getByRole('button', { name: '녹음 시작' }).click();
  await expect(page.getByText(/마이크 권한/)).toBeVisible();
  expect(recordingRequests).toBe(0);
  await page.getByRole('button', { name: '자료 선택 완료' }).click();
  await expect.poll(() => completed).toEqual({ input_modes: ['recording'] });
});
