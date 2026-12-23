import axios from 'axios';
import { contract } from '@/shared/api/generated/contract';
import type { Error as ErrorInfo, OperationId, Operations } from '@/shared/api/generated/types';
import type { OperationMeta } from './contract-types';
import { getSafeErrorMessage } from './error-message';
import {
  discardNavigationReads,
  prepareNavigation,
  rememberAccount,
  takeNavigationRead,
} from './navigation-reads';
import { isRecord, validate } from './schema';

type Meta = OperationMeta;
export const operations: Record<OperationId, Meta> = contract.operations;
export const NETWORK_FAILURE_MESSAGE =
  '네트워크 연결 확인이 필요합니다. 처리 결과를 확인하기 전에 변경 요청을 반복하면 중복 처리될 수 있습니다.';
export class ApiError extends Error {
  constructor(
    message: string,
    public info?: ErrorInfo,
    public status?: number,
  ) {
    super(info ? getSafeErrorMessage(info.code, message) : message);
    this.name = 'ApiError';
  }
}
export class ResponseFormatError extends ApiError {
  constructor(
    public operation: OperationId,
    public requestId: string,
  ) {
    super(`서버 데이터 형식이 계약과 다릅니다. 요청 ID: ${requestId}`);
  }
}
export class StaleResponseError extends ApiError {
  constructor() {
    super('화면을 갱신하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    this.name = 'StaleResponseError';
  }
}
export interface CallOptions {
  path?: Record<string, string | number>;
  query?: Record<string, unknown>;
  body?: unknown;
  key?: string;
  pcClaimToken?: string;
  signal?: AbortSignal;
  expectedUserId?: string;
}
export type TypedOptions<K extends OperationId> = {
  path?: Operations[K]['path'];
  query?: Operations[K]['query'];
  body?: Operations[K]['body'];
  key?: string;
  pcClaimToken?: string;
  signal?: AbortSignal;
  expectedUserId?: string;
};
const http = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  timeout: 60_000,
  headers: { Accept: 'application/json' },
});
let csrf = '';
// Pin a tab to its first authenticated account until navigation, even after a 401.
let sessionUserId = '';
let epoch = 0;
// OAuth start freshness is independent from protected-session invalidation.
let oauthStartGeneration = 0;
let latestVersion = -1;
let sessionListener: (() => void) | undefined;
export function resetApi(): void {
  rememberAccount('');
  csrf = '';
  epoch += 1;
  latestVersion = -1;
}
export function onSessionExpired(fn: () => void): () => void {
  sessionListener = fn;
  return () => {
    if (sessionListener === fn) sessionListener = undefined;
  };
}
// 계약이 응답 본문을 바이너리로 정의하면 media type(octet-stream, zip 등)과 무관하게 파일로 받는다.
function isBinaryResponse(m: Meta): boolean {
  return m.responseSchema.type === 'string' && m.responseSchema.format === 'binary';
}
// 파일 응답을 요청하면 브라우저는 JSON 오류 본문도 Blob으로 넘기므로 JSON으로 다시 읽는다.
async function readErrorBody(body: unknown): Promise<unknown> {
  if (!(body instanceof Blob)) return body;
  try {
    return JSON.parse(await body.text());
  } catch {
    return undefined;
  }
}
export function pathFor(op: OperationId, path: Record<string, string | number> = {}): string {
  return operations[op].path.replace(/\{([^}]+)\}/g, (_, k: string) => {
    if (path[k] === undefined || path[k] === '')
      throw new ApiError('필요한 대상 식별자가 없습니다.');
    return encodeURIComponent(String(path[k]));
  });
}
export async function callRaw(op: OperationId, opts: CallOptions = {}): Promise<unknown> {
  const m = operations[op];
  if (m.contentType === 'application/json') {
    const errors = validate(m.body, opts.body ?? {});
    if (errors.length) throw new ApiError(errors.slice(0, 5).join('\n'));
  }
  const startsGoogleLogin = op === 'startGoogleLogin';
  const oauthGeneration = startsGoogleLogin ? ++oauthStartGeneration : undefined;
  if (startsGoogleLogin) {
    // Keep the account pin and invalidate older protected requests.
    resetApi();
  }
  const generation = epoch;
  const isResponseCurrent = () =>
    startsGoogleLogin ? oauthGeneration === oauthStartGeneration : generation === epoch;
  const expectedUser = opts.expectedUserId || sessionUserId;
  const headers: Record<string, string> = {};
  if (m.csrf || op === 'getRequest') {
    if (!csrf) await callRaw('getMe', { expectedUserId: expectedUser || undefined });
    if (!csrf) throw new ApiError('세션 확인이 필요합니다.');
    headers['X-CSRF-Token'] = csrf;
  }
  if (!isResponseCurrent() || (expectedUser && sessionUserId && expectedUser !== sessionUserId))
    throw new ApiError('계정이 변경되어 요청을 중단했습니다.');
  const requestUser = startsGoogleLogin ? '' : expectedUser || sessionUserId;
  if (requestUser) headers['X-Haejwo-User'] = requestUser;
  if (op === 'downloadFile' && opts.pcClaimToken) headers['X-Haejwo-PC-Claim'] = opts.pcClaimToken;
  if (m.idempotency) headers['Idempotency-Key'] = opts.key || crypto.randomUUID();
  if (m.contentType && m.contentType !== 'multipart/form-data')
    headers['Content-Type'] = m.contentType;
  const binary = isBinaryResponse(m);
  try {
    if (m.method !== 'GET') discardNavigationReads();
    const url = pathFor(op, opts.path);
    const pending =
      m.method === 'GET' && sessionUserId === requestUser
        ? takeNavigationRead(requestUser, http.getUri({ url, params: opts.query }))
        : undefined;
    const earlyResponse = pending && (await pending);
    if (pending && (!isResponseCurrent() || opts.signal?.aborted)) throw new axios.CanceledError();
    const res =
      earlyResponse ??
      (await http.request<unknown>({
        method: m.method,
        url,
        params: opts.query,
        data: opts.body ?? (m.contentType === 'application/json' ? {} : undefined),
        headers,
        signal: opts.signal,
        responseType: binary ? 'blob' : 'json',
        timeout: op === 'uploadContent' || op === 'putAudioChunk' ? 120_000 : 60_000,
      }));
    if (!isResponseCurrent()) throw new ApiError('계정이 변경되어 이전 응답을 폐기했습니다.');
    if (binary) {
      if (!(res.data instanceof Blob)) throw new ApiError('파일 응답 형식 오류');
      return res.data;
    }
    const envelope = res.data;
    if (
      !isRecord(envelope) ||
      !('data' in envelope) ||
      typeof envelope.request_id !== 'string' ||
      typeof envelope.server_time !== 'string'
    )
      throw new ApiError('서버 응답 계약이 일치하지 않습니다.');
    if (typeof envelope.state_version === 'number') {
      if (envelope.state_version < latestVersion && m.method === 'GET')
        throw new StaleResponseError();
      latestVersion = Math.max(latestVersion, envelope.state_version);
    }
    const errors = validate(m.responseSchema, envelope.data);
    if (errors.length) throw new ResponseFormatError(op, envelope.request_id);
    if (op === 'getMe' && isRecord(envelope.data) && typeof envelope.data.id === 'string') {
      if (sessionUserId && sessionUserId !== envelope.data.id) {
        resetApi();
        sessionListener?.();
        throw new ApiError('계정이 변경되었습니다. 다시 로그인해야 합니다.');
      }
      sessionUserId = envelope.data.id;
      rememberAccount(sessionUserId);
      if (typeof res.headers['x-csrf-token'] === 'string') csrf = res.headers['x-csrf-token'];
    }
    return envelope.data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (axios.isAxiosError(e)) {
      const status = e.response?.status;
      // Only a request sent under an established identity can invalidate that session.
      if (generation === epoch && status === 401 && requestUser) {
        resetApi();
        sessionListener?.();
      }
      const body = await readErrorBody(e.response?.data);
      if (
        isRecord(body) &&
        isRecord(body.error) &&
        validate({ $ref: '#/components/schemas/Error' }, body.error).length === 0
      ) {
        const info = body.error as ErrorInfo;
        throw new ApiError(info.message, info, status);
      }
      const message = status
        ? `서비스 응답 오류 (${status}). 최신 상태를 확인하시기 바랍니다.`
        : NETWORK_FAILURE_MESSAGE;
      throw new ApiError(message, undefined, status);
    }
    throw new ApiError('요청 처리 중 오류가 발생했습니다.');
  }
}
export async function call<K extends OperationId>(
  op: K,
  opts: TypedOptions<K> = {},
): Promise<Operations[K]['data']> {
  // OpenAPI 검증을 통과한 데이터만 생성 타입으로 좁힌다.
  return (await callRaw(op, opts)) as Operations[K]['data'];
}
export async function download(ref: { id: string; filename: string }): Promise<void> {
  saveBlob(await call('downloadFile', { path: { file_ref_id: ref.id } }), ref.filename);
}
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function prepareFirstPage(): void {
  prepareNavigation(http, (id, path) =>
    operations[id].method === 'GET' && !operations[id].csrf ? pathFor(id, path) : undefined,
  );
}
