import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Reply = { status: number; body: unknown; headers?: Record<string, string> };

const server = vi.hoisted(() => ({
  reply: (_config: { method?: string; url?: string; responseType?: string }): Reply => ({
    status: 500,
    body: null,
  }),
}));

// 실제 FastAPI 대신 axios 전송 계층만 바꿔 공통 클라이언트의 응답 해석을 검사한다.
vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const reply = server.reply(config);
    const json = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body);
    const data =
      config.responseType === 'blob'
        ? reply.body instanceof Blob
          ? reply.body
          : new Blob([json], { type: 'application/json' })
        : reply.body instanceof Blob
          ? await reply.body.text()
          : reply.body;
    const response = {
      data,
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

const { ApiError, call, resetApi } = await import('../src/shared/api/client');

const userId = 'd5949981-26e8-402b-a69c-0b35667b71de';
const meEnvelope = {
  data: {
    id: userId,
    display_name: '테스트 사용자',
    email: 'user@example.test',
    timezone: 'Asia/Seoul',
    status: 'active',
    is_org_admin: true,
    state_version: 0,
    admin_org_ids: ['8f1d0c2e-5b7a-4c3e-9a1f-2b6d7e8c9a01'],
    is_service_admin: false,
  },
  request_id: '0b8f6a52-6f0e-4d44-9d3c-5a1e2f3b4c5d',
  server_time: '2026-12-02T00:00:00Z',
};
const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
const backupArgs = {
  path: {
    deletion_id: '3c2b1a09-8f7e-4d6c-9b5a-0f1e2d3c4b5a',
    org_id: '8f1d0c2e-5b7a-4c3e-9a1f-2b6d7e8c9a01',
  },
  body: { impact_digest: 'a'.repeat(64), expected_revision: 3 },
};

function apiError(code: string, message: string) {
  return {
    error: {
      code,
      message,
      request_id: '6a7b8c9d-0e1f-4a2b-8c3d-4e5f6a7b8c9d',
      retryable: false,
      origin: 'backend',
      resolution_owner: 'user',
      stage: 'deletion',
      external_result: 'not_applicable',
    },
  };
}

function serve(backup: Reply) {
  server.reply = (config) => {
    if (config.method === 'get' && config.url === '/me')
      return { status: 200, body: meEnvelope, headers: { 'x-csrf-token': 'csrf-test' } };
    if (config.url?.endsWith('/backup')) return backup;
    return { status: 404, body: apiError('RESOURCE_NOT_FOUND', '없음') };
  };
}

describe('계약의 바이너리 응답 처리', () => {
  beforeEach(() => resetApi());

  it('test_팀_백업_ZIP_성공_응답을_Blob으로_반환한다', async () => {
    serve({
      status: 200,
      body: new Blob([zipBytes], { type: 'application/zip' }),
      headers: { 'content-type': 'application/zip' },
    });
    const result = await call('exportTeamBackup', backupArgs);
    expect(result).toBeInstanceOf(Blob);
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(zipBytes);
  });

  it('test_팀_백업_403_JSON_오류를_서버_오류_정보로_해석한다', async () => {
    serve({ status: 403, body: apiError('ACCESS_DENIED', '팀 백업 권한이 없습니다.') });
    const error = await call('exportTeamBackup', backupArgs).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 403,
      message: '팀 백업 권한이 없습니다.',
      info: { code: 'ACCESS_DENIED' },
    });
  });

  it('test_팀_백업_409_JSON_오류를_서버_오류_정보로_해석한다', async () => {
    serve({
      status: 409,
      body: apiError('DELETE_IMPACT_CHANGED', '삭제 영향 범위가 바뀌었습니다.'),
    });
    const error = await call('exportTeamBackup', backupArgs).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 409, info: { code: 'DELETE_IMPACT_CHANGED' } });
  });

  it('test_파일_응답의_JSON이_아닌_오류_본문은_상태_코드_안내로_처리한다', async () => {
    serve({ status: 502, body: '<html>bad gateway</html>' });
    const error = await call('exportTeamBackup', backupArgs).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502, info: undefined });
  });
});
