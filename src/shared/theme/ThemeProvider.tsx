'use client';
import Image from 'next/image';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

export const presets = {
  smooooth: {
    label: 'Smooooth · 라벤더',
    description: '라벤더와 둥근 모서리',
    icon: '●',
  },
  'rofl-smooooth': {
    label: 'Smooooth · 잎사귀',
    description: '잎사귀 색과 둥근 표면',
    icon: '●',
  },
  pixel: {
    label: 'Pixel · 격자',
    description: '픽셀 격자와 각진 그림자',
    icon: '▦',
  },
  'rofl-pixel': {
    label: 'Pixel · 픽셀 글꼴',
    description: '각진 테두리와 픽셀 글꼴',
    icon: '▦',
  },
  'sci-fi': {
    label: 'Sci-Fi · 주황 신호',
    description: '어두운 콘솔과 주황색 신호',
    icon: '⌁',
  },
  'rofl-sci-fi': {
    label: 'Sci-Fi · 각진 패널',
    description: '어두운 패널과 잘린 모서리',
    icon: '⌁',
  },
  minimal: {
    label: 'Minimal · 흑백',
    description: '흑백과 얇은 구분선',
    icon: '○',
  },
  'rofl-minimal': {
    label: 'Minimal · 밝은 종이',
    description: '밝은 종이와 얇은 구분선',
    icon: '○',
  },
  'ukiyo-e': {
    label: 'Ukiyo-e · 붉은 인장',
    description: '종이와 먹색, 붉은 인장',
    icon: '印',
  },
  'rofl-ukiyo-e': {
    label: 'Ukiyo-e · 먹빛 글씨',
    description: '먹빛 글씨와 붉은 해',
    icon: '印',
  },
  platformer: {
    label: 'Platformer · 금색 블록',
    description: '하늘색 바탕과 금색 블록',
    icon: '▰',
  },
  'rofl-platformer': {
    label: 'Platformer · 푸른 하늘',
    description: '푸른 하늘과 금색 블록 버튼',
    icon: '▰',
  },
  terminal: {
    label: 'Terminal · 두 가지 색',
    description: '두 가지 색의 명령창',
    icon: '>_',
  },
  'rofl-terminal': {
    label: 'Terminal · 고정폭 글꼴',
    description: '검은 바탕과 고정폭 글꼴',
    icon: '>_',
  },
  sketch: {
    label: 'Sketch · 그래프 종이',
    description: '모눈종이와 청색 잉크',
    icon: '✎',
  },
  'rofl-sketch': {
    label: 'Sketch · 손그림',
    description: '모눈종이와 손그림 테두리',
    icon: '✎',
  },
  '3d': {
    label: '3D · 보라색 버튼',
    description: '입체 테두리와 보라색 버튼',
    icon: '◈',
  },
  'rofl-3d': {
    label: '3D · 도톰한 버튼',
    description: '부풀린 타일과 입체 그림자',
    icon: '◈',
  },
} as const;
export type ThemeName = keyof typeof presets;
const ThemeContext = createContext<{ theme: ThemeName; setTheme: (theme: ThemeName) => void }>({
  theme: 'smooooth',
  setTheme: () => {},
});
export const useTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>('smooooth');
  useEffect(() => {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = `/theme-fonts/${theme}.css`;
    stylesheet.dataset.themeFonts = theme;
    document.head.append(stylesheet);
    document.documentElement.dataset.theme = theme;
    return () => stylesheet.remove();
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
  const { theme } = useTheme();
  return <span aria-hidden="true">{presets[theme].icon}</span>;
}
