import { useFlowPracticeNavigation } from '@/features/auth';
import { ReceivedReports } from '@/features/delivery';
import { EvidenceTasks } from '@/features/evidence';

export function ReportInbox() {
  const practice = useFlowPracticeNavigation();
  if (practice?.role === 'recipient') return <ReceivedReports />;
  return (
    <section
      className="panel history-register report-inbox"
      id="workdesk-library"
      aria-label="보고서 보관함"
    >
      <ReceivedReports inbox />
    </section>
  );
}

export function EvidenceManagement() {
  const practice = useFlowPracticeNavigation();
  if (practice?.role === 'recipient') return <EvidenceTasks />;
  return (
    <section
      className="panel history-register report-inbox"
      id="workdesk-evidence"
      aria-label="증빙 관리"
    >
      <EvidenceTasks inbox />
    </section>
  );
}
