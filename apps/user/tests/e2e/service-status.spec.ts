import { expect, type Page, test } from '@playwright/test';

const healthyResponse = {
  data: { status: 'ok' },
  request_id: '00000000-0000-0000-0000-000000000047',
  server_time: '2026-12-06T00:00:00Z',
};

async function interceptHealth(page: Page) {
  await page.route('**/api/v1/health', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(healthyResponse),
    }),
  );
}

async function expectPublicSupportVisible(page: Page) {
  await expect(page.getByRole('heading', { name: '고객 문의' })).toBeVisible();
  await expect(page.getByRole('link', { name: /@/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: '서비스 상태' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '문의 남기기' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '내 문의' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '해줘 시작하기' })).toHaveCount(0);
}

function monitorMemberTicketApi(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/v1/support/tickets')) {
      requests.push(request.url());
    }
  });
  return requests;
}

test('비회원 고객 지원 화면에서 실제 서버의 서비스 상태를 확인한다', async ({ page }) => {
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
  );
  const health = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/health',
  );
  await page.goto('/support', { waitUntil: 'domcontentloaded' });
  expect((await health).status()).toBe(200);
  const statusPanel = page.getByRole('heading', { name: '서비스 상태' }).locator('xpath=../..');
  await expect(statusPanel.locator('.theme-mascot')).toBeVisible();
  await expect(page.getByText('서비스가 정상적으로 응답하고 있습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '상태 다시 확인' })).toBeVisible();
});

test('공개 문의 화면이 기본 이메일 또는 환경 설정 이메일을 안내한다', async ({ page }) => {
  const expectedEmail = process.env.SUPPORT_EMAIL?.trim() || 'haejwo.help@gmail.com';
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
  );
  await interceptHealth(page);

  await page.goto('/support');

  const contact = page.getByRole('link', { name: expectedEmail });
  await expect(contact).toHaveAttribute('href', `mailto:${expectedEmail}`);
});

test('내 정보 조회가 서버 오류여도 공개 문의와 서비스 상태를 볼 수 있다', async ({ page }) => {
  const memberRequests = monitorMemberTicketApi(page);
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await interceptHealth(page);
  const meResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/me',
  );

  await page.goto('/support');

  expect((await meResponse).status()).toBe(503);
  await expectPublicSupportVisible(page);
  await expect.poll(() => memberRequests).toEqual([]);
});

test('내 정보 연결이 실패해도 공개 문의와 서비스 상태를 볼 수 있다', async ({ page }) => {
  const memberRequests = monitorMemberTicketApi(page);
  await page.route('**/api/v1/me', (route) => route.abort('failed'));
  await interceptHealth(page);
  const meFailed = page.waitForEvent(
    'requestfailed',
    (request) => new URL(request.url()).pathname === '/api/v1/me',
  );

  await page.goto('/support');

  await meFailed;
  await expectPublicSupportVisible(page);
  await expect.poll(() => memberRequests).toEqual([]);
});

test('서비스 상태 조회 실패 후 사용자가 다시 확인하면 정상 상태를 표시한다', async ({ page }) => {
  let healthRequests = 0;
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
  );
  await page.route('**/api/v1/health', (route) => {
    healthRequests += 1;
    return route.fulfill(
      healthRequests === 1
        ? { status: 503, contentType: 'application/json', body: '{}' }
        : {
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(healthyResponse),
          },
    );
  });

  await page.goto('/support');

  await expectPublicSupportVisible(page);
  await expect(page.getByText(/현재 서비스 상태를 확인할 수 없습니다/)).toBeVisible();
  expect(healthRequests).toBe(1);
  const recovered = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/health' && response.status() === 200,
  );
  await page.getByRole('button', { name: '다시 확인' }).click();

  expect((await recovered).status()).toBe(200);
  await expect(page.getByText('서비스가 정상적으로 응답하고 있습니다.')).toBeVisible();
  expect(healthRequests).toBe(2);
});

test('공개 문의 화면을 직접 접속하고 새로고침해도 유지한다', async ({ page }) => {
  const memberRequests = monitorMemberTicketApi(page);

  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: '{}',
    }),
  );

  await interceptHealth(page);

  for (const path of ['/support', '/support/']) {
    await page.goto(path);

    await expectPublicSupportVisible(page);

    await expect(page.getByText('서비스가 정상적으로 응답하고 있습니다.')).toBeVisible();

    await page.reload();

    await expectPublicSupportVisible(page);

    await expect(page.getByText('서비스가 정상적으로 응답하고 있습니다.')).toBeVisible();
  }

  expect(memberRequests).toEqual([]);
});
