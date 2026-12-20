import { presets, type ThemeName } from '@/shared/theme/ThemeProvider';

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
  theme: 'smooooth',
  companionEnabled: true,
  companionPaused: false,
  mascot: 'coffee',
};

const themeAliases: Record<string, ThemeName> = {
  'rofl-pixel': 'pixel',
  'sci-fi': 'rofl-sci-fi',
  'rofl-minimal': 'minimal',
  'ukiyo-e': 'rofl-ukiyo-e',
  platformer: 'rofl-platformer',
  'rofl-terminal': 'terminal',
  sketch: 'rofl-sketch',
  'rofl-3d': '3d',
};

function resolveTheme(value: unknown): ThemeName {
  if (typeof value !== 'string') return defaultPreferences.theme;
  if (Object.hasOwn(presets, value)) return value as ThemeName;
  return themeAliases[value] || defaultPreferences.theme;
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
const layoutSnapshots = new Map<string, DeskLayout>();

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

export const deskCardIds = ['work', 'recent', 'checklist', 'reviews', 'defaults'] as const;
export type DeskCardId = (typeof deskCardIds)[number];
export type DeskCardSize = 'compact' | 'regular' | 'wide';
export type DeskLayoutScope = 'desktop' | 'mobile';
export type DeskCardDimensions = {
  width: number | null;
  height: number | null;
  anchor: 'start' | 'end' | null;
};
export type DeskLayout = {
  version: 3;
  order: DeskCardId[];
  hidden: DeskCardId[];
  sizes: Record<DeskCardId, DeskCardSize>;
  dimensions: Record<DeskCardId, DeskCardDimensions>;
};
export const defaultDeskLayout: DeskLayout = {
  version: 3,
  order: ['reviews', 'work', 'recent', 'checklist', 'defaults'],
  hidden: [],
  sizes: {
    work: 'regular',
    recent: 'regular',
    checklist: 'regular',
    reviews: 'regular',
    defaults: 'regular',
  },
  dimensions: {
    recent: { width: null, height: null, anchor: null },
    work: { width: null, height: null, anchor: null },
    checklist: { width: null, height: null, anchor: null },
    reviews: { width: null, height: null, anchor: null },
    defaults: { width: null, height: null, anchor: null },
  },
};

export function normalizeDeskCardDimensions(
  value: Partial<DeskCardDimensions>,
): DeskCardDimensions {
  const normalize = (raw: unknown, min: number, max: number) => {
    if (raw === null || raw === undefined || raw === '') return null;
    const number = Number(raw);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : null;
  };
  return {
    width: normalize(value.width, 30, 100),
    height: normalize(value.height, 128, 1000),
    anchor: value.anchor === 'start' || value.anchor === 'end' ? value.anchor : null,
  };
}

function deskLayoutKey(userId: string, scope?: DeskLayoutScope) {
  return `haejwo.desk.layout:${userId}${scope ? `:${scope}` : ''}`;
}

export function readDeskLayout(userId: string, scope?: DeskLayoutScope): DeskLayout {
  try {
    const savedValue = localStorage.getItem(deskLayoutKey(userId, scope));
    const legacyValue = scope ? localStorage.getItem(deskLayoutKey(userId)) : null;
    const value: unknown = JSON.parse(savedValue ?? legacyValue ?? 'null');
    if (!value || typeof value !== 'object') return defaultDeskLayout;
    const saved = value as Partial<Omit<DeskLayout, 'version'>> & { version?: unknown };
    if (saved.version === 2) return defaultDeskLayout;
    if (saved.version !== undefined && saved.version !== 3) return defaultDeskLayout;
    const order = Array.isArray(saved.order) ? saved.order.filter(isDeskCardId) : [];
    if (!order.includes('recent') && order.includes('work')) {
      order.splice(order.indexOf('work') + 1, 0, 'recent');
    }
    const uniqueOrder = [...new Set([...order, ...deskCardIds])];
    const hiddenCards = new Set(
      Array.isArray(saved.hidden) ? saved.hidden.filter(isDeskCardId) : [],
    );
    const sizes = { ...defaultDeskLayout.sizes };
    for (const id of deskCardIds) {
      const size = saved.sizes?.[id];
      if (size === 'compact' || size === 'regular' || size === 'wide') sizes[id] = size;
    }
    const dimensions = { ...defaultDeskLayout.dimensions };
    for (const id of deskCardIds) {
      const savedDimensions = saved.dimensions?.[id];
      if (savedDimensions && typeof savedDimensions === 'object') {
        dimensions[id] = normalizeDeskCardDimensions(savedDimensions);
      }
    }
    return { version: 3, order: uniqueOrder, hidden: [...hiddenCards], sizes, dimensions };
  } catch {
    return defaultDeskLayout;
  }
}

export function getDeskLayoutSnapshot(userId: string, scope: DeskLayoutScope) {
  if (!userId) return defaultDeskLayout;
  const key = deskLayoutKey(userId, scope);
  const current = layoutSnapshots.get(key);
  if (current) return current;
  const saved = readDeskLayout(userId, scope);
  layoutSnapshots.set(key, saved);
  return saved;
}

export function subscribeDeskLayout(userId: string, scope: DeskLayoutScope, notify: () => void) {
  const key = deskLayoutKey(userId, scope);
  const sync = (event: Event) => {
    const detail = (
      event as CustomEvent<{ userId: string; scope: DeskLayoutScope; layout: DeskLayout }>
    ).detail;
    if (detail?.userId !== userId || detail.scope !== scope) return;
    layoutSnapshots.set(key, detail.layout);
    notify();
  };
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== key && event.key !== deskLayoutKey(userId)) return;
    layoutSnapshots.set(key, readDeskLayout(userId, scope));
    notify();
  };
  window.addEventListener('haejwo:desk-layout', sync);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener('haejwo:desk-layout', sync);
    window.removeEventListener('storage', storage);
  };
}

export function isDeskCardId(value: unknown): value is DeskCardId {
  return typeof value === 'string' && deskCardIds.some((id) => id === value);
}

export function writeDeskLayout(userId: string, scope: DeskLayoutScope, layout: DeskLayout) {
  const key = deskLayoutKey(userId, scope);
  layoutSnapshots.set(key, layout);
  try {
    localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    // The current tab continues to use the in-memory layout.
  }
  window.dispatchEvent(
    new CustomEvent('haejwo:desk-layout', { detail: { userId, scope, layout } }),
  );
}
