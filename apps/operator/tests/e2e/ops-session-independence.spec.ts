import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const memberState = process.env.E2E_OPS_SESSION_MEMBER_STATE;
const operatorState = process.env.E2E_OPS_SESSION_OPERATOR_STATE;
const sharedContextMemberState = process.env.E2E_OPS_SHARED_CONTEXT_MEMBER_STATE;
const sharedContextOperatorState = process.env.E2E_OPS_SHARED_CONTEXT_OPERATOR_STATE;
const memberOrigin = process.env.E2E_MEMBER_ORIGIN || '';
const operatorOrigin = process.env.E2E_OPERATOR_BASE_URL || '';

test('회원과 운영자 앱의 브라우저 세션은 독립 로그아웃 후에도 서로 유지된다', async ({
  browser,
}) => {
  test.skip(
    !memberState || !operatorState || !memberOrigin || !operatorOrigin,
    '이 테스트 전용 회원·운영자 세션과 두 앱 origin이 필요합니다.',
  );

  const member = await browser.newContext({ baseURL: memberOrigin, storageState: memberState });
  const operator = await browser.newContext({
    baseURL: operatorOrigin,
    storageState: operatorState,
  });
  try {
    const memberPage = await member.newPage();
    await memberPage.goto('/');
    await expect(memberPage.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();

    const operatorPage = await operator.newPage();
    await operatorPage.goto('/');
    await expect(operatorPage.locator('main h1').last()).toHaveText(
      '오늘의 서비스를 차분하게 살펴봅니다.',
    );

    const memberMe = await member.request.get('/api/v1/me');
    const operatorMe = await operator.request.get('/api/v1/me');
    expect(memberMe.status()).toBe(200);
    expect(operatorMe.status()).toBe(200);
    expect((await member.request.get('/api/v1/ops/teams')).status()).toBe(404);
    expect((await operator.request.get('/api/v1/ops/teams')).status()).toBe(200);
    expect((await operator.request.get('/api/v1/dashboard')).status()).toBe(404);

    const memberLogout = await member.request.post('/api/v1/auth/logout', {
      data: {},
      headers: {
        Origin: memberOrigin,
        'X-CSRF-Token': memberMe.headers()['x-csrf-token'] || '',
      },
    });
    expect(memberLogout.status()).toBe(200);
    expect((await member.request.get('/api/v1/me')).status()).toBe(401);
    expect((await operator.request.get('/api/v1/me')).status()).toBe(200);
    expect((await operator.request.get('/api/v1/ops/teams')).status()).toBe(200);

    const memberLogin = await member.request.post('/test/session?email=outsider%40example.test', {
      headers: { 'X-Test-Key': 'local-test-only' },
    });
    expect(memberLogin.status()).toBe(200);
    expect((await member.request.get('/api/v1/me')).status()).toBe(200);

    const operatorLogout = await operator.request.post('/api/v1/ops/auth/logout', {
      data: {},
      headers: {
        Origin: operatorOrigin,
        'X-CSRF-Token': operatorMe.headers()['x-csrf-token'] || '',
      },
    });
    expect(operatorLogout.status()).toBe(200);
    expect((await operator.request.get('/api/v1/me')).status()).toBe(401);
    expect((await member.request.get('/api/v1/me')).status()).toBe(200);
  } finally {
    await operator.close();
    await member.close();
  }
});

test('하나의 브라우저에서 회원과 운영자 로그인·로그아웃 상태는 서로 영향을 주지 않는다', async ({
  browser,
}) => {
  if (
    !sharedContextMemberState ||
    !sharedContextOperatorState ||
    !memberOrigin ||
    !operatorOrigin
  ) {
    test.skip(true, '이 테스트 전용 회원·운영자 세션과 두 앱 origin이 필요합니다.');
    return;
  }

  const memberCookies = JSON.parse(readFileSync(sharedContextMemberState, 'utf8')).cookies;
  const operatorCookies = JSON.parse(readFileSync(sharedContextOperatorState, 'utf8')).cookies;
  const context = await browser.newContext();
  try {
    await context.addCookies([...memberCookies, ...operatorCookies]);

    const memberPage = await context.newPage();
    await memberPage.goto(memberOrigin);
    await expect(memberPage.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();

    const operatorPage = await context.newPage();
    await operatorPage.goto(operatorOrigin);
    await expect(operatorPage.locator('main h1').last()).toHaveText(
      '오늘의 서비스를 차분하게 살펴봅니다.',
    );

    const apiUrl = (origin: string, path: string) => new URL(path, origin).toString();
    const memberMe = await context.request.get(apiUrl(memberOrigin, '/api/v1/me'));
    const operatorMe = await context.request.get(apiUrl(operatorOrigin, '/api/v1/me'));
    expect(memberMe.status()).toBe(200);
    expect(operatorMe.status()).toBe(200);
    expect((await context.request.get(apiUrl(memberOrigin, '/api/v1/ops/teams'))).status()).toBe(
      404,
    );
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/ops/teams'))).status()).toBe(
      200,
    );

    const memberLogout = await context.request.post(apiUrl(memberOrigin, '/api/v1/auth/logout'), {
      data: {},
      headers: {
        Origin: memberOrigin,
        'X-CSRF-Token': memberMe.headers()['x-csrf-token'] || '',
      },
    });
    expect(memberLogout.status()).toBe(200);
    expect((await context.request.get(apiUrl(memberOrigin, '/api/v1/me'))).status()).toBe(401);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/me'))).status()).toBe(200);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/ops/teams'))).status()).toBe(
      200,
    );

    const memberLogin = await context.request.post(
      apiUrl(memberOrigin, '/test/session?email=outsider%40example.test'),
      { headers: { 'X-Test-Key': 'local-test-only' } },
    );
    expect(memberLogin.status()).toBe(200);
    expect((await context.request.get(apiUrl(memberOrigin, '/api/v1/me'))).status()).toBe(200);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/me'))).status()).toBe(200);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/ops/teams'))).status()).toBe(
      200,
    );

    const operatorLogout = await context.request.post(
      apiUrl(operatorOrigin, '/api/v1/ops/auth/logout'),
      {
        data: {},
        headers: {
          Origin: operatorOrigin,
          'X-CSRF-Token': operatorMe.headers()['x-csrf-token'] || '',
        },
      },
    );
    expect(operatorLogout.status()).toBe(200);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/me'))).status()).toBe(401);
    expect((await context.request.get(apiUrl(memberOrigin, '/api/v1/me'))).status()).toBe(200);

    const operatorLogin = await context.request.post(
      apiUrl(operatorOrigin, '/test/session?email=outsider%40example.test'),
      { headers: { 'X-Test-Key': 'local-test-only' } },
    );
    expect(operatorLogin.status()).toBe(200);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/me'))).status()).toBe(200);
    expect((await context.request.get(apiUrl(operatorOrigin, '/api/v1/ops/teams'))).status()).toBe(
      200,
    );
    expect((await context.request.get(apiUrl(memberOrigin, '/api/v1/me'))).status()).toBe(200);
  } finally {
    await context.close();
  }
});
