import { describe, expect, it } from 'vitest';
import {
  assertIsolatedApiContainer,
  type DockerApiContainer,
} from './e2e/support/docker-isolation';

describe('예약 양식 E2E Docker 격리', () => {
  const runId = 'haejwo-e2e-1234567890abcdef';
  const projectName = `${runId}-api`;
  const containerId = 'a'.repeat(64);
  const isolatedContainer: DockerApiContainer = {
    Id: containerId,
    Config: {
      Labels: {
        'com.docker.compose.project': projectName,
        'com.docker.compose.service': 'api',
      },
      Env: [`TEST_RUN_ID=${runId}`, 'TEST_LOGIN_KEY=local-test-only'],
    },
    State: { Running: true },
  };

  it('해당 실행 ID의 실행 중인 API 컨테이너만 허용한다', () => {
    expect(() =>
      assertIsolatedApiContainer(isolatedContainer, containerId, projectName, runId),
    ).not.toThrow();
  });

  it.each([
    ['다른 프로젝트', { projectName: 'production-api' }],
    [
      '다른 Compose 프로젝트 라벨',
      {
        container: {
          ...isolatedContainer,
          Config: {
            ...isolatedContainer.Config,
            Labels: {
              ...isolatedContainer.Config?.Labels,
              'com.docker.compose.project': 'production-api',
            },
          },
        },
      },
    ],
    [
      'API가 아닌 서비스',
      {
        container: {
          ...isolatedContainer,
          Config: {
            ...isolatedContainer.Config,
            Labels: { ...isolatedContainer.Config?.Labels, 'com.docker.compose.service': 'worker' },
          },
        },
      },
    ],
    [
      '서버 실행 ID 불일치',
      {
        container: {
          ...isolatedContainer,
          Config: {
            ...isolatedContainer.Config,
            Env: [`TEST_RUN_ID=${runId}-other`, 'TEST_LOGIN_KEY=local-test-only'],
          },
        },
      },
    ],
    ['중지된 컨테이너', { container: { ...isolatedContainer, State: { Running: false } } }],
    [
      '테스트 로그인 키 누락',
      {
        container: {
          ...isolatedContainer,
          Config: { ...isolatedContainer.Config, Env: [`TEST_RUN_ID=${runId}`] },
        },
      },
    ],
  ])('%s이면 DB 작업 전에 차단한다', (_caseName, overrides) => {
    const settings = overrides as {
      container?: DockerApiContainer;
      projectName?: string;
    };
    expect(() =>
      assertIsolatedApiContainer(
        settings.container || isolatedContainer,
        containerId,
        settings.projectName || projectName,
        runId,
      ),
    ).toThrow();
  });
});
