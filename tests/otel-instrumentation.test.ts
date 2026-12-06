import { createServer } from 'node:http';
import { context, SpanStatusCode, trace } from '@opentelemetry/api';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base';
import { OTLPHttpJsonTraceExporter } from '@vercel/otel';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestError, register } from '../instrumentation';
import { getOtlpTraceConfig } from '../src/shared/observability/otlp-trace-config';
import { SanitizingSpanExporter } from '../src/shared/observability/sanitizing-span-exporter';

describe('Next.js 서버 오류 계측', () => {
  let exporter: InMemorySpanExporter;

  beforeEach(() => {
    trace.disable();
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', 'http://127.0.0.1:4318');
    exporter = new InMemorySpanExporter();
    trace.setGlobalTracerProvider(
      new BasicTracerProvider({
        resource: resourceFromAttributes({
          'service.name': 'test-service',
          'process.command_line': 'PRIVATE-RESOURCE-SENTINEL',
        }),
        spanProcessors: [new SimpleSpanProcessor(new SanitizingSpanExporter(exporter))],
      }),
    );
  });

  afterEach(() => {
    trace.disable();
    vi.unstubAllEnvs();
  });

  it('오류 타입과 라우트만 기록하고 오류 메시지나 요청 경로는 남기지 않는다', async () => {
    await onRequestError(
      new Error('개인 자료가 들어갈 수 있는 오류 원문'),
      {
        path: '/private-report?token=must-not-appear',
        method: 'GET',
        headers: { 'x-request-id': 'untrusted-request-id' },
      },
      {
        routerKind: 'App Router',
        routePath: '/support/page',
        routeType: 'route',
        revalidateReason: undefined,
      },
    );

    const [span] = exporter.getFinishedSpans();
    expect(span.status.code).toBe(SpanStatusCode.ERROR);
    expect(span.attributes).toMatchObject({
      'error.type': 'Error',
      'http.request.method': 'GET',
      'http.route': '/support/page',
      'next.router_kind': 'App Router',
      'next.route_type': 'route',
    });
    expect(JSON.stringify(span.attributes)).not.toContain('개인 자료');
    expect(JSON.stringify(span.attributes)).not.toContain('must-not-appear');
    expect(JSON.stringify(span.attributes)).not.toContain('untrusted-request-id');
  });

  it('OTLP endpoint가 없으면 오류 span을 기록하지 않는다', async () => {
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', '');

    await onRequestError(
      new Error('not exported'),
      { path: '/private', method: 'GET', headers: {} },
      {
        routerKind: 'App Router',
        routePath: '/app/private/page',
        routeType: 'render',
        renderSource: 'server-rendering',
        revalidateReason: undefined,
      },
    );

    expect(exporter.getFinishedSpans()).toHaveLength(0);
  });

  it('Next.js 오류 이벤트·상태 메시지·요청 URL을 export 전에 제거한다', () => {
    const span = trace.getTracer('test').startSpan('GET /private/PRIVATE-SPAN-NAME-SENTINEL');
    span.setAttribute('http.target', '/private?token=private-query');
    span.setAttribute('http.route', '/support/page');
    span.setAttribute('url.full', 'https://private.example/PRIVATE-URL-SENTINEL');
    span.setAttribute('email', 'PRIVATE-ATTRIBUTE-SENTINEL@example.com');
    span.setStatus({ code: SpanStatusCode.ERROR, message: 'private-status-message' });
    span.recordException(new Error('private-exception-message'));
    span.end();

    const [exportedSpan] = exporter.getFinishedSpans();
    expect(exportedSpan.name).toBe('frontend.operation');
    expect(exportedSpan.attributes).toEqual({ 'http.route': '/support/page' });
    expect(exportedSpan.status).toEqual({ code: SpanStatusCode.ERROR });
    expect(exportedSpan.events).toHaveLength(0);
    expect(exportedSpan.resource.attributes).toEqual({ 'service.name': 'haejwo-frontend' });
    const payload = JSON.stringify({
      name: exportedSpan.name,
      attributes: exportedSpan.attributes,
      status: exportedSpan.status,
      resource: exportedSpan.resource.attributes,
      instrumentationScope: exportedSpan.instrumentationScope,
    });
    expect(payload).not.toContain('PRIVATE-');
    expect(payload).not.toContain('private-status-message');
    expect(payload).not.toContain('private-exception-message');
  });

  it('실제 사용자 경로와 사용자 지정 오류 이름은 내보내지 않는다', async () => {
    const span = trace.getTracer('test').startSpan('private span name');
    span.setAttribute('http.route', '/users/alice123');
    span.setAttribute('error.type', 'jane.doe@example.com');
    span.end();

    const [exportedSpan] = exporter.getFinishedSpans();
    expect(exportedSpan.attributes).toEqual({});
    expect(exportedSpan.name).toBe('frontend.operation');

    const error = new Error('private message');
    error.name = 'jane.doe@example.com';
    await onRequestError(
      error,
      { path: '/users/alice123', method: 'GET', headers: {} },
      {
        routerKind: 'App Router',
        routePath: '/users/alice123',
        routeType: 'route',
        revalidateReason: undefined,
      },
    );

    expect(exporter.getFinishedSpans().at(-1)?.attributes['error.type']).toBe('Error');
    expect(exporter.getFinishedSpans().at(-1)?.attributes).not.toHaveProperty('http.route');
  });

  it('설정된 trace endpoint와 공통·trace 헤더를 우선순위대로 사용한다', () => {
    expect(
      getOtlpTraceConfig({
        OTEL_EXPORTER_OTLP_ENDPOINT: 'https://collector.example/base',
        OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Bearer generic,x-common=shared',
        OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: 'https://trace.example/ingest',
        OTEL_EXPORTER_OTLP_TRACES_HEADERS: 'authorization=Bearer traces,x-trace=only-traces',
        OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: 'http/json',
      }),
    ).toEqual({
      endpoint: 'https://trace.example/ingest',
      headers: {
        authorization: 'Bearer traces',
        'x-common': 'shared',
        'x-trace': 'only-traces',
      },
      protocol: 'http/json',
    });
  });

  it('공통 endpoint를 trace 경로로 확장하고 설정이 없으면 비활성화한다', () => {
    expect(
      getOtlpTraceConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: 'https://collector.example/base/' }),
    ).toEqual({
      endpoint: 'https://collector.example/base/v1/traces',
      headers: {},
      protocol: 'http/protobuf',
    });
    expect(getOtlpTraceConfig({})).toBeNull();
  });

  it('잘못된 endpoint와 지원하지 않는 protocol은 계측을 비활성화한다', () => {
    expect(getOtlpTraceConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: 'file:///tmp/traces' })).toBeNull();
    expect(
      getOtlpTraceConfig({
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: 'http://127.0.0.1:4318/v1/traces',
        OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: 'grpc',
      }),
    ).toBeNull();
  });

  it('잘못된 OTLP 설정에서도 애플리케이션 초기화는 계속된다', async () => {
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', 'file:///tmp/traces');
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(register()).resolves.toBeUndefined();
    expect(warning).toHaveBeenCalledWith('OTLP configuration is invalid; telemetry is disabled.');

    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', '');
    vi.stubEnv('OTEL_EXPORTER_OTLP_TRACES_ENDPOINT', 'http://127.0.0.1:4318/v1/traces');
    vi.stubEnv('OTEL_EXPORTER_OTLP_TRACES_PROTOCOL', 'grpc');
    await expect(register()).resolves.toBeUndefined();
    expect(warning).toHaveBeenCalledTimes(2);
  });

  it('실제 OTLP 수신기에는 허용된 속성만 전달한다', async () => {
    let receivedPayload = '';
    const receiver = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        receivedPayload = Buffer.concat(chunks).toString('utf8');
        response.writeHead(200).end();
      });
    });
    await new Promise<void>((resolve) => receiver.listen(0, '127.0.0.1', resolve));

    const address = receiver.address();
    if (!address || typeof address === 'string') throw new Error('Receiver did not bind');
    const collectorExporter = new SanitizingSpanExporter(
      new OTLPHttpJsonTraceExporter({ url: `http://127.0.0.1:${address.port}/v1/traces` }),
    );
    const span = trace.getTracer('test').startSpan('PRIVATE-SPAN-NAME');
    span.setAttribute('http.route', '/users/alice123');
    span.setAttribute('url.full', 'PRIVATE-URL');
    span.setStatus({ code: SpanStatusCode.ERROR, message: 'PRIVATE-ERROR' });
    span.end();

    try {
      await new Promise<void>((resolve, reject) => {
        collectorExporter.export(exporter.getFinishedSpans().slice(-1), (result) => {
          if (result.code === 0) resolve();
          else reject(result.error ?? new Error('OTLP export failed'));
        });
      });
      expect(receivedPayload).toContain('frontend.operation');
      expect(receivedPayload).not.toContain('alice123');
      expect(receivedPayload).not.toContain('PRIVATE-');
    } finally {
      await collectorExporter.shutdown();
      await new Promise<void>((resolve, reject) =>
        receiver.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it('register 자동 계측은 traceState 없이 인증된 OTLP protobuf를 전송한다', async () => {
    let receivedPath = '';
    let receivedAuthorization = '';
    let receivedContentType = '';
    let receivedPayload = Buffer.alloc(0);
    const receiver = createServer((request, response) => {
      if (request.url === '/probe') {
        response.writeHead(204).end();
        return;
      }
      receivedPath = request.url ?? '';
      receivedAuthorization = request.headers.authorization ?? '';
      receivedContentType = request.headers['content-type'] ?? '';
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        receivedPayload = Buffer.concat(chunks);
        response.writeHead(200).end();
      });
    });
    await new Promise<void>((resolve) => receiver.listen(0, '127.0.0.1', resolve));

    const address = receiver.address();
    if (!address || typeof address === 'string') throw new Error('Receiver did not bind');
    const endpoint = `http://127.0.0.1:${address.port}/v1/traces`;
    const traceId = '0123456789abcdef0123456789abcdef';
    const traceState = {
      get: () => undefined,
      set: () => traceState,
      unset: () => traceState,
      serialize: () => 'private=trace-state-sentinel',
    };

    vi.stubEnv('OTEL_EXPORTER_OTLP_TRACES_ENDPOINT', endpoint);
    vi.stubEnv('OTEL_EXPORTER_OTLP_TRACES_PROTOCOL', 'http/protobuf');
    vi.stubEnv('OTEL_EXPORTER_OTLP_TRACES_HEADERS', 'authorization=Bearer collector-test-token');
    vi.stubEnv('OTEL_BSP_SCHEDULE_DELAY', '100');
    trace.disable();

    try {
      await register();
      const parentContext = trace.setSpanContext(context.active(), {
        traceId,
        spanId: '0123456789abcdef',
        traceFlags: 1,
        traceState,
      });
      await context.with(parentContext, () => fetch(`http://127.0.0.1:${address.port}/probe`));

      for (let attempt = 0; attempt < 50 && receivedPayload.length === 0; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      expect(receivedPath).toBe('/v1/traces');
      expect(receivedAuthorization).toBe('Bearer collector-test-token');
      expect(receivedContentType).toContain('application/x-protobuf');
      expect(receivedPayload.includes(Buffer.from(traceId, 'hex'))).toBe(true);
      expect(receivedPayload.toString('utf8')).not.toContain('private=trace-state-sentinel');
      expect(receivedPayload.toString('utf8')).not.toContain('collector-test-token');
    } finally {
      await new Promise<void>((resolve, reject) =>
        receiver.close((error) => (error ? reject(error) : resolve())),
      );
    }
  }, 15000);
});
