import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { assertIsolatedApiContainer, type DockerApiContainer } from './docker-isolation';

export type ConfirmationBoundaryFixture = {
  postgresContainerId: string;
  otherOrgId: string;
  otherOrgName: string;
  outsiderUserId: string;
  requestIds: [string, string, string, string];
  confirmationIds: [string, string, string, string];
  membershipId: string;
};

type IsolatedDatabase = {
  runId: string;
  project: string;
  composeFile: string;
};

function requireUuid(value: string, label: string) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) {
    throw new Error(`${label}가 유효한 UUID가 아닙니다.`);
  }
  return value;
}

function getContainerId(database: IsolatedDatabase, service: 'api' | 'postgres') {
  const { runId, project, composeFile } = database;
  if (project !== `${runId}-api`) {
    throw new Error('실행 ID와 일치하는 격리 Docker 프로젝트가 필요합니다.');
  }
  const containerId = execFileSync(
    'docker',
    [
      'compose',
      '--project-name',
      project,
      '--env-file',
      '/dev/null',
      '-f',
      composeFile,
      'ps',
      '-q',
      service,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  if (!/^[a-f0-9]{12,64}$/i.test(containerId)) {
    throw new Error(`격리 ${service} 컨테이너를 하나로 특정하지 못했습니다.`);
  }

  const container = JSON.parse(
    execFileSync('docker', ['inspect', containerId, '--format', '{{json .}}'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  ) as DockerApiContainer;
  const labels = container.Config?.Labels || {};
  if (
    container.Id !== containerId ||
    !container.State?.Running ||
    labels['com.docker.compose.project'] !== project ||
    labels['com.docker.compose.service'] !== service
  ) {
    throw new Error(`Docker ${service} 컨테이너가 격리 실행에 속하지 않습니다.`);
  }
  if (service === 'api') {
    assertIsolatedApiContainer(container, containerId, project, runId);
  }
  return containerId;
}

function executeFixtureSql(containerId: string, sql: string) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      containerId,
      'psql',
      '-U',
      'haejwo',
      '-d',
      'haejwo',
      '-X',
      '-q',
      '-A',
      '-t',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { encoding: 'utf8', input: sql, stdio: ['pipe', 'pipe', 'pipe'] },
  );
}

export type ConfirmationAudit = {
  id: string;
  classification: string;
  correction_reason: string | null;
  corrected_by: string | null;
};

export function readConfirmationAudit(
  database: IsolatedDatabase,
  fixture: ConfirmationBoundaryFixture,
  confirmationIds: string[],
): ConfirmationAudit[] {
  if (confirmationIds.some((id) => !fixture.confirmationIds.includes(id))) {
    throw new Error('fixture가 소유한 확인 기록만 조회할 수 있습니다.');
  }
  const containerId = getContainerId(database, 'postgres');
  if (containerId !== fixture.postgresContainerId) {
    throw new Error('Postgres 컨테이너가 바뀌어 감사 기록 조회를 중단했습니다.');
  }
  const quotedIds = confirmationIds.map((id) => `'${id}'`).join(',');
  const result = executeFixtureSql(
    containerId,
    `SELECT COALESCE(json_agg(json_build_object(
      'id', id,
      'classification', classification,
      'correction_reason', correction_reason,
      'corrected_by', corrected_by
    ))::text, '[]') FROM confirmation_records WHERE id IN (${quotedIds});`,
  );
  return JSON.parse(result.trim()) as ConfirmationAudit[];
}

export function assertNoFixtureNotifications(
  database: IsolatedDatabase,
  fixture: ConfirmationBoundaryFixture,
) {
  const containerId = getContainerId(database, 'postgres');
  if (containerId !== fixture.postgresContainerId) {
    throw new Error('Postgres 컨테이너가 바뀌어 알림 기록 조회를 중단했습니다.');
  }
  const requestIds = fixture.requestIds.map((id) => `'${id}'`).join(',');
  const result = executeFixtureSql(
    containerId,
    `SELECT count(*) FROM notification_deliveries WHERE request_id IN (${requestIds});`,
  ).trim();
  if (result !== '0') {
    throw new Error(`fixture 요청에 알림 발송 기록 ${result}건이 생성됐습니다.`);
  }
}

export function createConfirmationBoundaryFixture(
  database: IsolatedDatabase,
  authorUserId: string,
  outsiderUserId: string,
): ConfirmationBoundaryFixture {
  getContainerId(database, 'api');
  const postgresContainerId = getContainerId(database, 'postgres');
  const fixture: ConfirmationBoundaryFixture = {
    postgresContainerId,
    otherOrgId: randomUUID(),
    otherOrgName: `E2E 외부 팀 ${database.runId}`,
    outsiderUserId: requireUuid(outsiderUserId, '다른 조직 사용자 ID'),
    requestIds: [randomUUID(), randomUUID(), randomUUID(), randomUUID()],
    confirmationIds: [randomUUID(), randomUUID(), randomUUID(), randomUUID()],
    membershipId: randomUUID(),
  };
  const safeAuthorId = requireUuid(authorUserId, '작성자 ID');
  const authorSubjectId = randomUUID();
  const outsiderSubjectId = randomUUID();
  const fixtureKey = `issue19-${database.runId}-${randomUUID()}`;

  executeFixtureSql(
    postgresContainerId,
    `BEGIN;
INSERT INTO organizations (id, name, revision)
VALUES ('${fixture.otherOrgId}', '${fixture.otherOrgName}', 1);
INSERT INTO org_memberships (id, org_id, user_id, is_admin, active, created_at, updated_at)
VALUES ('${fixture.membershipId}', '${fixture.otherOrgId}', '${fixture.outsiderUserId}', false, true, now(), now());
INSERT INTO requests (id, target_user_id, workflow_id, kind, subject_id, request_key, status, deadline_at, next_notify_at, completed_at, close_reason, warning_kind, created_at, expires_at, access_state)
VALUES
  ('${fixture.requestIds[0]}', '${safeAuthorId}', NULL, 'deletion_warning', '${authorSubjectId}', '${fixtureKey}-author-confirmed', 'closed', NULL, NULL, NULL, NULL, 'recovery', now(), now() + interval '90 days', 'active'),
  ('${fixture.requestIds[1]}', '${safeAuthorId}', NULL, 'deletion_warning', '${authorSubjectId}', '${fixtureKey}-author-unconfirmed', 'closed', NULL, NULL, NULL, NULL, 'recovery', now(), now() + interval '90 days', 'active'),
  ('${fixture.requestIds[2]}', '${safeAuthorId}', NULL, 'deletion_warning', '${authorSubjectId}', '${fixtureKey}-author-excluded', 'closed', NULL, NULL, NULL, NULL, 'recovery', now(), now() + interval '90 days', 'active'),
  ('${fixture.requestIds[3]}', '${fixture.outsiderUserId}', NULL, 'deletion_warning', '${outsiderSubjectId}', '${fixtureKey}-outsider', 'closed', NULL, NULL, NULL, NULL, 'recovery', now(), now() + interval '90 days', 'active');
INSERT INTO confirmation_records (id, request_id, user_id, opportunity_at, confirmed_at, classification, exclusion_reason, correction_reason, corrected_by, corrected_at, confirmation_kind, created_at, expires_at, access_state)
VALUES
  ('${fixture.confirmationIds[0]}', '${fixture.requestIds[0]}', '${safeAuthorId}', now() - interval '4 days', now() - interval '3 days', 'confirmed', NULL, NULL, NULL, NULL, 'explicit', now(), now() + interval '90 days', 'active'),
  ('${fixture.confirmationIds[1]}', '${fixture.requestIds[1]}', '${safeAuthorId}', now() - interval '2 days', NULL, 'unavailable', NULL, NULL, NULL, NULL, NULL, now(), now() + interval '90 days', 'active'),
  ('${fixture.confirmationIds[2]}', '${fixture.requestIds[2]}', '${safeAuthorId}', now() - interval '1 day', NULL, 'unavailable', NULL, NULL, NULL, NULL, NULL, now(), now() + interval '90 days', 'active'),
  ('${fixture.confirmationIds[3]}', '${fixture.requestIds[3]}', '${fixture.outsiderUserId}', now() - interval '1 day', now(), 'confirmed', NULL, NULL, NULL, NULL, 'explicit', now(), now() + interval '90 days', 'active');
COMMIT;`,
  );
  return fixture;
}

export function removeConfirmationBoundaryFixture(
  database: IsolatedDatabase,
  fixture: ConfirmationBoundaryFixture,
) {
  const currentContainerId = getContainerId(database, 'postgres');
  if (currentContainerId !== fixture.postgresContainerId) {
    throw new Error('Postgres 컨테이너가 바뀌어 fixture 정리를 중단했습니다.');
  }
  executeFixtureSql(
    currentContainerId,
    `BEGIN;
DO $$ BEGIN
  IF (SELECT count(*) FROM confirmation_records WHERE id IN ('${fixture.confirmationIds[0]}', '${fixture.confirmationIds[1]}', '${fixture.confirmationIds[2]}', '${fixture.confirmationIds[3]}')) <> 4 THEN RAISE EXCEPTION 'confirmation fixture rows missing'; END IF;
  IF (SELECT count(*) FROM requests WHERE id IN ('${fixture.requestIds[0]}', '${fixture.requestIds[1]}', '${fixture.requestIds[2]}', '${fixture.requestIds[3]}')) <> 4 THEN RAISE EXCEPTION 'request fixture rows missing'; END IF;
  IF (SELECT count(*) FROM org_memberships WHERE id = '${fixture.membershipId}' AND org_id = '${fixture.otherOrgId}' AND user_id = '${fixture.outsiderUserId}') <> 1 THEN RAISE EXCEPTION 'membership fixture row missing'; END IF;
  IF (SELECT count(*) FROM organizations WHERE id = '${fixture.otherOrgId}' AND name = '${fixture.otherOrgName}') <> 1 THEN RAISE EXCEPTION 'organization fixture row missing'; END IF;
END $$;
DELETE FROM confirmation_records WHERE id IN ('${fixture.confirmationIds[0]}', '${fixture.confirmationIds[1]}', '${fixture.confirmationIds[2]}', '${fixture.confirmationIds[3]}');
DELETE FROM requests WHERE id IN ('${fixture.requestIds[0]}', '${fixture.requestIds[1]}', '${fixture.requestIds[2]}', '${fixture.requestIds[3]}');
DELETE FROM org_memberships WHERE id = '${fixture.membershipId}';
DELETE FROM organizations WHERE id = '${fixture.otherOrgId}';
COMMIT;`,
  );
}
