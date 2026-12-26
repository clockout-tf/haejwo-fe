import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { MemberShellGate } from './member-session-gate';
import Providers from './providers';
import './globals.css';
import './workdesk.css';
import './noto-sans-kr.css';
import './calendar-fonts.css';
import './member-shell.css';
import './theme-sky.css';
import './theme-pulse.css';
import './theme-midnight.css';
import './theme-cream.css';
import './theme-soft.css';
import './theme-violet.css';
import './theme-win98.css';
import './theme-win98v.css';
import './desk-tree-menu.css';

export const metadata: Metadata = {
  title: '해줘 | 업무 보고 자동화',
  description: '녹음과 업무 자료로 보고서를 준비하고 검토·전달합니다.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  if (process.env.HAEJWO_STATIC_EXPORT !== 'true') {
    await connection();
  }

  return (
    <html lang="ko">
      <body>
        <Providers>
          <MemberShellGate>{children}</MemberShellGate>
        </Providers>
      </body>
    </html>
  );
}
