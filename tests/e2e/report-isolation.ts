export type TestActorRole = 'author' | 'reviewer' | 'recipient' | 'assignee' | 'admin' | 'outsider';

export function validateReportTestTarget(
  baseUrl: string,
  runId: string,
  backendProject: string,
): URL {
  const base = new URL(baseUrl);
  if (
    base.protocol !== 'http:' ||
    !['localhost', '127.0.0.1'].includes(base.hostname) ||
    !base.port ||
    base.pathname !== '/' ||
    base.search ||
    base.hash ||
    !/^haejwo-e2e-[a-z0-9]{12,32}$/.test(runId) ||
    backendProject !== `${runId}-api`
  ) {
    throw new Error('실행 ID와 일치하는 loopback 격리 테스트 대상만 허용합니다.');
  }
  return base;
}

export function assertExecutionRunId(actualRunId: unknown, expectedRunId: string): void {
  if (actualRunId !== expectedRunId) {
    throw new Error('테스트 서버 실행 ID가 일치하지 않습니다.');
  }
}

export function assertVirtualActor(
  role: TestActorRole,
  user: { id?: unknown; email?: unknown },
): string {
  if (typeof user.id !== 'string' || !user.id || user.email !== `${role}@example.test`) {
    throw new Error(`격리된 ${role} 가상 계정을 확인하지 못했습니다.`);
  }
  return user.id;
}

export function assertDistinctActors(userIds: string[]): void {
  if (new Set(userIds).size !== userIds.length) {
    throw new Error('격리 테스트 계정은 서로 달라야 합니다.');
  }
}
