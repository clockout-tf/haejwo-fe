'use client';
import { SessionGate } from '@/features/auth';
import { Guide } from '@/features/settings';
import { useApi } from '@/shared/api/hooks';
import { QueryState } from '@/shared/ui';

function GuidePage() {
  const settings = useApi('getSettings');
  return (
    <QueryState query={settings}>
      {settings.data && (
        <Guide
          initial={settings.data.guide_progress.step}
          onClose={() => window.location.assign('/')}
          onStart={(step) => window.location.assign(`/?guide=1&step=${step}`)}
        />
      )}
    </QueryState>
  );
}
export default function Page() {
  return (
    <SessionGate>
      <GuidePage />
    </SessionGate>
  );
}
