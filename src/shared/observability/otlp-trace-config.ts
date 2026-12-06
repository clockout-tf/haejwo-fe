type Environment = Record<string, string | undefined>;

export type OtlpTraceConfig = {
  endpoint: string;
  headers: Record<string, string>;
  protocol: string;
};

export function hasOtlpTraceEndpoint(environment: Environment = process.env): boolean {
  return Boolean(
    environment.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim() ||
      environment.OTEL_EXPORTER_OTLP_ENDPOINT?.trim(),
  );
}

function parseHeaders(value: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const entry of value?.split(',') ?? []) {
    const separator = entry.indexOf('=');
    if (separator < 1) continue;

    const name = entry.slice(0, separator).trim();
    const content = entry.slice(separator + 1).trim();
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name) || /[\r\n]/.test(content)) continue;
    headers[name.toLowerCase()] = content;
  }
  return headers;
}

function endpointWithTracePath(endpoint: string): string {
  const url = new URL(endpoint);
  const basePath = url.pathname.replace(/\/+$/, '');
  url.pathname = `${basePath}/v1/traces`;
  return url.toString();
}

export function getOtlpTraceConfig(environment: Environment = process.env): OtlpTraceConfig | null {
  const traceEndpoint = environment.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim();
  const baseEndpoint = environment.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  const endpoint = traceEndpoint || (baseEndpoint ? endpointWithTracePath(baseEndpoint) : null);
  if (!endpoint) return null;

  return {
    endpoint,
    headers: {
      ...parseHeaders(environment.OTEL_EXPORTER_OTLP_HEADERS),
      ...parseHeaders(environment.OTEL_EXPORTER_OTLP_TRACES_HEADERS),
    },
    protocol:
      environment.OTEL_EXPORTER_OTLP_TRACES_PROTOCOL?.trim() ||
      environment.OTEL_EXPORTER_OTLP_PROTOCOL?.trim() ||
      'http/protobuf',
  };
}
