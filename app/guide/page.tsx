'use client';
import { SessionGate } from '@/features/auth';
import { Guide } from '@/features/settings';
export default function Page() {
  return (
    <SessionGate>
      <main>
        <Guide onClose={() => window.location.assign('/')} />
      </main>
    </SessionGate>
  );
}
