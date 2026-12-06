import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { assertIsolatedApiContainer, type DockerApiContainer } from './docker-isolation';

export type ConfirmationBoundaryFixture = {
  postgresContainerId: string;
  otherOrgId: string;
  otherOrgName: string;
  outsiderUserId: string;
  requestIds: [string, string];
  confirmationIds: [string, string];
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
  execFileSync(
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
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { encoding: 'utf8', input: sql, stdio: ['pipe', 'pipe', 'pipe'] },
  );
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
    requestIds: [randomUUID(), randomUUID()],
    confirmationIds: [randomUUID(), randomUUID()],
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
  ('${fixture.requestIds[0]}', '${safeAuthorId}', NULL, 'deletion_warning', '${authorSubjectId}', '${fixtureKey}-author', 'open', NULL, now(), NULL, NULL, 'recovery', now(), now() + interval '90 days', 'active'),
  ('${fixture.requestIds[1]}', '${fixture.outsiderUserId}', NULL, 'deletion_warning', '${outsiderSubjectId}', '${fixtureKey}-outsider', 'open', NULL, now(), NULL, NULL, 'recovery', now(), now() + interval '90 days', 'active');
INSERT INTO confirmation_records (id, request_id, user_id, opportunity_at, confirmed_at, classification, exclusion_reason, correction_reason, corrected_by, corrected_at, confirmation_kind, created_at, expires_at, access_state)
VALUES
  ('${fixture.confirmationIds[0]}', '${fixture.requestIds[0]}', '${safeAuthorId}', now(), now(), 'confirmed', NULL, NULL, NULL, NULL, 'explicit', now(), now() + interval '90 days', 'active'),
  ('${fixture.confirmationIds[1]}', '${fixture.requestIds[1]}', '${fixture.outsiderUserId}', now(), now(), 'confirmed', NULL, NULL, NULL, NULL, 'explicit', now(), now() + interval '90 days', 'active');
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
  IF (SELECT count(*) FROM confirmation_records WHERE id IN ('${fixture.confirmationIds[0]}', '${fixture.confirmationIds[1]}')) <> 2 THEN RAISE EXCEPTION 'confirmation fixture rows missing'; END IF;
  IF (SELECT count(*) FROM requests WHERE id IN ('${fixture.requestIds[0]}', '${fixture.requestIds[1]}')) <> 2 THEN RAISE EXCEPTION 'request fixture rows missing'; END IF;
  IF (SELECT count(*) FROM org_memberships WHERE id = '${fixture.membershipId}' AND org_id = '${fixture.otherOrgId}' AND user_id = '${fixture.outsiderUserId}') <> 1 THEN RAISE EXCEPTION 'membership fixture row missing'; END IF;
  IF (SELECT count(*) FROM organizations WHERE id = '${fixture.otherOrgId}' AND name = '${fixture.otherOrgName}') <> 1 THEN RAISE EXCEPTION 'organization fixture row missing'; END IF;
END $$;
DELETE FROM confirmation_records WHERE id IN ('${fixture.confirmationIds[0]}', '${fixture.confirmationIds[1]}');
DELETE FROM requests WHERE id IN ('${fixture.requestIds[0]}', '${fixture.requestIds[1]}');
DELETE FROM org_memberships WHERE id = '${fixture.membershipId}';
DELETE FROM organizations WHERE id = '${fixture.otherOrgId}';
COMMIT;`,
  );
}
