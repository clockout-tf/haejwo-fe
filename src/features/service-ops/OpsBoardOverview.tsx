'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { teamListData, useOpsServiceUsage, useOpsTeams } from './api';
import { formatOpsBytes, formatOpsDateTime, summarizeTeams } from './format';
import { OpsQueryState } from './OpsAccess';
import { OpsAsOf } from './OpsAsOf';
import { OpsCat } from './OpsBrand';
import type { OpsTab } from './ServiceOps';
import styles from './service-ops.module.css';

/** 삭제 대기 칸에 바로 보여 줄 팀 수. 나머지는 팀 관리 화면에서 본다. */
const RETIRED_PREVIEW = 3;

type BoardView = 'board' | 'list';
const VIEW_KEY = 'haejwo-ops-board-view';

/** 보드 보기(세 칸 나란히) / 목록 보기(위아래로 넓게)를 이 브라우저에만 기억한다. */
function useBoardView() {
  const [view, setView] = useState<BoardView>('board');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === 'board' || saved === 'list') setView(saved);
    } catch {
      // 저장소를 쓸 수 없으면 보드 보기
    }
  }, []);
  function choose(next: BoardView) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      // 저장하지 못해도 지금 화면에는 적용한다
    }
  }
  return [view, choose] as const;
}

function BoardIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function BoardColumn({
  title,
  tone,
  children,
}: {
  title: string;
  tone: 'accent' | 'soft' | 'ink';
  children: ReactNode;
}) {
  return (
    <section className={styles.boardCol} aria-label={title}>
      <h2 className={styles.boardColHead} data-tone={tone}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * 시안 5(네오 브루탈 보드) 개요. 시안 2 개요와 같은 데이터(팀 목록·서비스 저장량)만 쓰고,
 * 확인 필요 / 삭제 대기 팀 / 저장량·사용량 세 칸으로 나눠 보여 준다. 숫자는 자동으로 바뀌지 않는다.
 */
export function OpsBoardOverview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useOpsTeams(true);
  const usage = useOpsServiceUsage();
  const teamsLoading = teams.isPending || (teams.isFetching && !teams.isFetchingNextPage);
  const { items, totalCount } = teamListData(teams);
  const { activeCount, retiredCount } = summarizeTeams(items);
  const refreshing = teams.isFetching || usage.isFetching;
  const serviceUsage = usage.data?.scope === 'service' ? usage.data : undefined;
  const physicalMissing = serviceUsage?.physical.status === 'unavailable';

  const noAdminTeams = items.filter(
    (team) => team.status === 'active' && team.active_admin_count === 0,
  );
  const [view, setView] = useBoardView();
  // 삭제 예정일 순: 기본은 빠른 날짜부터, 누르면 늦은 날짜부터
  const [latestFirst, setLatestFirst] = useState(false);
  const retiredTeams = items
    .filter((team) => team.status === 'retired')
    .sort((a, b) => {
      const order = (a.purge_due_at ?? '').localeCompare(b.purge_due_at ?? '');
      return latestFirst ? -order : order;
    });
  const checkCount = noAdminTeams.length + (physicalMissing ? 1 : 0);

  function refreshOverview() {
    void Promise.all([teams.refetch(), usage.refetch()]);
  }

  return (
    <section className={styles.board} aria-label="서비스 운영 개요">
      <header className={styles.boardHead}>
        <span className={styles.boardCat}>
          <OpsCat size={44} variant="wave" />
        </span>
        {/* 다른 메뉴 머리말(headerText)과 같은 틀 → 제목 높이가 같아진다 */}
        <div className={styles.headerText}>
          <h1 className={styles.boardH1}>서비스 관리자</h1>
          <div className={styles.boardSubRow}>
            <OpsAsOf
              time={serviceUsage ? formatOpsDateTime(serviceUsage.as_of) : null}
              look="board"
            />
            {/* 새로고침은 기준 시각 옆: 무엇을 다시 불러오는지 바로 보이게 */}
            <button
              className={styles.boardRefresh}
              type="button"
              aria-label={refreshing ? '새로고침 중…' : '개요 새로고침'}
              disabled={refreshing}
              onClick={refreshOverview}
            >
              <BoardIcon>
                <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
              </BoardIcon>
              {refreshing ? '불러오는 중…' : '새로고침'}
            </button>
          </div>
        </div>
        <div className={styles.boardTools}>
          <button
            className={styles.boardTool}
            type="button"
            aria-label="팀 관리에서 이메일로 찾기"
            title="팀 관리에서 이메일로 찾기"
            onClick={() => onNavigate('teams')}
          >
            <BoardIcon>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </BoardIcon>
          </button>
        </div>
      </header>

      <div className={styles.boardBar}>
        <button
          className={styles.boardBarButton}
          type="button"
          aria-label={`삭제 대기 팀을 삭제 예정일 ${latestFirst ? '늦은' : '빠른'} 날짜부터 보는 중. 누르면 반대로`}
          onClick={() => setLatestFirst((value) => !value)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
          </svg>
          삭제 예정일 순
          <small className={styles.boardBarNote}>
            {latestFirst ? '늦은 날짜부터' : '빠른 날짜부터'}
          </small>
        </button>
        <fieldset className={styles.boardViews}>
          <legend className={styles.srOnly}>보기 방식</legend>
          <button
            className={styles.boardBarButton}
            type="button"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            목록 보기
          </button>
          <button
            className={styles.boardBarButton}
            type="button"
            aria-pressed={view === 'board'}
            onClick={() => setView('board')}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <rect x="4" y="4" width="6" height="6" rx="1.5" />
              <rect x="14" y="4" width="6" height="6" rx="1.5" />
              <rect x="4" y="14" width="6" height="6" rx="1.5" />
              <rect x="14" y="14" width="6" height="6" rx="1.5" />
            </svg>
            보드 보기
          </button>
        </fieldset>
      </div>

      <div className={styles.boardCols} data-view={view}>
        <BoardColumn title={`확인 필요 (${teamsLoading ? '…' : checkCount})`} tone="accent">
          <OpsQueryState query={{ ...teams, isPending: teamsLoading }}>
            {noAdminTeams.map((team) => (
              <article key={team.id} className={styles.boardCard}>
                <h3 className={styles.boardH3}>관리자가 없는 팀</h3>
                <p className={styles.boardText}>
                  {team.name} · ID {team.id.slice(0, 8)}
                  <br />
                  활성 구성원 {team.active_member_count}명 · 팀 관리자 0명
                </p>
                <div className={styles.boardCardFoot}>
                  <button
                    className={styles.boardChip}
                    type="button"
                    aria-label={`${team.name} 팀 관리로 이동`}
                    onClick={() => onNavigate('teams')}
                  >
                    <BoardIcon>
                      <path d="M4 20h4L19 9l-4-4L4 16z" />
                    </BoardIcon>
                  </button>
                  <span className={styles.boardWhen}>관리자 지정 필요</span>
                </div>
              </article>
            ))}
            {physicalMissing && (
              <article className={styles.boardCard}>
                <h3 className={styles.boardH3}>물리 저장량 미확인</h3>
                <div className={styles.boardCatRow}>
                  <OpsCat size={56} variant="confused" />
                  <p className={styles.boardText}>
                    실제 파일 크기를 아직 확인하지 못했어요. 0이라는 뜻은 아니에요.
                  </p>
                </div>
                <div className={styles.boardCardFoot}>
                  <button
                    className={styles.boardChip}
                    type="button"
                    aria-label="저장량 화면으로 이동"
                    onClick={() => onNavigate('storage')}
                  >
                    <BoardIcon>
                      <path d="M7 17 17 7M9 7h8v8" />
                    </BoardIcon>
                  </button>
                  <span className={styles.boardWhen}>측정 데이터 없음</span>
                </div>
              </article>
            )}
            {checkCount === 0 && (
              <article className={styles.boardCard}>
                <h3 className={styles.boardH3}>지금 확인할 항목이 없어요</h3>
                <div className={styles.boardCatRow}>
                  <OpsCat size={56} variant="relax" />
                  <p className={styles.boardText}>불러온 팀에는 관리자가 모두 있어요.</p>
                </div>
              </article>
            )}
          </OpsQueryState>
        </BoardColumn>

        <BoardColumn title={`삭제 대기 팀 (${teamsLoading ? '…' : retiredCount})`} tone="soft">
          <OpsQueryState query={{ ...teams, isPending: teamsLoading }}>
            {retiredTeams.slice(0, RETIRED_PREVIEW).map((team) => (
              <article key={team.id} className={styles.boardCard}>
                <h3 className={styles.boardH3}>{team.name}</h3>
                <p className={styles.boardText}>
                  제거됨 · 팀 데이터는 삭제 예정일에 지워져요. 구성원의 개인 자료는 유지돼요.
                </p>
                <div className={styles.boardCardFoot}>
                  <span className={styles.boardChipStatic} aria-hidden="true">
                    <BoardIcon>
                      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
                    </BoardIcon>
                  </span>
                  <span className={styles.boardWhen}>
                    삭제 {formatOpsDateTime(team.purge_due_at)}
                  </span>
                </div>
              </article>
            ))}
            {retiredTeams.length > RETIRED_PREVIEW && (
              <button
                className={styles.boardLink}
                type="button"
                onClick={() => onNavigate('teams')}
              >
                삭제 대기 팀 {retiredTeams.length - RETIRED_PREVIEW}개 더 보기
                <span aria-hidden="true">→</span>
              </button>
            )}
            <article className={styles.boardCard}>
              <h3 className={styles.boardH3}>팀 현황</h3>
              <div className={styles.boardStats}>
                <div>
                  <span className={styles.boardStatLabel}>활성 팀</span>
                  <strong className={styles.boardStatValue}>
                    {activeCount.toLocaleString('ko-KR')}
                  </strong>
                </div>
                <div data-tone="soft">
                  <span className={styles.boardStatLabel}>삭제 대기</span>
                  <strong className={styles.boardStatValue}>
                    {retiredCount.toLocaleString('ko-KR')}
                  </strong>
                </div>
              </div>
              <span className={styles.boardWhen}>
                불러온 {items.length.toLocaleString('ko-KR')}개 기준
                {totalCount !== undefined && ` · 전체 ${totalCount.toLocaleString('ko-KR')}개`}
              </span>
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
            </article>
          </OpsQueryState>
        </BoardColumn>

        <BoardColumn title="저장량 · 사용량" tone="ink">
          <OpsQueryState query={usage}>
            {serviceUsage && (
              <>
                <article className={styles.boardCard}>
                  <h3 className={styles.boardH3}>물리 저장량</h3>
                  <strong
                    className={styles.boardBig}
                    data-unknown={serviceUsage.physical.status === 'available' ? undefined : ''}
                  >
                    {serviceUsage.physical.status === 'available'
                      ? formatOpsBytes(serviceUsage.physical.bytes)
                      : '미확인'}
                  </strong>
                  <div className={styles.boardCardFoot}>
                    {serviceUsage.physical.status === 'available' ? (
                      <span className={styles.boardChipStatic} data-tone="soft" aria-hidden="true">
                        <BoardIcon>
                          <path d="m5 12 5 5 9-10" />
                        </BoardIcon>
                      </span>
                    ) : (
                      <span className={styles.boardChipStatic} aria-hidden="true">
                        <BoardIcon>
                          <path d="M12 6v8M12 18.5h.01" />
                        </BoardIcon>
                      </span>
                    )}
                    <span className={styles.boardWhen}>
                      {serviceUsage.physical.status === 'available'
                        ? `측정 ${formatOpsDateTime(serviceUsage.physical.as_of)}`
                        : '측정 데이터 없음 · 0이 아니에요'}
                    </span>
                  </div>
                </article>
                <article className={styles.boardCard}>
                  <h3 className={styles.boardH3}>개인별 사용량 합계</h3>
                  <strong className={styles.boardBig}>
                    {formatOpsBytes(serviceUsage.storage.used_bytes)}
                  </strong>
                  <p className={`${styles.boardText} ${styles.boardSmall}`}>
                    업로드 예약 {formatOpsBytes(serviceUsage.storage.reserved_bytes)} 별도 · 물리
                    용량과 더하지 않아요
                  </p>
                </article>
              </>
            )}
          </OpsQueryState>
          <article className={styles.boardCard}>
            <h3 className={styles.boardH3}>바로 가기</h3>
            <div className={styles.boardLinks}>
              <button className={styles.boardLink} type="button" onClick={() => onNavigate('ai')}>
                개인 AI 사용량 조회<span aria-hidden="true">→</span>
              </button>
              <button
                className={styles.boardLink}
                type="button"
                onClick={() => onNavigate('storage')}
              >
                팀 필터 저장량<span aria-hidden="true">→</span>
              </button>
              <button
                className={styles.boardLink}
                type="button"
                onClick={() => onNavigate('teams')}
              >
                팀 목록 전체<span aria-hidden="true">→</span>
              </button>
            </div>
          </article>
        </BoardColumn>
      </div>
    </section>
  );
}
