import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dateInZone, monthGrid } from '@/features/personalization/DeskCalendar';
import { mascotOverlapsInteractiveArea } from '@/features/personalization/mascotCollision';
import {
  cornerCrawlPoints,
  expressionPose,
  flockSpriteSizes,
  hasVisibleBorder,
  reminderFlockSizes,
  shouldAnimateMascot,
} from '@/features/personalization/motion';
import { offsetOutsideBorder } from '@/features/personalization/perimeter';
import {
  defaultPreferences,
  deskMascots,
  normalizeDeskCardDimensions,
  readCalendarDecorations,
  readDeskLayout,
  readPreferences,
} from '@/features/personalization/preferences';
import { dueWarningCount, nextActiveWarning } from '@/features/reminder/policy';
import { presets } from '@/shared/theme/ThemeProvider';

afterEach(() => vi.unstubAllGlobals());

describe('개인화 화면 설정', () => {
  it('활성 보고서 본문에서는 마스코트가 문서를 가리지 않는다', () => {
    const css = readFileSync(
      new URL('../src/features/personalization/personalization.css', import.meta.url),
      'utf8',
    );
    expect(css).toMatch(
      /body:has\(#active-panel \.report-workspace-draft \.flow-document\) \.desk-effects\s*\{[^}]*visibility:\s*hidden/s,
    );
  });
  it('카드 크기를 범위 안으로 정규화하고 예전 프리셋 저장값을 유지한다', () => {
    expect(normalizeDeskCardDimensions({ width: 24.4, height: 1201 })).toEqual({
      width: 30,
      height: 1000,
      anchor: null,
    });
    expect(normalizeDeskCardDimensions({ width: 72.7, height: 260.4 })).toEqual({
      width: 73,
      height: 260,
      anchor: null,
    });
    const values = new Map([
      [
        'haejwo.desk.layout:user-a',
        JSON.stringify({
          order: ['checklist'],
          hidden: [],
          sizes: { checklist: 'wide' },
          dimensions: { checklist: { width: 72, height: 260 } },
        }),
      ],
    ]);
    vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null });
    expect(readDeskLayout('user-a').sizes.checklist).toBe('wide');
    expect(readDeskLayout('user-a').dimensions.checklist).toEqual({
      width: 72,
      height: 260,
      anchor: null,
    });
    expect(readDeskLayout('user-b').dimensions.work).toEqual({
      width: null,
      height: null,
      anchor: null,
    });
    expect(readDeskLayout('user-b').dimensions.checklist).toEqual({
      width: null,
      height: null,
      anchor: null,
    });
  });

  it('기존 배치를 보존하면서 PC와 모바일 저장값을 별도로 읽는다', () => {
    const values = new Map([
      ['haejwo.desk.layout:user-a', JSON.stringify({ dimensions: { work: { width: 72 } } })],
      [
        'haejwo.desk.layout:user-a:desktop',
        JSON.stringify({ dimensions: { work: { width: 55 } } }),
      ],
    ]);
    vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null });
    expect(readDeskLayout('user-a', 'desktop').dimensions.work.width).toBe(55);
    expect(readDeskLayout('user-a', 'mobile').dimensions.work.width).toBe(72);
    values.set(
      'haejwo.desk.layout:user-a:mobile',
      JSON.stringify({ dimensions: { work: { width: 40 } } }),
    );
    expect(readDeskLayout('user-a', 'mobile').dimensions.work.width).toBe(40);
    expect(readDeskLayout('user-b', 'desktop').dimensions.work.width).toBeNull();
  });

  it('한 곳에서 10개 테마를 제공한다', () => {
    expect(Object.keys(presets)).toHaveLength(10);
  });

  it('날아다니는 마스코트는 전신 8종만 사용하고 다음 포즈로 바뀐다', () => {
    expect(deskMascots).toHaveLength(8);
    expect(deskMascots.every(({ id }) => !id.startsWith('face-'))).toBe(true);
    expect(expressionPose('coffee', 0).pose).toBe('rest');
    expect(expressionPose('rest', 0).pose).toBe('coffee');
  });

  it('정지 설정, OS 동작 줄이기, 숨겨진 문서에서는 움직이지 않는다', () => {
    expect(shouldAnimateMascot(true, false, false, true)).toBe(true);
    expect(shouldAnimateMascot(false, false, false, true)).toBe(false);
    expect(shouldAnimateMascot(true, true, false, true)).toBe(false);
    expect(shouldAnimateMascot(true, false, true, true)).toBe(false);
    expect(shouldAnimateMascot(true, false, false, false)).toBe(false);
  });

  it('알림 수만큼 여러 마스코트를 띄우고 크기를 순차적으로 키운다', () => {
    const sizes = flockSpriteSizes(3);
    expect(sizes.length).toBeGreaterThan(1);
    expect(sizes.every((size, index) => index === 0 || size > sizes[index - 1])).toBe(true);
    expect(flockSpriteSizes(20)).toHaveLength(5);
  });

  it('마감이 가까워질수록 알림 마스코트 수와 크기가 단계적으로 증가한다', () => {
    const now = Date.parse('2026-12-04T00:00:00Z');
    const sizes = [600, 300, 180, 60, 30].map((seconds) =>
      reminderFlockSizes(new Date(now + seconds * 1000).toISOString(), now),
    );
    expect(sizes.map((stage) => stage.length)).toEqual([1, 2, 3, 4, 5]);
    expect(sizes.map((stage) => stage.at(-1))).toEqual([44, 58, 77, 101, 134]);
    expect(reminderFlockSizes(null, now)).toEqual([44]);
    expect(reminderFlockSizes('invalid', now)).toEqual([44]);
  });

  it('미래 알림은 기다렸다가 예정 시각에 열린 요청만 due 처리한다', () => {
    const now = Date.parse('2027-02-03T12:00:00Z');
    const requests = [
      { status: 'open', next_notify_at: '2027-02-03T11:59:00Z' },
      { status: 'open', next_notify_at: '2027-02-03T12:01:00Z' },
      { status: 'completed', next_notify_at: '2027-02-03T11:59:00Z' },
      { status: 'open', next_notify_at: null },
    ];
    expect(dueWarningCount(requests, now)).toBe(1);
    expect(dueWarningCount(requests, now + 60_000)).toBe(2);
  });

  it('미래 알림은 첫 동기화에서 소비하지 않고 due 시각 도착 때 한 번만 보여준다', () => {
    const request = {
      id: 'request-late',
      status: 'open',
      deadline_at: null,
      next_notify_at: '2027-02-03T12:00:01Z',
      kind: 'review',
    };
    const seen = new Map<string, string>();
    const beforeDue = Date.parse('2027-02-03T12:00:00Z');
    expect(nextActiveWarning([request], beforeDue, seen)).toBeUndefined();
    expect(seen.has(request.id)).toBe(false);
    expect(nextActiveWarning([request], beforeDue + 1000, seen)).toEqual(request);
    seen.set(request.id, request.next_notify_at);
    expect(nextActiveWarning([request], beforeDue + 2000, seen)).toBeUndefined();
  });

  it('화면에 그려진 테두리에서만 붙고 둥근 모서리를 따라 꺾인다', () => {
    expect(hasVisibleBorder(1, 'solid', 'rgb(20, 20, 20)')).toBe(true);
    expect(hasVisibleBorder(0, 'solid', 'rgb(20, 20, 20)')).toBe(false);
    expect(hasVisibleBorder(1, 'none', 'rgb(20, 20, 20)')).toBe(false);
    expect(hasVisibleBorder(1, 'solid', 'transparent')).toBe(false);
    const route = cornerCrawlPoints({ left: 20, right: 220, top: 30, bottom: 160 }, 'top-left', 18);
    expect(route[0].side).toBe('top');
    expect(route.at(-1)?.side).toBe('left');
    expect(route.some((point) => point.x === 38 && point.y === 30)).toBe(true);
    expect(route.some((point) => point.x === 20 && point.y === 48)).toBe(true);
  });

  it('마스코트는 카드 테두리 바깥에 붙고 헤더·조작 영역은 피해 간다', () => {
    expect(offsetOutsideBorder({ x: 120, y: 80, side: 'top' })).toEqual({
      x: 120,
      y: 49,
      side: 'top',
    });
    expect(offsetOutsideBorder({ x: 120, y: 80, side: 'right' })).toEqual({
      x: 151,
      y: 80,
      side: 'right',
    });
    const header = { left: 0, right: 390, top: 0, bottom: 64 };
    expect(mascotOverlapsInteractiveArea({ x: 46, y: 30 }, 58, [header])).toBe(true);
    expect(mascotOverlapsInteractiveArea({ x: 46, y: 96 }, 58, [header])).toBe(false);
  });

  it('달력 월 경계와 계정 시간대 날짜를 올바르게 계산한다', () => {
    const february = monthGrid('2027-02');
    expect(february[0]).toBe('2027-01-31');
    expect(february).toContain('2027-02-28');
    expect(dateInZone('2027-01-01T01:00:00Z', 'America/Los_Angeles')).toBe('2026-12-31');
  });

  it('테마와 달력 꾸미기를 계정별 브라우저 저장소에서 분리한다', () => {
    const values = new Map<string, string>([
      ['haejwo.personalization:user-a', JSON.stringify({ ...defaultPreferences, theme: 'pixel' })],
      [
        'haejwo.calendar.decorations:user-a',
        JSON.stringify({
          days: { '2027-02-03': ['coffee'] },
          months: { '2027-02': [{ ink: '#7354b6', points: '1,2 3,4' }] },
        }),
      ],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(readPreferences('user-a').theme).toBe('pixel');
    expect(readPreferences('user-b')).toEqual(defaultPreferences);
    expect(readCalendarDecorations('user-a').days['2027-02-03'][0].mascot).toBe('coffee');
    expect(readCalendarDecorations('user-a').months['2027-02'][0].points).toBe('1,2 3,4');
    expect(readCalendarDecorations('user-b')).toEqual({ days: {}, months: {} });
  });

  it('기존 낙서를 보존하면서 자유 스티커 좌표와 펜 굵기를 복원한다', () => {
    const value = JSON.stringify({
      days: { '2027-02-03': ['coffee'] },
      months: { '2027-02': [{ ink: '#1a2b3c', points: '1,2 3,4' }] },
      stickers: {
        '2027-02': [{ id: 'sticker-1', mascot: 'coffee', x: 0.3, y: 0.6, size: 52 }],
      },
    });
    vi.stubGlobal('localStorage', { getItem: () => value });
    const decorations = readCalendarDecorations('user-a');
    expect(decorations.days['2027-02-03'][0].mascot).toBe('coffee');
    expect(decorations.months['2027-02'][0].width).toBe(6);
    expect(decorations.stickers?.['2027-02'][0]).toEqual({
      id: 'sticker-1',
      mascot: 'coffee',
      x: 0.3,
      y: 0.6,
      size: 52,
    });
  });
});
