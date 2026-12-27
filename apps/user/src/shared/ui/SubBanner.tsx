'use client';

import type { ReactNode } from 'react';
import { isDesktopTheme, useTheme } from '@/shared/theme/ThemeProvider';
import { DeskMascot, type DeskMascotName } from './DeskMascot';

/** 목록을 아직 모르면(불러오는 중·오류) '없어요' 대신 그 상태를 알린다. */
export function listTitle(
  query: { data?: unknown; isError: boolean },
  subject: string,
  title: string,
) {
  if (query.data) return title;
  return query.isError ? `${subject} 불러오지 못했어요` : `${subject} 불러오고 있어요`;
}

/**
 * 하위 화면 맨 위 색 배너(회원 메인 시안 5 · 하늘·주황 테마 전용).
 * Win98 바탕화면 테마에서는 같은 문구를 작은 노란 풍선 도움말(캐릭터 + 두 줄)로 줄여 보여 준다.
 * Pulse 라이트(시안 12)는 같은 배너를 남보라·분홍 빛 유리 카드로 그린다(app/theme-pulse.css).
 * 웜 대시보드(시안 3)·소프트 그레이(시안 4)·모노(시안 2-D)는 진행 중인 업무 시안의 띠(원 + 고양이)를
 * 테마마다 업무 데스크 색으로 그린다(app/theme-soft.css).
 * 시안 1(바이올렛)에는 배너가 없어 그 테마에서는 아무것도 그리지 않는다.
 * 문구는 화면이 이미 받아 온 목록으로만 만들고, 처리 단추·보기 단추는 원래 자리에 둔다.
 */
export function SubBanner({
  tone = 'orange',
  title,
  text,
  mascot,
  lead,
  bubble,
}: {
  tone?: 'orange' | 'sky';
  title: ReactNode;
  text?: ReactNode;
  mascot: DeskMascotName;
  /** 제목 앞에 붙는 동그란 머리글자(마이페이지) */
  lead?: string;
  /** 고양이 말풍선(시안 5 마이페이지 '반가워요!') */
  bubble?: string;
}) {
  const { theme } = useTheme();
  if (isDesktopTheme(theme))
    return (
      <div className="hz-tip98" data-testid="sub-banner">
        <span className="hz-tip98-art" aria-hidden="true">
          <DeskMascot name={mascot} width={64} height={60} />
        </span>
        <div className="hz-tip98-text">
          <p className="hz-tip98-title">{title}</p>
          {text && <p className="hz-tip98-sub">{text}</p>}
        </div>
      </div>
    );
  if (
    theme !== 'sky' &&
    theme !== 'pulse' &&
    theme !== 'midnight' &&
    theme !== 'warm' &&
    theme !== 'softgray' &&
    theme !== 'mono'
  )
    return null;
  return (
    <div className={`hz-ban${tone === 'sky' ? ' is-sky' : ''}`} data-testid="sub-banner">
      {lead && (
        <span className="hz-ban-lead" aria-hidden="true">
          {lead}
        </span>
      )}
      <div className="hz-ban-text">
        <p className="hz-ban-title">{title}</p>
        {text && <p className="hz-ban-sub">{text}</p>}
      </div>
      <div className="hz-ban-art" aria-hidden="true">
        <span className="hz-ban-disc" />
        {bubble && <span className="hz-ban-bub">{bubble}</span>}
        <DeskMascot name={mascot} width={136} height={130} layered />
      </div>
    </div>
  );
}
