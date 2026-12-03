// npm run dev:mock — 백엔드 없이 화면을 개발하는 Mock 개발 서버.
// http://localhost:3000 에서 /api/v1 은 Mock API가 응답하고, 나머지는 next dev(기본 3001)로 전달한다.
// 개발 전용이다. E2E(prepare-e2e.mjs)는 x-haejwo-mock 헤더가 있으면 실행을 거부한다.
import { spawn } from 'node:child_process';
import http from 'node:http';
import { createRequire } from 'node:module';
import net from 'node:net';
import { contract } from '../src/shared/api/generated/contract.ts';
import { createMockApi, loadFixtures } from './api.mjs';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const nextPort = Number(process.env.NEXT_PORT || 3001);
const api = createMockApi({ operations: contract.operations, fixtures: loadFixtures() });

const nextBin = createRequire(import.meta.url).resolve('next/dist/bin/next');
const next = spawn(process.execPath, [nextBin, 'dev', '-p', String(nextPort), '-H', '127.0.0.1'], {
  stdio: 'inherit',
  env: process.env,
});

function isApi(url) {
  const pathname = new URL(url || '/', 'http://mock.local').pathname;
  return pathname === '/api/v1' || pathname.startsWith('/api/v1/');
}

function serveMock(req, res) {
  const result = api.handle(req.method || 'GET', req.url || '/');
  console.log(`[mock] ${req.method} ${req.url} -> ${result.status} ${result.operationId || ''}`);
  if (result.eventStream) {
    // 이벤트는 보내지 않고 연결만 유지한다. 화면은 연결 시 REST(getSync)로 상태를 읽는다.
    res.writeHead(200, {
      ...result.headers,
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    res.write('retry: 60000\n\n');
    const keepAlive = setInterval(() => res.write(': mock\n\n'), 15_000);
    res.on('close', () => clearInterval(keepAlive));
    return;
  }
  res.writeHead(result.status, result.headers);
  res.end(JSON.stringify(result.body));
}

function proxyToNext(req, res) {
  const upstream = http.request(
    {
      hostname: '127.0.0.1',
      port: nextPort,
      path: req.url,
      method: req.method,
      headers: req.headers,
    },
    (response) => {
      res.writeHead(response.statusCode || 502, response.headers);
      response.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('next dev가 준비되는 중입니다. 잠시 후 새로고침하세요.');
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  if (isApi(req.url)) {
    req.resume();
    req.on('end', () => serveMock(req, res));
    return;
  }
  proxyToNext(req, res);
});

// next dev의 새로고침(HMR) 웹소켓 연결을 그대로 전달한다.
server.on('upgrade', (req, socket, head) => {
  const upstream = net.connect(nextPort, '127.0.0.1', () => {
    const headers = Object.entries(req.headers)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
      .join('\r\n');
    upstream.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${headers}\r\n\r\n`);
    if (head.length) upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

server.listen(port, host, () => {
  console.log(`[mock] Mock 개발 서버: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log('[mock] /api/v1 은 Mock 응답입니다. 실제 백엔드 검증을 대신하지 않습니다.');
});

function stop() {
  server.close();
  next.kill('SIGTERM');
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
next.on('exit', (code) => {
  server.close();
  process.exit(code ?? 0);
});
