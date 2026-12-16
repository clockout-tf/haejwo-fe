export function warningInterval(remainingMs: number, normalMinutes: number) {
  if (remainingMs <= 0 || remainingMs > 600000) return normalMinutes * 60000;
  if (remainingMs > 300000) return 60000;
  if (remainingMs > 180000) return 30000;
  if (remainingMs > 60000) return 15000;
  if (remainingMs > 30000) return 8000;
  return 4000;
}
export function nextWarning<
  T extends {
    id: string;
    status: string;
    deadline_at: string | null;
    next_notify_at: string | null;
    kind: string;
  },
>(requests: T[], now: number) {
  return requests
    .filter((r) => r.status === 'open' && r.next_notify_at && Date.parse(r.next_notify_at) <= now)
    .sort((a, b) => {
      const priority = (r: T) =>
        r.kind === 'deletion_warning' && r.deadline_at && Date.parse(r.deadline_at) - now <= 600000
          ? 0
          : 1;
      return (
        priority(a) - priority(b) ||
        (a.deadline_at ? Date.parse(a.deadline_at) : Infinity) -
          (b.deadline_at ? Date.parse(b.deadline_at) : Infinity) ||
        a.id.localeCompare(b.id)
      );
    })[0];
}

export function dueWarningCount<
  T extends {
    status: string;
    next_notify_at: string | null;
  },
>(requests: T[], now: number) {
  return requests.filter(
    (request) =>
      request.status === 'open' &&
      request.next_notify_at !== null &&
      Date.parse(request.next_notify_at) <= now,
  ).length;
}

// Keep future reminders eligible on each tick and mark only the due marker shown.
export function nextActiveWarning<
  T extends {
    id: string;
    status: string;
    deadline_at: string | null;
    next_notify_at: string | null;
    kind: string;
  },
>(requests: T[], now: number, seen: Map<string, string>) {
  const candidates = requests.filter(
    (r) =>
      r.status === 'open' &&
      r.next_notify_at !== null &&
      Date.parse(r.next_notify_at) <= now &&
      seen.get(r.id) !== r.next_notify_at,
  );
  return nextWarning(candidates, now);
}
