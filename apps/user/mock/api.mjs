// 개발용 Mock API (npm run dev:mock 전용). E2E와 제품 코드에서는 사용하지 않는다.
// 계약(contract.ts)의 경로로 요청을 찾고, 준비된 응답(fixtures)만 돌려준다.
// 응답이 없는 API는 성공을 흉내 내지 않고 501 오류로 알린다.
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PREFIX = '/api/v1';
const MOCK_DIR = new URL('.', import.meta.url).pathname;
const MOCK_CSRF_TOKEN = 'mock-csrf-token';

// 고정 경로(/workflows/active)가 변수 경로(/workflows/{id})보다 먼저 맞도록 변수가 적은 순으로 찾는다.
function buildRoutes(operations) {
  return Object.entries(operations)
    .map(([operationId, meta]) => {
      const names = [];
      const source = meta.path
        .split(/(\{[^}]+\})/)
        .map((part) => {
          const name = /^\{([^}]+)\}$/.exec(part)?.[1];
          if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          names.push(name);
          return '([^/]+)';
        })
        .join('');
      return { operationId, method: meta.method, names, regex: new RegExp(`^${source}$`) };
    })
    .sort((a, b) => a.names.length - b.names.length);
}

const routeCache = new WeakMap();

/**
 * @param {Record<string, { method: string; path: string }>} operations
 * @param {string} method
 * @param {string} pathname
 * @returns {{ operationId: string; params: Record<string, string> } | undefined}
 */
export function findOperation(operations, method, pathname) {
  if (pathname !== PREFIX && !pathname.startsWith(`${PREFIX}/`)) return undefined;
  if (!routeCache.has(operations)) routeCache.set(operations, buildRoutes(operations));
  const path = pathname.slice(PREFIX.length) || '/';
  for (const route of routeCache.get(operations)) {
    if (route.method !== method) continue;
    const match = route.regex.exec(path);
    if (!match) continue;
    const params = Object.fromEntries(
      route.names.map((name, i) => [name, decodeURIComponent(match[i + 1])]),
    );
    return { operationId: route.operationId, params };
  }
  return undefined;
}

// mock/fixtures/<operationId>.json은 응답의 data 값이다.
// mock/local.json({ "<operationId>": data })이 있으면 개인 실험용으로 덮어쓴다(커밋하지 않음).
/** @returns {Record<string, unknown>} */
export function loadFixtures(dir = MOCK_DIR) {
  const fixtures = {};
  const fixtureDir = join(dir, 'fixtures');
  for (const file of readdirSync(fixtureDir).sort()) {
    if (!file.endsWith('.json')) continue;
    fixtures[file.slice(0, -'.json'.length)] = JSON.parse(
      readFileSync(join(fixtureDir, file), 'utf8'),
    );
  }
  const local = join(dir, 'local.json');
  if (existsSync(local)) Object.assign(fixtures, JSON.parse(readFileSync(local, 'utf8')));
  return fixtures;
}

function errorBody(code, message) {
  return {
    error: {
      code,
      message,
      request_id: randomUUID(),
      retryable: false,
      origin: 'backend',
      resolution_owner: 'frontend',
      stage: 'other',
      external_result: 'not_applicable',
    },
  };
}

/**
 * @typedef {{ status: number; headers: Record<string, string>; operationId?: string; eventStream?: boolean; body?: any }} MockResponse
 * @param {{ operations: Record<string, { method: string; path: string; responseType: string }>; fixtures: Record<string, unknown> }} options
 * @returns {{ handle: (method: string, url: string) => MockResponse }}
 */
export function createMockApi({ operations, fixtures }) {
  const jsonHeaders = { 'content-type': 'application/json; charset=utf-8', 'x-haejwo-mock': '1' };
  return {
    handle(method, url) {
      const pathname = new URL(url, 'http://mock.local').pathname;
      const found = findOperation(operations, method, pathname);
      if (!found)
        return {
          status: 404,
          headers: jsonHeaders,
          body: errorBody('NOT_FOUND', '계약에 없는 API 경로입니다.'),
        };
      const { operationId } = found;
      if (operations[operationId].responseType === 'text/event-stream')
        return { status: 200, headers: { 'x-haejwo-mock': '1' }, operationId, eventStream: true };
      if (!(operationId in fixtures))
        return {
          status: 501,
          headers: jsonHeaders,
          operationId,
          body: errorBody(
            'MOCK_NOT_IMPLEMENTED',
            `Mock API에 준비된 응답이 없습니다(${operationId}). 실제 백엔드로 확인하세요.`,
          ),
        };
      const headers =
        operationId === 'getMe' ? { ...jsonHeaders, 'x-csrf-token': MOCK_CSRF_TOKEN } : jsonHeaders;
      return {
        status: 200,
        headers,
        operationId,
        body: {
          data: fixtures[operationId],
          request_id: randomUUID(),
          server_time: new Date().toISOString(),
        },
      };
    },
  };
}
