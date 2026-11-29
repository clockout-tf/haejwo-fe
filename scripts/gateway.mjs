import http from 'node:http';
import https from 'node:https';

const backend = new URL(process.env.BACKEND_URL || 'http://host.docker.internal:8000');
const frontend = new URL(process.env.FRONTEND_URL || 'http://frontend:3000');
const server = http.createServer((req, res) => {
  const path = req.url || '/';
  const pathname = new URL(path, 'http://local').pathname;
  const testLogin =
    process.env.ENABLE_TEST_LOGIN === 'true' &&
    ['/test/session', '/test/isolation'].includes(pathname);
  const target =
    pathname === '/api/v1' ||
    pathname.startsWith('/api/v1/') ||
    pathname === '/docs' ||
    pathname === '/openapi.json' ||
    testLogin
      ? backend
      : frontend;
  const proxy = (target.protocol === 'https:' ? https : http).request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port,
      path,
      method: req.method,
      headers: {
        ...req.headers,
        'x-forwarded-host': req.headers.host || '',
        'x-forwarded-proto': 'http',
      },
    },
    (upstream) => {
      const headers = { ...upstream.headers };
      if (process.env.ENABLE_TEST_LOGIN !== 'true') {
        headers['x-content-type-options'] = 'nosniff';
        headers['x-frame-options'] = 'DENY';
        headers['referrer-policy'] = 'no-referrer';
        headers['content-security-policy'] =
          "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";
      }
      res.writeHead(upstream.statusCode || 502, headers);
      upstream.pipe(res);
    },
  );
  proxy.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('연결 대상 서비스를 확인하세요.');
  });
  res.on('close', () => proxy.destroy());
  req.pipe(proxy);
});
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0');
