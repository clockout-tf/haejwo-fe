// Python의 zoneinfo와 브라우저의 시간대 목록은 일치하지 않을 수 있다.
export function supportedTimezone(zone: string): string | null {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return zone;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function formatDateTime(value: string, zone: string): string {
  const timeZone = supportedTimezone(zone);
  const formatted = new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timeZone ?? 'UTC',
  }).format(new Date(value));
  return timeZone ? formatted : `${formatted} UTC`;
}
