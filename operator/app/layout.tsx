import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../../app/globals.css';
import './operator.css';
import { OperatorProviders } from '../providers';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '해줘 내부 운영',
  description: '승인된 서비스 운영 담당자 전용 콘솔',
  robots: { index: false, follow: false, noarchive: true },
};

export default function OperatorLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <OperatorProviders>{children}</OperatorProviders>
      </body>
    </html>
  );
}
