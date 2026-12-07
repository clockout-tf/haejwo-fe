import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  formatOpsBytes,
  formatOpsDateTime,
  summarizeTeams,
} from '../src/features/service-ops/format';
import { StorageCards, StorageSummary } from '../src/features/service-ops/UsageSummary';
import type { OpsTeam } from '../src/shared/api/operator-generated/types';

describe('서비스 운영 표시 함수', () => {
  it('물리 저장량을 확인할 수 없을 때 0이 아닌 미확인으로 표시한다', () => {
    const markup = renderToStaticMarkup(
      createElement(StorageSummary, {
        value: {
          scope: 'service',
          as_of: '2026-12-06T00:00:00.000Z',
          storage: { used_bytes: 0, reserved_bytes: 0 },
          physical: { status: 'unavailable', bytes: null, as_of: null },
        },
      }),
    );

    expect(markup).toContain('물리 저장량</dt><dd>미확인</dd>');
  });

  it('저장량을 바이트 단위로 읽기 쉽게 표시하고 잘못된 값은 확인 불가로 안내한다', () => {
    expect(formatOpsBytes(0)).toBe('0 B');
    expect(formatOpsBytes(1536)).toBe('1.5 KB');
    expect(formatOpsBytes(-1)).toBe('확인할 수 없음');
  });

  it('기준 시각은 UTC로 표시하고 누락된 시각은 없음으로 표시한다', () => {
    expect(formatOpsDateTime(null)).toBe('없음');
    expect(formatOpsDateTime('2026-12-06T00:00:00.000Z')).toContain('UTC');
    expect(formatOpsDateTime('2026-12-06T00:00:00.000Z')).toContain('2026');
  });

  it('불러온 활성 팀의 관리자 부재와 가장 빠른 삭제 예정일을 계산한다', () => {
    const teams: OpsTeam[] = [
      {
        id: 'active-without-admin',
        name: '관리자 없는 팀',
        status: 'active',
        purge_due_at: null,
        active_member_count: 2,
        active_admin_count: 0,
        revision: 1,
      },
      {
        id: 'retired-later',
        name: '나중 삭제 팀',
        status: 'retired',
        purge_due_at: '2027-04-01T00:00:00Z',
        active_member_count: 0,
        active_admin_count: 0,
        revision: 2,
      },
      {
        id: 'retired-earlier',
        name: '먼저 삭제 팀',
        status: 'retired',
        purge_due_at: '2027-03-01T01:00:00+02:00',
        active_member_count: 0,
        active_admin_count: 0,
        revision: 3,
      },
      {
        id: 'retired-timezone-later',
        name: '시간대가 다른 삭제 팀',
        status: 'retired',
        purge_due_at: '2027-02-28T23:00:00-06:00',
        active_member_count: 0,
        active_admin_count: 0,
        revision: 4,
      },
    ];

    expect(summarizeTeams(teams)).toEqual({
      activeCount: 1,
      retiredCount: 3,
      activeWithoutAdminCount: 1,
      earliestPurgeAt: '2027-03-01T01:00:00+02:00',
    });
  });
});

describe('개요 서비스 저장량 카드', () => {
  const base = {
    scope: 'service' as const,
    as_of: '2026-12-06T00:00:00.000Z',
    storage: { used_bytes: 2048, reserved_bytes: 0 },
  };

  it('물리 저장량을 확인할 수 없으면 0 대신 미확인 카드로 보여 준다', () => {
    const markup = renderToStaticMarkup(
      createElement(StorageCards, {
        value: { ...base, physical: { status: 'unavailable', bytes: null, as_of: null } },
      }),
    );
    expect(markup).toContain('물리 저장량</span><strong>미확인</strong>');
    expect(markup).toContain('0이라는 뜻은 아니에요');
    expect(markup).not.toMatch(/물리 저장량<\/span><strong>0/);
  });

  it('물리·논리·예약 저장량을 서로 더하지 않고 각각 카드로 보여 준다', () => {
    const markup = renderToStaticMarkup(
      createElement(StorageCards, {
        value: {
          ...base,
          physical: { status: 'available', bytes: 1024, as_of: '2026-12-06T00:00:00.000Z' },
        },
      }),
    );
    expect(markup).toContain('물리 저장량');
    expect(markup).toContain('<strong>1 KB</strong>');
    expect(markup).toContain('<strong>2 KB</strong>');
    expect(markup).toContain('<strong>0 B</strong>');
    expect(markup).not.toContain('3 KB');
  });
});
