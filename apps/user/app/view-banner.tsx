'use client';

import { useTheme } from '@/shared/theme/ThemeProvider';
import type { DeskMascotName } from '@/shared/ui/DeskMascot';
import { SubBanner } from '@/shared/ui/SubBanner';

/** 화면마다 띠에 쓰는 고양이 */
const mascots: Partial<Record<string, DeskMascotName>> = {
  checklist: 'cat-deadline',
  active: 'cat-busy',
  evidence: 'cat-question',
  history: 'cat-hooray',
  library: 'cat-upload',
  absences: 'cat-relax',
};
/** 하늘색 바탕 띠를 쓰는 화면(나머지는 주황) */
const skyViews = new Set(['active', 'history', 'library', 'absences']);

/**
 * 업무 데스크 하위 화면의 위쪽 띠(서브 이미지 칸).
 * 띠가 있는 화면은 바깥 제목·설명을 감추고, 띠 안에 화면 제목과 설명 한 줄만 보여 준다.
 */
export function ViewBanner({ view, title, text }: { view: string; title: string; text?: string }) {
  const { theme } = useTheme();
  const mascot = mascots[view];
  if (!mascot) return null;
  // 웜·바이올렛의 진행 중인 업무는 목록(ActiveBoard)이 같은 띠를 직접 그린다
  if (view === 'active' && (theme === 'warm' || theme === 'violet')) return null;
  return (
    <SubBanner
      tone={skyViews.has(view) ? 'sky' : 'orange'}
      title={title}
      text={text}
      mascot={mascot}
    />
  );
}
