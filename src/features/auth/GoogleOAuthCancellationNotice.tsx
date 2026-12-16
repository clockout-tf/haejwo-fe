'use client';
import { useEffect, useState } from 'react';
import { cleanGoogleOAuthCancellationUrl } from './google-oauth-cancellation';

export function GoogleOAuthCancellationNotice({ screen }: { screen: 'login' | 'mypage' }) {
  const [isCancelled, setIsCancelled] = useState(false);

  useEffect(() => {
    const cleanUrl = cleanGoogleOAuthCancellationUrl(window.location.href);
    if (!cleanUrl) return;
    setIsCancelled(true);
    window.history.replaceState(window.history.state, '', cleanUrl);
  }, []);

  const message =
    screen === 'login'
      ? 'Google 로그인이 취소되었습니다. 원하시면 Google 로그인 버튼으로 다시 시도할 수 있습니다.'
      : 'Google 추가 권한 동의가 취소되었습니다. 기존 계정과 연동 상태는 유지됩니다. 필요한 권한을 선택해 다시 연결할 수 있습니다.';

  return (
    <p className={isCancelled ? 'notice' : 'visually-hidden'} role="status" aria-live="polite">
      {isCancelled ? message : ''}
    </p>
  );
}
