import { execFileSync } from 'node:child_process';

export type DockerApiContainer = {
  Id?: string;
  Config?: { Labels?: Record<string, string>; Env?: string[] };
  State?: { Running?: boolean };
};

export function assertIsolatedApiContainer(
  container: DockerApiContainer,
  requestedId: string,
  projectName: string,
  expectedRunId: string,
): void {
  const labels = container.Config?.Labels || {};
  const environment = container.Config?.Env || [];
  if (
    !/^[a-f0-9]{12,64}$/i.test(requestedId) ||
    container.Id !== requestedId ||
    projectName !== `${expectedRunId}-api` ||
    !container.State?.Running ||
    labels['com.docker.compose.project'] !== projectName ||
    labels['com.docker.compose.service'] !== 'api' ||
    !environment.includes(`TEST_RUN_ID=${expectedRunId}`) ||
    !environment.some((value) => value.startsWith('TEST_LOGIN_KEY=') && value.length > 15)
  ) {
    throw new Error('Docker API 컨테이너가 이 격리 실행의 테스트 서버가 아닙니다.');
  }
}

export function assertIsolatedApiComposeTarget(
  projectName: string,
  runId: string,
  composeFile: string,
): void {
  if (projectName !== `${runId}-api` || !composeFile) {
    throw new Error('테스트 실행 ID와 격리 Docker 프로젝트가 일치하지 않습니다.');
  }
  const containerId = execFileSync(
    'docker',
    [
      'compose',
      '--project-name',
      projectName,
      '--env-file',
      '/dev/null',
      '-f',
      composeFile,
      'ps',
      '-q',
      'api',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  const container = JSON.parse(
    execFileSync('docker', ['inspect', containerId, '--format', '{{json .}}'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  ) as DockerApiContainer;
  assertIsolatedApiContainer(container, containerId, projectName, runId);
}
