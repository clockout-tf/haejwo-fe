'use client';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { ApiError, call } from '@/shared/api/client';
import type { OpsUsage } from '@/shared/api/generated/types';
import { MANUAL_REFRESH } from '@/shared/api/refresh';
import { Panel, QueryState } from '@/shared/ui';
import { formatBytes, formatUtc, summarizeTeams } from './format';

const TEAM_PAGE_LIMIT = 100;

// 서비스 운영 조회는 첫 진입·새로고침 버튼·브라우저 새로고침 때만 한다(자동 재조회 없음).
const manualOnly = {
  meta: MANUAL_REFRESH,
  retry: false,
  staleTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export function isAccessDenied(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

export function OpsNoAccess() {
  return (
    <main>
      <Panel title="서비스 관리자 권한이 없습니다.">
        <p className="muted">
          서비스 운영 화면은 서버가 허용한 서비스 관리자만 사용할 수 있습니다. 팀 관리자 권한과는
          별개입니다.
        </p>
        <a href="/">내 업무 화면으로 →</a>
      </Panel>
    </main>
  );
}

// .metric span은 보조 설명 글씨라 용량 값은 strong에 직접 넣고, 정확한 바이트는 title로 제공한다.
function BytesMetric({ value }: { value: number }) {
  return <strong title={`${value.toLocaleString('en-US')} B`}>{formatBytes(value)}</strong>;
}

function ServiceStorage({ usage }: { usage: Extract<OpsUsage, { scope: 'service' }> }) {
  const { storage, physical } = usage;
  return (
    <>
      <div className="admin-metrics">
        <div className="metric">
          <small>S3 물리 용량</small>
          {physical.status === 'available' ? (
            <>
              <BytesMetric value={physical.bytes} />
              <span>측정 {formatUtc(physical.as_of)}</span>
            </>
          ) : (
            <>
              <strong>미확인</strong>
              <span>물리 용량을 확인할 수 없습니다. 0으로 표시하지 않습니다.</span>
            </>
          )}
        </div>
        <div className="metric">
          <small>개인별 사용량 합계 (논리)</small>
          <BytesMetric value={storage.used_bytes} />
          <span>서비스 사용자 저장량 합계</span>
        </div>
        <div className="metric">
          <small>업로드 예약</small>
          <BytesMetric value={storage.reserved_bytes} />
          <span>논리 합계와 별도</span>
        </div>
      </div>
      <p className="muted">
        물리 용량과 논리 합계는 기준이 달라 서로 다를 수 있습니다. 물리 용량에는 업로드 예약이
        포함되지 않습니다.
      </p>
    </>
  );
}

export function OpsOverview() {
  const user = useSession();
  const allowed = Boolean(user?.is_service_admin);
  const usage = useQuery({
    queryKey: ['getOpsUsage', 'service'],
    queryFn: ({ signal }) => call('getOpsUsage', { query: { scope: 'service' }, signal }),
    enabled: allowed,
    ...manualOnly,
  });
  const teams = useQuery({
    queryKey: ['listOpsTeams', 'overview'],
    queryFn: ({ signal }) => call('listOpsTeams', { query: { limit: TEAM_PAGE_LIMIT }, signal }),
    enabled: allowed,
    ...manualOnly,
  });
  // /me.is_service_admin은 표시용 힌트이고, 실제 권한은 서버의 403으로 판단한다.
  if (!allowed || isAccessDenied(usage.error) || isAccessDenied(teams.error))
    return <OpsNoAccess />;
  const refreshing = usage.isFetching || teams.isFetching;
  const loaded = teams.data?.items ?? [];
  const summary = summarizeTeams(loaded);
  const asOf = usage.data?.as_of;
  return (
    <main className="workspace">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">서비스 관리자 전용</p>
          <h1>서비스 운영 개요</h1>
          <p className="muted">기준 시각 {asOf ? formatUtc(asOf) : '확인 중'} · 자동 갱신 없음</p>
        </div>
        <div className="workspace-heading-right">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              void usage.refetch();
              void teams.refetch();
            }}
          >
            {refreshing ? '불러오는 중…' : '새로고침'}
          </button>
        </div>
      </div>
      <Panel title="서비스 저장량">
        <QueryState query={usage}>
          {usage.data?.scope === 'service' && <ServiceStorage usage={usage.data} />}
        </QueryState>
      </Panel>
      <div className="admin-grid">
        <Panel title="팀 현황">
          <QueryState query={teams}>
            {teams.data && (
              <>
                <div className="admin-metrics">
                  <div className="metric metric-accent">
                    <small>전체 팀</small>
                    <strong>{teams.data.total_count}</strong>
                    <span>활성 + 삭제 대기 (영구 삭제 제외)</span>
                  </div>
                  <div className="metric">
                    <small>활성 팀</small>
                    <strong>{summary.active}</strong>
                    <span>팀 관리자 0명: {summary.activeWithoutAdmin}개</span>
                  </div>
                  <div className="metric">
                    <small>삭제 대기 팀</small>
                    <strong>{summary.retired}</strong>
                    <span>
                      가장 빠른 삭제 예정{' '}
                      {summary.earliestPurgeAt ? formatUtc(summary.earliestPurgeAt) : '없음'}
                    </span>
                  </div>
                </div>
                <p className="muted">
                  활성·삭제 대기·관리자 0명 집계는 불러온 팀 {loaded.length}개 기준입니다.
                  {teams.data.next_cursor &&
                    ` 팀이 ${TEAM_PAGE_LIMIT}개를 넘어 일부만 집계했습니다. 전체 목록은 팀 관리 화면에서 확인하세요.`}
                </p>
              </>
            )}
          </QueryState>
        </Panel>
        <Panel title="바로 가기" sub="다음 작업에서 차례로 연결합니다.">
          <ul className="muted">
            <li>팀 등록·제거 — 정확한 이메일로 첫 팀 관리자 확인 (준비 중, #6)</li>
            <li>개인 AI 사용량 — 사용자 1명 · UTC 최대 31일 (준비 중, #8)</li>
            <li>저장량 — 서비스·개인·팀 필터, 단일·다중 소속 구분 (준비 중, #9)</li>
          </ul>
        </Panel>
      </div>
    </main>
  );
}
