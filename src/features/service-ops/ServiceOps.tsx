'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { User } from '@/shared/api/generated/types';
import { OpsAccessBoundary } from './OpsAccess';
import { OpsAccountMenu } from './OpsAccountMenu';
import { OpsBoardOverview } from './OpsBoardOverview';
import { OpsCat } from './OpsBrand';
import { OpsLayoutSwitch, useOpsLayout } from './OpsLayout';
import { OpsOverview } from './OpsOverview';
import { OpsRail } from './OpsRail';
import { OpsSupport } from './OpsSupport';
import { OpsTeamManagement } from './OpsTeamManagement';
import { isBoardTheme, OpsThemeContext, OpsThemeSwitch, useOpsTheme } from './OpsTheme';
import { OpsAiReports, OpsStorageReports } from './OpsUsageReports';
import styles from './service-ops.module.css';

export type OpsTab = 'overview' | 'teams' | 'ai' | 'storage' | 'support';

/** [탭, 메뉴 이름, 제목 위 영문 라벨] */
const TABS = [
  ['overview', '개요', 'Overview'],
  ['teams', '팀 관리', 'Teams'],
  ['ai', '개인 AI 사용량', 'AI usage'],
  ['storage', '저장량', 'Storage'],
  ['support', '고객 문의', 'Support'],
] as const satisfies readonly (readonly [OpsTab, string, string])[];

/** 보드 테마(시안 5) 메뉴 앞에 붙는 선 아이콘. 다른 테마에서는 CSS로 숨긴다. */
const TAB_ICONS: Record<OpsTab, ReactNode> = {
  overview: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20H4z" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  teams: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .8 3.2 2.5 3.6 5.2" />
    </>
  ),
  ai: (
    <path d="M12 2.5c.6 5.2 4.3 8.9 9.5 9.5-5.2.6-8.9 4.3-9.5 9.5-.6-5.2-4.3-8.9-9.5-9.5 5.2-.6 8.9-4.3 9.5-9.5z" />
  ),
  storage: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  support: <path d="M4 5h16v11H9l-5 4z" />,
};

export function Sparkle() {
  return (
    <svg className={styles.sparkle} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5z" />
    </svg>
  );
}

export function ServiceOps({
  user,
  onSignOut,
  signingOut = false,
}: {
  user: User | null;
  onSignOut: () => void;
  signingOut?: boolean;
}) {
  const [tab, setTab] = useState<OpsTab>('overview');
  const pageRef = useRef<HTMLElement>(null);

  // 보드 테마는 본문 판 안에서 스크롤하므로, 메뉴를 바꾸면 판을 맨 위로 올린다.
  useEffect(() => {
    if (tab) pageRef.current?.scrollTo({ top: 0 });
  }, [tab]);
  const [layout, setLayout] = useOpsLayout();
  const [theme, setTheme] = useOpsTheme();
  const board = isBoardTheme(theme);
  // 보드 테마는 자기 배치(화면 전체)를 쓰므로 레이아웃 A·B·D를 적용하지 않는다.
  const activeLayout = board ? undefined : layout;
  const index = TABS.findIndex(([value]) => value === tab);
  const [, label, eyebrow] = TABS[index];
  const number = String(index + 1).padStart(2, '0');
  const accountName = user?.display_name ?? '서비스 관리자';
  // 보드 테마는 로그인 계정을 왼쪽 위 "해줘" 옆 사람 아이콘 버튼으로 보여 준다.
  const accountMenu = board ? (
    <OpsAccountMenu name={accountName} signingOut={signingOut} onSignOut={onSignOut} />
  ) : null;

  return (
    <OpsAccessBoundary user={user} onSignOut={onSignOut}>
      <OpsThemeContext.Provider value={theme}>
        <div
          className={styles.shell}
          data-layout={activeLayout}
          data-ops-theme={board ? 'board' : 'editorial'}
          data-ops-color={theme}
        >
          <aside className={styles.sidebar}>
            {/* 보드 테마: 사람(계정) 아이콘을 "해줘" 제목 줄 오른쪽에 둔다. 링크 안에 버튼을 넣을 수 없어 감싸는 칸을 쓴다. */}
            {board ? (
              <div className={styles.brandRow}>
                <a className={styles.brand} href="/" aria-label="해줘 서비스 운영 홈">
                  <OpsCat size={board ? 54 : 44} variant={board ? 'headband' : undefined} />
                  <span className={styles.brandText}>
                    <strong>해줘</strong>
                    <small>{board ? '서비스 운영 관리' : 'Service Ops'}</small>
                  </span>
                </a>
                {accountMenu}
              </div>
            ) : (
              <a className={styles.brand} href="/" aria-label="해줘 서비스 운영 홈">
                <OpsCat size={board ? 54 : 44} variant={board ? 'headband' : undefined} />
                <span className={styles.brandText}>
                  <strong>해줘</strong>
                  <small>{board ? '서비스 운영 관리' : 'Service Ops'}</small>
                </span>
              </a>
            )}
            <div
              className={styles.tabs}
              role="tablist"
              aria-label="서비스 운영 메뉴"
              aria-orientation="vertical"
            >
              {TABS.map(([value, name], position) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  aria-controls={`ops-panel-${value}`}
                  className={tab === value ? styles.activeTab : ''}
                  onClick={() => setTab(value)}
                >
                  <svg
                    className={styles.tabIcon}
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    {TAB_ICONS[value]}
                  </svg>
                  <span className={styles.tabNo} aria-hidden="true">
                    {String(position + 1).padStart(2, '0')}
                  </span>
                  {name}
                </button>
              ))}
            </div>
            {board && (
              <button className={styles.boardCta} type="button" onClick={() => setTab('teams')}>
                새 팀 등록
              </button>
            )}
            <div className={styles.sideFoot}>
              <OpsThemeSwitch value={theme} onChange={setTheme} />
              {!board && <OpsLayoutSwitch value={layout} onChange={setLayout} />}
              {!board && (
                <div className={styles.account}>
                  <span className={`${styles.mono} ${styles.signedIn}`}>
                    Signed in · {accountName}
                  </span>
                  <button
                    className={styles.signOut}
                    type="button"
                    disabled={signingOut}
                    onClick={onSignOut}
                  >
                    {signingOut ? '로그아웃 중…' : '로그아웃'}
                  </button>
                </div>
              )}
            </div>
          </aside>

          <main ref={pageRef} className={styles.page}>
            {tab !== 'overview' && (
              <header className={styles.header}>
                {/* 보드 테마: 제목 앞에 메뉴 아이콘 칸(개요의 고양이 칸과 같은 모양)을 둬서 아래 소제목과 구분한다 */}
                {board && (
                  <span className={`${styles.boardCat} ${styles.titleIcon}`} aria-hidden="true">
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      {TAB_ICONS[tab]}
                    </svg>
                  </span>
                )}
                <div className={styles.headerText}>
                  {/* 보드 테마는 작은 영문 줄(Teams · 02 등)을 쓰지 않는다 */}
                  {!board && (
                    <span className={styles.mono}>
                      {eyebrow} · {number}
                    </span>
                  )}
                  <h1>{label}</h1>
                  <p className={styles.lede}>
                    서버가 허용한 팀 관리와 집계만 조회합니다. 개인 업무 내용은 표시하지 않습니다.
                  </p>
                </div>
              </header>
            )}

            <div
              key={tab}
              id={`ops-panel-${tab}`}
              className={styles.panelArea}
              role="tabpanel"
              aria-label={`${label} 화면`}
            >
              {tab === 'overview' &&
                (board ? (
                  <OpsBoardOverview onNavigate={setTab} />
                ) : (
                  <OpsOverview onNavigate={setTab} withAside={layout !== 'd'} />
                ))}
              {tab === 'teams' && <OpsTeamManagement />}
              {tab === 'ai' && <OpsAiReports />}
              {tab === 'storage' && <OpsStorageReports />}
              {tab === 'support' && <OpsSupport />}
            </div>
          </main>

          {activeLayout === 'd' && <OpsRail onNavigate={setTab} />}
        </div>
      </OpsThemeContext.Provider>
    </OpsAccessBoundary>
  );
}
