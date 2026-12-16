import { QueryClient } from '@tanstack/react-query';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Reply = { status: number; body: unknown; headers?: Record<string, string> };

const server = vi.hoisted(() => ({
  reply: (_config: { url?: string }) => ({ status: 500, body: null }) as Reply | Promise<Reply>,
  requests: [] as Array<{ url?: string; userId?: string }>,
}));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    server.requests.push({
      url: config.url,
      userId: (config.headers.get('X-Haejwo-User') as string | undefined) ?? undefined,
    });
    const reply = await server.reply(config);
    const response = {
      data: reply.body,
      status: reply.status,
      statusText: '',
      headers: reply.headers ?? {},
      config,
    };
    if (reply.status >= 400)
      throw new actual.AxiosError('응답 오류', 'ERR_BAD_REQUEST', config, undefined, response);
    return response;
  };
  const create: typeof actual.default.create = (config) =>
    actual.default.create({ ...config, adapter });
  return { ...actual, default: { ...actual.default, create } };
});

const { call, onSessionExpired, resetApi } = await import('../src/shared/api/client');
const { requestGoogleLogin } = await import('../src/features/auth/google-login');
const { expireSession } = await import('../src/features/auth/session-expiration');

const userA = 'd5949981-26e8-402b-a69c-0b35667b71de';
const userB = 'f1f9860f-a292-48c8-baa2-b3a1298f9184';
const requestId = '0b8f6a52-6f0e-4d44-9d3c-5a1e2f3b4c5d';
const serverTime = '2026-12-16T00:00:00Z';

function envelope(data: unknown) {
  return { data, request_id: requestId, server_time: serverTime };
}

function userResponse(id: string) {
  return envelope({
    id,
    display_name: id === userA ? '기존 사용자' : '새 사용자',
    email: `${id}@example.test`,
    timezone: 'Asia/Seoul',
    status: 'active',
    is_org_admin: false,
    state_version: 0,
    admin_org_ids: [],
    is_service_admin: false,
  });
}

function syncResponse() {
  return envelope({
    state_version: 0,
    server_time: serverTime,
    active_run: null,
    requests: [],
    review_pending: [],
    pending_pc_commands: [],
  });
}

function authorizationResponse() {
  return envelope({ authorization_url: 'https://accounts.google.com/o/oauth2/v2/auth' });
}

function expiredResponse() {
  return {
    error: {
      code: 'SESSION_EXPIRED',
      message: '세션이 종료되었습니다.',
      request_id: requestId,
      retryable: false,
      origin: 'backend',
      resolution_owner: 'user',
      stage: 'authentication',
      external_result: 'not_applicable',
    },
  };
}

function userRequest(url: string) {
  return server.requests.find((request) => request.url === url);
}

describe('세션 만료 후 Google 재로그인', () => {
  beforeEach(() => {
    resetApi({ clearSessionUserId: true });
    server.requests = [];
    server.reply = () => ({ status: 500, body: null });
  });

  it('test_세션_만료_후_로그인_요청에_이전_사용자_ID를_보내지_않는다', async () => {
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/sync') return { status: 401, body: expiredResponse() };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await call('getMe');
    const onExpired = vi.fn();
    const queryClient = new QueryClient();
    queryClient.setQueryData(['private', userA], { reportTitle: '기존 계정 자료' });
    const unsubscribe = onSessionExpired(() => expireSession(queryClient, onExpired));
    await expect(call('getSync')).rejects.toMatchObject({ status: 401 });
    unsubscribe();
    expect(onExpired).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['private', userA])).toBeUndefined();
    queryClient.clear();
    expect(userRequest('/sync')?.userId).toBe(userA);

    await requestGoogleLogin(['identity'], '/');

    expect(userRequest('/auth/google/start')?.userId).toBeUndefined();
  });

  it('test_같은_계정으로_재로그인하면_새_세션을_계속_사용한다', async () => {
    let currentUser = userA;
    server.reply = (config) => {
      if (config.url === '/me')
        return {
          status: 200,
          body: userResponse(currentUser),
          headers: { 'x-csrf-token': 'csrf' },
        };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      if (config.url === '/sync') return { status: 200, body: syncResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await call('getMe');
    await requestGoogleLogin(['identity'], '/');
    currentUser = userA;
    const me = await call('getMe');
    await call('getSync');

    expect(me.id).toBe(userA);
    expect(userRequest('/sync')?.userId).toBe(userA);
  });

  it('test_다른_계정으로_재로그인하면_새_계정만_조회한다', async () => {
    let currentUser = userA;
    server.reply = (config) => {
      if (config.url === '/me')
        return {
          status: 200,
          body: userResponse(currentUser),
          headers: { 'x-csrf-token': 'csrf' },
        };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      if (config.url === '/sync') return { status: 200, body: syncResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await call('getMe');
    await requestGoogleLogin(['identity'], '/');
    currentUser = userB;
    const me = await call('getMe');
    await call('getSync');

    expect(me.id).toBe(userB);
    expect(userRequest('/auth/google/start')?.userId).toBeUndefined();
    expect(userRequest('/sync')?.userId).toBe(userB);
    expect(
      server.requests.some((request) => request.url === '/sync' && request.userId === userA),
    ).toBe(false);
  });

  it('test_일반_resetApi는_기존_사용자_ID_고정을_유지한다', async () => {
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await call('getMe');
    resetApi();
    await call('startGoogleLogin', { body: { requested_scopes: ['identity'], return_to: '/' } });

    expect(userRequest('/auth/google/start')?.userId).toBe(userA);
  });

  it('test_초기화_이전_요청의_지연_응답은_epoch_검증으로_폐기한다', async () => {
    let releaseSync: (reply: Reply) => void = () => {};
    let markSyncStarted: () => void = () => {};
    const syncStarted = new Promise<void>((resolve) => {
      markSyncStarted = resolve;
    });
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/sync') {
        markSyncStarted();
        return new Promise<Reply>((resolve) => {
          releaseSync = resolve;
        });
      }
      return { status: 404, body: expiredResponse() };
    };

    await call('getMe');
    const pending = call('getSync');
    await syncStarted;
    resetApi({ clearSessionUserId: true });
    releaseSync({ status: 200, body: syncResponse() });

    await expect(pending).rejects.toThrow('계정이 변경되어 이전 응답을 폐기했습니다.');
  });
});
