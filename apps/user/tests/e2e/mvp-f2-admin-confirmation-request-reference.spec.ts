import { expect, type Page, test } from '@playwright/test';

const orgId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const adminId = '11111111-1111-4111-8111-111111111111';
const memberId = '22222222-2222-4222-8222-222222222222';
const requestId = '33333333-3333-4333-8333-333333333333';
const confirmationId = '44444444-4444-4444-8444-444444444444';

async function mockAdminPage(page: Page, isAdmin: boolean) {
  let confirmationReads = 0;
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
        items: [{ user_id: memberId, display_name: '시험 구성원', all_alerts_excluded: false }],
        next_cursor: null,
      });
    if (path === `/admin/organizations/${orgId}/users/${memberId}/absences`)
      return envelope({ items: [], next_cursor: null });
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

  await expect(page.getByRole('heading', { name: '알림 확인과 사실 정정' })).toBeVisible();
  const record = page.getByRole('list', { name: '알림 확인 기록' }).getByRole('listitem');
  await expect(record).toContainText('시험 구성원');
  await expect(record).toContainText(`요청 ID ${requestId}`);
  await expect(record).toContainText('confirmed');
  expect(confirmationReads()).toBeGreaterThan(0);
});

test('배정 팀이 없는 사용자에게 확인 기록 API를 호출하지 않는다', async ({ page }) => {
  const confirmationReads = await mockAdminPage(page, false);
  await page.goto('/admin');

  await expect(page.getByRole('heading', { name: '접근 권한이 없습니다.' })).toBeVisible();
  expect(confirmationReads()).toBe(0);
  await expect(page.getByText(requestId, { exact: false })).toHaveCount(0);
});
