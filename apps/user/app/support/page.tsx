import { MemberSupport, ServiceStatus } from '@/features/support';
import { MemberSessionGate } from '../member-session-gate';
import './support.css';

export default function SupportPage() {
  const email = process.env.SUPPORT_EMAIL?.trim() || 'haejwo.help@gmail.com';
  const contact = (
    <div className="workspace-heading">
      <div>
        <h1>고객 문의</h1>
        <p className="muted">
          이메일 문의 <a href={`mailto:${email}`}>{email}</a>
        </p>
      </div>
    </div>
  );
  return (
    <MemberSessionGate
      signedOut={
        <main className="workspace wide support-workspace">
          <a href="/">해줘 홈</a>
          {contact}
          <ServiceStatus />
        </main>
      }
    >
      <main className="workspace support-workspace">
        {contact}
        <MemberSupport />
      </main>
    </MemberSessionGate>
  );
}
