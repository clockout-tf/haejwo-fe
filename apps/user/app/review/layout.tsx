import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: '검토 대기함 | 해줘' };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
