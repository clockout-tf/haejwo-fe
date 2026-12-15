'use client';
import { useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { usePathname } from 'next/navigation';
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { DeskEffects, ThemePicker } from '@/features/personalization';
import { call, onSessionExpired, resetApi } from '@/shared/api/client';
import type { LoginStart, User } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { deviceId } from '@/shared/browser/storage';
import { ThemeLogo, ThemeMascot } from '@/shared/theme/ThemeProvider';
import { ErrorState, Result } from '@/shared/ui';
import { Sync } from './Sync';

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
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const [expired, setExpired] = useState(false);
  // 세션이 끝나면 계정 확인을 멈춘다. 캐시를 비운 뒤 다시 조회하면 401→종료 처리→재조회가 반복된다(#83).
  // 다시 로그인하는 경로(Google·가상 계정)는 모두 페이지를 새로 열어 이 상태를 초기화한다.
  const query = useApi('getMe', {}, !expired);
  const qc = useQueryClient();
  const action = useAction();
  const [scopes, setScopes] = useState<LoginStart['requested_scopes']>(['identity']);
  const [testRole, setTestRole] = useState('flow');
  const prev = useRef<string | undefined>(undefined);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [activeView, setActiveView] = useState('');
  const user = !expired && query.data?.status === 'active' ? query.data : null;
  useEffect(() => {
    const syncView = () => {
      const currentPathname = window.location.pathname.replace(/\/+$/, '') || '/';

      if (currentPathname !== pathname) return;

      setActiveView(new URLSearchParams(window.location.search).get('view') || '');
    };
    syncView();
    window.addEventListener('popstate', syncView);
    return () => window.removeEventListener('popstate', syncView);
  }, [pathname]);
  useEffect(
    () =>
      onSessionExpired(() => {
        setExpired(true);
        void qc.cancelQueries();
        qc.clear();
      }),
    [qc],
  );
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
      <main className="session-loading" aria-live="polite">
        <ThemeLogo />
        <p>안전하게 연결하고 있어요.</p>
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
                해줘가 준비할게요.
              </h1>
              <p>
                자료 수집부터 AI 초안, 독립 검토와 전달까지.
                <br />
                놓친 업무도 끝까지 확인할 수 있어요.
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
              <p className="muted">Google 계정으로 간편하게 시작하세요.</p>
            </div>
            {expired && (
              <p className="notice" role="status">
                세션이 종료되었습니다. 다시 로그인해주세요.
              </p>
            )}
            <button
              type="submit"
              className="google-button"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  // 만료 세션의 계정 고정이 OAuth 시작 요청에 전달되지 않게 한다.
                  resetApi({ clearSessionUserId: true });
                  const result = await call('startGoogleLogin', {
                    body: { requested_scopes: scopes, return_to: loginReturnPath() },
                  });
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
                필요한 기능만 선택하세요. 나중에 마이페이지에서도 연결할 수 있습니다.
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
            <Result error={action.error} notice="" />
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
                  <select value={testRole} onChange={(e) => setTestRole(e.target.value)}>
                    {[
                      { role: 'flow', label: 'Flow 실습 작성자' },
                      { role: 'author', label: '작성자' },
                      { role: 'reviewer', label: '독립 검토자' },
                      { role: 'recipient', label: '수신자' },
                    ].map(({ role, label }) => (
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
    if (currentUrl.pathname !== '/' || targetUrl.pathname !== '/') return;
    event.preventDefault();
    setActiveView(view);
    setMobileNavigationOpen(false);
    const preservesActiveRun = currentUrl.searchParams.get('panel') === 'run';
    if (preservesActiveRun) {
      for (const key of ['panel', 'id', 'modes']) {
        const value = currentUrl.searchParams.get(key);
        if (value) targetUrl.searchParams.set(key, value);
      }
    } else {
      targetUrl.searchParams.delete('panel');
      targetUrl.searchParams.delete('id');
      targetUrl.searchParams.delete('modes');
    }
    window.history.pushState({}, '', targetUrl);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  return (
    <Session.Provider value={user}>
      <Sync key={user.id} user={user} />
      <DeskEffects userId={user.id} />
      <header className="app-header">
        <div className="header-inner">
          <a className="brand" href="/">
            <ThemeLogo />
            해줘
          </a>
          <p className="header-breadcrumb">
            <span>워크스페이스</span>
            <span aria-hidden="true">›</span>
            <strong>
              {pathname.startsWith('/admin')
                ? '팀 관리자'
                : pathname.startsWith('/mypage')
                  ? '마이페이지'
                  : pathname.startsWith('/review')
                    ? '검토 대기함'
                    : activeView === 'calendar'
                      ? '내 일정 달력'
                      : activeView === 'checklist'
                        ? '내 체크리스트'
                        : activeView === 'history'
                          ? '업무 이력'
                          : activeView === 'library'
                            ? '받은 보고서·증빙'
                            : '업무 데스크'}
            </strong>
          </p>
          <div className="header-actions">
            <ThemePicker userId={user.id} />
            <a className="header-guide-link" href="/?guide=1">
              가이드
            </a>
          </div>
          <div className="account-menu">
            <button
              type="button"
              className="mobile-navigation-toggle"
              aria-expanded={mobileNavigationOpen}
              aria-controls="app-navigation"
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              {mobileNavigationOpen ? '메뉴 닫기' : '메뉴'}
            </button>
          </div>
        </div>
      </header>
      <div className="authenticated-layout">
        <aside
          id="app-navigation"
          className={`app-sidebar${mobileNavigationOpen ? ' is-open' : ''}`}
        >
          <div className="workspace-label">
            <span aria-hidden="true">●</span> 워크스페이스
          </div>
          <nav className="workspace-navigation" aria-label="업무 메뉴">
            <section className="app-nav-group" aria-labelledby="nav-work-title">
              <h2 id="nav-work-title">업무</h2>
              <a
                href="/"
                aria-current={pathname === '/' && !activeView ? 'page' : undefined}
                onClick={(event) => selectView('', event)}
              >
                <NavigationIcon name="PanelsTopLeft" /> 업무 데스크
              </a>
              <a
                href="/?view=checklist"
                aria-current={pathname === '/' && activeView === 'checklist' ? 'page' : undefined}
                onClick={(event) => selectView('checklist', event)}
              >
                <NavigationIcon name="ListChecks" /> 내 체크리스트
              </a>
              <a
                href="/review"
                aria-current={pathname.startsWith('/review') ? 'page' : undefined}
                onClick={() => setMobileNavigationOpen(false)}
              >
                <NavigationIcon name="ClipboardCheck" /> 검토 대기함
              </a>
              <a
                href="/?view=history"
                aria-current={pathname === '/' && activeView === 'history' ? 'page' : undefined}
                onClick={(event) => selectView('history', event)}
              >
                <NavigationIcon name="History" /> 업무 이력
              </a>
            </section>
            <section className="app-nav-group" aria-labelledby="nav-data-title">
              <h2 id="nav-data-title">자료</h2>
              <a
                href="/?view=library"
                aria-current={pathname === '/' && activeView === 'library' ? 'page' : undefined}
                onClick={(event) => selectView('library', event)}
              >
                <NavigationIcon name="MailOpen" /> 받은 보고서·증빙
              </a>
              <a href="/mypage?section=sources" onClick={() => setMobileNavigationOpen(false)}>
                <NavigationIcon name="FolderInput" /> 자료 입력
              </a>
            </section>
            <section className="app-nav-group" aria-labelledby="nav-settings-title">
              <h2 id="nav-settings-title">설정</h2>
              <a href="/mypage?section=report" onClick={() => setMobileNavigationOpen(false)}>
                <NavigationIcon name="CalendarClock" /> 정기 보고 설정
              </a>
              <a
                href="/mypage?section=report&focus=templates"
                onClick={() => setMobileNavigationOpen(false)}
              >
                <NavigationIcon name="NotebookPen" /> 보고서 양식
              </a>
            </section>
            {user.is_org_admin && (
              <section className="app-nav-group" aria-labelledby="nav-admin-title">
                <h2 id="nav-admin-title">관리</h2>
                <a
                  href="/admin"
                  aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
                  onClick={() => setMobileNavigationOpen(false)}
                >
                  <NavigationIcon name="UserRound" /> 팀 관리자
                </a>
              </section>
            )}
          </nav>
          <div className="sidebar-account">
            <a href="/mypage" onClick={() => setMobileNavigationOpen(false)}>
              <span className="account-avatar" aria-hidden="true">
                {user.display_name.slice(0, 1) || '해'}
              </span>
              <span>
                <strong>{user.display_name} 님</strong>
                <small>마이페이지</small>
              </span>
            </a>
            <button
              type="button"
              className="quiet"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await call('logout', { body: {} });
                  resetApi();
                  await qc.cancelQueries();
                  qc.clear();
                  window.location.assign('/');
                })
              }
            >
              로그아웃
            </button>
          </div>
        </aside>
        <div className="authenticated-content">{children}</div>
      </div>
      <Result error={action.error} notice="" />
    </Session.Provider>
  );
}
