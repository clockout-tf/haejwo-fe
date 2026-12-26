'use client';
import Image from 'next/image';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

/**
 * 회원 화면 테마. 시안 1(바이올렛)부터 적용하고, 나머지 시안 테마는 T 다이얼에 하나씩 더한다.
 * dot: T 다이얼 구슬 색 · shot: 미리보기 그림
 */
export const presets = {
  violet: {
    label: '바이올렛',
    description: '흰 바탕 · 보라 포인트의 차분한 기본 화면',
    dot: '#9b5cf0',
    shot: '/desk-assets/themeshots/violet.webp',
  },
  /** 회원 메인 시안 5 · 네오 브루탈 하늘·주황(색과 꾸밈은 app/theme-sky.css) */
  sky: {
    label: '하늘·주황',
    description: '하늘 바탕 · 주황 포인트 · 굵은 테두리의 또렷한 화면',
    dot: '#ff8946',
    shot: '/desk-assets/themeshots/sky.webp',
  },
  /**
   * 회원 메인 시안 10 · Win98 바탕화면(꾸밈은 app/theme-win98.css). 창을 옮기고 크기를 바꿀 수 있다.
   * 왼쪽 메뉴는 C안 트리 창(app/desk-tree-menu.css): 접으면 아이콘만 남고, 제목줄을 끌어 옮긴다.
   */
  win98: {
    label: 'Win98 바탕화면',
    description: '청록 바탕화면 · 회색 창 · 트리 메뉴. 메뉴를 접으면 아이콘만 남아요',
    dot: '#008080',
    shot: '/desk-assets/themeshots/win98.webp',
  },
  /**
   * Win98 바탕화면 + 회원 메인 시안 7-2(레트로 플래티넘 바이올렛) 색.
   * 틀과 왼쪽 목록형 메뉴(시안 10 B안)는 app/theme-win98.css, 색과 '가이드 보기' 아이콘은 app/theme-win98v.css.
   */
  win98v: {
    label: 'Win98 플래티넘 바이올렛',
    description: '남보라 바탕화면 · 플래티넘 창 · 픽셀 아이콘 메뉴 · 가이드 아이콘',
    dot: '#221f5e',
    shot: '/desk-assets/themeshots/win98v.webp',
  },
  /**
   * 회원 메인 시안 12 · Pulse 라이트 · 기능 중심(실제 API 기준).
   * 업무 데스크 배치는 app/pulse-desk.tsx, 색·유리 카드·하위 화면 꾸밈은 app/theme-pulse.css.
   */
  pulse: {
    label: 'Pulse 라이트',
    description: '연회색 바탕 · 반투명 유리 카드 · 남보라·분홍 빛 그라데이션',
    dot: '#5b5fe0',
    shot: '/desk-assets/themeshots/pulse.webp',
  },
  /**
   * 회원 메인 시안 13 · 블랙 · 기능 중심(실제 API 기준). Pulse 라이트와 같은 배치(app/pulse-desk.tsx)에
   * 남색 검정 바탕·어두운 유리 카드·보라 네온 빛(app/theme-midnight.css)을 입힌다.
   */
  midnight: {
    label: '블랙',
    description: '남색 검정 바탕 · 어두운 유리 카드 · 보라 네온 빛',
    dot: '#26105a',
    shot: '/desk-assets/themeshots/midnight.webp',
  },
  /**
   * 회원 메인 · Editorial Cream 가운데 정렬 / 업무 데스크 / 1920.
   * 크림 바탕·검은 1px 선·각진 칸·고정폭 이름표(app/theme-cream.css)를 입힌다.
   */
  cream: {
    label: 'Editorial Cream',
    description: '크림 바탕 · 검은 선 · 각진 칸 · 신문 같은 가운데 정렬',
    dot: '#191919',
    shot: '/desk-assets/themeshots/cream.webp',
  },
  /**
   * 회원 메인 · 시안 3 · 웜 대시보드(가져온 판) / 업무 데스크 / 와이드 1920.
   * 바이올렛과 같은 배치에 어두운 웜브라운 메뉴·코랄·오렌지·그린 숫자 칸(app/theme-soft.css)을 입힌다.
   */
  warm: {
    label: '웜 대시보드',
    description: '웜브라운 메뉴 · 흰 본문 카드 · 코랄·오렌지·그린 숫자 칸',
    dot: '#e0633f',
    shot: '/desk-assets/themeshots/warm.webp',
  },
  /**
   * 회원 메인 · 시안 4 · 소프트 그레이(가져온 판) / 업무 데스크 / 와이드 1920.
   * 연회색 바탕·둥근 흰 카드·보라→하늘 그라데이션 시작 칸(app/theme-soft.css).
   */
  softgray: {
    label: '소프트 그레이',
    description: '연회색 바탕 · 둥근 흰 카드 · 보라→하늘 그라데이션',
    dot: '#b8a6f5',
    shot: '/desk-assets/themeshots/softgray.webp',
  },
  /**
   * 회원 메인 · 시안 2-D · 모노 오른쪽 패널(서비스 관리자 레이아웃 D) / 업무 데스크 / 와이드 1920.
   * 흰 메뉴·검정 고른 칸·보라→분홍 무지개 테두리(app/theme-soft.css).
   */
  mono: {
    label: '모노',
    description: '흰 바탕 · 검정 포인트 · 보라→분홍 무지개 테두리',
    dot: '#6a4cf5',
    shot: '/desk-assets/themeshots/mono.webp',
  },
} as const;
/** 바탕화면 틀(창·작업표시줄)을 쓰는 테마 */
export const desktopThemes: readonly ThemeName[] = ['win98', 'win98v'];
export const isDesktopTheme = (theme: ThemeName) => desktopThemes.includes(theme);
export type ThemeName = keyof typeof presets;
export const defaultTheme: ThemeName = 'violet';
type ThemeState = {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
};
const ThemeContext = createContext<ThemeState>({
  theme: defaultTheme,
  setTheme: () => {},
});
export const useTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>(defaultTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // 바탕화면 틀 CSS(app/theme-win98.css)는 data-desk로 두 테마에 함께 적용된다
    if (isDesktopTheme(theme)) document.documentElement.dataset.desk = 'win98';
    else delete document.documentElement.dataset.desk;
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

const logo = '/logo.png';
const configuredMascot = process.env.NEXT_PUBLIC_MASCOT_URL;
const mascot =
  configuredMascot &&
  ((configuredMascot.startsWith('/') && !configuredMascot.startsWith('//')) ||
    configuredMascot.startsWith('https://'))
    ? configuredMascot
    : logo;

export function ThemeLogo() {
  return <Image src={logo} alt="해줘 로고" title="해줘" width={40} height={40} />;
}

export function ThemeMascot() {
  const [failed, setFailed] = useState<string[]>([]);
  const source = [mascot, logo].find((candidate) => !failed.includes(candidate));
  if (!source) return null;
  return (
    <Image
      className="theme-mascot"
      src={source}
      alt="해줘 고양이"
      title="해줘 고양이"
      width={160}
      height={120}
      unoptimized
      onError={() => setFailed((sources) => [...sources, source])}
    />
  );
}

export function ThemeIcon() {
  return <span aria-hidden="true">◈</span>;
}
