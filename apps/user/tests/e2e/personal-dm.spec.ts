import { expect, test } from '@playwright/test';

const id = '11111111-1111-4111-8111-111111111111';
const envelope = (data: unknown) => ({
  json: { data, request_id: id, server_time: '2026-12-20T00:00:00Z', state_version: 1 },
  headers: { 'x-csrf-token': 'test-csrf' },
});
for (const [provider, label, origin] of [
  ['slack', 'Slack', 'https://slack.com'],
  ['discord', 'Discord', 'https://discord.com'],
]) {
  test(`${label} 승인 후 본인 DM을 한 번만 등록하고 인증 정보를 지운다`, async ({ page }) => {
    const completed: unknown[] = [];
    const started: unknown[] = [];
    const state = 'synthetic-state';
    const target = provider === 'slack' ? 'D123' : '123456789012345678';
    await page.route('**/api/v1/**', (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
      if (path === '/me')
        return route.fulfill(
          envelope({
            id,
            display_name: '테스트 사용자',
            email: 'dm@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          }),
        );
      if (path === '/integrations/channel/start') {
        started.push(route.request().postDataJSON());
        return route.fulfill(
          envelope({
            status: 'authorization_required',
            authorization_url: `${origin}/authorize?state=${state}`,
            integration_id: null,
          }),
        );
      }
      if (path === '/integrations/channel/complete') {
        completed.push(route.request().postDataJSON());
        return route.fulfill(
          envelope({ status: 'connected', authorization_url: null, integration_id: id }),
        );
      }
      if (path === '/channels' || path === '/integrations')
        return route.fulfill(
          envelope({
            items: !completed.length
              ? []
              : path === '/channels'
                ? [{ id, provider, target_ref: target, enabled: true, status: 'active' }]
                : [{ id, provider, granted_scopes: ['notify'], status: 'active' }],
            next_cursor: null,
          }),
        );
      return route.fulfill(envelope({ items: [], next_cursor: null }));
    });
    await page.route(`${origin}/**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>테스트 승인</p>' }),
    );
    await page.goto('/mypage?section=connections');
    const base = new URL(page.url()).origin;
    await expect(page.getByText(/봇 토큰|외부 연동 식별자/)).toHaveCount(0);
    await page.getByRole('button', { name: `${label} 연결`, exact: true }).click();
    await page.waitForURL(`${origin}/**`);
    expect(started).toEqual([{ provider, return_to: '/mypage' }]);
    await page.goto(`${base}/mypage?code=synthetic&state=${state}`);
    await expect(page.getByText(`${label} DM 알림을 연결했습니다.`)).toBeVisible();
    await expect(page.getByRole('button', { name: `${label} 다시 연결` })).toBeVisible();
    await expect(page).toHaveURL(`${base}/mypage?section=connections`);
    await page.reload();
    await expect(page.getByRole('button', { name: `${label} 다시 연결` })).toBeVisible();
    await page.goto(`${base}/mypage?code=synthetic&state=unexpected`);
    await expect(page.getByText(/인증 요청을 확인할 수 없습니다/)).toBeVisible();
    expect(completed).toEqual([{ provider, code: 'synthetic', state }]);
  });
}
