import type { OpsTeam } from '@/shared/api/generated/types';

const MICRO_PER_USD = 1_000_000;

// 비용은 USD로만 표시한다(원화 환산 없음). $0.01 이상은 소수 2자리, 미만은 소수 6자리.
export function formatUsd(microusd: number): string {
  const usd = microusd / MICRO_PER_USD;
  const digits = usd === 0 || usd >= 0.01 ? 2 : 6;
  return `$${usd.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

// 1000 단위(SI)로 표시한다. 정확한 바이트 수는 화면의 title 등으로 함께 제공한다.
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value.toFixed(1)} ${BYTE_UNITS[unit]}`;
}

// 서버 기준 시각(as_of)을 UTC 분 단위로 표시한다.
export function formatUtc(iso: string): string {
  return `${new Date(iso).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export interface TeamSummary {
  active: number;
  retired: number;
  activeWithoutAdmin: number;
  earliestPurgeAt: string | null;
}

// 불러온 팀 목록만 집계한다. 전체 팀 수는 서버의 total_count를 따로 표시한다.
export function summarizeTeams(teams: OpsTeam[]): TeamSummary {
  const summary: TeamSummary = {
    active: 0,
    retired: 0,
    activeWithoutAdmin: 0,
    earliestPurgeAt: null,
  };
  for (const team of teams) {
    if (team.status === 'active') {
      summary.active += 1;
      if (team.active_admin_count === 0) summary.activeWithoutAdmin += 1;
      continue;
    }
    summary.retired += 1;
    const due = team.purge_due_at;
    if (due && (!summary.earliestPurgeAt || Date.parse(due) < Date.parse(summary.earliestPurgeAt)))
      summary.earliestPurgeAt = due;
  }
  return summary;
}
