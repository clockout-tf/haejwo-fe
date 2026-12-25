'use client';
import { useSession } from '@/features/auth';
import { ThemePage } from '@/features/personalization';
import { MemberSessionGate } from '../member-session-gate';

function Theme() {
  const user = useSession();
  return user ? <ThemePage userId={user.id} /> : null;
}
export default function Page() {
  return (
    <MemberSessionGate>
      <Theme />
    </MemberSessionGate>
  );
}
