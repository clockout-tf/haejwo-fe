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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Syne:wght@500;600;700&family=Inter:wght@500;600;700&family=Roboto+Mono:wght@400;500&family=IBM+Plex+Mono:wght@400;600;700&family=Noto+Sans+KR:wght@400;500;700&display=swap"
        />
      </head>
      <body className="ops-mono">
        <OperatorProviders>{children}</OperatorProviders>
      </body>
    </html>
  );
}
