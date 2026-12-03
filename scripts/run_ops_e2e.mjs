import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const TEST_KEY = 'local-test-only';
const EMAIL = 'outsider@example.test';

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function validateTarget(baseUrl, runId, backendProject) {
  const url = new URL(baseUrl);
  if (
    url.protocol !== 'http:' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    !url.port ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    !/^haejwo-e2e-[a-z0-9]{12,32}$/.test(runId) ||
    ![runId, `${runId}-api`].includes(backendProject)
  ) {
    throw new Error('실행 ID와 일치하는 loopback 격리 테스트 대상만 허용합니다.');
  }
  return url.origin;
}

async function requestJson(base, path, options = {}) {
  const response = await fetch(`${base}${path}`, { redirect: 'error', ...options });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`격리 API 응답 형식 오류: ${response.status}`);
  }
  return { response, payload };
}

async function verifyIsolation(base, runId) {
  const { response, payload } = await requestJson(base, '/test/isolation', {
    headers: { 'X-Test-Key': TEST_KEY },
  });
  if (!response.ok || payload.run_id !== runId)
    throw new Error('테스트 서버 실행 ID가 일치하지 않습니다.');
}

async function issueSession(base, cookieName) {
  const { response, payload } = await requestJson(
    base,
    `/test/session?email=${encodeURIComponent(EMAIL)}`,
    { method: 'POST', headers: { 'X-Test-Key': TEST_KEY } },
  );
  const token = response.headers
    .get('set-cookie')
    ?.match(new RegExp(`^${cookieName}=([^;]+)`))?.[1];
  if (!response.ok || !token || !payload.user_id)
    throw new Error(`격리 테스트 계정 발급 실패: ${response.status}`);
  return { userId: payload.user_id, token, cookieName };
}

async function getUser(base, session) {
  const { response, payload } = await requestJson(base, '/api/v1/me', {
    headers: { Cookie: `${session.cookieName}=${session.token}` },
  });
  if (!response.ok || !payload.data?.id) throw new Error('테스트 계정 확인에 실패했습니다.');
  return payload.data;
}

async function verifyOriginBoundary(
  memberBase,
  operatorBase,
  fixtureDirectory,
  grantedMemberSession,
) {
  const adminState = readJson(resolve(fixtureDirectory, 'admin.json'));
  const token = adminState.cookies?.find((cookie) => cookie.name === 'haejwo_session')?.value;
  if (!token) throw new Error('격리 팀 관리자 세션이 없습니다.');
  const teamAdminSession = { cookieName: 'haejwo_session', token };
  const user = await getUser(memberBase, teamAdminSession);
  if (user.email !== 'admin@example.test' || !user.is_org_admin || user.is_service_admin)
    throw new Error('팀 관리자와 서비스 운영자 권한이 분리되지 않았습니다.');
  const adminApi = await requestJson(operatorBase, '/api/v1/ops/teams', {
    headers: { Cookie: `haejwo_session=${token}` },
  });
  if (![401, 403].includes(adminApi.response.status))
    throw new Error('일반 팀 관리자 쿠키의 운영 API 거부를 확인하지 못했습니다.');

  const grantedMember = await getUser(memberBase, grantedMemberSession);
  if (!grantedMember.is_service_admin)
    throw new Error('회원 origin에서 부여된 서비스 운영 권한을 확인하지 못했습니다.');
  const memberApi = await fetch(`${memberBase}/api/v1/ops/teams`, {
    headers: { Cookie: `haejwo_session=${grantedMemberSession.token}` },
    redirect: 'error',
  });
  if (memberApi.status !== 404)
    throw new Error('회원 origin에서 운영 API 경로가 노출되지 않습니다.');
  const grantedMemberApi = await requestJson(operatorBase, '/api/v1/ops/teams', {
    headers: { Cookie: `haejwo_session=${grantedMemberSession.token}` },
  });
  if (![401, 403].includes(grantedMemberApi.response.status))
    throw new Error('회원 origin의 서비스 운영자 쿠키가 운영 API에서 거부되지 않았습니다.');
}

function changeGrant(backendDirectory, backendProject, action, userId) {
  const result = spawnSync(
    'docker',
    [
      'compose',
      '--project-name',
      backendProject,
      'exec',
      '-T',
      'api',
      'python',
      'scripts/manage_service_operator.py',
      action,
      userId,
    ],
    { cwd: backendDirectory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  if (result.status !== 0)
    throw new Error(
      `격리 서비스 운영 권한 ${action} 실패: docker compose 종료 코드 ${result.status}`,
    );
}

function runPlaywright(env) {
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/.bin/playwright',
      'test',
      'tests/e2e/ops-auth.spec.ts',
      'tests/e2e/ops-support.spec.ts',
      'tests/e2e/ops-admin.spec.ts',
    ],
    { cwd: process.cwd(), env, stdio: 'inherit' },
  );
  if (result.status !== 0) throw new Error(`서비스 운영 E2E 실패: 종료 코드 ${result.status}`);
}

export async function runOpsE2e() {
  const runId = process.env.HAEJWO_E2E_RUN_ID || '';
  const backendProject = process.env.HAEJWO_BACKEND_PROJECT || runId;
  const fixtureRoot = resolve(process.env.E2E_FIXTURE_DIR || '.e2e');
  const fixtureDirectory = resolve(fixtureRoot, runId);
  const fixtureEnv = readJson(resolve(fixtureDirectory, 'environment.json'));
  const memberBase = validateTarget(fixtureEnv.E2E_BASE_URL || '', runId, backendProject);
  const operatorBase = validateTarget(
    process.env.E2E_OPERATOR_BASE_URL || '',
    runId,
    backendProject,
  );
  const backendDirectory = resolve(process.env.HAEJWO_BACKEND_DIR || '../backend');
  await verifyIsolation(memberBase, runId);
  await verifyIsolation(operatorBase, runId);

  const firstSession = await issueSession(memberBase, 'haejwo_session');
  const statePath = resolve(fixtureDirectory, `ops-operator-${process.pid}.json`);
  try {
    changeGrant(backendDirectory, backendProject, 'revoke', firstSession.userId);
    const unprivileged = await getUser(memberBase, firstSession);
    if (
      unprivileged.email !== EMAIL ||
      unprivileged.is_org_admin ||
      unprivileged.is_service_admin
    ) {
      throw new Error('권한 부여 전 격리 계정의 기본 권한을 확인하지 못했습니다.');
    }
    changeGrant(backendDirectory, backendProject, 'grant', firstSession.userId);
    await verifyOriginBoundary(memberBase, operatorBase, fixtureDirectory, firstSession);

    const operatorSession = await issueSession(operatorBase, 'haejwo_test_ops_session');
    const operator = await getUser(operatorBase, operatorSession);
    if (
      operator.id !== firstSession.userId ||
      operator.email !== EMAIL ||
      operator.is_org_admin ||
      !operator.is_service_admin
    ) {
      throw new Error('서비스 운영자 권한을 새 세션에서 확인하지 못했습니다.');
    }

    writeFileSync(
      statePath,
      JSON.stringify({
        cookies: [
          {
            name: operatorSession.cookieName,
            value: operatorSession.token,
            domain: new URL(operatorBase).hostname,
            path: '/',
            expires: -1,
            httpOnly: true,
            secure: false,
            sameSite: 'Lax',
          },
        ],
        origins: [],
      }),
      { mode: 0o600, flag: 'wx' },
    );

    runPlaywright({
      ...process.env,
      ...fixtureEnv,
      E2E_BASE_URL: operatorBase,
      E2E_MEMBER_ORIGIN: memberBase,
      E2E_OPERATOR_BASE_URL: operatorBase,
      E2E_OPS_STATE: statePath,
      E2E_OPS_INITIAL_ADMIN_EMAIL: 'admin@example.test',
      E2E_OPS_MEMBER_EMAIL: 'reviewer@example.test',
      E2E_OPS_ALLOW_MUTATIONS: '1',
    });
  } finally {
    changeGrant(backendDirectory, backendProject, 'revoke', firstSession.userId);
    rmSync(statePath, { force: true });
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runOpsE2e();
}
