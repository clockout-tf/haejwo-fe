import { SessionGate } from '@/features/auth';
import { MemberSupport, ServiceStatus } from '@/features/support';

export const dynamic = 'force-dynamic';

export default function SupportPage() {
  const email = process.env.SUPPORT_EMAIL?.trim();
  return (
    <SessionGate
      signedOut={
        <main className="wide policy-document">
          <a href="/">해줘 홈</a>
          <section className="panel">
            <h1>고객 문의</h1>
            {email ? (
              <p>
                이메일로 문의해 주세요. <a href={`mailto:${email}`}>{email}</a>
              </p>
            ) : (
              <p>문의 이메일은 준비 중입니다. 로그인하면 서비스에서 문의를 남길 수 있습니다.</p>
            )}
          </section>
          <ServiceStatus />
        </main>
      }
    >
      <MemberSupport />
    </SessionGate>
  );
}
