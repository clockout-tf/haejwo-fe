const INITIAL_RETRY_MS = 2_000;
const MAX_RETRY_MS = 60_000;

export function connectSessionEvents(
  synchronize: () => Promise<boolean>,
  onChange: (event: MessageEvent<string>) => void,
): () => void {
  let stream: EventSource | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let delay = INITIAL_RETRY_MS;

  function retry() {
    if (stopped) return;
    // EventSource does not expose Retry-After. Spread retries across clients.
    const wait = delay * (0.5 + Math.random() * 0.5);
    delay = Math.min(MAX_RETRY_MS, delay * 2);
    timer = setTimeout(async () => {
      const authenticated = await synchronize();
      if (stopped) return;
      if (authenticated) connect();
      else retry();
    }, wait);
  }

  function connect() {
    try {
      stream = new EventSource('/api/v1/events');
    } catch {
      // Sync keeps polling when the browser blocks event streams.
      void synchronize();
      return;
    }
    const current = stream;
    stream.onopen = () => {
      if (stopped || stream !== current) return;
      delay = INITIAL_RETRY_MS;
      void synchronize();
    };
    stream.addEventListener('state_changed', (event) => {
      if (!stopped && stream === current) onChange(event);
    });
    stream.onerror = () => {
      if (stopped || stream !== current) return;
      current.close();
      stream = undefined;
      // Read current state immediately. The shared API client expires a revoked session.
      void synchronize().then(() => {
        if (!stopped) retry();
      });
    };
  }

  if (typeof EventSource !== 'undefined') connect();
  else void synchronize();
  return () => {
    stopped = true;
    clearTimeout(timer);
    stream?.close();
  };
}
