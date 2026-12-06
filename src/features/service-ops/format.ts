import type { OpsTeam } from '@/shared/api/operator-generated/types';

export function formatOpsDateTime(value: string | null): string {
  return value ? `${new Date(value).toLocaleString('ko-KR', { timeZone: 'UTC' })} UTC` : '없음';
}

export function formatOpsBytes(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '확인할 수 없음';
  if (value < 1024) return `${value.toLocaleString('ko-KR')} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let amount = value / 1024;
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index += 1;
  }
  return `${amount.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} ${units[index]}`;
}

export function summarizeTeams(teams: OpsTeam[]) {
  const activeTeams = teams.filter((team) => team.status === 'active');
  const purgeDates = teams
    .flatMap((team) => (team.status === 'retired' && team.purge_due_at ? [team.purge_due_at] : []))
    .sort((first, second) => Date.parse(first) - Date.parse(second));

  return {
    activeCount: activeTeams.length,
    retiredCount: teams.length - activeTeams.length,
    activeWithoutAdminCount: activeTeams.filter((team) => team.active_admin_count === 0).length,
    earliestPurgeAt: purgeDates[0] ?? null,
  };
}
