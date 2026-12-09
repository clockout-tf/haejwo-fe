import type { Attributes } from '@opentelemetry/api';
import { resourceFromAttributes } from '@opentelemetry/resources';
import type { ReadableSpan, SpanExporter } from '@opentelemetry/sdk-trace-base';

const SAFE_SPAN_ATTRIBUTES = new Set([
  'error.type',
  'http.request.method',
  'http.response.status_code',
  'http.route',
  'next.route_type',
  'next.router_kind',
]);

const SAFE_HTTP_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const SAFE_ROUTE_TEMPLATES = new Set([
  '/',
  '/admin',
  '/admin/page',
  '/guide',
  '/guide/page',
  '/mypage',
  '/mypage/page',
  '/page',
  '/privacy',
  '/privacy/page',
  '/review',
  '/review/page',
  '/support',
  '/support/page',
  '/terms',
  '/terms/page',
  '/_global-error/page',
  '/_not-found/page',
]);
const SAFE_ERROR_TYPES = new Set([
  'Error',
  'TypeError',
  'RangeError',
  'SyntaxError',
  'URIError',
  'ReferenceError',
  'EvalError',
  'AggregateError',
]);

function isSafeRoute(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ROUTE_TEMPLATES.has(value);
}

function sanitizeAttributes(attributes: Attributes): Attributes {
  const safe: Attributes = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (!SAFE_SPAN_ATTRIBUTES.has(key)) continue;
    if (key === 'error.type' && typeof value === 'string' && SAFE_ERROR_TYPES.has(value))
      safe[key] = value;
    if (key === 'http.request.method' && typeof value === 'string' && SAFE_HTTP_METHODS.has(value))
      safe[key] = value;
    if (
      key === 'http.response.status_code' &&
      typeof value === 'number' &&
      value >= 100 &&
      value <= 599
    )
      safe[key] = value;
    if (key === 'http.route' && isSafeRoute(value)) safe[key] = value;
    if (key === 'next.router_kind' && (value === 'App Router' || value === 'Pages Router'))
      safe[key] = value;
    if (key === 'next.route_type' && (value === 'route' || value === 'render')) safe[key] = value;
  }
  return safe;
}

function sanitizeSpan(span: ReadableSpan): ReadableSpan {
  const attributes = sanitizeAttributes(span.attributes);
  const method = attributes['http.request.method'];

  return {
    ...span,
    name: typeof method === 'string' ? `http.${method.toLowerCase()}` : 'frontend.operation',
    spanContext: () => {
      const { traceId, spanId, traceFlags } = span.spanContext();
      return { traceId, spanId, traceFlags };
    },
    attributes,
    status: { code: span.status.code },
    events: [],
    links: [],
    resource: resourceFromAttributes({ 'service.name': 'haejwo-frontend' }),
    instrumentationScope: { name: 'haejwo-frontend' },
  };
}

export class SanitizingSpanExporter implements SpanExporter {
  constructor(private readonly exporter: SpanExporter) {}

  export(spans: ReadableSpan[], resultCallback: Parameters<SpanExporter['export']>[1]): void {
    this.exporter.export(spans.map(sanitizeSpan), resultCallback);
  }

  shutdown(): Promise<void> {
    return this.exporter.shutdown();
  }

  forceFlush(): Promise<void> {
    return this.exporter.forceFlush?.() ?? Promise.resolve();
  }
}
