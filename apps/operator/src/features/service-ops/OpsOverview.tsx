'use client';
import { teamListData, useAllOpsTeams, useOpsServiceUsage } from './api';
import { formatOpsDateTime, summarizeTeams } from './format';
import { OpsQueryState } from './OpsAccess';
import { OpsCat, OpsHeroCat } from './OpsBrand';
import { AUDIT_TEXT, AUDIT_TITLE, SHORTCUTS } from './OpsRail';
import { OpsEmpty, OpsPanel } from './OpsUi';
import { type OpsTab, Sparkle } from './ServiceOps';
import styles from './service-ops.module.css';
import { StorageCards } from './UsageSummary';

function SectionLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className={styles.sectionLink} type="button" onClick={onClick}>
      {label} →
    </button>
  );
}

/** 큰 숫자와 단위(개)를 나눠 단위를 작게 보여 준다. */
function Count({ value }: { value: number }) {
  return (
    <strong>
      {value.toLocaleString('ko-KR')}
      <small>개</small>
    </strong>
  );
}

export function OpsOverview({
  onNavigate,
  withAside = true,
}: {
  onNavigate: (tab: OpsTab) => void;
  /** 바로 가기·감사 안내를 본문에 둘지. 레이아웃 D에서는 오른쪽 패널로 옮긴다. */
  withAside?: boolean;
}) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const teamsLoading = teams.isPending || (teams.isFetching && !teams.isFetchingNextPage);
  const { items, totalCount } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount, earliestPurgeAt } =
    summarizeTeams(items);
  const refreshing = teams.isFetching || usage.isFetching;
  const serviceUsage = usage.data?.scope === 'service' ? usage.data : undefined;

  function refreshOverview() {
    void Promise.all([teams.refetch(), usage.refetch()]);
  }

  return (
    <section className={styles.content} aria-label="서비스 운영 개요">
      <header className={styles.hero}>
        <div className={styles.headerText}>
          <div className={styles.heroTitle}>
            <span className={styles.mono}>Overview · 01</span>
            <h1>
              오늘의 서비스를 <br />
              차분하게 살펴봅니다.
            </h1>
          </div>
          <p className={styles.lede}>
            숫자는 자동으로 바뀌지 않습니다. 기준 시각을 확인하고, 필요할 때만 새로고침합니다.
          </p>
          <div className={styles.refreshRow}>
            <button
              className={`${styles.primaryButton} ${styles.bigButton} ${styles.refreshButton}`}
              type="button"
              aria-label={refreshing ? '새로고침 중…' : '개요 새로고침'}
              disabled={refreshing}
              onClick={refreshOverview}
            >
              <Sparkle />
              {refreshing ? '새로고침 중…' : '새로고침'}
            </button>
            {/* 기준 시각: 시계 아이콘만 두고, 마우스를 올리면 시각이 뜬다(화면 읽기 프로그램에는 글로 읽힘) */}
            <span className={styles.asOf}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 7.5V12l3 2" />
              </svg>
              <span className={styles.asOfTip}>
                기준 시각 {serviceUsage ? formatOpsDateTime(serviceUsage.as_of) : '—'}
              </span>
            </span>
          </div>
        </div>
        <figure className={styles.heroFigure}>
          <OpsHeroCat size={360} label="노트북 앞에서 체크리스트를 든 해줘 고양이" />
        </figure>
      </header>

      <OpsQueryState query={usage}>
        {serviceUsage && (
          <OpsPanel
            no="01"
            title="서비스 저장량"
            action={<SectionLink label="See storage" onClick={() => onNavigate('storage')} />}
          >
            <StorageCards value={serviceUsage} />
            <p className={styles.note}>
              물리 용량과 논리 합계는 기준이 달라 서로 다를 수 있습니다. 두 값을 더하지 않습니다.
            </p>
          </OpsPanel>
        )}
      </OpsQueryState>

      <OpsQueryState query={{ ...teams, isPending: teamsLoading }}>
        <OpsPanel
          no="02"
          title="팀 현황"
          action={<SectionLink label="Manage teams" onClick={() => onNavigate('teams')} />}
        >
          {items.length ? (
            <div className={styles.metrics}>
              <div className={styles.metric}>
                <span className={styles.mono}>Active teams</span>
                <Count value={activeCount} />
                <span>불러온 활성 팀</span>
              </div>
              <div className={styles.metric}>
                <span className={styles.mono}>Retired · pending purge</span>
                <Count value={retiredCount} />
                <span>불러온 삭제 대기 팀</span>
                <div className={styles.metricFact}>
                  <span>불러온 팀 중 가장 빠른 삭제 예정일</span>
                  <b>{formatOpsDateTime(earliestPurgeAt)}</b>
                </div>
              </div>
              <div className={styles.metric}>
                <span className={`${styles.mono} ${styles.alertDot}`}>Needs attention</span>
                <Count value={activeWithoutAdminCount} />
                <span>관리자 0명 활성 팀</span>
              </div>
            </div>
          ) : (
            <OpsEmpty text="팀 목록이 비어 있습니다." />
          )}

          <div className={styles.teamFoot}>
            <div className={styles.footFacts}>
              <article>
                <span>전체 팀</span>{' '}
                <b>{totalCount === undefined ? '—' : `${totalCount.toLocaleString('ko-KR')}개`}</b>
              </article>
              <article>
                <span>현재 불러온 팀</span> <b>{items.length.toLocaleString('ko-KR')}개</b>{' '}
                <small>
                  {teams.hasNextPage ? '더 불러올 팀이 있습니다.' : '목록 끝까지 조회했습니다.'}
                </small>
              </article>
              <article>
                <span>현재 페이지 분포</span>{' '}
                <b>
                  {activeCount} / {retiredCount}
                </b>{' '}
                <small>활성 / 삭제 대기</small>
              </article>
            </div>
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
          </div>
        </OpsPanel>
      </OpsQueryState>

      {withAside && (
        <>
          <OpsPanel no="03" title="바로 가기">
            <div className={styles.shortcuts}>
              {SHORTCUTS.map(([target, title, hint]) => (
                <button
                  key={target}
                  className={styles.shortcut}
                  type="button"
                  onClick={() => onNavigate(target)}
                >
                  <strong>{title}</strong>
                  <span>{hint}</span>
                  <i aria-hidden="true">→</i>
                </button>
              ))}
            </div>
          </OpsPanel>

          <aside className={styles.auditBand} aria-label="감사와 권한 경계">
            <span className={styles.auditCat}>
              <OpsCat size={64} />
            </span>
            <div>
              <span className={styles.mono}>Audit · 감사와 권한 경계</span>
              <strong>{AUDIT_TITLE}</strong>
              <p>{AUDIT_TEXT}</p>
            </div>
          </aside>
        </>
      )}
    </section>
  );
}
