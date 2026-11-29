'use client';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

// Add presentation presets here and in presets/*.css; never put API or policy in a theme.
export const presets = {
  default: {
    label: '기본',
    logo: '/logo.png',
    icon: '●',
    mascot: process.env.NEXT_PUBLIC_MASCOT_URL || '/logo.png',
  },
  preview: {
    label: '차분한 블루',
    logo: '/logo.png',
    icon: '◆',
    mascot: process.env.NEXT_PUBLIC_MASCOT_URL || '/logo.png',
  },
} as const;
export type ThemeName = keyof typeof presets;
const ThemeContext = createContext<{ theme: ThemeName; setTheme: (theme: ThemeName) => void }>({
  theme: 'default',
  setTheme: () => {},
});
export const useTheme = () => useContext(ThemeContext);
const valid = (value: string | null): value is ThemeName =>
  value !== null && Object.hasOwn(presets, value);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>('default');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('haejwo-theme');
      if (valid(saved)) setTheme(saved);
    } catch {
      /* presentation preference is optional */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (loaded)
      try {
        localStorage.setItem('haejwo-theme', theme);
      } catch {
        /* storage unavailable */
      }
  }, [theme, loaded]);
  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  return (
    <label className="theme-switcher">
      테마
      <select
        value={theme}
        onChange={(e) => {
          if (valid(e.target.value)) setTheme(e.target.value);
        }}
      >
        {Object.entries(presets).map(([name, preset]) => (
          <option key={name} value={name}>
            {preset.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ThemeLogo() {
  const { theme } = useTheme();
  return <img src={presets[theme].logo} alt="" />;
}

export function ThemeMascot() {
  const { theme } = useTheme();
  const preset = presets[theme];
  const [failed, setFailed] = useState<string[]>([]);
  const safe = (src: string) =>
    (src.startsWith('/') && !src.startsWith('//')) || src.startsWith('https://');
  // The supplied logo.png is the approved official mascot; a failed override falls back to it.
  const src = [preset.mascot, preset.logo].find((value) => safe(value) && !failed.includes(value));
  if (!src) return null;
  return (
    <img
      className="theme-mascot"
      src={src}
      alt=""
      onError={() => setFailed((values) => [...values, src])}
    />
  );
}

export function ThemeIcon() {
  const { theme } = useTheme();
  return <span aria-hidden="true">{presets[theme].icon}</span>;
}
