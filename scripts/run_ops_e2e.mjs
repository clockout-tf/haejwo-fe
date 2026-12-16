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

async function issueSession(base, cookieName, email = EMAIL) {
  const { response, payload } = await requestJson(
    base,
    `/test/session?email=${encodeURIComponent(email)}`,
    { method: 'POST', headers: { 'X-Test-Key': TEST_KEY } },
  );
  const token = response.headers
    .get('set-cookie')
    ?.match(new RegExp(`^${cookieName}=([^;]+)`))?.[1];
  if (!response.ok || !token || !payload.user_id)
    throw new Error(`격리 테스트 계정 발급 실패: ${response.status}`);
  return { userId: payload.user_id, token, cookieName };
}

function writeSession(path, base, session) {
  writeFileSync(
    path,
    JSON.stringify({
      cookies: [
        {
          name: session.cookieName,
          value: session.token,
          domain: new URL(base).hostname,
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
}

async function prepareVacancySessions(
  backendDirectory,
  backendProject,
  fixtureDirectory,
  base,
  runId,
  statePaths,
) {
  const source = readFileSync(new URL('./seed_vacancy_actors.py', import.meta.url), 'utf8');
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
      '-c',
      source,
      runId,
    ],
    { cwd: backendDirectory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  if (result.status !== 0) throw new Error(`공석 전용 시험 계정 준비 실패: ${result.status}`);
  const addresses = JSON.parse(result.stdout);
  const env = {};
  for (const role of ['owner', 'reader', 'active']) {
    const email = addresses[role];
    if (!new RegExp(`^vacancy-${role}-[0-9a-f]{32}@example[.]test$`).test(email)) {
      throw new Error('공석 전용 시험 계정 이메일 검증 실패');
    }
    const session = await issueSession(base, 'haejwo_session', email);
    const user = await getUser(base, session);
    if (
      user.email !== email ||
      user.id !== session.userId ||
      user.is_service_admin ||
      user.is_org_admin
    ) {
      throw new Error('공석 전용 시험 계정 역할 검증 실패');
    }
    const path = resolve(fixtureDirectory, `vacancy-${role}-${process.pid}.json`);
    writeSession(path, base, session);
    statePaths.push(path);
    env[`E2E_COMPANY_VACANCY_${role.toUpperCase()}_STATE`] = path;
    env[`E2E_COMPANY_VACANCY_${role.toUpperCase()}_EMAIL`] = email;
  }
  return env;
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

function runPlaywright(env, specs, appDirectory) {
  const result = spawnSync(
    process.execPath,
    [resolve(appDirectory, 'node_modules/.bin/playwright'), 'test', ...specs],
    {
      cwd: appDirectory,
      env,
      stdio: 'inherit',
    },
  );
  if (result.status !== 0) throw new Error(`서비스 운영 E2E 실패: 종료 코드 ${result.status}`);
}

export async function runOpsE2e({
  sessionIndependenceOnly = false,
  sameBrowserSessionOnly = false,
  supportOnly = false,
  companyCopyOnly = false,
  companyVacancyOnly = false,
  companyReviewOnly = false,
  companyOwnershipOnly = false,
  companyPcOutputOnly = false,
} = {}) {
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
  const statePath = resolve(
    fixtureDirectory,
    `ops-operator-${process.pid}-${Date.now()}.json`,
  );
  const sessionIndependenceMemberStatePath = resolve(
    fixtureDirectory,
    `ops-session-member-${process.pid}-${Date.now()}.json`,
  );
  const sessionIndependenceOperatorStatePath = resolve(
    fixtureDirectory,
    `ops-session-operator-${process.pid}-${Date.now()}.json`,
  );
  const sharedContextMemberStatePath = resolve(
    fixtureDirectory,
    `ops-session-shared-context-member-${process.pid}-${Date.now()}.json`,
  );
  const sharedContextOperatorStatePath = resolve(
    fixtureDirectory,
    `ops-session-shared-context-operator-${process.pid}-${Date.now()}.json`,
  );
  const vacancyPaths = [];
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

    const sessionIndependenceMember = await issueSession(memberBase, 'haejwo_session');
    const sessionIndependenceOperator = await issueSession(
      operatorBase,
      'haejwo_test_ops_session',
    );
    const sessionIndependenceMemberUser = await getUser(memberBase, sessionIndependenceMember);
    const sessionIndependenceOperatorUser = await getUser(
      operatorBase,
      sessionIndependenceOperator,
    );
    if (
      sessionIndependenceMemberUser.id !== firstSession.userId ||
      !sessionIndependenceMemberUser.is_service_admin ||
      sessionIndependenceOperatorUser.id !== firstSession.userId ||
      !sessionIndependenceOperatorUser.is_service_admin
    ) {
      throw new Error('세션 독립성 테스트 전용 계정의 역할을 확인하지 못했습니다.');
    }

    const sharedContextMember = await issueSession(memberBase, 'haejwo_session');
    const sharedContextOperator = await issueSession(operatorBase, 'haejwo_test_ops_session');
    const sharedContextMemberUser = await getUser(memberBase, sharedContextMember);
    const sharedContextOperatorUser = await getUser(operatorBase, sharedContextOperator);
    if (
      sharedContextMemberUser.id !== firstSession.userId ||
      !sharedContextMemberUser.is_service_admin ||
      sharedContextOperatorUser.id !== firstSession.userId ||
      !sharedContextOperatorUser.is_service_admin
    ) {
      throw new Error('같은 브라우저 세션 테스트 전용 계정의 역할을 확인하지 못했습니다.');
    }

    writeSession(statePath, operatorBase, operatorSession);
    writeSession(sessionIndependenceMemberStatePath, memberBase, sessionIndependenceMember);
    writeSession(sessionIndependenceOperatorStatePath, operatorBase, sessionIndependenceOperator);
    writeSession(sharedContextMemberStatePath, memberBase, sharedContextMember);
    writeSession(sharedContextOperatorStatePath, operatorBase, sharedContextOperator);
    const vacancyEnv =
      companyVacancyOnly || companyReviewOnly || companyOwnershipOnly || companyPcOutputOnly
        ? await prepareVacancySessions(
            backendDirectory,
            backendProject,
            fixtureDirectory,
            memberBase,
            runId,
            vacancyPaths,
          )
        : {};

    const companySurface =
      companyCopyOnly ||
      companyVacancyOnly ||
      companyReviewOnly ||
      companyOwnershipOnly ||
      companyPcOutputOnly;
    const specs = sessionIndependenceOnly
      ? ['tests/e2e/ops-session-independence.spec.ts']
      : sameBrowserSessionOnly
        ? [
            'tests/e2e/ops-session-independence.spec.ts',
            '--grep',
            '하나의 브라우저에서 회원과 운영자 로그인·로그아웃 상태는 서로 영향을 주지 않는다',
          ]
      : supportOnly
        ? ['tests/e2e/ops-support.spec.ts']
      : companyPcOutputOnly
        ? ['tests/e2e/company-ownership.spec.ts', '--grep', 'AT-C13']
        : companyOwnershipOnly
          ? ['tests/e2e/company-ownership.spec.ts']
          : companyReviewOnly
            ? ['tests/e2e/company-review.spec.ts']
            : companyVacancyOnly
              ? ['tests/e2e/company-vacancy.spec.ts']
              : companyCopyOnly
                ? ['tests/e2e/company-copy.spec.ts']
                : [
                    'tests/e2e/ops-auth.spec.ts',
                    'tests/e2e/ops-session-independence.spec.ts',
                    'tests/e2e/ops-support.spec.ts',
                    'tests/e2e/ops-admin.spec.ts',
                  ];
    runPlaywright(
      {
        ...process.env,
        ...fixtureEnv,
        ...vacancyEnv,
        E2E_BASE_URL: companySurface ? memberBase : operatorBase,
        E2E_MEMBER_ORIGIN: memberBase,
        E2E_OPERATOR_BASE_URL: operatorBase,
        E2E_OPS_STATE: statePath,
        E2E_OPS_SESSION_MEMBER_STATE: sessionIndependenceMemberStatePath,
        E2E_OPS_SESSION_OPERATOR_STATE: sessionIndependenceOperatorStatePath,
        E2E_OPS_SHARED_CONTEXT_MEMBER_STATE: sharedContextMemberStatePath,
        E2E_OPS_SHARED_CONTEXT_OPERATOR_STATE: sharedContextOperatorStatePath,
        E2E_OPS_INITIAL_ADMIN_EMAIL: 'admin@example.test',
        E2E_OPS_MEMBER_EMAIL: 'reviewer@example.test',
        E2E_OPS_ALLOW_MUTATIONS: '1',
        E2E_COMPANY_COPY: companyCopyOnly ? '1' : '0',
        E2E_COMPANY_VACANCY: companyVacancyOnly ? '1' : '0',
        E2E_COMPANY_REVIEW: companyReviewOnly ? '1' : '0',
        E2E_COMPANY_OWNERSHIP: companyOwnershipOnly || companyPcOutputOnly ? '1' : '0',
        E2E_COMPANY_PC_OUTPUT: companyPcOutputOnly ? '1' : '0',
      },
      specs,
      resolve(companySurface ? 'apps/user' : 'apps/operator'),
    );
  } finally {
    try {
      changeGrant(backendDirectory, backendProject, 'revoke', firstSession.userId);
    } finally {
      for (const path of [
        statePath,
        sessionIndependenceMemberStatePath,
        sessionIndependenceOperatorStatePath,
        sharedContextMemberStatePath,
        sharedContextOperatorStatePath,
        ...vacancyPaths,
      ])
        rmSync(path, { force: true });
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const mode = process.argv[2];
  if (
    mode &&
    ![
      '--session-independence-only',
      '--same-browser-session-only',
      '--support-only',
      '--company-copy-only',
      '--company-vacancy-only',
      '--company-review-only',
      '--company-ownership-only',
      '--company-pc-output-only',
    ].includes(mode)
  )
    throw new Error('지원하지 않는 격리 운영 E2E 옵션입니다.');
  await runOpsE2e({
    sessionIndependenceOnly: mode === '--session-independence-only',
    sameBrowserSessionOnly: mode === '--same-browser-session-only',
    supportOnly: mode === '--support-only',
    companyCopyOnly: mode === '--company-copy-only',
    companyVacancyOnly: mode === '--company-vacancy-only',
    companyReviewOnly: mode === '--company-review-only',
    companyOwnershipOnly: mode === '--company-ownership-only',
    companyPcOutputOnly: mode === '--company-pc-output-only',
  });
}
