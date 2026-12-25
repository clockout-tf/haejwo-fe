import { defaultTheme, presets, type ThemeName } from '@/shared/theme/ThemeProvider';

export const deskMascots = [
  { id: 'coffee', label: '커피', image: 'coffee.webp' },
  { id: 'rest', label: '휴식', image: 'rest.webp' },
  { id: 'hooray', label: '완료', image: 'hooray.webp' },
  { id: 'kickoff', label: '출발', image: 'kickoff.webp' },
  { id: 'personal', label: '내 기록', image: 'personal.webp' },
  { id: 'schedule', label: '일정', image: 'schedule.webp' },
  { id: 'working', label: '작업', image: 'working.webp' },
  { id: 'overdue', label: '기한 초과', image: 'overdue.webp' },
] as const;
export type MascotId = (typeof deskMascots)[number]['id'];

export type PersonalizationPreferences = {
  theme: ThemeName;
  companionEnabled: boolean;
  companionPaused: boolean;
  mascot: MascotId;
};

export const defaultPreferences: PersonalizationPreferences = {
  theme: defaultTheme,
  companionEnabled: true,
  companionPaused: false,
  mascot: 'coffee',
};

function resolveTheme(value: unknown): ThemeName {
  if (typeof value !== 'string') return defaultPreferences.theme;
  // 예전 테마 10종(smooooth·pixel 등)으로 저장된 값은 기본 테마로 돌린다.
  return Object.hasOwn(presets, value) ? (value as ThemeName) : defaultPreferences.theme;
}

export function readPreferences(userId: string): PersonalizationPreferences {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(`haejwo.personalization:${userId}`) || 'null',
    );
    if (!value || typeof value !== 'object') return defaultPreferences;
    const saved = value as Partial<Omit<PersonalizationPreferences, 'theme'>> & {
      theme?: unknown;
    };
    return {
      theme: resolveTheme(saved.theme),
      companionEnabled: saved.companionEnabled !== false,
      companionPaused: saved.companionPaused === true,
      mascot: deskMascots.some(({ id }) => id === saved.mascot)
        ? (saved.mascot as MascotId)
        : defaultPreferences.mascot,
    };
  } catch {
    return defaultPreferences;
  }
}

const preferenceSnapshots = new Map<string, PersonalizationPreferences>();

export function getPreferenceSnapshot(userId: string) {
  if (!userId) return defaultPreferences;
  const current = preferenceSnapshots.get(userId);
  if (current) return current;
  const saved = readPreferences(userId);
  preferenceSnapshots.set(userId, saved);
  return saved;
}

export function subscribePreferences(userId: string, notify: () => void) {
  const sync = (event: Event) => {
    const detail = (
      event as CustomEvent<{ userId: string; preferences: PersonalizationPreferences }>
    ).detail;
    if (detail?.userId !== userId) return;
    preferenceSnapshots.set(userId, detail.preferences);
    notify();
  };
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== `haejwo.personalization:${userId}`) return;
    preferenceSnapshots.set(userId, readPreferences(userId));
    notify();
  };
  window.addEventListener('haejwo:personalization', sync);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener('haejwo:personalization', sync);
    window.removeEventListener('storage', storage);
  };
}

export function writePreferences(userId: string, preferences: PersonalizationPreferences) {
  preferenceSnapshots.set(userId, preferences);
  try {
    localStorage.setItem(`haejwo.personalization:${userId}`, JSON.stringify(preferences));
  } catch {
    // The current tab continues to use the in-memory preference.
  }
  window.dispatchEvent(
    new CustomEvent('haejwo:personalization', { detail: { userId, preferences } }),
  );
}

export function readCalendarDecorations(userId: string): CalendarDecorations {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(`haejwo.calendar.decorations:${userId}`) || 'null',
    );
    if (value && typeof value === 'object') {
      const saved = value as {
        days?: Record<string, unknown>;
        months?: Record<string, unknown>;
        stickers?: Record<string, unknown>;
      };
      const days: CalendarDecorations['days'] = {};
      for (const [day, stickers] of Object.entries(saved.days || {})) {
        if (!Array.isArray(stickers)) continue;
        const validStickers = stickers.flatMap((sticker, index) => {
          if (typeof sticker === 'string' && deskMascots.some(({ id }) => id === sticker)) {
            return [{ id: `legacy-${day}-${index}-${sticker}`, mascot: sticker as MascotId }];
          }
          if (!sticker || typeof sticker !== 'object') return [];
          const item = sticker as { id?: unknown; mascot?: unknown };
          return typeof item.id === 'string' &&
            typeof item.mascot === 'string' &&
            deskMascots.some(({ id }) => id === item.mascot)
            ? [{ id: item.id, mascot: item.mascot as MascotId }]
            : [];
        });
        if (validStickers.length) days[day] = validStickers;
      }
      const months: CalendarDecorations['months'] = {};
      for (const [month, strokes] of Object.entries(saved.months || {})) {
        if (!Array.isArray(strokes)) continue;
        months[month] = strokes.flatMap((stroke, index) => {
          if (!stroke || typeof stroke !== 'object') return [];
          const line = stroke as { id?: unknown; ink?: unknown; points?: unknown; width?: unknown };
          return typeof line.ink === 'string' && typeof line.points === 'string'
            ? [
                {
                  id: typeof line.id === 'string' ? line.id : `legacy-${month}-${index}`,
                  ink: line.ink,
                  points: line.points,
                  width:
                    typeof line.width === 'number' && Number.isFinite(line.width)
                      ? Math.min(30, Math.max(2, line.width))
                      : 6,
                },
              ]
            : [];
        });
      }
      const stickers: NonNullable<CalendarDecorations['stickers']> = {};
      for (const [month, items] of Object.entries(saved.stickers || {})) {
        if (!Array.isArray(items)) continue;
        const valid = items.flatMap((item) => {
          if (!item || typeof item !== 'object') return [];
          const sticker = item as Partial<CalendarSticker>;
          const mascot = deskMascots.find(({ id }) => id === sticker.mascot);
          if (
            typeof sticker.id !== 'string' ||
            !mascot ||
            typeof sticker.x !== 'number' ||
            !Number.isFinite(sticker.x) ||
            typeof sticker.y !== 'number' ||
            !Number.isFinite(sticker.y) ||
            typeof sticker.size !== 'number' ||
            !Number.isFinite(sticker.size)
          )
            return [];
          return [
            {
              id: sticker.id,
              mascot: mascot.id,
              x: Math.max(0, Math.min(1, sticker.x)),
              y: Math.max(0, Math.min(1, sticker.y)),
              size: Math.max(20, Math.min(100, sticker.size)),
            },
          ];
        });
        if (valid.length) stickers[month] = valid;
      }
      return Object.keys(stickers).length ? { days, months, stickers } : { days, months };
    }
  } catch {
    // An empty calendar decoration set is a safe fallback.
  }
  return { days: {}, months: {} };
}

export type CalendarSticker = { id: string; mascot: MascotId; x: number; y: number; size: number };

export type CalendarDecorations = {
  days: Record<string, Array<{ id: string; mascot: MascotId }>>;
  months: Record<string, Array<{ id: string; ink: string; points: string; width: number }>>;
  stickers?: Record<string, CalendarSticker[]>;
};

export function writeCalendarDecorations(
  userId: string,
  decorations: CalendarDecorations,
): boolean {
  try {
    localStorage.setItem(`haejwo.calendar.decorations:${userId}`, JSON.stringify(decorations));
    return true;
  } catch {
    return false;
  }
}
