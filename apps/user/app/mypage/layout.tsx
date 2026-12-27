import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: '마이페이지 | 해줘' };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
