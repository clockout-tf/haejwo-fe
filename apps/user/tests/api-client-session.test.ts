import { QueryClient } from '@tanstack/react-query';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Reply = { status: number; body: unknown; headers?: Record<string, string> };
type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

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

type ApiClient = typeof import('../src/shared/api/client');
type RequestGoogleLogin = typeof import('../src/features/auth/google-login')['requestGoogleLogin'];
type ExpireSession = typeof import('../src/features/auth/session-expiration')['expireSession'];

let apiClient: ApiClient;
let requestGoogleLogin: RequestGoogleLogin;
let expireSession: ExpireSession;

const userA = 'd5949981-26e8-402b-a69c-0b35667b71de';
const userB = 'f1f9860f-a292-48c8-baa2-b3a1298f9184';
const requestId = '0b8f6a52-6f0e-4d44-9d3c-5a1e2f3b4c5d';
const serverTime = '2026-12-16T00:00:00Z';

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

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

function requestsTo(url: string) {
  return server.requests.filter((request) => request.url === url);
}

describe('세션 만료 후 Google 재로그인', () => {
  beforeEach(async () => {
    vi.resetModules();
    apiClient = await import('../src/shared/api/client');
    ({ requestGoogleLogin } = await import('../src/features/auth/google-login'));
    ({ expireSession } = await import('../src/features/auth/session-expiration'));
    server.requests = [];
    server.reply = () => ({ status: 500, body: null });
  });

  it('세션 만료 후 로그인 요청은 ID 헤더를 생략하고 탭의 계정 고정을 유지한다', async () => {
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/sync') return { status: 401, body: expiredResponse() };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    const onExpired = vi.fn();
    const queryClient = new QueryClient();
    queryClient.setQueryData(['private', userA], { reportTitle: '기존 계정 자료' });
    const unsubscribe = apiClient.onSessionExpired(() => expireSession(queryClient, onExpired));

    await expect(apiClient.call('getSync')).rejects.toMatchObject({ status: 401 });
    expect(onExpired).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['private', userA])).toBeUndefined();
    expect(requestsTo('/sync')[0]?.userId).toBe(userA);

    await requestGoogleLogin(['identity'], '/');
    await expect(apiClient.call('getSync')).rejects.toMatchObject({ status: 401 });

    expect(requestsTo('/auth/google/start')[0]?.userId).toBeUndefined();
    expect(requestsTo('/sync').map((request) => request.userId)).toEqual([userA, userA]);
    expect(onExpired).toHaveBeenCalledTimes(2);
    unsubscribe();
    queryClient.clear();
  });

  it('이전 401은 폐기하고 로그인 중 새 보호 API 401은 처리하되 OAuth 응답을 유지한다', async () => {
    const firstSyncReply = deferred<Reply>();
    const lateSyncReply = deferred<Reply>();
    const googleLoginReply = deferred<Reply>();
    const firstSyncStarted = deferred<void>();
    const lateSyncStarted = deferred<void>();
    const googleLoginStarted = deferred<void>();
    const continueOldWork = deferred<void>();
    let syncCount = 0;
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/sync') {
        syncCount += 1;
        if (syncCount === 1) {
          firstSyncStarted.resolve();
          return firstSyncReply.promise;
        }
        lateSyncStarted.resolve();
        return lateSyncReply.promise;
      }
      if (config.url === '/auth/google/start') {
        googleLoginStarted.resolve();
        return googleLoginReply.promise;
      }
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    const onExpired = vi.fn();
    const unsubscribe = apiClient.onSessionExpired(onExpired);
    const previousRequest = apiClient.call('getSync');
    await firstSyncStarted.promise;

    const oldAsyncWork = (async () => {
      await continueOldWork.promise;
      return apiClient.call('getSync');
    })();
    const loginRequest = requestGoogleLogin(['identity'], '/');
    await googleLoginStarted.promise;
    continueOldWork.resolve();
    const lateProtectedRequest = oldAsyncWork;
    await lateSyncStarted.promise;

    firstSyncReply.resolve({ status: 401, body: expiredResponse() });
    await expect(previousRequest).rejects.toMatchObject({ status: 401 });
    lateSyncReply.resolve({ status: 401, body: expiredResponse() });
    await expect(lateProtectedRequest).rejects.toMatchObject({ status: 401 });

    expect(requestsTo('/sync').map((request) => request.userId)).toEqual([userA, userA]);
    expect(requestsTo('/auth/google/start')[0]?.userId).toBeUndefined();
    expect(onExpired).toHaveBeenCalledOnce();

    googleLoginReply.resolve({ status: 200, body: authorizationResponse() });
    await expect(loginRequest).resolves.toMatchObject({
      authorization_url: 'https://accounts.google.com/o/oauth2/v2/auth',
    });
    unsubscribe();
  });

  it('Google 권한 연결 중 보호 API 401은 세션을 정리하면서 OAuth 응답은 유효하게 반환한다', async () => {
    const syncReply = deferred<Reply>();
    const googleLoginReply = deferred<Reply>();
    const syncStarted = deferred<void>();
    const googleLoginStarted = deferred<void>();
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/sync') {
        syncStarted.resolve();
        return syncReply.promise;
      }
      if (config.url === '/auth/google/start') {
        googleLoginStarted.resolve();
        return googleLoginReply.promise;
      }
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    const onExpired = vi.fn();
    const queryClient = new QueryClient();
    queryClient.setQueryData(['private', userA], { reportTitle: '기존 계정 자료' });
    const unsubscribe = apiClient.onSessionExpired(() => expireSession(queryClient, onExpired));
    const loginRequest = requestGoogleLogin(['drive_read'], '/settings');
    await googleLoginStarted.promise;
    const protectedRequest = apiClient.call('getSync');
    await syncStarted.promise;

    syncReply.resolve({ status: 401, body: expiredResponse() });
    await expect(protectedRequest).rejects.toMatchObject({ status: 401 });
    expect(onExpired).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['private', userA])).toBeUndefined();
    expect(requestsTo('/sync')[0]?.userId).toBe(userA);

    googleLoginReply.resolve({ status: 200, body: authorizationResponse() });
    await expect(loginRequest).resolves.toMatchObject({
      authorization_url: 'https://accounts.google.com/o/oauth2/v2/auth',
    });
    expect(requestsTo('/auth/google/start')[0]?.userId).toBeUndefined();
    unsubscribe();
    queryClient.clear();
  });

  it('OAuth 시작 실패 뒤 보호 API 401은 정상적으로 세션을 정리한다', async () => {
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/auth/google/start') return { status: 503, body: expiredResponse() };
      if (config.url === '/sync') return { status: 401, body: expiredResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    const onExpired = vi.fn();
    const queryClient = new QueryClient();
    queryClient.setQueryData(['private', userA], { reportTitle: '기존 계정 자료' });
    const unsubscribe = apiClient.onSessionExpired(() => expireSession(queryClient, onExpired));

    await expect(requestGoogleLogin(['drive_read'], '/settings')).rejects.toMatchObject({
      status: 503,
    });
    await expect(apiClient.call('getSync')).rejects.toMatchObject({ status: 401 });

    expect(onExpired).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['private', userA])).toBeUndefined();
    expect(requestsTo('/auth/google/start')[0]?.userId).toBeUndefined();
    expect(requestsTo('/sync')[0]?.userId).toBe(userA);
    unsubscribe();
    queryClient.clear();
  });

  it('OAuth 이동을 취소하고 기존 페이지로 돌아온 뒤 계정 불일치를 세션 만료로 처리한다', async () => {
    let currentUser = userA;
    server.reply = (config) => {
      if (config.url === '/me')
        return {
          status: 200,
          body: userResponse(currentUser),
          headers: { 'x-csrf-token': `csrf-${currentUser}` },
        };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    const onExpired = vi.fn();
    const queryClient = new QueryClient();
    queryClient.setQueryData(['private', userA], { reportTitle: '기존 계정 자료' });
    const unsubscribe = apiClient.onSessionExpired(() => expireSession(queryClient, onExpired));
    await expect(requestGoogleLogin(['drive_read'], '/settings')).resolves.toMatchObject({
      authorization_url: 'https://accounts.google.com/o/oauth2/v2/auth',
    });

    // OAuth navigation is canceled, so the page and its account pin remain active.
    currentUser = userB;
    await expect(apiClient.call('getMe')).rejects.toThrow(
      '계정이 변경되었습니다. 다시 로그인해야 합니다.',
    );

    expect(onExpired).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['private', userA])).toBeUndefined();
    expect(requestsTo('/me').at(-1)?.userId).toBe(userA);
    unsubscribe();
    queryClient.clear();
  });

  it('다른 계정은 현재 문맥에서 거부하고 페이지 이동 뒤에만 고정한다', async () => {
    let currentUser = userA;
    server.reply = (config) => {
      if (config.url === '/me')
        return {
          status: 200,
          body: userResponse(currentUser),
          headers: { 'x-csrf-token': `csrf-${currentUser}` },
        };
      if (config.url === '/auth/google/start')
        return { status: 200, body: authorizationResponse() };
      if (config.url === '/sync') return { status: 200, body: syncResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    await requestGoogleLogin(['identity'], '/');
    currentUser = userB;
    await expect(apiClient.call('getMe')).rejects.toThrow(
      '계정이 변경되었습니다. 다시 로그인해야 합니다.',
    );
    expect(requestsTo('/me').at(-1)?.userId).toBe(userA);

    const navigatedRequestsIndex = server.requests.length;
    vi.resetModules();
    apiClient = await import('../src/shared/api/client');
    const userAfterNavigation = await apiClient.call('getMe');
    await apiClient.call('getSync');
    const requestsAfterNavigation = server.requests.slice(navigatedRequestsIndex);

    expect(userAfterNavigation.id).toBe(userB);
    expect(
      requestsAfterNavigation.find((request) => request.url === '/me')?.userId,
    ).toBeUndefined();
    expect(requestsAfterNavigation.find((request) => request.url === '/sync')?.userId).toBe(userB);
  });

  it('일반 API 초기화는 기존 사용자 ID 고정을 유지한다', async () => {
    server.reply = (config) => {
      if (config.url === '/me')
        return { status: 200, body: userResponse(userA), headers: { 'x-csrf-token': 'csrf-a' } };
      if (config.url === '/sync') return { status: 200, body: syncResponse() };
      return { status: 404, body: expiredResponse() };
    };

    await apiClient.call('getMe');
    apiClient.resetApi();
    await apiClient.call('getSync');

    expect(requestsTo('/sync')[0]?.userId).toBe(userA);
  });
});
