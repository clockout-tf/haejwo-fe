import { MemberSupport, ServiceStatus } from '@/features/support';
import { MemberSessionGate } from '../member-session-gate';
import './support.css';

export const metadata = {
  title: '고객 문의 | 해줘',
  description:
    '해줘 이용 중 궁금한 점이나 불편한 점을 이메일 또는 로그인 후 문의로 남길 수 있습니다.',
};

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
