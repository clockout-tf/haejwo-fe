'use client';
import { useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { usePathname } from 'next/navigation';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { call, onSessionExpired, resetApi } from '@/shared/api/client';
import type { LoginStart, SyncState, User } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { autoRefreshable } from '@/shared/api/refresh';
import { isRecord } from '@/shared/api/schema';
import { reconcileLocalRecords } from '@/shared/browser/reconcile';
import { deviceId, purgeAccount } from '@/shared/browser/storage';
import { ThemeLogo, ThemeMascot } from '@/shared/theme/ThemeProvider';
import { ErrorState, Result } from '@/shared/ui';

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
export function SessionGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const query = useApi('getMe');
  const qc = useQueryClient();
  const [expired, setExpired] = useState(false);
  const action = useAction();
  const [scopes, setScopes] = useState<LoginStart['requested_scopes']>(['identity']);
  const [testRole, setTestRole] = useState('author');
  const prev = useRef<string | undefined>(undefined);
  const user = !expired && query.data?.status === 'active' ? query.data : null;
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
                      'author',
                      'reviewer',
                      'recipient',
                      'assignee',
                      'judge',
                      'admin',
                      'outsider',
                    ].map((role) => (
                      <option key={role} value={role}>
                        {role}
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
                        params: { email: testRole + '@example.test' },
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
        <footer className="login-footer">© 해줘 · 업무에 집중할 시간을 돌려드립니다.</footer>
      </main>
    );
  return (
    <Session.Provider value={user}>
      <Sync user={user} />
      <header className="app-header">
        <div className="header-inner">
          <a className="brand" href="/">
            <ThemeLogo />
            해줘
          </a>
          <nav aria-label="주 메뉴">
            <a href="/" aria-current={pathname === '/' ? 'page' : undefined}>
              메인
            </a>
            <a href="/mypage" aria-current={pathname === '/mypage' ? 'page' : undefined}>
              마이페이지
            </a>
            <a href="/guide" aria-current={pathname === '/guide' ? 'page' : undefined}>
              사용 가이드
            </a>
            {user.is_org_admin && (
              <a href="/admin" aria-current={pathname === '/admin' ? 'page' : undefined}>
                관리자
              </a>
            )}
            {user.is_service_admin && (
              <a href="/ops" aria-current={pathname === '/ops' ? 'page' : undefined}>
                서비스 운영
              </a>
            )}
          </nav>
          <div className="account-menu">
            <span className="account-name">
              <span className="account-avatar" aria-hidden="true">
                {user.display_name.slice(0, 1) || '해'}
              </span>
              <span>{user.display_name} 님</span>
            </span>
            <button
              type="submit"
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
        </div>
      </header>
      <Result error={action.error} notice="" />
      {children}
    </Session.Provider>
  );
}
function Sync({ user }: { user: User }) {
  const qc = useQueryClient();
  useEffect(() => {
    let alive = true;
    let syncing = false;
    let version = user.state_version;
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`haejwo-${user.id}`) : null;
    const refresh = (next: number, broadcast: boolean) => {
      if (!alive || next <= version) return;
      version = next;
      void qc.invalidateQueries({ predicate: autoRefreshable });
      if (broadcast) channel?.postMessage({ state_version: next });
    };
    async function sync() {
      if (!alive || syncing) return;
      syncing = true;
      try {
        const data: SyncState = await call('getSync', { expectedUserId: user.id });
        if (!alive) return;
        refresh(data.state_version, true);
        qc.setQueryData(['getSync', {}, {}], data);
        void qc.invalidateQueries({ predicate: autoRefreshable });
        await reconcileLocalRecords(user.id, () => alive);
      } catch {
        /* 조회 오류는 개별 화면에서 표시하고 로컬 자료는 보존한다. */
      } finally {
        syncing = false;
      }
    }
    const events = new EventSource('/api/v1/events');
    events.onopen = () => void sync();
    events.addEventListener('state_changed', (event) => {
      try {
        const data: unknown = JSON.parse(event.data);
        if (isRecord(data) && typeof data.state_version === 'number')
          refresh(data.state_version, true);
      } catch {
        /* 유효하지 않은 이벤트는 REST에서 복구 */
      }
    });
    if (channel)
      channel.onmessage = (event) => {
        const data: unknown = event.data;
        if (!isRecord(data)) return;
        if (data.account_withdrawn === true) {
          alive = false;
          resetApi();
          void qc.cancelQueries();
          qc.clear();
          events.close();
          void purgeAccount(user.id, false)
            .catch(() => {
              window.alert(
                '탈퇴는 확인됐지만 이 탭의 로컬 자료 정리를 완료하지 못했습니다. 브라우저의 사이트 저장소를 확인하세요.',
              );
            })
            .finally(() => window.location.assign('/'));
        } else if (typeof data.state_version === 'number') {
          refresh(data.state_version, false);
        }
      };
    const visible = () => {
      if (!document.hidden) void sync();
    };
    document.addEventListener('visibilitychange', visible);
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 30000);
    return () => {
      alive = false;
      events.close();
      channel?.close();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [user.id, user.state_version, qc]);
  return null;
}
