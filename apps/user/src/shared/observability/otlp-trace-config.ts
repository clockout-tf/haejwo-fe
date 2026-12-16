type Environment = Record<string, string | undefined>;

export type OtlpTraceConfig = {
  endpoint: string;
  headers: Record<string, string>;
  protocol: 'http/json' | 'http/protobuf';
};

const SUPPORTED_PROTOCOLS = new Set<OtlpTraceConfig['protocol']>(['http/json', 'http/protobuf']);

function isSupportedProtocol(value: string): value is OtlpTraceConfig['protocol'] {
  return SUPPORTED_PROTOCOLS.has(value as OtlpTraceConfig['protocol']);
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

function isSupportedEndpoint(url: URL): boolean {
  return (
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    Boolean(url.hostname) &&
    !url.username &&
    !url.password
  );
}

function validateEndpoint(endpoint: string): string | null {
  try {
    const url = new URL(endpoint);
    return isSupportedEndpoint(url) ? url.toString() : null;
  } catch {
    return null;
  }
}

function endpointWithTracePath(endpoint: string): string | null {
  const validatedEndpoint = validateEndpoint(endpoint);
  if (!validatedEndpoint) return null;

  const url = new URL(validatedEndpoint);
  const basePath = url.pathname.replace(/\/+$/, '');
  url.pathname = `${basePath}/v1/traces`;
  return url.toString();
}

export function getOtlpTraceConfig(environment: Environment = process.env): OtlpTraceConfig | null {
  const traceEndpoint = environment.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim();
  const baseEndpoint = environment.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  const endpoint = traceEndpoint
    ? validateEndpoint(traceEndpoint)
    : baseEndpoint
      ? endpointWithTracePath(baseEndpoint)
      : null;
  if (!endpoint) return null;

  const protocol =
    environment.OTEL_EXPORTER_OTLP_TRACES_PROTOCOL?.trim() ||
    environment.OTEL_EXPORTER_OTLP_PROTOCOL?.trim() ||
    'http/protobuf';
  if (!isSupportedProtocol(protocol)) return null;

  return {
    endpoint,
    headers: {
      ...parseHeaders(environment.OTEL_EXPORTER_OTLP_HEADERS),
      ...parseHeaders(environment.OTEL_EXPORTER_OTLP_TRACES_HEADERS),
    },
    protocol,
  };
}
