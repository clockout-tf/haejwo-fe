import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: '화면 테마 | 해줘' };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
