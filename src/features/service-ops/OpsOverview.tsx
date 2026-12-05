'use client';

import { useQuery } from '@tanstack/react-query';
import { call } from '@/shared/api/client';
import { teamListData, useOpsTeams } from './api';
import { OpsQueryState } from './OpsAccess';
import { OpsEmpty, OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';
import { StorageSummary } from './UsageSummary';

export function OpsOverview({ onManageTeams }: { onManageTeams: () => void }) {
  const teams = useOpsTeams(true, true);
  const usage = useQuery({
    queryKey: ['getOpsUsage', {}, { scope: 'service' }],
    queryFn: ({ signal }) => call('getOpsUsage', { query: { scope: 'service' }, signal }),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { items, totalCount } = teamListData(teams);
  const activeCount = items.filter((team) => team.status === 'active').length;
  const retiredCount = items.filter((team) => team.status === 'retired').length;
  const unadministeredCount = items.filter(
    (team) => team.status === 'active' && team.active_admin_count === 0,
  ).length;
  const earliestPurge = items
    .filter((team) => team.status === 'retired')
    .map((team) => team.purge_due_at)
    .filter((date): date is string => date !== null)
    .sort((first, second) => Date.parse(first) - Date.parse(second))[0];

  return (
    <section className={styles.content} aria-label="서비스 운영 개요">
      <button
        className={styles.secondaryButton}
        type="button"
        onClick={() => {
          void teams.refetch();
          void usage.refetch();
        }}
      >
        개요 새로고침
      </button>
      <div className={styles.metrics}>
        <article className={styles.metric}>
          <span>전체 팀</span>
          <strong>
            {totalCount === undefined ? '—' : `${totalCount.toLocaleString('ko-KR')}개`}
          </strong>
          <small>활성 및 삭제 대기 팀 · 서버 응답 기준</small>
        </article>
        <article className={styles.metric}>
          <span>현재 불러온 팀</span>
          <strong>{items.length.toLocaleString('ko-KR')}개</strong>
          <small>
            {teams.hasNextPage ? '더 불러올 팀이 있습니다.' : '목록 끝까지 조회했습니다.'}
          </small>
        </article>
        <article className={styles.metric}>
          <span>현재 페이지 분포</span>
          <strong>
            {activeCount} / {retiredCount}
          </strong>
          <small>활성 / 삭제 대기 팀 · 불러온 목록 기준</small>
        </article>
      </div>

      <OpsQueryState query={teams}>
        {teams.hasNextPage && (
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={teams.isFetchingNextPage}
            onClick={() => void teams.fetchNextPage()}
          >
            {teams.isFetchingNextPage ? '불러오는 중…' : '팀 목록 더 불러오기'}
          </button>
        )}
      </OpsQueryState>

      <div className={styles.grid}>
        <OpsPanel title="서비스 저장량" sub="서비스 전체의 집계와 물리 저장량을 구분합니다.">
          <OpsQueryState query={usage}>
            {usage.data && <StorageSummary value={usage.data} />}
          </OpsQueryState>
        </OpsPanel>
        <OpsPanel
          title="팀 현황"
          sub="전체 팀 수는 서버 기준이며, 아래 현황은 불러온 목록 기준입니다."
        >
          {items.length ? (
            <div className={styles.summaryRows}>
              <div>
                <span>불러온 활성 팀</span>
                <strong>{activeCount}개</strong>
              </div>
              <div>
                <span>불러온 삭제 대기 팀</span>
                <strong>{retiredCount}개</strong>
              </div>
              <div>
                <span>관리자가 없는 활성 팀</span>
                <strong>{unadministeredCount}개</strong>
              </div>
              <div>
                <span>가장 빠른 삭제 예정일</span>
                <strong>
                  {earliestPurge
                    ? `${new Date(earliestPurge).toLocaleString('ko-KR', { timeZone: 'UTC' })} UTC`
                    : '없음'}
                </strong>
              </div>
            </div>
          ) : (
            <OpsEmpty text="팀 목록이 비어 있습니다." />
          )}
          <button className={styles.primaryButton} type="button" onClick={onManageTeams}>
            팀·소속 관리
          </button>
        </OpsPanel>
        <OpsPanel title="감사와 권한 경계">
          <p className={styles.copy}>
            운영 조회·변경·거부는 서버에서 감사됩니다. 감사 저장이 실패하면 서버가 조회를 차단하고
            변경을 롤백합니다.
          </p>
          <p className={styles.muted}>
            권한 부여·회수는 제한된 배포 환경의 운영 절차로 처리합니다. 이 화면에는 감사 로그
            목록이나 권한 부여 도구가 없습니다.
          </p>
        </OpsPanel>
      </div>
    </section>
  );
}
