import { type ChildProcess, spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let upstream: Server;
let gateway: ChildProcess;
let gatewayUrl: string;
let upstreamPort: number;

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('포트를 확인할 수 없습니다.');
  return address.port;
}

async function startGateway(
  externalProto: 'http' | 'https',
  appSurface?: 'operator',
  enableTestLogin = false,
): Promise<{ process: ChildProcess; url: string }> {
  const portReservation = createServer();
  const gatewayPort = await listen(portReservation);
  await new Promise<void>((resolve, reject) =>
    portReservation.close((error) => (error ? reject(error) : resolve())),
  );
  const url = `http://127.0.0.1:${gatewayPort}`;
  const child = spawn(process.execPath, ['scripts/gateway.mjs'], {
    env: {
      ...process.env,
      PORT: String(gatewayPort),
      HOST: '127.0.0.1',
      BACKEND_URL: `http://127.0.0.1:${upstreamPort}`,
      FRONTEND_URL: `http://127.0.0.1:${upstreamPort}`,
      ENABLE_TEST_LOGIN: String(enableTestLogin),
      EXTERNAL_PROTO: externalProto,
      ...(appSurface ? { APP_SURFACE: appSurface } : {}),
    },
    stdio: 'ignore',
  });
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      await fetch(`${url}/api/v1/health`);
      return { process: child, url };
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
  child.kill();
  throw new Error('게이트웨이 시작에 실패했습니다.');
}

async function stopGateway(process: ChildProcess): Promise<void> {
  process.kill();
  await new Promise<void>((resolve) => process.once('exit', () => resolve()));
}

beforeAll(async () => {
  upstream = createServer((request, response) => {
    response.writeHead(200, {
      'content-type': 'application/json',
      server: 'uvicorn',
      'x-powered-by': 'Next.js',
    });
    response.end(
      JSON.stringify({
        protocol: request.headers['x-forwarded-proto'],
        contentSecurityPolicy: request.headers['content-security-policy'],
        nonce: request.headers['x-nonce'],
      }),
    );
  });
  upstreamPort = await listen(upstream);
  const started = await startGateway('https');
  gateway = started.process;
  gatewayUrl = started.url;
});

afterAll(async () => {
  if (gateway) await stopGateway(gateway);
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

  it('HTTPS 응답에 요청별 CSP nonce와 짧은 HSTS를 설정하고 서버 헤더를 숨긴다', async () => {
    const response = await fetch(`${gatewayUrl}/`, {
      headers: { accept: 'text/html' },
    });
    const contentSecurityPolicy = response.headers.get('content-security-policy') ?? '';
    const body = (await response.json()) as {
      contentSecurityPolicy: string;
      nonce: string;
    };

    expect(contentSecurityPolicy).toMatch(
      /script-src 'self' 'nonce-[A-Za-z0-9+/]+=*' 'strict-dynamic'/,
    );
    expect(contentSecurityPolicy).toContain("frame-ancestors 'none'");
    expect(contentSecurityPolicy).toBe(body.contentSecurityPolicy);
    expect(contentSecurityPolicy).toContain(`'nonce-${body.nonce}'`);
    expect(response.headers.get('strict-transport-security')).toBe('max-age=300');
    expect(response.headers.get('server')).toBeNull();
    expect(response.headers.get('x-powered-by')).toBeNull();

    const nextResponse = await fetch(`${gatewayUrl}/`, {
      headers: { accept: 'text/html' },
    });
    expect(nextResponse.headers.get('content-security-policy')).not.toBe(contentSecurityPolicy);
  });

  it('HTTP 환경에는 HSTS를 추가하지 않는다', async () => {
    const started = await startGateway('http');
    try {
      const response = await fetch(`${started.url}/`);
      expect(response.headers.get('strict-transport-security')).toBeNull();
    } finally {
      await stopGateway(started.process);
    }
  });

  it('운영 콘솔 응답에도 CSP nonce와 HSTS를 적용한다', async () => {
    const started = await startGateway('https', 'operator');
    try {
      const response = await fetch(`${started.url}/`, {
        headers: { accept: 'text/html' },
      });
      expect(response.headers.get('content-security-policy')).toMatch(
        /script-src 'self' 'nonce-[A-Za-z0-9+/]+=*' 'strict-dynamic'/,
      );
      expect(response.headers.get('strict-transport-security')).toBe('max-age=300');
      expect(response.headers.get('server')).toBeNull();
      expect(response.headers.get('x-powered-by')).toBeNull();
    } finally {
      await stopGateway(started.process);
    }
  });

  it('테스트 로그인이 켜져도 CSP를 적용한다', async () => {
    const started = await startGateway('https', undefined, true);
    try {
      const sessionResponse = await fetch(`${started.url}/test/session`, { method: 'POST' });
      expect(sessionResponse.status).toBe(200);
      expect(sessionResponse.headers.get('content-security-policy')).toContain(
        "frame-ancestors 'none'",
      );

      const response = await fetch(`${started.url}/`);
      const contentSecurityPolicy = response.headers.get('content-security-policy') ?? '';
      const body = (await response.json()) as {
        contentSecurityPolicy: string;
        nonce: string;
      };

      expect(contentSecurityPolicy).toMatch(
        /script-src 'self' 'nonce-[A-Za-z0-9+/]+=*' 'strict-dynamic'/,
      );
      expect(contentSecurityPolicy).toBe(body.contentSecurityPolicy);
      expect(contentSecurityPolicy).toContain(`'nonce-${body.nonce}'`);
      expect(response.headers.get('strict-transport-security')).toBe('max-age=300');
    } finally {
      await stopGateway(started.process);
    }
  });
});
