import { expect, test } from '@playwright/test';

const requestId = '11111111-1111-4111-8111-111111111111';
const user = {
  // API 응답 계약에 UUID 형식이 필요해 실제 계정과 무관한 테스트 전용 ID를 사용한다.
  id: 'abcabcab-cabc-4abc-8abc-abcabcabcabc',
  display_name: '테스트 사용자',
  email: 'oauth-cancellation@example.test',
  timezone: 'Asia/Seoul',
  status: 'active',
  is_org_admin: false,
  state_version: 1,
  admin_org_ids: [],
  is_service_admin: false,
};

function envelope(data: unknown) {
  return {
    data,
    request_id: '22222222-2222-4222-8222-222222222222',
    server_time: '2026-12-16T00:00:00Z',
    state_version: 1,
  };
}

test('첫 로그인 취소 안내를 보여주고 request_id와 fragment를 보존한다', async ({ page }) => {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/v1/me')
      return route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: '로그인이 필요합니다.' }),
      });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await page.goto(`/?request_id=${requestId}`);
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  const liveRegion = page.locator('p[role="status"][aria-live="polite"]');
  await expect(liveRegion).toBeAttached();
  await expect(liveRegion).toBeEmpty();

  await page.goto(`/?oauth=cancelled&request_id=${requestId}#login`);

  await expect(
    page.getByRole('status').filter({ hasText: 'Google 로그인이 취소되었습니다.' }),
  ).toBeVisible();
  await expect(liveRegion).toHaveAttribute('aria-live', 'polite');
  await expect(page.getByRole('button', { name: 'Google 로그인' })).toBeVisible();
  await expect(page).toHaveURL(`/?request_id=${requestId}#login`);

  await page.reload();

  await expect(
    page.getByRole('status').filter({ hasText: 'Google 로그인이 취소되었습니다.' }),
  ).toHaveCount(0);
});

test('추가 권한 취소는 기존 계정과 연동 상태를 유지하고 다시 연결할 수 있게 안내한다', async ({
  page,
}) => {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/v1/me') return route.fulfill({ json: envelope(user) });
    if (url.pathname === '/api/v1/integrations')
      return route.fulfill({
        json: envelope({
          items: [
            {
              id: 'defdefde-fdef-4def-8def-defdefdefdef',
              provider: 'google',
              granted_scopes: ['openid', 'email', 'profile'],
              status: 'active',
            },
          ],
          next_cursor: null,
        }),
      });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/mypage?section=connections&oauth=cancelled&keep=1#google');

  await expect(
    page.getByRole('status').filter({ hasText: 'Google 추가 권한 동의가 취소되었습니다.' }),
  ).toBeVisible();
  await expect(page.getByRole('main').getByText('테스트 사용자', { exact: true })).toBeVisible();
  await expect(page.getByText('Google 계정')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Drive 읽기 연결' })).toBeVisible();
  await expect(page).toHaveURL('/mypage?section=connections&keep=1#google');

  await page.reload();

  await expect(
    page.getByRole('status').filter({ hasText: 'Google 추가 권한 동의가 취소되었습니다.' }),
  ).toHaveCount(0);
  await expect(page.getByText('Google 계정')).toBeVisible();
});

test('Google 연동 장애는 내부 진단 정보 없이 로그인 재시도 방법을 안내한다', async ({ page }) => {
  await page.route('**/api/v1/**', (route) => {
    if (!route.request().url().endsWith('/auth/google/start')) {
      return route.fulfill({ status: 401, json: { detail: '로그인이 필요합니다.' } });
    }
    return route.fulfill({
      status: 503,
      json: {
        error: {
          code: 'INTEGRATION_UNAVAILABLE',
          message: '요청 조건을 확인하세요.',
          request_id: requestId,
          retryable: true,
          origin: 'backend',
          resolution_owner: 'user',
          stage: 'other',
          external_result: 'not_applicable',
        },
      },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Google 로그인' }).click();
  const notice = page.getByRole('alert').filter({ hasText: '지금은 Google에 연결할 수 없어요.' });
  await expect(notice).toContainText('잠시 후 다시 로그인해 주세요.');
  await expect(notice).not.toContainText(/INTEGRATION_UNAVAILABLE|해결 담당|요청 ID/);
});
