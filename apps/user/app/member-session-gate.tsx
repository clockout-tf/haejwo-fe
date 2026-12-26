'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { SessionGate, useSession } from '@/features/auth';
import { NotificationCard } from '@/features/reminder';

function MemberNotifications({ children }: { children: ReactNode }) {
  const user = useSession();
  const router = useRouter();

  return (
    <>
      {user && (
        <div className="member-notification-runtime">
          <NotificationCard
            showControls={false}
            showReviewNotices
            onOpen={(request) => router.push(`/?request_id=${encodeURIComponent(request.id)}`)}
          />
        </div>
      )}
      {children}
    </>
  );
}

export function MemberSessionGate({
  children,
  signedOut,
}: {
  children: ReactNode;
  signedOut?: ReactNode;
}) {
  return (
    <SessionGate signedOut={signedOut}>
      <MemberNotifications>{children}</MemberNotifications>
    </SessionGate>
  );
}

/** 화면 틀을 함께 쓰는 회원 화면들 */
const sharedShellPaths = new Set(['/', '/review', '/mypage', '/theme', '/guide', '/admin']);

/**
 * 업무·요청함·개인 메뉴 사이를 오가도 화면 틀(메뉴·창·작업표시줄)이 새로 그려지지 않도록
 * 회원 화면들에 SessionGate를 한 번만 두른다. 화면마다 따로 두르면 주소가 바뀔 때 틀 전체가
 * 지워졌다 다시 그려져 깜박이고, Win98에 쌓인 창도 사라진다.
 * 업무 데스크(/)는 자체 알림을 쓰므로 공통 알림 카드는 다른 화면에서만 띄운다.
 */
export function MemberShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  if (!sharedShellPaths.has(pathname)) return children;
  return (
    <SessionGate>
      {pathname === '/' ? children : <MemberNotifications>{children}</MemberNotifications>}
    </SessionGate>
  );
}
