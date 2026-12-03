import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatUsd,
  formatUtc,
  summarizeTeams,
} from '../src/features/service-ops/format';
import type { OpsTeam } from '../src/shared/api/generated/types';

describe('서비스 운영 비용 표시', () => {
  it('test_0이면_소수_2자리로_표시한다', () => {
    expect(formatUsd(0)).toBe('$0.00');
  });

  it('test_0.01달러_이상은_소수_2자리로_반올림한다', () => {
    expect(formatUsd(10_000)).toBe('$0.01');
    expect(formatUsd(12_345_678)).toBe('$12.35');
    expect(formatUsd(1_234_567_890)).toBe('$1,234.57');
  });

  it('test_0.01달러_미만은_소수_6자리로_표시한다', () => {
    expect(formatUsd(123)).toBe('$0.000123');
    expect(formatUsd(9_999)).toBe('$0.009999');
  });
});

describe('서비스 운영 저장량 표시', () => {
  it('test_1000_단위로_B_KB_MB_GB_TB를_고른다', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(999)).toBe('999 B');
    expect(formatBytes(1_500)).toBe('1.5 KB');
    expect(formatBytes(2_340_000)).toBe('2.3 MB');
    expect(formatBytes(12_000_000_000)).toBe('12.0 GB');
    expect(formatBytes(3_200_000_000_000)).toBe('3.2 TB');
  });
});

describe('서비스 운영 기준 시각 표시', () => {
  it('test_UTC_기준_분_단위로_표시한다', () => {
    expect(formatUtc('2026-12-03T04:32:12.533931+00:00')).toBe('2026-12-03 04:32 UTC');
    expect(formatUtc('2026-12-03T13:05:00+09:00')).toBe('2026-12-03 04:05 UTC');
  });
});

describe('서비스 운영 팀 현황 요약', () => {
  const team = (patch: Partial<OpsTeam>): OpsTeam => ({
    id: 'd5949981-26e8-402b-a69c-0b35667b71de',
    name: '팀',
    status: 'active',
    purge_due_at: null,
    active_member_count: 2,
    active_admin_count: 1,
    revision: 1,
    ...patch,
  });

  it('test_빈_목록이면_모두_0이고_삭제_예정일은_없다', () => {
    expect(summarizeTeams([])).toEqual({
      active: 0,
      retired: 0,
      activeWithoutAdmin: 0,
      earliestPurgeAt: null,
    });
  });

  it('test_활성_삭제대기_관리자없는_활성팀과_가장_빠른_삭제_예정일을_센다', () => {
    const summary = summarizeTeams([
      team({}),
      team({ active_admin_count: 0 }),
      team({ status: 'retired', active_admin_count: 0, purge_due_at: '2027-03-01T00:00:00Z' }),
      team({ status: 'retired', purge_due_at: '2027-02-01T00:00:00Z' }),
    ]);
    expect(summary).toEqual({
      active: 2,
      retired: 2,
      activeWithoutAdmin: 1,
      earliestPurgeAt: '2027-02-01T00:00:00Z',
    });
  });
});
