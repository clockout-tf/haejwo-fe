type LocalDateTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

export type ZonedCandidate = { instant: string; offset: string };

function createFormatter(timezone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

function partsAt(instant: number, formatter: Intl.DateTimeFormat): LocalDateTime {
  const parts = formatter.formatToParts(instant);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(value.year),
    month: Number(value.month),
    day: Number(value.day),
    hour: Number(value.hour),
    minute: Number(value.minute),
  };
}

function sameParts(left: LocalDateTime, right: LocalDateTime): boolean {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute
  );
}

function offsetLabel(minutes: number): string {
  const sign = minutes >= 0 ? '+' : '-';
  const absolute = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(
    absolute % 60,
  ).padStart(2, '0')}`;
}

export function localDateTimeCandidates(value: string, timezone: string): ZonedCandidate[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return [];
  const requested: LocalDateTime = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
  const wallTime = Date.UTC(
    requested.year,
    requested.month - 1,
    requested.day,
    requested.hour,
    requested.minute,
  );
  if (!sameParts(partsAt(wallTime, createFormatter('UTC')), requested)) return [];

  const formatter = createFormatter(timezone);
  const offsets = new Set<number>();
  for (let delta = -36 * 60; delta <= 36 * 60; delta += 30) {
    const sample = wallTime + delta * 60_000;
    const sampleParts = partsAt(sample, formatter);
    const renderedAsUtc = Date.UTC(
      sampleParts.year,
      sampleParts.month - 1,
      sampleParts.day,
      sampleParts.hour,
      sampleParts.minute,
    );
    offsets.add(Math.round((renderedAsUtc - sample) / 60_000));
  }

  return [...offsets]
    .map((offset) => wallTime - offset * 60_000)
    .filter((candidate) => sameParts(partsAt(candidate, formatter), requested))
    .sort((left, right) => left - right)
    .map((candidate) => {
      return {
        instant: new Date(candidate).toISOString(),
        offset: offsetLabel(Math.round((wallTime - candidate) / 60_000)),
      };
    });
}

export function localDateTimeValue(instant: string, timezone: string): string {
  const value = partsAt(Date.parse(instant), createFormatter(timezone));
  return `${String(value.year).padStart(4, '0')}-${String(value.month).padStart(2, '0')}-${String(
    value.day,
  ).padStart(2, '0')}T${String(value.hour).padStart(2, '0')}:${String(value.minute).padStart(
    2,
    '0',
  )}`;
}
