import type { Instrumentation } from 'next';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  try {
    const [
      { BatchSpanProcessor },
      { OTLPHttpJsonTraceExporter, OTLPHttpProtoTraceExporter, registerOTel },
      { getOtlpTraceConfig },
      { SanitizingSpanExporter },
    ] = await Promise.all([
      import('@opentelemetry/sdk-trace-base'),
      import('@vercel/otel'),
      import('./src/shared/observability/otlp-trace-config'),
      import('./src/shared/observability/sanitizing-span-exporter'),
    ]);
    const config = getOtlpTraceConfig();
    if (!config) {
      if (
        process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() ||
        process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim()
      ) {
        console.warn('OTLP configuration is invalid; telemetry is disabled.');
      }
      return;
    }

    const exporterOptions = { url: config.endpoint, headers: config.headers };
    const exporter =
      config.protocol === 'http/json'
        ? new OTLPHttpJsonTraceExporter(exporterOptions)
        : new OTLPHttpProtoTraceExporter(exporterOptions);

    registerOTel({
      serviceName: 'haejwo-frontend',
      spanProcessors: [new BatchSpanProcessor(new SanitizingSpanExporter(exporter))],
    });
  } catch {
    console.warn('OTLP telemetry initialization failed; application startup will continue.');
  }
}

function getErrorType(error: unknown): string {
  if (!(error instanceof Error)) return 'UnknownError';
  return /^[A-Za-z][A-Za-z0-9_.]{0,63}$/.test(error.name) ? error.name : 'Error';
}

function getHttpMethod(method: string): string {
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(method)
    ? method
    : 'OTHER';
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  errorContext,
) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }
  const { getOtlpTraceConfig } = await import('./src/shared/observability/otlp-trace-config');
  if (!getOtlpTraceConfig()) return;

  const { SpanStatusCode, trace } = await import('@opentelemetry/api');
  const attributes = {
    'error.type': getErrorType(error),
    'http.request.method': getHttpMethod(request.method),
    'http.route': errorContext.routePath,
    'next.router_kind': errorContext.routerKind,
    'next.route_type': errorContext.routeType,
  };
  const activeSpan = trace.getActiveSpan();

  if (activeSpan?.isRecording()) {
    activeSpan.setAttributes(attributes);
    activeSpan.setStatus({ code: SpanStatusCode.ERROR });
    return;
  }

  trace
    .getTracer('haejwo-frontend')
    .startActiveSpan('next.request.error', { attributes }, (span) => {
      span.setStatus({ code: SpanStatusCode.ERROR });
      span.end();
    });
};
