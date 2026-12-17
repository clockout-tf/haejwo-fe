import type { Operations } from '@/shared/api/generated/types';

const seoulOffset = '+09:00';
const dayMs = 24 * 60 * 60 * 1000;
type SummaryQuery = Operations['getCompanyWorkSummary']['query'];

function seoulMidnight(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return Number.NaN;
  const date = new Date(`${day}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day)
    return Number.NaN;
  return Date.parse(`${day}T00:00:00${seoulOffset}`);
}

export function companyWorkSummaryQuery(
  firstDay: string,
  lastDay: string,
  teamId: string,
): SummaryQuery | undefined {
  const start = seoulMidnight(firstDay);
  const end = seoulMidnight(lastDay);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return undefined;
  return {
    start_at: new Date(start).toISOString(),
    end_at: new Date(end + dayMs).toISOString(),
    ...(teamId ? { org_id: teamId } : {}),
  };
}
