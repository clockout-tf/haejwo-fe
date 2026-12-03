'use client';
import { SessionGate } from '@/features/auth';
import { OpsOverview } from '@/features/service-ops';

export default function Page() {
  return (
    <SessionGate>
      <OpsOverview />
    </SessionGate>
  );
}
