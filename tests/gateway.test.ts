import { type ChildProcess, spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let upstream: Server;
let gateway: ChildProcess;
let gatewayUrl: string;

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('포트를 확인할 수 없습니다.');
  return address.port;
}

beforeAll(async () => {
  upstream = createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ protocol: request.headers['x-forwarded-proto'] }));
  });
  const upstreamPort = await listen(upstream);
  const portReservation = createServer();
  const gatewayPort = await listen(portReservation);
  await new Promise<void>((resolve, reject) =>
    portReservation.close((error) => (error ? reject(error) : resolve())),
  );
  gatewayUrl = `http://127.0.0.1:${gatewayPort}`;
  gateway = spawn(process.execPath, ['scripts/gateway.mjs'], {
    env: {
      ...process.env,
      PORT: String(gatewayPort),
      HOST: '127.0.0.1',
      BACKEND_URL: `http://127.0.0.1:${upstreamPort}`,
      FRONTEND_URL: `http://127.0.0.1:${upstreamPort}`,
      ENABLE_TEST_LOGIN: 'false',
      EXTERNAL_PROTO: 'https',
    },
    stdio: 'ignore',
  });
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      await fetch(`${gatewayUrl}/api/v1/health`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
  throw new Error('게이트웨이 시작에 실패했습니다.');
});

afterAll(async () => {
  gateway?.kill();
  await new Promise<void>((resolve) => upstream?.close(() => resolve()));
});

describe('운영 게이트웨이', () => {
  it('클라이언트가 전달한 프로토콜이 아니라 설정된 HTTPS를 백엔드에 전달한다', async () => {
    const response = await fetch(`${gatewayUrl}/api/v1/health`, {
      headers: { 'x-forwarded-proto': 'http' },
    });
    expect(await response.json()).toEqual({ protocol: 'https' });
  });

  it('게이트웨이가 직접 차단한 응답에도 보안 헤더를 설정한다', async () => {
    const response = await fetch(`${gatewayUrl}/ops`);
    expect(response.status).toBe(404);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  });
});
