/** Stable keys for read-only collections that have no server-provided ID. */
export function keyed<T>(items: readonly T[]): { value: T; key: string }[] {
  const counts = new Map<string, number>();
  return items.map((value) => {
    const content = JSON.stringify(value) ?? String(value);
    const occurrence = counts.get(content) ?? 0;
    counts.set(content, occurrence + 1);
    return { value, key: `${content}:${occurrence}` };
  });
}
