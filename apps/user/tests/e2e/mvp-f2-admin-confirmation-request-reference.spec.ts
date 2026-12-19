import { expect, type Page, test } from '@playwright/test';

const orgId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const adminId = '11111111-1111-4111-8111-111111111111';
const memberId = '22222222-2222-4222-8222-222222222222';
const requestId = '33333333-3333-4333-8333-333333333333';
const confirmationId = '44444444-4444-4444-8444-444444444444';

async function mockAdminPage(page: Page, isAdmin: boolean) {
  let confirmationReads = 0;
  let excluded = false;
  const absence = {
    id: requestId,
    start_at: '2026-12-17T00:00:00Z',
    end_at: '2026-12-18T00:00:00Z',
    timezone: 'Asia/Seoul',
    absence_type: 'annual_leave',
  };
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api\/v1/, '');
    const envelope = (data: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'x-csrf-token': 'test-csrf' },
        body: JSON.stringify({
          data,
          request_id: confirmationId,
          server_time: '2026-12-18T00:00:00Z',
        }),
      });

    if (path === '/me')
      return envelope({
        id: adminId,
        display_name: '관리자',
        email: 'admin@example.test',
        timezone: 'Asia/Seoul',
        status: 'active',
        is_org_admin: isAdmin,
        state_version: 1,
        admin_org_ids: isAdmin ? [orgId] : [],
        is_service_admin: false,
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
        company_contexts: [],
      });
    if (path === '/sync')
      return envelope({
        state_version: 1,
        server_time: '2026-12-18T00:00:00Z',
        active_run: null,
        requests: [],
        review_pending: [],
        pending_pc_commands: [],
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
    if (path === '/settings/absences') return envelope({ items: [], next_cursor: null });
    if (path === '/devices/heartbeat')
      return envelope({ id: adminId, last_seen_at: '2026-12-18T00:00:00Z' });
    if (path.endsWith('/decisions'))
      return envelope({
        id: confirmationId,
        request_id: requestId,
        user_id: memberId,
        classification: 'excluded',
        opportunity_at: null,
        confirmed_at: null,
        confirmation_kind: null,
        exclusion_reason: 'manual_correction',
      });
    if (path === `/admin/organizations/${orgId}/confirmations`) {
      confirmationReads += 1;
      return envelope({
        items: [
          {
            id: confirmationId,
            request_id: requestId,
            user_id: memberId,
            classification: 'confirmed',
            opportunity_at: '2026-12-17T00:00:00Z',
            confirmed_at: '2026-12-17T00:05:00Z',
            exclusion_reason: null,
            confirmation_kind: 'explicit',
          },
        ],
        next_cursor: null,
      });
    }
    if (path === `/admin/organizations/${orgId}/members`)
      return envelope({
        items: [{ user_id: memberId, display_name: '시험 구성원', all_alerts_excluded: excluded }],
        next_cursor: null,
      });
    if (path.endsWith('/alert-exclusions')) {
      excluded = route.request().postDataJSON().excluded;
      return envelope({});
    }
    if (path.endsWith(`/absences/${requestId}`))
      return envelope(Object.assign(absence, route.request().postDataJSON()));
    if (path === `/admin/organizations/${orgId}/users/${memberId}/absences`)
      return envelope({ items: [absence], next_cursor: null });
    if (path === `/admin/organizations/${orgId}/dictionaries`)
      return envelope({ items: [], next_cursor: null });
    return route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'not_found', message: path } }),
    });
  });
  return () => confirmationReads;
}

test('관리자 확인 기록에서 요청 ID와 대상을 함께 확인한다', async ({ page }) => {
  const confirmationReads = await mockAdminPage(page, true);
  await page.goto('/admin');

  await page.getByRole('button', { name: '업무 확인 현황' }).click();
  await expect(page.getByRole('heading', { name: '구성원별 업무 확인 기록' })).toBeVisible();
  const record = page.getByRole('list', { name: '알림 확인 기록' }).getByRole('listitem');
  await expect(record).toContainText('시험 구성원');
  const correct = record.getByRole('button', { name: '정정', exact: true });
  await expect(record).not.toContainText('확인 가능 시각');
  await expect(record).toContainText('확인 시각');
  await correct.click();
  const correction = page.getByRole('dialog', { name: '업무 확인 기록 정정' });
  await expect(correction).toBeVisible();
  await expect(correction).toContainText('시험 구성원');
  await page.keyboard.press('Escape');
  await expect(correction).toBeHidden();
  await correct.click();
  await expect(correction).toContainText('확인 가능 시각');
  await expect(correction).toContainText(`요청 ID ${requestId}`);
  await expect(record.getByText('확인 완료', { exact: true }).first()).toBeVisible();
  await expect(correction.getByLabel('변경할 상태').locator('option')).toHaveText([
    '미확인',
    '확인 완료',
    '대상 제외',
    '확인 불가',
  ]);
  await expect(correction.getByRole('button', { name: '정정 기록 저장' })).toBeDisabled();
  await correction.getByLabel('변경할 상태').selectOption('excluded');
  await correction.getByLabel('정정 사유').fill('부재 기간 확인');
  let prompt = '';
  page.once('dialog', async (dialog) => {
    prompt = dialog.message();
    await dialog.accept();
  });
  const decision = page.waitForRequest((request) => request.url().endsWith('/decisions'));
  await correction.getByRole('button', { name: '정정 기록 저장' }).click();
  expect((await decision).postDataJSON()).toEqual({
    classification: 'excluded',
    reason: '부재 기간 확인',
  });
  await expect(correction).toBeHidden();
  await expect(page.locator('.completion-toast')).toHaveText('정정 기록을 저장했습니다.');
  expect(prompt).toContain('시험 구성원 · 확인 완료에서 대상 제외');
  expect(confirmationReads()).toBeGreaterThan(0);
});

test('배정 팀이 없는 사용자에게 확인 기록 API를 호출하지 않는다', async ({ page }) => {
  const confirmationReads = await mockAdminPage(page, false);
  await page.goto('/admin');

  await expect(page.getByRole('heading', { name: '접근 권한이 없습니다.' })).toBeVisible();
  expect(confirmationReads()).toBe(0);
  await expect(page.getByText(requestId, { exact: false })).toHaveCount(0);
});

test('단어집 충돌 시 원래 버전으로 검사하고 편집 내용을 유지한다', async ({ page }) => {
  await mockAdminPage(page, true);
  const dictionary = {
    id: requestId,
    org_id: orgId,
    scope: '영업',
    version_id: confirmationId,
    version_no: 2,
    entries: [
      {
        term: '매출',
        standard_form: '매출액',
        aliases: ['금액'],
        enabled: true,
        pronunciation: '매출',
      },
    ],
  };
  let sent: unknown;
  await page.route('**/dictionaries**', (route) =>
    route.fulfill({
      json: {
        data: { items: [dictionary], next_cursor: null },
        request_id: requestId,
        server_time: '2026-12-18T00:00:00Z',
      },
    }),
  );
  await page.route('**/dictionaries/*', (route) => {
    sent = route.request().postDataJSON();
    dictionary.version_id = adminId;
    dictionary.version_no = 3;
    return route.fulfill({ status: 409, json: {} });
  });
  await page.goto('/admin');
  await expect(page.getByRole('list', { name: '단어집 목록' })).toContainText('영업');
  await expect(page.getByLabel('단어집 이름 검색')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 833 });
  await expect(page.getByRole('combobox', { name: '단어집 선택' })).toHaveValue(requestId);
  await page.setViewportSize({ width: 1165, height: 833 });
  await page.getByRole('button', { name: '영업 단어집 편집' }).click();
  const editor = page.getByRole('dialog');
  await expect(editor).not.toContainText('expected_version_id');
  await editor.getByLabel('표준 표기').fill('총매출');
  const centers = await editor
    .locator('.team-entry-fields :is(input, button, svg)')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return rect.top + rect.height / 2;
      }),
    );
  expect(centers).toHaveLength(5);
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(1);
  const alias = editor.getByLabel('별칭', { exact: true });
  await alias.fill('수익');
  await alias.press('Enter');
  await expect(editor.getByRole('button', { name: '수익 별칭 삭제' })).toBeVisible();
  const gaps = await editor.locator('.team-edit-entry').evaluate((entry) => {
    const input = entry.querySelector('.team-alias-input input')?.getBoundingClientRect();
    const list = entry.querySelector('.team-alias-list')?.getBoundingClientRect();
    if (!input || !list) throw new Error('별칭 입력창 또는 목록이 없습니다.');
    return [list.top - input.bottom, entry.getBoundingClientRect().bottom - list.bottom];
  });
  expect(gaps[0]).toBeGreaterThan(0);
  expect(gaps[0]).toBeCloseTo(gaps[1]);
  await editor.getByRole('button', { name: '금액 별칭 삭제' }).click();
  await alias.fill('수익');
  await editor.getByRole('button', { name: '별칭 추가' }).click();
  await alias.fill('총매출액');
  await editor.getByLabel('발음').fill('매출액');
  expect(sent).toBeUndefined();
  await editor.getByRole('button', { name: '새 버전 저장' }).click();
  await expect(editor.getByRole('alert')).toContainText('충돌');
  await expect(page.locator('.team-dictionary h3')).toContainText('현재 버전 3');
  await expect(editor.getByLabel('표준 표기')).toHaveValue('총매출');
  expect(sent).toEqual({
    scope: '영업',
    expected_version_id: confirmationId,
    entries: [
      {
        ...dictionary.entries[0],
        standard_form: '총매출',
        aliases: ['수익', '총매출액'],
        pronunciation: '매출액',
      },
    ],
  });
});

test('모바일 구성원 상세에서 목록으로 돌아가면 선택한 사람으로 초점이 복원된다', async ({
  page,
}) => {
  await mockAdminPage(page, true);
  await page.setViewportSize({ width: 390, height: 833 });
  await page.goto('/admin');
  await page.getByRole('button', { name: '구성원·부재' }).click();
  const member = page.getByRole('button', { name: /시험 구성원/ });
  await member.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '부재 기간' })).toBeInViewport();
  await page.getByRole('button', { name: '목록으로' }).click();
  await expect(member).toBeFocused();
});

test('여러 단어집에서 이름과 별칭을 검색하고 모바일에서도 선택을 유지한다', async ({ page }) => {
  await page.setViewportSize({ width: 1165, height: 833 });
  await mockAdminPage(page, true);
  const items = ['영업', '회계'].map((scope, index) => ({
    scope,
    id: index ? adminId : requestId,
    org_id: orgId,
    version_id: confirmationId,
    version_no: 1,
    entries: [
      {
        term: index ? '계산서' : '매출',
        standard_form: index ? '세금계산서' : '매출액',
        aliases: ['과세'],
        enabled: true,
      },
    ],
  }));
  await page.route('**/dictionaries**', (route) =>
    route.fulfill({
      json: {
        data: { items, next_cursor: null },
        request_id: requestId,
        server_time: '2026-12-18T00:00:00Z',
      },
    }),
  );
  await page.goto('/admin');
  await expect(page.getByRole('table')).toContainText('매출액');
  await page.getByLabel('단어집 이름 검색').fill('회계');
  await page.getByRole('button', { name: /회계/ }).click();
  await page.getByLabel('용어, 표준 표기, 별칭 검색').fill('과세');
  await expect(page.getByRole('table')).toContainText('세금계산서');
  await page.getByRole('combobox', { name: '용어 상태' }).selectOption('disabled');
  await expect(page.getByText('조건에 맞는 용어가 없습니다.')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 833 });
  const picker = page.getByRole('combobox', { name: '단어집 선택' });
  await expect(picker).toHaveValue(adminId);
  await picker.selectOption(requestId);
  await expect(page.getByRole('table')).toContainText('매출액');
});

test('알림 제외를 저장한 뒤 목록과 토스트가 갱신되고 부재 정정은 모달에서 완료된다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1165, height: 833 });
  await mockAdminPage(page, true);
  await page.goto('/admin');
  await page.getByRole('button', { name: '구성원·부재' }).click();
  await page.getByRole('checkbox', { name: '알림 제외' }).check();
  await page.getByLabel('변경 사유').fill('내부 기준 변경');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '설정 저장' }).click();
  await expect(page.getByText('알림 설정을 저장했습니다.')).toBeVisible();
  await expect(page.locator('.team-absence-member')).toContainText('알림 제외');
  await expect(page.getByLabel('변경 사유')).toHaveValue('');
  await page.getByRole('button', { name: '부재 기간 정정' }).click();
  const dialog = page.getByRole('dialog', { name: '부재 기간 정정' });
  await expect(dialog.getByLabel('부재 유형')).toHaveValue('annual_leave');
  const start = dialog.getByLabel('시작 시각');
  const end = dialog.getByLabel('종료 시각');
  await expect(start).toHaveAttribute('type', 'datetime-local');
  await expect(end).toHaveAttribute('type', 'datetime-local');
  await expect(start).toHaveValue('2026-12-17T09:00');
  await expect(end).toHaveValue('2026-12-18T09:00');
  await end.fill('2026-12-17T08:30');
  await expect(dialog.getByRole('button', { name: '부재 정정 저장' })).toBeDisabled();
  await expect(dialog.getByRole('alert')).toContainText('종료 시각은 시작 시각보다 뒤여야 합니다.');
  await end.fill('2026-12-17T13:30');
  await dialog.getByLabel('부재 유형').selectOption('half_day');
  const correction = page.waitForRequest(
    (request) =>
      request.method() === 'PATCH' &&
      request
        .url()
        .endsWith(`/admin/organizations/${orgId}/users/${memberId}/absences/${requestId}`),
  );
  page.once('dialog', (dialog) => dialog.accept());
  await dialog.getByRole('button', { name: '부재 정정 저장' }).click();
  await expect(dialog).toBeHidden();
  expect((await correction).postDataJSON()).toEqual({
    start_at: '2026-12-17T00:00:00Z',
    end_at: '2026-12-17T04:30:00.000Z',
    timezone: 'Asia/Seoul',
    absence_type: 'half_day',
  });
  await expect(page.locator('.team-absence-entry-heading strong')).toContainText('반차');
});
