'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { OpsCat } from '@/features/service-ops/OpsBrand';
import { STORAGE_KEY as OPS_THEME_KEY } from '@/features/service-ops/OpsTheme';
import { OpsWin98Login } from '@/features/service-ops/OpsWin98';
import { ServiceOps } from '@/features/service-ops/ServiceOps';
import { ApiError, call, resetApi } from '@/shared/api/client';
import { useAction, useApi } from '@/shared/api/hooks';

const LOGIN_NOTICES = {
  denied: '이 계정에는 서비스 운영 권한이 없습니다. 승인된 계정으로 로그인하세요.',
  expired: '로그인 확인 시간이 지났습니다. 다시 로그인하세요.',
  unavailable: '인증을 완료하지 못했습니다. 잠시 기다린 뒤 다시 시도하세요.',
} as const;

export default function OperatorSessionGate() {
  const queryClient = useQueryClient();
  const session = useApi('getMe');
  const [loginNotice, setLoginNotice] = useState('');
  const login = useAction();
  const logout = useAction();
  const user = session.data ?? null;
  // 이 브라우저에서 시안 10(Win98)을 골라 뒀으면 로그인 화면도 Win98 창으로 보여 준다.
  const [win98, setWin98] = useState(false);
  useEffect(() => {
    try {
      setWin98(window.localStorage.getItem(OPS_THEME_KEY) === '10');
    } catch {
      // 저장소를 쓸 수 없으면 기본 로그인 화면을 쓴다.
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('login');
    if (!code || !Object.hasOwn(LOGIN_NOTICES, code)) return;
    setLoginNotice(LOGIN_NOTICES[code as keyof typeof LOGIN_NOTICES]);
    url.searchParams.delete('login');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  async function signIn() {
    await login.run(async () => {
      const redirect = await call('startOpsGoogleLogin');
      window.location.assign(redirect.authorization_url);
    });
  }

  async function signOut() {
    await logout.run(async () => {
      await call('logoutOps');
      await queryClient.cancelQueries();
      queryClient.clear();
      resetApi();
      window.location.assign('/');
    });
  }

  if (session.isPending && win98) return <OpsWin98Login checking />;

  if (session.isPending)
    return (
      <main className="operator-login" aria-live="polite">
        <div className="operator-brand">
          <OpsCat size={36} /> 해줘 <small>내부 운영</small>
        </div>
        <p role="status">안전하게 운영 계정을 확인하고 있어요.</p>
      </main>
    );

  if (session.error instanceof ApiError && session.error.status === 401 && win98)
    return (
      <OpsWin98Login
        busy={login.busy}
        notice={loginNotice}
        error={
          login.error
            ? login.error instanceof Error
              ? login.error.message
              : '로그인을 시작하지 못했습니다. 잠시 후 다시 시도하세요.'
            : undefined
        }
        onSignIn={() => void signIn()}
      />
    );

  if (session.error instanceof ApiError && session.error.status === 401)
    return (
      <main className="operator-login">
        <div className="operator-brand">
          <OpsCat size={36} /> 해줘 <small>내부 운영</small>
        </div>
        <section className="operator-login-card" aria-labelledby="operator-login-title">
          <p className="eyebrow ops-label">Service Operations</p>
          <h1 id="operator-login-title">운영자 로그인</h1>
          <p>승인된 서비스 운영 계정으로만 접속할 수 있습니다.</p>
          {loginNotice && (
            <p className="notice" role="status">
              {loginNotice}
            </p>
          )}
          <button type="button" disabled={login.busy} onClick={() => void signIn()}>
            {login.busy ? 'Google 계정 연결 중…' : 'Google로 운영자 로그인'}
          </button>
          {Boolean(login.error) && (
            <p className="error" role="alert">
              {login.error instanceof Error
                ? login.error.message
                : '로그인을 시작하지 못했습니다. 잠시 후 다시 시도하세요.'}
            </p>
          )}
        </section>
        <p className="operator-login-note">별도의 내부 운영 주소에서 독립 인증을 사용합니다.</p>
      </main>
    );

  if (session.error)
    return (
      <main className="operator-login">
        <div className="operator-brand">
          <OpsCat size={36} /> 해줘 <small>내부 운영</small>
        </div>
        <section className="operator-login-card" role="alert">
          <h1>운영 계정을 확인하지 못했습니다.</h1>
          <p>서버 상태를 확인한 뒤 다시 조회하세요.</p>
          <button type="button" onClick={() => void session.refetch()}>
            다시 조회
          </button>
        </section>
      </main>
    );

  if (!user?.is_service_admin)
    return (
      <main className="operator-login">
        <div className="operator-brand">
          <OpsCat size={36} /> 해줘 <small>내부 운영</small>
        </div>
        <section className="operator-login-card" role="alert">
          <p className="eyebrow">접근 권한 없음</p>
          <h1>서비스 운영 권한을 확인할 수 없습니다.</h1>
          <p>승인된 운영 계정인지 확인한 뒤 다시 로그인하세요.</p>
          <button type="button" disabled={logout.busy} onClick={() => void signOut()}>
            {logout.busy ? '로그아웃 중…' : '로그아웃 후 다시 로그인'}
          </button>
          {Boolean(logout.error) && (
            <p className="error" role="alert">
              로그아웃에 실패했습니다. 다시 시도하세요.
            </p>
          )}
        </section>
      </main>
    );

  return (
    <>
      <a className="operator-skip" href="#operator-main">
        본문으로 건너뛰기
      </a>
      {logout.error && (
        <p className="error operator-logout-error" role="alert">
          로그아웃에 실패했습니다. 다시 시도하세요.
        </p>
      )}
      <div id="operator-main" tabIndex={-1}>
        <ServiceOps user={user} signingOut={logout.busy} onSignOut={() => void signOut()} />
      </div>
    </>
  );
}
