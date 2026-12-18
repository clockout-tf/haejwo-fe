'use client';

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { User } from '@/shared/api/generated/types';
import { OpsAccessBoundary } from './OpsAccess';
import { BoardAi, BoardOverview, BoardShell, BoardStorage, BoardSupport } from './OpsBoard';
import { OpsCat } from './OpsBrand';
import { OpsCompanyManagement } from './OpsCompanyManagement';
import {
  CreamAi,
  CreamOverview,
  CreamShell,
  CreamStorage,
  CreamSupport,
  CreamTeams,
  CreamTheme,
} from './OpsCream';
import { useOpsLayout } from './OpsLayout';
import { OpsOverview } from './OpsOverview';
import { OpsPulseShell, PulseAi, PulseOverview, PulseStorage, PulseSupport } from './OpsPulse';
import { OpsRail } from './OpsRail';
import { OpsSupport } from './OpsSupport';
import { OpsTeamManagement } from './OpsTeamManagement';
import {
  isBoardTheme,
  isCreamTheme,
  isPulseTheme,
  isWin98Theme,
  OpsThemeContext,
  useOpsTheme,
} from './OpsTheme';
import { OpsThemePage } from './OpsThemePage';
import { OpsThemePicker } from './OpsThemePicker';
import { OpsAiReports, OpsStorageReports } from './OpsUsageReports';
import { OpsWin98Overview, OpsWin98Shell } from './OpsWin98';
import styles from './service-ops.module.css';

/** B 간유리 메뉴에서 선택한 메뉴 밑 흰 알약의 높이(px). 참고 사이트처럼 글자보다 조금만 높게 */
const PILL_HEIGHT = 32;

export type OpsTab = 'overview' | 'teams' | 'companies' | 'ai' | 'storage' | 'support';

/** [탭, 메뉴 이름] */
const TABS = [
  ['overview', '개요'],
  ['teams', '팀 관리'],
  ['companies', '회사'],
  ['ai', '개인 AI 사용량'],
  ['storage', '저장량'],
  ['support', '고객 문의'],
] as const satisfies readonly (readonly [OpsTab, string])[];

/** 메뉴 = 업무 메뉴 + '테마'(테마 페이지, 12-16). Win98(테마 10)만 빼고 모든 테마에 붙인다 */
export type OpsMenuTab = OpsTab | 'theme';
type MainTab = OpsMenuTab;
export const MAIN_TABS = [...TABS, ['theme', '테마']] as const satisfies readonly (readonly [
  MainTab,
  string,
])[];

/** 보드 테마(시안 5) 메뉴 앞에 붙는 선 아이콘. 다른 테마에서는 CSS로 숨긴다. */
const TAB_ICONS: Record<MainTab, ReactNode> = {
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
  companies: (
    <>
      <path d="M4 21V5l8-2v18M12 8h8v13M2.5 21h19" />
      <path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2" />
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
  theme: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </>
  ),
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
  const [tab, setTab] = useState<MainTab>('overview');
  // 다른 틀(크림·Pulse·Win98)에는 '테마' 메뉴가 없으므로 업무 메뉴로만 넘긴다
  // 메뉴를 바꾸면 페이지를 맨 위로 올린다(본문은 페이지 전체가 스크롤된다).
  useEffect(() => {
    if (tab) window.scrollTo({ top: 0 });
  }, [tab]);
  const [layout, setLayout] = useOpsLayout();
  const [theme, setTheme] = useOpsTheme();
  const board = isBoardTheme(theme);
  const withThemeTab = !isWin98Theme(theme);
  // 테마 페이지에서 '테마' 메뉴가 없는 테마로 바꾸면 그 테마의 개요로 간다
  useEffect(() => {
    if (tab === 'theme' && !withThemeTab) setTab('overview');
  }, [tab, withThemeTab]);
  // 보드 테마는 자기 틀(OpsBoard.tsx)을 쓰므로 레이아웃 A·B·D를 적용하지 않는다.
  const activeLayout = board ? undefined : layout;
  const glassBar = activeLayout === 'b';

  // B 간유리 메뉴: 선택한 메뉴 밑에 하얀 알약 하나를 깔고, 메뉴를 바꾸면 그 자리로 미끄러져 옮긴다.
  // 위치는 선택한 버튼의 offsetLeft/offsetTop/크기를 재서 정한다. 창 크기가 바뀌면 다시 잰다.
  const tabsRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: 메뉴(tab)를 바꾸면 선택한 버튼 자리를 다시 잰다
  useLayoutEffect(() => {
    if (!glassBar) return;
    const measure = () => {
      const on = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      // 알약은 버튼(44px, 누르기 쉬운 높이)보다 낮게(PILL_HEIGHT) 그리고 세로 가운데에 둔다
      setPill(
        on
          ? {
              x: on.offsetLeft,
              y: on.offsetTop + (on.offsetHeight - PILL_HEIGHT) / 2,
              w: on.offsetWidth,
              h: PILL_HEIGHT,
            }
          : null,
      );
    };
    measure();
    // 글꼴이 늦게 불러와지면 버튼 너비가 바뀌므로, 버튼 크기가 바뀔 때마다 다시 잰다.
    // 스크롤로 막대가 좁아지면 메뉴 칸이 줄어 버튼 위치가 옮겨지므로 메뉴 칸 자체도 지켜본다
    const observer = new ResizeObserver(measure);
    if (tabsRef.current) observer.observe(tabsRef.current);
    for (const button of tabsRef.current?.children ?? []) observer.observe(button);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [glassBar, tab]);

  // B 간유리 메뉴: 화면을 조금(24px 넘게) 내리면 막대가 좁아지고 더 불투명해진다.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!glassBar) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [glassBar]);
  const [, label] = MAIN_TABS.find(([value]) => value === tab) ?? TABS[0];
  // '테마' 들어가는 자리(12-16): 왼쪽 메뉴(A·D)는 메뉴 맨 아래 선 밑 한 줄(시안 1),
  // 위쪽 메뉴(B)는 메뉴 줄에서 빼고 로그인 정보 옆 동그라미 아이콘(시안 5)
  const menuTabs = withThemeTab && !glassBar ? MAIN_TABS : TABS;
  const themeRound = withThemeTab && glassBar && (
    <button
      type="button"
      className={styles.themeRound}
      aria-label="테마"
      aria-current={tab === 'theme' ? 'page' : undefined}
      onClick={() => setTab('theme')}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        {TAB_ICONS.theme}
      </svg>
      <span className={styles.themeRoundTip} aria-hidden="true">
        테마
      </span>
    </button>
  );
  const accountName = user?.display_name ?? '서비스 관리자';

  // 로그인 정보와 로그아웃. A·D는 왼쪽 메뉴 아래, B는 간유리 막대 오른쪽 끝
  const account = (
    <div className={styles.account}>
      <span className={`${styles.mono} ${styles.signedIn}`}>Signed in · {accountName}</span>
      <button className={styles.signOut} type="button" disabled={signingOut} onClick={onSignOut}>
        {signingOut ? '로그아웃 중…' : '로그아웃'}
      </button>
    </div>
  );

  // 로그인 정보(A·D: 왼쪽 메뉴 아래). 테마·배치 전환은 아래 themeTool
  const sideFoot = <div className={styles.sideFoot}>{account}</div>;

  // 테마 전환 버튼: 모든 테마 · 모든 메뉴 화면에서 오른쪽 벽의 다이얼(OpsThemePicker).
  // 다이얼에서 모노톤 카드가 보이면 그 안에서 배치(A·B·D)도 고른다
  const themeTool = () => (
    <OpsThemePicker theme={theme} onTheme={setTheme} layout={layout} onLayout={setLayout} />
  );

  // 시안 6(Editorial Cream): 위 메뉴 막대 + 가운데 정렬 본문의 자기 틀(OpsCream.tsx)
  if (isCreamTheme(theme)) {
    return (
      <OpsAccessBoundary user={user} onSignOut={onSignOut}>
        <OpsThemeContext.Provider value={theme}>
          <div className={styles.shell} data-ops-theme="cream" data-ops-color={theme}>
            <CreamShell
              tabs={TABS}
              tab={tab}
              onTab={setTab}
              accountName={accountName}
              signingOut={signingOut}
              onSignOut={onSignOut}
            >
              {tab === 'overview' && <CreamOverview onNavigate={setTab} />}
              {tab === 'teams' && <CreamTeams />}
              {tab === 'companies' && <OpsCompanyManagement />}
              {tab === 'ai' && <CreamAi />}
              {tab === 'storage' && <CreamStorage />}
              {tab === 'support' && <CreamSupport />}
              {tab === 'theme' && (
                <CreamTheme>
                  <OpsThemePage
                    theme={theme}
                    onTheme={setTheme}
                    layout={layout}
                    onLayout={setLayout}
                  />
                </CreamTheme>
              )}
            </CreamShell>
            {themeTool()}
          </div>
        </OpsThemeContext.Provider>
      </OpsAccessBoundary>
    );
  }

  // 시안 5 보드(5-2 크림 청록 · 5-3 블랙 딥그린, 12-16 다시 그리기): 자기 틀(OpsBoard.tsx)을 쓴다.
  // 팀 관리는 같은 부품을 쓰고 모양만 CSS(service-ops.module.css의 [data-ops-theme="nb"])로 바꾼다.
  if (board) {
    return (
      <OpsAccessBoundary user={user} onSignOut={onSignOut}>
        <OpsThemeContext.Provider value={theme}>
          <div className={styles.shell} data-ops-theme="nb" data-ops-color={theme}>
            <BoardShell
              tabs={MAIN_TABS}
              tab={tab}
              onTab={setTab}
              theme={theme}
              accountName={accountName}
              signingOut={signingOut}
              onSignOut={onSignOut}
            >
              {tab === 'overview' && <BoardOverview onNavigate={setTab} />}
              {tab === 'teams' && <OpsTeamManagement />}
              {tab === 'companies' && <OpsCompanyManagement />}
              {tab === 'ai' && <BoardAi />}
              {tab === 'storage' && <BoardStorage />}
              {tab === 'support' && <BoardSupport />}
              {tab === 'theme' && (
                <OpsThemePage
                  theme={theme}
                  onTheme={setTheme}
                  layout={layout}
                  onLayout={setLayout}
                />
              )}
            </BoardShell>
            {themeTool()}
          </div>
        </OpsThemeContext.Provider>
      </OpsAccessBoundary>
    );
  }

  // 시안 12(Pulse 글래스): 위 흰 막대 + 왼쪽 흰 메뉴 + 화면마다 시안 배치의 자기 틀(OpsPulse.tsx)을 쓴다.
  // 팀 관리는 같은 부품을 쓰고 모양만 CSS로 바꾼다.
  if (isPulseTheme(theme)) {
    return (
      <OpsAccessBoundary user={user} onSignOut={onSignOut}>
        <OpsThemeContext.Provider value={theme}>
          <div className={styles.shell} data-ops-theme="pulse" data-ops-color={theme}>
            <OpsPulseShell
              tabs={MAIN_TABS}
              tab={tab}
              onTab={setTab}
              theme={theme}
              accountName={accountName}
              signingOut={signingOut}
              onSignOut={onSignOut}
            >
              {tab === 'overview' && <PulseOverview onNavigate={setTab} />}
              {tab === 'teams' && <OpsTeamManagement />}
              {tab === 'companies' && <OpsCompanyManagement />}
              {tab === 'ai' && <PulseAi />}
              {tab === 'storage' && <PulseStorage />}
              {tab === 'support' && <PulseSupport />}
              {tab === 'theme' && (
                <OpsThemePage
                  theme={theme}
                  onTheme={setTheme}
                  layout={layout}
                  onLayout={setLayout}
                />
              )}
            </OpsPulseShell>
            {themeTool()}
          </div>
        </OpsThemeContext.Provider>
      </OpsAccessBoundary>
    );
  }

  // 시안 10(Win98): 창·작업표시줄 모양의 자기 틀을 쓴다. 메뉴마다 창을 띄워 쌓는다(창 목록은 OpsWin98Shell이 가짐).
  // 안쪽 화면 부품은 같고 모양만 CSS로 바꾼다.
  if (isWin98Theme(theme)) {
    return (
      <OpsAccessBoundary user={user} onSignOut={onSignOut}>
        <OpsThemeContext.Provider value={theme}>
          <div className={styles.shell} data-ops-theme="win98" data-ops-color={theme}>
            <OpsWin98Shell
              tabs={TABS}
              theme={theme}
              onTheme={setTheme}
              accountName={accountName}
              signingOut={signingOut}
              onSignOut={onSignOut}
              renderTab={(value, open) =>
                ({
                  overview: <OpsWin98Overview onNavigate={open} />,
                  teams: <OpsTeamManagement />,
                  companies: <OpsCompanyManagement />,
                  ai: <OpsAiReports />,
                  storage: <OpsStorageReports />,
                  support: <OpsSupport />,
                })[value]
              }
            />
            {/* 테마는 어느 화면에서든 같은 곳(오른쪽 떠 있는 버튼)에서 고른다. Win98 보기(V) 메뉴는 그대로 둔다 */}
            {themeTool()}
          </div>
        </OpsThemeContext.Provider>
      </OpsAccessBoundary>
    );
  }

  return (
    <OpsAccessBoundary user={user} onSignOut={onSignOut}>
      <OpsThemeContext.Provider value={theme}>
        <div
          className={styles.shell}
          data-layout={activeLayout}
          data-ops-theme="editorial"
          data-ops-color={theme}
        >
          <aside
            className={styles.sidebar}
            data-scrolled={glassBar && scrolled ? '' : undefined}
            // B 간유리 메뉴: 마우스가 있는 가로 위치에 위쪽 빛 반사를 둔다(CSS 변수 --mx, --glare)
            onPointerMove={
              glassBar
                ? (event) => {
                    const box = event.currentTarget.getBoundingClientRect();
                    event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
                    event.currentTarget.style.setProperty('--glare', '1');
                  }
                : undefined
            }
            onPointerLeave={
              glassBar
                ? (event) => event.currentTarget.style.setProperty('--glare', '0')
                : undefined
            }
          >
            <a className={styles.brand} href="/" aria-label="해줘 서비스 운영 홈">
              <OpsCat size={44} />
              <span className={styles.brandText}>
                <strong>해줘</strong>
                <small>Service Ops</small>
              </span>
            </a>
            <div
              ref={tabsRef}
              className={styles.tabs}
              role="tablist"
              aria-label="서비스 운영 메뉴"
              aria-orientation={glassBar ? 'horizontal' : 'vertical'}
            >
              {glassBar && pill && tab !== 'theme' && (
                <span
                  className={styles.tabPill}
                  aria-hidden="true"
                  style={{
                    width: pill.w,
                    height: pill.h,
                    transform: `translate(${pill.x}px, ${pill.y}px)`,
                  }}
                />
              )}
              {menuTabs.map(([value, name], position) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  aria-controls={`ops-panel-${value}`}
                  className={`${value === 'theme' ? styles.themeTab : ''} ${tab === value ? styles.activeTab : ''}`}
                  onClick={() => setTab(value)}
                >
                  {/* '테마'는 업무가 아닌 설정이라 번호 대신 팔레트 아이콘 + 연한 글자(위에 가는 선) */}
                  {value === 'theme' ? (
                    <>
                      <svg
                        className={styles.themeTabIcon}
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        aria-hidden="true"
                      >
                        {TAB_ICONS.theme}
                      </svg>
                      {name}
                    </>
                  ) : (
                    <>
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
                    </>
                  )}
                </button>
              ))}
            </div>
            {!glassBar && sideFoot}
            {glassBar && (
              <div className={styles.barAccount}>
                {themeRound}
                {account}
              </div>
            )}
          </aside>
          {/* 시안 전환 도구: 오른쪽에 떠 있는 작은 아이콘 줄. 배치(A·B·D)는 보드가 아닐 때만 고른다 */}
          {themeTool()}

          <main className={styles.page}>
            {tab !== 'overview' && (
              <header className={styles.header}>
                <div className={styles.headerText}>
                  <h1>{label}</h1>
                  {/* 업무 메뉴의 안내 문장은 지웠다(12-17). '테마'만 설명을 보인다 */}
                  {tab === 'theme' && (
                    <p className={styles.lede}>
                      운영 화면의 모양을 고릅니다. 고른 테마와 배치는 이 브라우저에만 저장됩니다.
                    </p>
                  )}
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
              {tab === 'overview' && <OpsOverview onNavigate={setTab} withAside={layout !== 'd'} />}
              {tab === 'teams' && <OpsTeamManagement />}
              {tab === 'companies' && <OpsCompanyManagement />}
              {tab === 'ai' && <OpsAiReports />}
              {tab === 'storage' && <OpsStorageReports />}
              {tab === 'support' && <OpsSupport />}
              {tab === 'theme' && (
                <OpsThemePage
                  theme={theme}
                  onTheme={setTheme}
                  layout={layout}
                  onLayout={setLayout}
                />
              )}
            </div>
          </main>

          {activeLayout === 'd' && <OpsRail onNavigate={setTab} />}
        </div>
      </OpsThemeContext.Provider>
    </OpsAccessBoundary>
  );
}
