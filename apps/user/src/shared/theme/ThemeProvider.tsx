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
  /** 회원 메인 시안 10 · Win98 바탕화면(꾸밈은 app/theme-win98.css). 메뉴 아이콘과 창을 옮기고 지울 수 있다 */
  win98: {
    label: 'Win98 바탕화면',
    description: '청록 바탕화면 · 회색 창 · 픽셀 아이콘. 창을 옮기고 크기를 바꿀 수 있어요',
    dot: '#008080',
    shot: '/desk-assets/themeshots/win98.webp',
  },
} as const;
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
  return <Image src={logo} alt="" width={40} height={40} />;
}

export function ThemeMascot() {
  const [failed, setFailed] = useState<string[]>([]);
  const source = [mascot, logo].find((candidate) => !failed.includes(candidate));
  if (!source) return null;
  return (
    <Image
      className="theme-mascot"
      src={source}
      alt=""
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
