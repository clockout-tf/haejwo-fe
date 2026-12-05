import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OpsOverview } from '../../src/features/service-ops/OpsOverview';
import type { OpsTeam } from '../../src/shared/api/operator-generated/types';

function renderOverview(
  physical:
    | { status: 'available'; bytes: number; as_of: string }
    | { status: 'unavailable'; bytes: null; as_of: null },
  teams: OpsTeam[] = [],
  totalCount = teams.length,
) {
  const client = new QueryClient();
  client.setQueryData(['listOpsTeams', 'service-ops'], {
    pages: [{ items: teams, total_count: totalCount, next_cursor: null }],
    pageParams: [null],
  });
  client.setQueryData(['getOpsUsage', {}, { scope: 'service' }], {
    scope: 'service',
    as_of: '2026-12-05T00:00:00Z',
    storage: { used_bytes: 2048, reserved_bytes: 1024 },
    physical,
  });
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(OpsOverview, { onManageTeams() {} }),
    ),
  );
}

describe('서비스 운영 개요 저장량', () => {
  it('서비스 전체의 논리·예약·물리 저장량을 구분해 표시한다', () => {
    const page = renderOverview({
      status: 'available',
      bytes: 4096,
      as_of: '2026-12-05T00:00:00Z',
    });
    expect(page).toContain('논리 사용량');
    expect(page).toContain('2 KB');
    expect(page).toContain('예약 사용량');
    expect(page).toContain('1 KB');
    expect(page).toContain('물리 저장량');
    expect(page).toContain('4 KB');
  });

  it('물리 저장량이 미확인이면 0으로 표시하지 않는다', () => {
    const page = renderOverview({ status: 'unavailable', bytes: null, as_of: null });
    expect(page).toContain('측정할 수 없음');
    expect(page).not.toContain('0 B');
  });

  it('전체 팀 수와 불러온 팀의 관리자 부재·삭제 예정 현황을 구분한다', () => {
    const team: OpsTeam = {
      id: 'team',
      name: '팀',
      status: 'active',
      purge_due_at: null,
      active_member_count: 1,
      active_admin_count: 0,
      revision: 1,
    };
    const page = renderOverview(
      { status: 'unavailable', bytes: null, as_of: null },
      [team, { ...team, id: 'retired', status: 'retired', purge_due_at: '2027-01-01T00:00:00Z' }],
      20,
    );
    expect(page).toContain('20개');
    expect(page).toContain('관리자가 없는 활성 팀</span><strong>1개');
    expect(page).toContain('가장 빠른 삭제 예정일');
    expect(page).toContain('2027.');
    expect(page).toContain('불러온 목록 기준');
  });
});
