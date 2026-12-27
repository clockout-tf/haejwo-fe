'use client';
import { useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import type { Driver } from 'driver.js';
import { usePathname, useRouter } from 'next/navigation';
import {
  type CSSProperties,
  createContext,
  type MouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { flushSync, preload } from 'react-dom';
import { workspaceView } from '@/features/auth/workspace-navigation';
import { adminScope } from '@/features/company-admin/admin-scope';
import { companyMemberOptions } from '@/features/company-admin/companyMemberOptions';
import { clearEvidenceDrafts } from '@/features/evidence/drafts';
import {
  DeskEffects,
  DesktopThemeIcon,
  Preferences,
  ThemeDial,
  ThemePageLink,
} from '@/features/personalization';
import { dictionaryOptions } from '@/features/team-admin/dictionaryOptions';
import { ApiError, call, onSessionExpired, prepareFirstPage, resetApi } from '@/shared/api/client';
import type { LoginStart, User } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { rememberScopes } from '@/shared/api/navigation-reads';
import { deviceId } from '@/shared/browser/storage';
import { useDesktop } from '@/shared/desktop/useDesktop';
import { isDesktopTheme, ThemeLogo, ThemeMascot, useTheme } from '@/shared/theme/ThemeProvider';
import { ErrorState, Result } from '@/shared/ui';
import { GuideBuddyArt, PawIcon } from '@/shared/ui/GuideBuddy';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { PixelIcon } from '@/shared/ui/PixelIcon';
import {
  DesktopHelpWindow,
  DesktopStack,
  DesktopTaskbar,
  DesktopWindowControls,
  STACK_STEP,
  type StackedWindow,
  useDesktopWindow,
} from './DesktopShell';
import { GoogleOAuthCancellationNotice } from './GoogleOAuthCancellationNotice';
import { requestGoogleLogin } from './google-login';

import { expireSession } from './session-expiration';
import { getWorkspaceNavigation, type WorkspaceDestination } from './workspace-navigation';
import { prefetchWorkspace } from './workspace-prefetch';

const localTestRoles = [
  { role: 'flow', label: 'Flow 실습 계정' },
  { role: 'author', label: '작성자' },
  { role: 'reviewer', label: '독립 검토자' },
  { role: 'recipient', label: '수신자' },
] as const;

const flowPracticeRoles = [
  { role: 'flow', label: '작성', href: '/' },
  { role: 'reviewer', label: '검토', href: '/review' },
  {
    role: 'recipient',
    label: '수신',
    href: '/?view=library',
  },
] as const;

type LocalTestRole = (typeof localTestRoles)[number]['role'];
type FlowPracticeRole = (typeof flowPracticeRoles)[number]['role'];
type FlowPracticeContextValue = {
  role: FlowPracticeRole;
  switchRole: (role: FlowPracticeRole) => Promise<void>;
  nickname: string | null;
  reviewerReady: boolean;
  recipientUserId: string | null;
};

const FlowPracticeContext = createContext<FlowPracticeContextValue | null>(null);
export const useFlowPracticeNavigation = () => useContext(FlowPracticeContext);

const flowPracticeNicknames: Record<FlowPracticeRole, string> = {
  flow: '작성자_실습',
  reviewer: '검토자_실습',
  recipient: '수신자_실습',
};
const FLOW_PRACTICE_REVIEWER_READY_KEY = 'haejwo.flow-practice-reviewer-ready';
const FLOW_PRACTICE_ACCOUNT_ID_KEY = 'haejwo.flow-practice-account-id';

prepareFirstPage();

const workspaceWorker = '/workspace-shell.js';
async function warmPageShells(): Promise<void> {
  if ('connection' in navigator && (navigator.connection as { saveData?: boolean })?.saveData)
    return;
  try {
    const workers = navigator.serviceWorker;
    const registration = await workers.getRegistration('/');
    if (registration?.active && new URL(registration.active.scriptURL).pathname !== workspaceWorker)
      return;
    if (!registration) await workers.register(workspaceWorker, { updateViaCache: 'none' });
    const ready = await workers.ready;
    if (ready.active && new URL(ready.active.scriptURL).pathname === workspaceWorker)
      ready.active.postMessage('warm-shells');
  } catch {
    // Network navigation remains available in private or restricted browsing.
  }
}

function NavigationIcon({ name }: { name: string }) {
  return (
    <svg
      className="app-nav-icon"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <use href={`/desk-assets/icons.svg#${name}`} />
    </svg>
  );
}

const Session = createContext<User | null>(null);
export const useSession = () => useContext(Session);
export function useDevice() {
  const user = useSession();
  const [id, setId] = useState('');
  const userId = user?.id;
  useEffect(() => {
    let alive = true;
    setId('');
    if (userId)
      void deviceId(userId)
        .then((value) => {
          if (alive) setId(value);
        })
        .catch(() => {
          if (alive) setId('');
        });
    return () => {
      alive = false;
    };
  }, [userId]);
  return id;
}
function loginReturnPath() {
  const requestId = new URLSearchParams(window.location.search).get('request_id');
  return requestId && /^[0-9a-f-]{36}$/i.test(requestId)
    ? `/?request_id=${encodeURIComponent(requestId)}`
    : '/';
}
export function SessionGate({
  children,
  signedOut,
}: {
  children: ReactNode;
  signedOut?: ReactNode;
}) {
  if (typeof window === 'undefined') {
    preload('/api/v1/me', { as: 'fetch', crossOrigin: 'use-credentials', fetchPriority: 'high' });
  }
  const router = useRouter();
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const [expired, setExpired] = useState(false);
  // 세션이 끝나면 계정 확인을 멈춘다. 캐시를 비운 뒤 다시 조회하면 401→종료 처리→재조회가 반복된다(#83).
  // 다시 로그인하는 경로(Google·가상 계정)는 모두 페이지를 새로 열어 이 상태를 초기화한다.
  const query = useApi('getMe', {}, !expired);
  const qc = useQueryClient();
  const action = useAction();
  const [scopes, setScopes] = useState<LoginStart['requested_scopes']>(['identity']);
  const [testRole, setTestRole] = useState<LocalTestRole>('flow');
  const prev = useRef<string | undefined>(undefined);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const navigationPanel = useRef<HTMLElement>(null);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const returnToToggle = useRef(false);
  useEffect(() => {
    if (!mobileNavigationOpen) return;
    returnToToggle.current = false;
    const links = navigationPanel.current?.querySelectorAll<HTMLElement>('.hz-nav a[href]') ?? [];
    // 묶음을 접어 둔 메뉴는 보이지 않으므로 건너뛴다.
    [...links].find((link) => link.getClientRects().length > 0)?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      returnToToggle.current = true;
      setMobileNavigationOpen(false);
    };
    // 넓은 화면에서는 메뉴가 늘 보이므로, 창을 넓히면 열림 상태를 푼다.
    const wide = window.matchMedia('(min-width: 901px)');
    const widen = () => wide.matches && setMobileNavigationOpen(false);
    document.addEventListener('keydown', close);
    wide.addEventListener('change', widen);
    return () => {
      document.removeEventListener('keydown', close);
      wide.removeEventListener('change', widen);
      if (returnToToggle.current) navigationToggle.current?.focus();
    };
  }, [mobileNavigationOpen]);
  function closeNavigation() {
    returnToToggle.current = true;
    setMobileNavigationOpen(false);
  }
  /** 열린 모바일 메뉴 안에서만 Tab이 돌게 한다. */
  function keepFocusInNavigation(event: ReactKeyboardEvent<HTMLElement>) {
    if (!mobileNavigationOpen || event.key !== 'Tab') return;
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)'),
    ].filter((item) => item.getClientRects().length > 0);
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? items.at(-1) : items[0])?.focus();
  }
  const [activeView, setActiveView] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [switchingPracticeRole, setSwitchingPracticeRole] = useState(false);
  const [practiceRoleError, setPracticeRoleError] = useState('');
  const [practiceTourReady, setPracticeTourReady] = useState(false);
  const practiceTour = useRef<Driver | null>(null);
  const [expandedNavigationGroups, setExpandedNavigationGroups] = useState<Record<string, boolean>>(
    {},
  );
  const user = !expired && query.data?.status === 'active' ? query.data : null;
  const { theme } = useTheme();
  /** 시안 10(Win98 바탕화면): 메뉴 아이콘과 창을 옮기고 지우고 크기를 바꾼다(넓은 화면에서만) */
  const desktop = useDesktop(user?.id ?? '', isDesktopTheme(theme));
  /** 청록 Win98만: 왼쪽 메뉴가 트리 창(C안)이고, 접으면 아이콘만 남는 간단한 메뉴가 된다(12/26 남보라와 맞바꿈) */
  const treeMenu = desktop.enabled && theme === 'win98';
  /** 남보라(win98v)만: 도움말 창 대신 바탕화면의 '가이드 보기' 아이콘 */
  const guideIcon = desktop.enabled && theme === 'win98v';
  // 트리 메뉴 창은 제목줄(「메뉴」)을 끌어 옮긴다. 크기는 바꾸지 않는다.
  const menuWindow = useDesktopWindow(
    { ...desktop, enabled: treeMenu },
    'menu',
    navigationPanel,
    '.hz-tree-bar',
    false,
  );
  /** Win98 청록: 메뉴로 열었던 화면들(오래된 것부터, 맨 끝이 지금 화면) */
  const [windowStack, setWindowStack] = useState<StackedWindow[]>([]);
  const themeIconRef = useRef<HTMLButtonElement>(null);
  const themeIconWindow = useDesktopWindow(
    { ...desktop, enabled: guideIcon },
    'theme',
    themeIconRef,
    '.hz-w98-theme-icon',
    false,
  );
  const guideIconRef = useRef<HTMLAnchorElement>(null);
  const guideIconWindow = useDesktopWindow(
    { ...desktop, enabled: guideIcon },
    'guide',
    guideIconRef,
    '.hz-guide-icon',
    false,
  );
  /** 끌어 옮긴 뒤 손을 뗀 것은 '가이드 보기'를 누른 것으로 보지 않는다 */
  const guidePressed = useRef<{ x: number; y: number } | null>(null);
  const mainWindowRef = useRef<HTMLDivElement>(null);
  const mainWindow = useDesktopWindow(
    desktop,
    'main',
    mainWindowRef,
    '.hz-top, .workspace-heading',
  );
  const dashboard = useApi('getDashboard', {}, Boolean(user));
  useEffect(() => {
    if (!user || !dashboard.data) return;
    const scope = adminScope(user.admin_org_ids ?? [], dashboard.data.company_contexts, null);
    rememberScopes(user.id, scope.independent[0], scope.companies[0]?.company.id);
  }, [user, dashboard.data]);
  useEffect(() => {
    if (!user?.id || process.env.HAEJWO_STATIC_EXPORT !== 'true' || !('serviceWorker' in navigator))
      return;
    const task = window.setTimeout(warmPageShells, 250);
    return () => window.clearTimeout(task);
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    const timer = window.setTimeout(() => {
      for (const path of ['/review', '/mypage?section=profile', '/', '/admin']) {
        if (path.split('?')[0] !== pathname) router.prefetch(path);
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [user?.id, router, pathname]);
  const activePracticeRole =
    process.env.NEXT_PUBLIC_LOCAL_TEST_LOGIN === 'true'
      ? flowPracticeRoles.find(({ role }) => user?.email === `${role}@example.test`)
      : undefined;
  const activePracticeRoleType = activePracticeRole?.role;
  const practiceUserId = user?.id || '';
  const practiceNickname = useApi('getMyNickname', {}, Boolean(activePracticeRole));
  const {
    data: practiceNicknameData,
    isError: practiceNicknameIsError,
    isPending: practiceNicknameIsPending,
    refetch: refetchPracticeNickname,
  } = practiceNickname;
  const [practiceNicknameError, setPracticeNicknameError] = useState('');
  const [practiceReviewerReady, setPracticeReviewerReady] = useState(false);
  const [practiceAccountIds, setPracticeAccountIds] = useState<
    Partial<Record<FlowPracticeRole, string>>
  >({});
  const nicknameSetupAttempt = useRef<string | null>(null);
  useEffect(() => {
    try {
      setPracticeReviewerReady(localStorage.getItem(FLOW_PRACTICE_REVIEWER_READY_KEY) === 'ready');
      setPracticeAccountIds({
        flow: localStorage.getItem(`${FLOW_PRACTICE_ACCOUNT_ID_KEY}:flow`) || undefined,
        reviewer: localStorage.getItem(`${FLOW_PRACTICE_ACCOUNT_ID_KEY}:reviewer`) || undefined,
        recipient: localStorage.getItem(`${FLOW_PRACTICE_ACCOUNT_ID_KEY}:recipient`) || undefined,
      });
    } catch {
      setPracticeReviewerReady(true);
    }
  }, []);
  useEffect(() => {
    if (!activePracticeRoleType || !practiceUserId) return;
    setPracticeAccountIds((current) => ({ ...current, [activePracticeRoleType]: practiceUserId }));
    try {
      localStorage.setItem(
        `${FLOW_PRACTICE_ACCOUNT_ID_KEY}:${activePracticeRoleType}`,
        practiceUserId,
      );
    } catch {
      // Role navigation remains available when browser storage is disabled.
    }
  }, [activePracticeRoleType, practiceUserId]);
  useEffect(() => {
    if (activePracticeRoleType !== 'reviewer' || !practiceNicknameData?.nickname) return;
    try {
      localStorage.setItem(FLOW_PRACTICE_REVIEWER_READY_KEY, 'ready');
    } catch {
      // The current reviewer account is ready even when browser persistence is unavailable.
    }
    setPracticeReviewerReady(true);
  }, [activePracticeRoleType, practiceNicknameData?.nickname]);
  useEffect(() => {
    const syncView = () => {
      const currentPathname = window.location.pathname.replace(/\/+$/, '') || '/';

      if (currentPathname !== pathname) return;

      const params = new URLSearchParams(window.location.search);
      setActiveView(
        pathname.startsWith('/admin')
          ? params.get('view') || ''
          : workspaceView(params, window.location.hash) || (params.has('panel') ? 'active' : ''),
      );
    };
    syncView();
    window.addEventListener('popstate', syncView);
    return () => window.removeEventListener('popstate', syncView);
  }, [pathname]);
  useEffect(() => onSessionExpired(() => expireSession(qc, () => setExpired(true))), [qc]);
  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await call('logout', { body: {} });
    } catch (error) {
      const status =
        error instanceof Error && 'status' in error && typeof error.status === 'number'
          ? error.status
          : undefined;
      if (status !== 401) {
        setLogoutError(error instanceof Error ? error.message : '로그아웃에 실패했습니다.');
        setLoggingOut(false);
        return;
      }
    }
    clearEvidenceDrafts();
    resetApi();
    await qc.cancelQueries();
    qc.clear();
    window.location.replace('/');
  }
  async function switchFlowPracticeRole(role: FlowPracticeRole) {
    const target = flowPracticeRoles.find((option) => option.role === role);
    if (!target || switchingPracticeRole) return;
    if (role === activePracticeRole?.role) {
      const destination = new URL(target.href, window.location.origin);
      if (
        window.location.pathname === destination.pathname &&
        window.location.search === destination.search
      )
        return;
      window.location.assign(target.href);
      return;
    }

    setSwitchingPracticeRole(true);
    setPracticeRoleError('');
    try {
      await axios.post('/test/session', null, {
        params: { email: `${role}@example.test` },
        headers: { 'X-Test-Key': 'local-test-only' },
      });
      resetApi();
      await qc.cancelQueries();
      qc.clear();
      window.location.replace(target.href);
    } catch {
      setPracticeRoleError('실습 화면을 전환하지 못했습니다. 다시 시도하시기 바랍니다.');
      setSwitchingPracticeRole(false);
    }
  }
  useEffect(() => {
    if (
      !activePracticeRoleType ||
      !practiceUserId ||
      practiceNicknameIsPending ||
      practiceNicknameIsError ||
      !practiceNicknameData ||
      practiceNicknameData.nickname !== null ||
      nicknameSetupAttempt.current === practiceUserId
    )
      return;

    nicknameSetupAttempt.current = practiceUserId;
    setPracticeNicknameError('');
    void call('updateMyNickname', {
      body: { nickname: flowPracticeNicknames[activePracticeRoleType] },
    })
      .then(() => refetchPracticeNickname())
      .catch(() => setPracticeNicknameError('실습 계정 닉네임을 준비하지 못했습니다.'));
  }, [
    activePracticeRoleType,
    practiceNicknameData,
    practiceNicknameIsError,
    practiceNicknameIsPending,
    practiceUserId,
    refetchPracticeNickname,
  ]);
  useEffect(() => {
    if (!activePracticeRoleType || !practiceUserId) {
      practiceTour.current = null;
      setPracticeTourReady(false);
      return;
    }

    let disposed = false;
    let tour: Driver | null = null;
    setPracticeTourReady(false);

    void import('driver.js').then(({ driver }) => {
      if (disposed) return;
      tour = driver({
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        allowClose: true,
        overlayOpacity: 0.58,
        popoverClass: 'haejwo-flow-practice-tour',
        showProgress: true,
        progressText: '{{current}} / {{total}}',
        nextBtnText: '다음',
        prevBtnText: '이전',
        doneBtnText: '실습 시작',
        closeBtnLabel: '안내 닫기',
        steps: [
          {
            element: '#flow-practice-roles',
            popover: {
              title: '역할만 전환하는 실습 계정입니다',
              description:
                '각 버튼은 같은 Flow 실습 계정의 작성·요청함 화면을 전환합니다. 실제 안내는 현재 화면의 버튼과 입력 항목을 따라가며 이어집니다.',
              side: 'bottom',
              align: 'start',
            },
          },
          {
            element: '#flow-practice-role-flow',
            popover: {
              title: '1. 작성',
              description:
                '보고서 본문과 전달 대상을 저장한 다음 검토 요청 준비에서 검토자를 지정하고 PDF를 만들어 요청합니다.',
              side: 'bottom',
              align: 'center',
            },
          },
          {
            element: '#flow-practice-role-reviewer',
            popover: {
              title: '2. 검토',
              description:
                '요청을 보낸 뒤에만 검토 대기함에 업무가 나타납니다. 보고서와 근거를 확인하고 승인하거나 반려합니다.',
              side: 'bottom',
              align: 'center',
            },
          },
          {
            element: '#flow-practice-role-recipient',
            popover: {
              title: '3. 수신·증빙',
              description:
                '승인·전달이 끝나면 받은 보고서에서 열람과 수신 확인을 기록하고, 별도 증빙 목록에서 후속 업무를 제출합니다.',
              side: 'bottom',
              align: 'center',
            },
          },
          {
            element: '#flow-practice-tour-replay',
            popover: {
              title: '언제든 다시 보기',
              description: '실습 경로가 기억나지 않으면 이 버튼으로 안내를 다시 시작합니다.',
              side: 'bottom',
              align: 'end',
            },
          },
        ],
      });
      practiceTour.current = tour;
      setPracticeTourReady(true);
    });

    return () => {
      disposed = true;
      if (tour?.isActive()) tour.destroy();
      if (practiceTour.current === tour) practiceTour.current = null;
    };
  }, [activePracticeRoleType, practiceUserId]);
  useEffect(() => {
    if (user && prev.current && user.id !== prev.current) {
      void qc.cancelQueries();
      qc.clear();
      resetApi();
      window.location.reload();
    }
    if (user) prev.current = user.id;
  }, [user, qc]);
  if (query.isPending && !expired)
    return (
      <main>
        <LoadingSkeleton variant="page" label="안전하게 연결하고 있어요." />
      </main>
    );
  if (!user && signedOut !== undefined) return <>{signedOut}</>;
  if (!user)
    return (
      <main className="login-page">
        <div className="login-card">
          <section className="login-illustration" aria-label="해줘 소개">
            <a className="brand" href="/">
              <ThemeLogo />
              해줘
            </a>
            <div className="login-copy">
              <p className="eyebrow">일은 가볍게, 보고는 꼼꼼하게.</p>
              <h1>
                보고서는
                <br />
                해줘가 준비합니다.
              </h1>
              <p>
                자료 수집부터 AI 초안, 독립 검토와 전달까지.
                <br />
                놓친 업무도 끝까지 확인할 수 있습니다.
              </p>
            </div>
            <ThemeMascot />
            <div className="login-flow">
              <span>자료 수집</span>
              <span aria-hidden="true">→</span>
              <span>생성·검수</span>
              <span aria-hidden="true">→</span>
              <span>승인·전달</span>
            </div>
          </section>
          <section className="login-form" aria-labelledby="login-title">
            <div className="login-form-top">
              <span className="eyebrow">업무 보고 자동화</span>
              <h2 id="login-title">해줘 시작하기</h2>
              <p className="muted">Google 계정으로 간편하게 시작합니다.</p>
            </div>
            {expired && (
              <p className="notice" role="status">
                세션이 종료되었습니다. 다시 로그인하시기 바랍니다.
              </p>
            )}
            <GoogleOAuthCancellationNotice screen="login" />
            <button
              type="submit"
              className="google-button"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  const result = await requestGoogleLogin(scopes, loginReturnPath());
                  window.location.assign(result.authorization_url);
                })
              }
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d={[
                    'M43.6 24.5c0-1.5-.1-3-.4-4.4H24v8.4h11a9.4 9.4 0 0 1-4.1 6.1',
                    'v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15.2Z',
                  ].join('')}
                />
                <path
                  fill="#34A853"
                  d={[
                    'M24 44c5.5 0 10.1-1.8 13.5-5l-6.6-5.1a12.3 12.3 0 0 1-18.3-6.4',
                    'H5.8v5.3A20 20 0 0 0 24 44Z',
                  ].join('')}
                />
                <path
                  fill="#FBBC05"
                  d="M12.6 27.5a12 12 0 0 1 0-7v-5.3H5.8a20 20 0 0 0 0 17.6l6.8-5.3Z"
                />
                <path
                  fill="#EA4335"
                  d={[
                    'M24 12c3 0 5.7 1 7.8 3l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.2',
                    'l6.8 5.3A12 12 0 0 1 24 12Z',
                  ].join('')}
                />
              </svg>
              {action.busy ? '연결 중…' : 'Google 로그인'}
            </button>
            <details className="login-permissions">
              <summary>추가 연결 권한 선택</summary>
              <p className="muted">
                필요한 기능만 선택합니다. 나중에 마이페이지에서도 연결할 수 있습니다.
              </p>
              {(
                [
                  ['drive_read', 'Drive 자료 읽기'],
                  ['drive_write', 'Drive 승인본 저장'],
                  ['gmail_send', 'Gmail 보고서 보내기'],
                ] as const
              ).map(([scope, label]) => (
                <label key={scope}>
                  <input
                    type="checkbox"
                    checked={scopes.includes(scope)}
                    onChange={(e) =>
                      setScopes((old) =>
                        e.target.checked ? [...old, scope] : old.filter((v) => v !== scope),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </details>
            {action.error instanceof ApiError &&
            action.error.info?.code === 'INTEGRATION_UNAVAILABLE' ? (
              <div className="error" role="alert">
                <ThemeMascot />
                <strong>지금은 Google에 연결할 수 없어요.</strong>
                <p>잠시 후 다시 로그인해 주세요. 문제가 계속되면 고객 문의를 이용해 주세요.</p>
              </div>
            ) : (
              <Result error={action.error} notice="" />
            )}
            {query.error &&
              !(
                query.error instanceof Error &&
                'status' in query.error &&
                query.error.status === 401
              ) && <ErrorState error={query.error} />}
            <p className="login-policy">
              계정과 자료는 동의한 범위에서만 이용합니다.
              <br />
              <a href="/privacy">개인정보처리방침</a>
            </p>
            {process.env.NEXT_PUBLIC_LOCAL_TEST_LOGIN === 'true' && (
              <details className="test-account">
                <summary>로컬 가상 계정 (외부 연동 없음)</summary>
                <label>
                  테스트 역할
                  <select
                    value={testRole}
                    onChange={(event) => {
                      const selected = localTestRoles.find(
                        ({ role }) => role === event.target.value,
                      );
                      if (selected) setTestRole(selected.role);
                    }}
                  >
                    {localTestRoles.map(({ role, label }) => (
                      <option key={role} value={role}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="secondary"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await axios.post('/test/session', null, {
                        params: { email: `${testRole}@example.test` },
                        headers: { 'X-Test-Key': 'local-test-only' },
                      });
                      resetApi();
                      qc.clear();
                      window.location.assign(loginReturnPath());
                    })
                  }
                >
                  가상 계정 로그인
                </button>
              </details>
            )}
          </section>
        </div>
        <footer className="login-footer">
          <span>© 해줘 · 업무에 집중할 시간을 돌려드립니다.</span>
          <nav aria-label="정책 문서">
            <a href="/privacy">개인정보처리방침</a>
            <a href="/terms">서비스 이용약관</a>
            <a href="/support">고객 문의</a>
          </nav>
        </footer>
      </main>
    );
  function selectView(view: string, event: MouseEvent<HTMLAnchorElement>) {
    const target = event.currentTarget.target;
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      (target !== '' && target !== '_self') ||
      event.currentTarget.hasAttribute('download')
    )
      return;
    const currentUrl = new URL(window.location.href);
    const targetUrl = new URL(event.currentTarget.href);
    if (currentUrl.pathname !== '/' || targetUrl.pathname !== '/') {
      event.preventDefault();
      setMobileNavigationOpen(false);
      if ((pathname === '/admin' || pathname === '/mypage') && targetUrl.pathname === pathname) {
        window.history.pushState({}, '', targetUrl);
        window.dispatchEvent(new PopStateEvent('popstate'));
        return;
      }
      // 다른 주소(/review, /mypage)에서 업무 화면으로 돌아올 때, 주소가 바뀌는 그 순간에도
      // '업무 데스크'로 잘못 보이지 않도록 고른 화면을 먼저 정해 둔다(Win98에 엉뚱한 창이 쌓이지 않게)
      if (targetUrl.pathname === '/') setActiveView(view);
      router.push(targetUrl.pathname + targetUrl.search + targetUrl.hash);
      return;
    }
    event.preventDefault();
    setActiveView(view);
    setMobileNavigationOpen(false);
    window.history.pushState({}, '', targetUrl);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  const { companyMode, independent, companies } = adminScope(
    user.admin_org_ids ?? [],
    dashboard.data?.company_contexts,
    activeView,
  );

  function destinationIsCurrent(id: WorkspaceDestination) {
    if (id === 'evidence' || id === 'library') return pathname === '/' && activeView === id;
    if (id === 'desk') return pathname === '/' && !activeView;
    if (id === 'active' || id === 'checklist' || id === 'history' || id === 'absences')
      return pathname === '/' && activeView === id;
    if (id === 'review') return pathname.startsWith('/review');
    if (id === 'admin') return pathname.startsWith('/admin') && !companyMode;
    if (id === 'companyAdmin') return pathname.startsWith('/admin') && companyMode;
    if (id === 'mypage') return pathname === '/mypage';
    return false;
  }
  const navigationEntries = getWorkspaceNavigation(
    independent.length > 0,
    !!dashboard.data?.active_run || activeView === 'active',
    companies.length > 0,
  );
  function preloadWorkspace(id: WorkspaceDestination) {
    if (destinationIsCurrent(id) || !user) return;
    if (id === 'admin' && independent[0]) void qc.prefetchQuery(dictionaryOptions(independent[0]));
    if (id === 'companyAdmin' && companies[0])
      void qc.prefetchInfiniteQuery(companyMemberOptions(companies[0].company.id));
    prefetchWorkspace(qc, id);
  }
  const pendingReviews = dashboard.data?.review_pending.length ?? 0;
  const workRunning = !!dashboard.data?.active_run;
  function navigationBadge(id: WorkspaceDestination) {
    return id === 'review' ? pendingReviews : 0;
  }
  function renderNavigationLink(
    item: { id: WorkspaceDestination; label: string; icon: string; href: string },
    groupTitle?: string,
    admin = false,
  ) {
    const label = item.label;
    const view =
      item.id === 'evidence' ||
      item.id === 'active' ||
      item.id === 'checklist' ||
      item.id === 'history' ||
      item.id === 'library' ||
      item.id === 'absences'
        ? item.id
        : item.id === 'desk'
          ? ''
          : null;
    const badge = navigationBadge(item.id);

    const link = (
      <a
        key={item.id}
        href={item.href}
        className={admin ? 'hz-link hz-link-admin' : 'hz-link'}
        title={treeMenu && desktop.layout.side === 'mini' ? label : undefined}
        onMouseEnter={() => {
          if (pathname !== new URL(item.href, window.location.href).pathname)
            router.prefetch(item.href);
          preloadWorkspace(item.id);
        }}
        onFocus={() => preloadWorkspace(item.id)}
        aria-current={destinationIsCurrent(item.id) ? 'page' : undefined}
        onClick={(event) => {
          // 바탕화면 테마: 메뉴를 누를 때마다 본문 창을 (다시) 띄운다
          if (desktop.enabled) mainWindow.show();
          if (groupTitle) {
            setExpandedNavigationGroups((current) => ({ ...current, [groupTitle]: true }));
          }
          selectView(view ?? '', event);
        }}
      >
        {isDesktopTheme(theme) ? <PixelIcon name={item.id} /> : <NavigationIcon name={item.icon} />}
        <span className="hz-link-label">{label}</span>
        {admin && <span className="hz-permission">권한</span>}
        {item.id === 'active' && workRunning && (
          <span className="hz-live">
            <span className="visually-hidden">진행 중</span>
          </span>
        )}
        {badge > 0 && (
          <span className="hz-count">
            {badge}
            <span className="visually-hidden">건</span>
          </span>
        )}
      </a>
    );
    return link;
  }
  /** 새 업무: 업무 데스크의 '새 업무' 칸으로 가서 그 칸에 초점을 둔다 */
  function startNewWork() {
    // 메뉴가 열린 동안 본문은 비활성이라, 먼저 닫힌 상태를 반영해야 초점을 옮길 수 있다.
    // 바탕화면 테마에서 본문 창을 닫거나 접어 두었으면 메뉴처럼 먼저 다시 띄운다(숨은 칸은 스크롤·초점이 안 된다).
    flushSync(() => {
      setMobileNavigationOpen(false);
      if (desktop.enabled) mainWindow.show();
    });
    const target = document.getElementById('new-work');
    if (pathname === '/' && !activeView && target) {
      target.scrollIntoView({ block: 'start' });
      target.focus({ preventScroll: true });
      return;
    }
    if (pathname === '/') {
      // 같은 화면(/) 안의 이동은 popstate로만 보기가 바뀐다. 초점은 새 업무 칸이 그려질 때 옮긴다.
      setActiveView('');
      window.history.pushState({}, '', '/#new-work');
      window.dispatchEvent(new PopStateEvent('popstate'));
      return;
    }
    router.push('/#new-work');
  }
  const groupEntries = navigationEntries.filter((entry) => entry.kind === 'group');
  /** 바탕화면 테마의 본문 창 이름(작업표시줄·창 단추 이름): 지금 열린 메뉴 이름 */
  const currentLink = navigationEntries
    .flatMap((entry) => (entry.kind === 'group' ? entry.links : [entry.link]))
    .find((item) => destinationIsCurrent(item.id));
  /** 위쪽 달력 단추로 연 화면은 메뉴에 없으므로 창 제목·작업표시줄 이름을 '캘린더'로 따로 정한다 */
  const calendarOpen = pathname === '/' && activeView === 'calendar';
  const currentTitle = currentLink?.label ?? (calendarOpen ? '캘린더' : '해줘');
  const currentHref = currentLink?.href ?? (calendarOpen ? '/?view=calendar' : undefined);
  /** 뒤에 쌓인 창(지금 화면 빼고 최근 4개): 청록·남보라 두 바탕화면 테마 모두 메뉴를 누를 때마다 쌓인다 */
  const stackedWindows = desktop.enabled
    ? windowStack.filter((item) => item.title !== currentTitle).slice(-4)
    : [];
  /** 쌓인 창을 누르면 왼쪽 메뉴의 같은 항목을 누른 것과 똑같이 그 화면을 연다 */
  const openStacked = (item: StackedWindow) => {
    // 메뉴에 없는 캘린더는 위쪽 달력 단추를 누른 것과 똑같이 연다
    const link = Array.from(
      document.querySelectorAll<HTMLAnchorElement>('.hz-nav a.hz-link, .hz-tools a.hz-cal-icon'),
    ).find((element) => element.getAttribute('href') === item.href);
    if (link) link.click();
    else router.push(item.href);
  };
  /** 맨 앞 창의 ×: 그 창만 닫고 바로 뒤에 쌓인 창을 앞으로 가져온다(뒤 창이 없으면 창을 닫는다) */
  const closeCurrentWindow = () => {
    const previous = stackedWindows.at(-1);
    // 닫은 창은 목록에서 빼서, 다른 메뉴를 열어도 뒤 창으로 되살아나지 않게 한다
    setWindowStack((list) => list.filter((entry) => entry.title !== currentTitle));
    if (!previous) {
      mainWindow.close();
      return;
    }
    openStacked(previous);
  };
  const closeStackedWindow = (item: StackedWindow) =>
    setWindowStack((list) => list.filter((entry) => entry.title !== item.title));
  const adminEntries = navigationEntries.filter((entry) => entry.kind === 'link');
  return (
    <Session.Provider value={user}>
      <FlowPracticeContext.Provider
        value={
          activePracticeRole
            ? {
                role: activePracticeRole.role,
                switchRole: switchFlowPracticeRole,
                nickname: practiceNickname.data?.nickname || null,
                reviewerReady: practiceReviewerReady,
                recipientUserId: practiceAccountIds.recipient || null,
              }
            : null
        }
      >
        <DeskEffects userId={user.id} />
        <a className="hz-skip" href="#main-content">
          본문으로 건너뛰기
        </a>
        {activePracticeRole && (
          <nav className="flow-practice-launcher" aria-label="Flow 실습 역할">
            <fieldset className="flow-practice-roles" id="flow-practice-roles">
              <legend className="visually-hidden">실습할 역할</legend>
              {flowPracticeRoles.map(({ role, label }, index) => (
                <button
                  key={role}
                  id={`flow-practice-role-${role}`}
                  type="button"
                  className="flow-practice-role"
                  aria-pressed={activePracticeRole.role === role}
                  aria-busy={switchingPracticeRole}
                  disabled={switchingPracticeRole}
                  onClick={() => void switchFlowPracticeRole(role)}
                >
                  <span className="flow-practice-number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="flow-practice-role-copy">
                    <strong>
                      {label}
                      {activePracticeRole.role === role && (
                        <span className="flow-practice-current">현재 역할</span>
                      )}
                    </strong>
                  </span>
                </button>
              ))}
            </fieldset>
            <div className="flow-practice-tools">
              <button
                id="flow-practice-tour-replay"
                type="button"
                className="secondary"
                disabled={!practiceTourReady || switchingPracticeRole}
                onClick={() => practiceTour.current?.drive()}
              >
                역할 전환 안내
              </button>
              {(switchingPracticeRole || practiceRoleError) && (
                <span
                  className="flow-practice-feedback"
                  role={practiceRoleError ? 'alert' : 'status'}
                >
                  {practiceRoleError || '선택한 실습 화면을 여는 중…'}
                </span>
              )}
              {practiceNicknameError && (
                <span className="flow-practice-feedback" role="alert">
                  {practiceNicknameError}
                </span>
              )}
            </div>
          </nav>
        )}
        <div className="hz-app" data-nav-open={mobileNavigationOpen || undefined}>
          <aside
            id="app-navigation"
            className="hz-side"
            aria-label="사이드 메뉴"
            ref={navigationPanel}
            onKeyDown={keepFocusInNavigation}
            data-mini={treeMenu && desktop.layout.side === 'mini' ? '' : undefined}
            style={
              menuWindow.style
                ? { left: menuWindow.style.left, top: menuWindow.style.top, bottom: 'auto' }
                : undefined
            }
          >
            {mobileNavigationOpen && (
              <button
                type="button"
                className="hz-icon hz-menu-close"
                aria-label="메뉴 닫기"
                onClick={closeNavigation}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
            <a className="hz-logo" href="/" onClick={(event) => selectView('', event)}>
              <ThemeLogo />
              해줘
            </a>
            {treeMenu && (
              <div className="hz-tree-bar">
                <span className="hz-tree-fold-title">메뉴</span>
                <button
                  type="button"
                  className="hz-tree-fold"
                  aria-expanded={desktop.layout.side !== 'mini'}
                  aria-controls="hz-main-nav"
                  title={desktop.layout.side === 'mini' ? '메뉴 펴기' : '메뉴 접기'}
                  onClick={() => desktop.setSide(desktop.layout.side === 'mini' ? 'full' : 'mini')}
                >
                  <span aria-hidden="true">{desktop.layout.side === 'mini' ? '»' : '«'}</span>
                  <span className="visually-hidden">
                    {desktop.layout.side === 'mini' ? '메뉴 펴기' : '메뉴 접기'}
                  </span>
                </button>
              </div>
            )}
            <nav className="hz-nav" id="hz-main-nav" aria-label="주 메뉴">
              {groupEntries.map((entry, index) => {
                if (entry.kind !== 'group') return null;
                const expanded = expandedNavigationGroups[entry.title] ?? true;
                const listId = `hz-nav-group-${index + 1}`;
                const hidden = entry.links.reduce((sum, item) => sum + navigationBadge(item.id), 0);
                return (
                  <div className={`hz-group hz-group-${index + 1}`} key={entry.title}>
                    <button
                      type="button"
                      className="hz-group-toggle"
                      aria-expanded={expanded}
                      aria-controls={listId}
                      onClick={() =>
                        setExpandedNavigationGroups((current) => ({
                          ...current,
                          [entry.title]: !expanded,
                        }))
                      }
                    >
                      <span className="hz-chip">{entry.title}</span>
                      {!expanded && hidden > 0 && (
                        <span className="hz-count">
                          {hidden}
                          <span className="visually-hidden">건</span>
                        </span>
                      )}
                      <i aria-hidden="true" />
                      <svg
                        className="hz-chevron"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                    <div className="hz-group-list" id={listId} hidden={!expanded}>
                      {entry.links.map((item) => renderNavigationLink(item, entry.title))}
                    </div>
                  </div>
                );
              })}
              {adminEntries.length > 0 && (
                <div className="hz-admin">
                  {adminEntries.map(
                    (entry) =>
                      entry.kind === 'link' && renderNavigationLink(entry.link, undefined, true),
                  )}
                </div>
              )}
              {treeMenu && (
                <div className="hz-group hz-group-theme">
                  <DesktopThemeIcon
                    userId={user.id}
                    variant="menu"
                    compact={desktop.layout.side === 'mini'}
                  />
                </div>
              )}
            </nav>
            {desktop.enabled ? (
              guideIcon ? (
                <a
                  ref={guideIconRef}
                  className="hz-guide-icon hz-win-drag"
                  href="/guide"
                  title="누르면 가이드를 보여줘요. 끌어서 옮길 수 있어요"
                  style={
                    guideIconWindow.style
                      ? {
                          left: guideIconWindow.style.left,
                          top: guideIconWindow.style.top,
                          bottom: 'auto',
                        }
                      : undefined
                  }
                  onPointerDown={(event) => {
                    guidePressed.current = { x: event.clientX, y: event.clientY };
                  }}
                  onClick={(event) => {
                    const start = guidePressed.current;
                    guidePressed.current = null;
                    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4)
                      event.preventDefault();
                  }}
                >
                  <span className="hz-wander">
                    <GuideBuddyArt size={58} />
                    <span className="hz-guide-icon-label">
                      <PawIcon />
                      가이드 보기
                    </span>
                  </span>
                </a>
              ) : (
                <DesktopHelpWindow desktop={desktop} />
              )
            ) : (
              <a className="hz-buddy" href="/guide">
                <GuideBuddyArt />
                <strong>처음이라면 가이드부터!</strong>
                <small>업무 데스크를 차례로 둘러봐요</small>
                <span className="hz-guide-go">
                  <PawIcon />
                  가이드 보기
                </span>
              </a>
            )}
            <button type="button" className="hz-new-work" onClick={startNewWork}>
              <span className="hz-new-work-star" aria-hidden="true">
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2.5l2.4 6.1 6.1 2.4-6.1 2.4-2.4 6.1-2.4-6.1L3.5 11l6.1-2.4z" />
                </svg>
              </span>
              <span className="hz-new-work-plus" aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              <span className="hz-new-work-text">
                <b>새 업무</b>
                <small>녹음·자료로 시작</small>
              </span>
            </button>
            <div className="hz-me">
              <b>{user.display_name}</b>
              <Preferences userId={user.id} />
              <button
                type="button"
                className="hz-round hz-logout"
                data-tip="로그아웃"
                disabled={loggingOut}
                aria-busy={loggingOut}
                onClick={() => void handleLogout()}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
                <span>{loggingOut ? '로그아웃 중…' : '로그아웃'}</span>
              </button>
            </div>
            {logoutError && (
              <p className="hz-logout-error" role="alert">
                {logoutError}
              </p>
            )}
          </aside>
          <button
            type="button"
            className="hz-scrim"
            tabIndex={-1}
            aria-hidden="true"
            onClick={closeNavigation}
          />
          <div
            className="hz-main"
            inert={mobileNavigationOpen}
            ref={mainWindowRef}
            data-win-mode={desktop.enabled ? mainWindow.mode : undefined}
            style={
              mainWindow.style ??
              (stackedWindows.length > 0
                ? ({ '--w98-stack': `${stackedWindows.length * STACK_STEP}px` } as CSSProperties)
                : undefined)
            }
          >
            {desktop.enabled && (
              <DesktopWindowControls
                title={currentTitle}
                handles={{ ...mainWindow, close: closeCurrentWindow }}
              />
            )}
            <header className="hz-top">
              <button
                type="button"
                className="hz-icon hz-menu-toggle"
                ref={navigationToggle}
                aria-expanded={mobileNavigationOpen}
                aria-controls="app-navigation"
                aria-label="메뉴 열기"
                onClick={() => setMobileNavigationOpen(true)}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
              <div className="hz-tools">
                <a
                  className="hz-icon hz-cal-icon"
                  href="/?view=calendar"
                  data-tip="달력"
                  onClick={(event) => selectView('calendar', event)}
                >
                  <span className="visually-hidden">달력 열기</span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path d="M16 3v4M8 3v4M3 10h18" />
                  </svg>
                </a>
                <a className="hz-icon" href="/guide" data-tip="가이드">
                  <span className="visually-hidden">가이드</span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" />
                    <path d="M12 17h.01" />
                  </svg>
                </a>
                <a
                  className="hz-icon"
                  href="/?view=confirmations"
                  aria-label="알림함"
                  data-tip="알림함"
                  aria-current={
                    pathname === '/' && activeView === 'confirmations' ? 'page' : undefined
                  }
                  onClick={(event) => selectView('confirmations', event)}
                >
                  <NavigationIcon name="Bell" />
                </a>
                <ThemePageLink current={pathname === '/theme'} />
              </div>
            </header>
            <div className="hz-content" id="main-content" tabIndex={-1}>
              {children}
            </div>
          </div>
        </div>
        {desktop.enabled && (
          <DesktopStack
            current={currentHref ? { title: currentTitle, href: currentHref } : null}
            setStack={setWindowStack}
            windows={stackedWindows}
            mainRef={mainWindowRef}
            main={mainWindow}
            onOpen={openStacked}
            onClose={closeStackedWindow}
          />
        )}
        {desktop.enabled && (
          <DesktopTaskbar
            desktop={desktop}
            mainTitle={currentTitle}
            main={mainWindow}
            showHelp={!guideIcon}
            stacked={stackedWindows}
            onOpenStacked={openStacked}
            onCloseStacked={closeStackedWindow}
            onCloseMain={closeCurrentWindow}
          />
        )}
        {guideIcon && (
          <DesktopThemeIcon
            userId={user.id}
            iconRef={themeIconRef}
            iconStyle={
              themeIconWindow.style
                ? {
                    left: themeIconWindow.style.left,
                    top: themeIconWindow.style.top,
                    bottom: 'auto',
                  }
                : undefined
            }
          />
        )}
        {!mobileNavigationOpen && <ThemeDial userId={user.id} />}
        <Result error={action.error} notice="" />
      </FlowPracticeContext.Provider>
    </Session.Provider>
  );
}
