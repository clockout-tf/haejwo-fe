'use client';

import { useRouter } from 'next/navigation';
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
