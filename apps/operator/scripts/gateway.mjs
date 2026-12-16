import { randomBytes } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';

const backend = new URL(process.env.BACKEND_URL || 'http://host.docker.internal:8000');
const frontend = new URL(process.env.FRONTEND_URL || 'http://frontend:3000');
const externalProto = process.env.EXTERNAL_PROTO || 'http';
if (!['http', 'https'].includes(externalProto)) {
  throw new Error('EXTERNAL_PROTO must be http or https');
}
function createSecurityHeaders(nonce) {
  const headers = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'content-security-policy': [
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    ].join('; '),
  };

  if (externalProto === 'https') {
    headers['strict-transport-security'] = 'max-age=300';
  }

  return headers;
}
const sharedPaths = new Set(['/api/v1/health', '/api/v1/me']);
const documentation = new Set(['/docs', '/redoc', '/openapi.json']);
function normalizeTarget(requestTarget) {
  const queryIndex = requestTarget.indexOf('?');
  const rawPath = queryIndex < 0 ? requestTarget : requestTarget.slice(0, queryIndex);
  const query = queryIndex < 0 ? '' : requestTarget.slice(queryIndex);
  if (
    !rawPath.startsWith('/') ||
    rawPath.startsWith('//') ||
    rawPath.includes('\\') ||
    rawPath.includes('#')
  )
    return null;

  const rawSegments = rawPath === '/' ? [] : rawPath.split('/').slice(1);
  const hasTrailingSlash = rawPath.length > 1 && rawPath.endsWith('/');
  if (hasTrailingSlash) rawSegments.pop();
  if (rawSegments.some((segment) => segment === '')) return null;

  const segments = [];
  try {
    for (const rawSegment of rawSegments) {
      const segment = decodeURIComponent(rawSegment);
      if (
        segment === '.' ||
        segment === '..' ||
        segment.includes('/') ||
        segment.includes('\\') ||
        segment.includes('%') ||
        [...segment].some((character) => {
          const code = character.charCodeAt(0);
          return code < 0x20 || code === 0x7f;
        })
      )
        return null;
      segments.push(encodeURIComponent(segment));
    }
  } catch {
    return null;
  }

  const pathname = `/${segments.join('/')}` || '/';
  return { pathname, path: `${pathname}${query}` };
}
const server = http.createServer((req, res) => {
  const nonce = randomBytes(16).toString('base64');
  const headers = createSecurityHeaders(nonce);
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  const normalized = normalizeTarget(req.url || '/');
  if (!normalized) {
    res.writeHead(400).end();
    return;
  }
  const { path, pathname } = normalized;
  const api = pathname === '/api/v1' || pathname.startsWith('/api/v1/');
  const opsApi = pathname === '/api/v1/ops' || pathname.startsWith('/api/v1/ops/');
  if (documentation.has(pathname) || (api && !opsApi && !sharedPaths.has(pathname))) {
    res.writeHead(404, { 'cache-control': 'no-store' }).end();
    return;
  }
  const testLogin =
    process.env.ENABLE_TEST_LOGIN === 'true' &&
    ['/test/session', '/test/isolation'].includes(pathname);
  const target = api || testLogin ? backend : frontend;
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
        'x-forwarded-proto': externalProto,
        ...(!api && !testLogin
          ? {
              'content-security-policy': headers['content-security-policy'],
              'x-nonce': nonce,
            }
          : {}),
      },
    },
    (upstream) => {
      const headers = { ...upstream.headers };
      delete headers.server;
      delete headers['x-powered-by'];
      Object.assign(headers, createSecurityHeaders(nonce));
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
