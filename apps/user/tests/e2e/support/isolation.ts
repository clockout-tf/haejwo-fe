export function validateIsolation(base: string, runId: string | undefined): string {
  const url = new URL(base);
  if (
    url.protocol !== 'http:' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    !url.port ||
    !/^haejwo-e2e-[a-z0-9]{12,32}$/.test(runId || '')
  )
    throw new Error('격리된 loopback 테스트 환경과 실행 ID가 필요합니다.');
  return url.origin;
}

export async function verifyIsolatedServer(
  base: string,
  runId: string | undefined,
): Promise<string> {
  base = validateIsolation(base, runId);
  const identity = await fetch(`${base}/test/isolation`, {
    headers: { 'X-Test-Key': 'local-test-only' },
    redirect: 'error',
  });
  if (!identity.ok || (await identity.json()).run_id !== runId)
    throw new Error('실행 ID가 일치하는 전용 서버만 허용합니다.');
  const health = await fetch(`${base}/api/v1/health`);
  if (
    !health.ok ||
    (await health.json()).data?.status !== 'ok' ||
    health.headers.get('x-haejwo-mock')
  )
    throw new Error('실제 테스트 API health 확인 실패');
  return base;
}
