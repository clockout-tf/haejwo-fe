'use client';
import { useQueries } from '@tanstack/react-query';
import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Occurrence } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { walkPages } from '@/shared/api/pagination';
import { ErrorState } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { supportedTimezone } from '@/shared/ui/timezone';
import { CalendarDrawing } from './CalendarDrawing';
import { CalendarStickers } from './CalendarStickers';
import {
  type CalendarDecorations,
  type CalendarSticker,
  deskMascots,
  type MascotId,
  readCalendarDecorations,
  writeCalendarDecorations,
} from './preferences';
import './personalization.css';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const defaultInk = '#7454a7';

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function dateInZone(date: string, timezone: string): string | null {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export function monthGrid(month: string) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const offset = first.getUTCDay();
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const count = Math.ceil((offset + lastDay) / 7) * 7;
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), index - offset + 1));
    return isoDate(day);
  });
}

function todayInZone(timezone: string) {
  return dateInZone(new Date().toISOString(), timezone) || new Date().toISOString().slice(0, 10);
}

export function DeskCalendar({
  userId,
  timezone: configuredZone,
  checklist,
}: {
  userId: string;
  timezone: string;
  checklist: ReactNode;
}) {
  const timezone = supportedTimezone(configuredZone) ?? 'UTC';
  const [today, setToday] = useState(() => todayInZone(timezone));
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [tool, setTool] = useState<'sticker' | 'draw' | 'erase' | ''>('');
  const [ink, setInk] = useState<string>(defaultInk);
  const [hex, setHex] = useState<string>(defaultInk);
  const [inkWidth, setInkWidth] = useState(6);
  const [recentColors, setRecentColors] = useState<string[]>([defaultInk]);
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [storageConflict, setStorageConflict] = useState(false);
  const savedSnapshot = useRef('');
  const calendarRef = useRef<HTMLDivElement>(null);
  const [decorations, setDecorations] = useState<CalendarDecorations>({ days: {}, months: {} });
  const scheduleQuery = usePagedApi('listSchedules', { query: { limit: 100 } }, Boolean(userId));
  useEffect(() => {
    if (
      scheduleQuery.hasNextPage &&
      !scheduleQuery.isFetchingNextPage &&
      !scheduleQuery.isFetchNextPageError
    )
      void scheduleQuery.fetchNextPage();
  }, [
    scheduleQuery.fetchNextPage,
    scheduleQuery.hasNextPage,
    scheduleQuery.isFetchingNextPage,
    scheduleQuery.isFetchNextPageError,
  ]);
  const schedules = scheduleQuery.data?.items || [];
  const occurrenceQueries = useQueries({
    queries: schedules.map((schedule) => ({
      queryKey: ['listOccurrences', userId, schedule.id, 'calendar'],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const occurrences: Occurrence[] = [];
        for await (const item of walkPages(
          'listOccurrences',
          {
            path: { schedule_id: schedule.id },
            query: { limit: 100 },
            expectedUserId: userId,
          },
          signal,
        ))
          occurrences.push(item);
        return occurrences;
      },
      enabled: Boolean(userId),
      retry: false,
    })),
  });
  const occurrenceError = occurrenceQueries.find((query) => query.error)?.error;
  const occurrencesLoading = occurrenceQueries.some((query) => query.isPending);
  const occurrences = occurrenceQueries.flatMap((query) => query.data || []);
  const monthEvents = useMemo(() => {
    const map = new Map<string, Occurrence[]>();
    for (const event of occurrences) {
      if (event.status === 'cancelled') continue;
      const day = dateInZone(event.scheduled_at, timezone);
      if (!day?.startsWith(month)) continue;
      map.set(day, [...(map.get(day) || []), event]);
    }
    return map;
  }, [month, occurrences, timezone]);
  const monthDays = useMemo(() => monthGrid(month), [month]);
  const save = useCallback(
    (next: CalendarDecorations) => {
      if (!userId || loadedFor !== userId) return;
      const current = readCalendarDecorations(userId);
      if (JSON.stringify(current) !== savedSnapshot.current) {
        savedSnapshot.current = JSON.stringify(current);
        setDecorations(current);
        setStorageConflict(true);
        return;
      }
      setDecorations(next);
      const saved = writeCalendarDecorations(userId, next);
      if (saved) savedSnapshot.current = JSON.stringify(readCalendarDecorations(userId));
      setStorageError(!saved);
      setStorageConflict(false);
    },
    [loadedFor, userId],
  );
  useEffect(() => {
    const refreshToday = () => setToday(todayInZone(timezone));
    refreshToday();
    const timer = window.setInterval(refreshToday, 60_000);
    return () => window.clearInterval(timer);
  }, [timezone]);
  useEffect(() => {
    if (!userId) return;
    const load = () => {
      const current = readCalendarDecorations(userId);
      savedSnapshot.current = JSON.stringify(current);
      setDecorations(current);
    };
    load();
    setLoadedFor(userId);
    setStorageError(false);
    setStorageConflict(false);
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === `haejwo.calendar.decorations:${userId}`) load();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [userId]);

  useEffect(() => {
    if (loadedFor !== userId || !userId) return;
    const legacyDates = Object.keys(decorations.days).filter((day) => day.startsWith(month));
    if (!legacyDates.length) return;
    const frame = requestAnimationFrame(() => {
      const calendar = calendarRef.current;
      const bounds = calendar?.getBoundingClientRect();
      if (!calendar || !bounds?.width || !bounds.height) return;
      const cells = [...calendar.querySelectorAll<HTMLElement>('[data-calendar-date]')];
      const days = { ...decorations.days };
      const converted: CalendarSticker[] = [];
      for (const date of legacyDates) {
        const cell = cells.find((element) => element.dataset.calendarDate === date);
        if (!cell) continue;
        const rect = cell.getBoundingClientRect();
        for (const [index, sticker] of (days[date] || []).entries()) {
          converted.push({
            ...sticker,
            x: Math.max(
              0,
              Math.min(1, (rect.left + rect.width / 2 + index * 5 - bounds.left) / bounds.width),
            ),
            y: Math.max(
              0,
              Math.min(1, (rect.top + rect.height / 2 + index * 5 - bounds.top) / bounds.height),
            ),
            size: 32,
          });
        }
        delete days[date];
      }
      if (!converted.length) return;
      const next = {
        ...decorations,
        days,
        stickers: {
          ...decorations.stickers,
          [month]: [...(decorations.stickers?.[month] || []), ...converted],
        },
      };
      save(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [decorations, loadedFor, month, userId, save]);

  function selectInk(value: string) {
    const color = value.toLowerCase();
    setInk(color);
    setHex(color);
    setRecentColors((colors) => [color, ...colors.filter((item) => item !== color)].slice(0, 6));
  }

  const monthStickers = decorations.stickers?.[month] || [];

  function saveStickers(stickers: CalendarSticker[]) {
    const sheets = { ...decorations.stickers };
    if (stickers.length) sheets[month] = stickers;
    else delete sheets[month];
    save({ ...decorations, stickers: sheets });
  }

  function addSticker(mascot: MascotId) {
    const sticker = { id: crypto.randomUUID(), mascot, x: 0.5, y: 0.5, size: 48 };
    saveStickers([...monthStickers, sticker]);
    setSelectedSticker(sticker.id);
  }

  function saveStrokes(strokes: CalendarDecorations['months'][string]) {
    const months = { ...decorations.months };
    if (strokes.length) months[month] = strokes;
    else delete months[month];
    save({ ...decorations, months });
  }
  const monthStrokes = decorations.months[month] || [];

  function clearDecorations() {
    if (!window.confirm('이번 달의 낙서와 스티커를 지웁니다. 일정은 그대로 유지됩니다.')) return;
    const days = Object.fromEntries(
      Object.entries(decorations.days).filter(([day]) => !day.startsWith(month)),
    );
    const months = { ...decorations.months };
    const stickers = { ...decorations.stickers };
    delete months[month];
    delete stickers[month];
    save({ ...decorations, days, months, stickers });
    setSelectedSticker(null);
  }

  function shiftMonth(delta: number) {
    const date = new Date(`${month}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    const next = isoDate(date).slice(0, 7);
    setMonth(next);
    setSelected(`${next}-01`);
    setSelectedSticker(null);
  }

  const monthTitle = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
  }).format(new Date(`${month}-01T00:00:00Z`));
  return (
    <div className="calendar-studio">
      <div className="calendar-workspace">
        <section className="calendar-sheet" aria-label={`${monthTitle} 일정 달력`}>
          <header className="calendar-studio-heading">
            <div className="calendar-month-switcher">
              <button
                type="button"
                className="calendar-month-step"
                aria-label="이전 달"
                onClick={() => shiftMonth(-1)}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <div>
                <p className="calendar-title">
                  내 일정 달력{timezone !== configuredZone && ' (UTC)'}
                </p>
                <h2 aria-live="polite">
                  {/* 모든 테마: 눈에는 '2026.12.', 화면 읽기 프로그램에는 '2026년 12월' */}
                  <span aria-hidden="true">{`${month.replace('-', '.')}.`}</span>
                  <span className="visually-hidden">{monthTitle}</span>
                </h2>
              </div>
              <button
                type="button"
                className="calendar-month-step"
                aria-label="다음 달"
                onClick={() => shiftMonth(1)}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
            <Image
              className="calendar-stationery-art"
              src="/desk-assets/mascots/schedule.webp"
              alt="시계 아래 책상에서 일정을 챙기는 고양이"
              title="시계 아래 책상에서 일정을 챙기는 고양이"
              width={180}
              height={100}
              unoptimized
            />
          </header>
          <div
            ref={calendarRef}
            className={`desk-calendar${tool === 'draw' || tool === 'erase' ? ' is-drawing' : ''}`}
          >
            <div className="desk-calendar-weekdays" aria-hidden="true">
              {weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="desk-calendar-days">
              {monthDays.map((day) => {
                const dayEvents = monthEvents.get(day) || [];
                const stickers = decorations.days[day] || [];
                const inMonth = day.startsWith(month);
                const num = Number(day.slice(-2));
                const label = `${Number(day.slice(5, 7))}월 ${num}일${day === today ? ', 오늘' : ''}${dayEvents.length ? `, 일정 ${dayEvents.length}건` : ''}${stickers.length ? `, 스티커 ${stickers.length}개` : ''}`;
                return (
                  <button
                    key={day}
                    type="button"
                    data-calendar-date={day}
                    className={`desk-calendar-day${inMonth ? '' : ' is-outside'}${day === today ? ' is-today' : ''}${day === selected ? ' is-selected' : ''}`}
                    aria-label={label}
                    aria-pressed={day === selected}
                    aria-current={day === today ? 'date' : undefined}
                    onClick={() => {
                      setSelected(day);
                      if (!inMonth) setMonth(day.slice(0, 7));
                    }}
                  >
                    <span className="desk-calendar-day-number">{num}</span>
                    {dayEvents.length > 0 && (
                      <span className="desk-calendar-event-dot" aria-hidden="true" />
                    )}
                    {stickers.length > 0 && (
                      <span className="desk-calendar-stickers" aria-hidden="true">
                        {stickers.map((sticker) => (
                          <Image
                            key={sticker.id}
                            src={`/desk-assets/mascots/${deskMascots.find((item) => item.id === sticker.mascot)?.image}`}
                            alt={`${deskMascots.find((item) => item.id === sticker.mascot)?.label ?? ''} 스티커`}
                            title={`${deskMascots.find((item) => item.id === sticker.mascot)?.label ?? ''} 스티커`}
                            width={20}
                            height={20}
                            unoptimized
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <CalendarDrawing
              key={month + tool}
              enabled={tool === 'draw'}
              erasing={tool === 'erase'}
              ink={ink}
              width={inkWidth}
              strokes={monthStrokes}
              onStroke={(stroke) => saveStrokes([...monthStrokes, stroke])}
              onErase={(id) => saveStrokes(monthStrokes.filter((stroke) => stroke.id !== id))}
            />
            <CalendarStickers
              stickers={monthStickers}
              editable={tool === 'sticker'}
              selectedId={selectedSticker}
              onSelect={setSelectedSticker}
              onChange={(sticker) =>
                saveStickers(monthStickers.map((item) => (item.id === sticker.id ? sticker : item)))
              }
            />
          </div>
          <section className="calendar-agenda" aria-labelledby="calendar-agenda-title">
            <h3 id="calendar-agenda-title">이날 일정</h3>
            {monthEvents.get(selected)?.map((event) => {
              const schedule = schedules.find((item) => item.id === event.schedule_id);
              const time = new Intl.DateTimeFormat('ko-KR', {
                timeZone: timezone,
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(event.scheduled_at));
              return (
                <article className="calendar-agenda-item" key={event.id}>
                  <time dateTime={event.scheduled_at}>{time}</time>
                  <span>
                    {schedule?.config.frequency === 'weekly'
                      ? '주간'
                      : schedule?.config.frequency === 'monthly'
                        ? '월간'
                        : '일간'}{' '}
                    일정 ·{' '}
                    {event.status === 'scheduled'
                      ? '예정'
                      : event.status === 'queued'
                        ? '대기'
                        : '시작됨'}
                  </span>
                </article>
              );
            })}
            {scheduleQuery.isPending && <LoadingSkeleton variant="line" label="일정 불러오는 중" />}
            {scheduleQuery.error && <ErrorState error={scheduleQuery.error} />}
            {occurrencesLoading && !scheduleQuery.isPending && (
              <LoadingSkeleton variant="line" label="일정 항목 불러오는 중" />
            )}
            {occurrenceError && <ErrorState error={occurrenceError} />}
            {!monthEvents.get(selected)?.length &&
              !scheduleQuery.isPending &&
              !scheduleQuery.error &&
              !occurrencesLoading &&
              !occurrenceError && <p className="calendar-agenda-empty">일정 없음</p>}
          </section>
        </section>
        <div className="calendar-sidebar">
          {checklist}
          <aside className="calendar-tool-tray" aria-label="달력 꾸미기 도구">
            <div className="calendar-tray-heading">
              <h2>꾸미기 도구</h2>
              <p className="calendar-studio-overline">
                선택한 날짜:{' '}
                <span aria-live="polite">
                  {Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일
                </span>
              </p>
            </div>
            {storageConflict && (
              <p role="status">
                다른 탭에서 달력 꾸미기가 변경되었습니다. 최신 상태를 불러왔습니다. 다시 적용해
                주세요.
              </p>
            )}
            {storageError && (
              <p className="error" role="alert">
                꾸미기를 저장하지 못했습니다. 현재 화면에서만 보이며 새로고침하면 사라질 수
                있습니다.
              </p>
            )}
            <div className="calendar-tool-buttons" role="toolbar" aria-label="꾸미기 도구">
              <button
                type="button"
                className={`calendar-tool-button${tool === 'sticker' ? ' is-active' : ''}`}
                aria-pressed={tool === 'sticker'}
                onClick={() => setTool(tool === 'sticker' ? '' : 'sticker')}
              >
                <span aria-hidden="true">✦</span> 스티커
              </button>
              <button
                type="button"
                className={`calendar-tool-button${tool === 'draw' ? ' is-active' : ''}`}
                aria-label="그리기"
                aria-pressed={tool === 'draw'}
                onClick={() => setTool(tool === 'draw' ? '' : 'draw')}
              >
                <span aria-hidden="true">✎</span> 펜
              </button>
              <button
                type="button"
                className={`calendar-tool-button${tool === 'erase' ? ' is-active' : ''}`}
                aria-pressed={tool === 'erase'}
                onClick={() => setTool(tool === 'erase' ? '' : 'erase')}
              >
                <span aria-hidden="true">⌫</span> 지우개
              </button>
            </div>
            {tool === 'draw' && (
              <>
                <div className="calendar-ink-controls">
                  <label>
                    펜 색상
                    <input
                      aria-label="펜 색상"
                      type="color"
                      value={ink}
                      onChange={(event) => selectInk(event.target.value)}
                    />
                  </label>
                  <label>
                    HEX 색상
                    <input
                      aria-label="HEX 색상"
                      value={hex}
                      maxLength={7}
                      spellCheck={false}
                      aria-invalid={!/^#[0-9a-f]{6}$/i.test(hex)}
                      onChange={(event) => {
                        const value = event.target.value;
                        setHex(value);
                        if (/^#[0-9a-f]{6}$/i.test(value)) selectInk(value);
                      }}
                    />
                  </label>
                  <label>
                    펜 굵기
                    <input
                      aria-label="펜 굵기"
                      type="range"
                      min="2"
                      max="30"
                      value={inkWidth}
                      onChange={(event) => setInkWidth(Number(event.target.value))}
                    />
                  </label>
                </div>
                <fieldset className="calendar-recent-colors">
                  <legend>최근 사용한 색상</legend>
                  {recentColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`calendar-ink-swatch${ink === color ? ' is-selected' : ''}`}
                      aria-pressed={ink === color}
                      aria-label={`${color} 색상 선택`}
                      onClick={() => selectInk(color)}
                    >
                      <span style={{ '--calendar-ink-color': color } as CSSProperties} />
                    </button>
                  ))}
                </fieldset>
              </>
            )}
            {tool === 'sticker' && (
              <fieldset className="desk-calendar-palette">
                <legend>캘린더 스티커</legend>
                {deskMascots.map(({ id, label, image }) => (
                  <button
                    key={id}
                    type="button"
                    className="desk-calendar-sticker-choice"
                    onClick={() => addSticker(id)}
                    aria-label={`${label} 스티커 붙이기`}
                  >
                    <Image
                      src={`/desk-assets/mascots/${image}`}
                      alt={`${label} 스티커`}
                      title={`${label} 스티커`}
                      width={32}
                      height={32}
                      unoptimized
                    />
                  </button>
                ))}
              </fieldset>
            )}
            {tool === 'sticker' && (
              <>
                <p className="muted">스티커를 끌어 달력 안의 원하는 곳에 붙입니다.</p>
                <button
                  type="button"
                  className="calendar-undo"
                  disabled={
                    !selectedSticker || !monthStickers.some((item) => item.id === selectedSticker)
                  }
                  onClick={() => {
                    saveStickers(monthStickers.filter((item) => item.id !== selectedSticker));
                    setSelectedSticker(null);
                  }}
                >
                  선택한 스티커 삭제
                </button>
              </>
            )}
            <button
              type="button"
              className="calendar-undo"
              disabled={!monthStrokes.length && !monthStickers.length}
              onClick={clearDecorations}
            >
              꾸미기 초기화
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
