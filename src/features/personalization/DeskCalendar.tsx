'use client';
import { useQueries } from '@tanstack/react-query';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { Occurrence } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { walkPages } from '@/shared/api/pagination';
import { ErrorState } from '@/shared/ui';
import { CalendarDrawing } from './CalendarDrawing';
import { Modal } from './Personalization';
import {
  type CalendarDecorations,
  deskMascots,
  type MascotId,
  readCalendarDecorations,
  writeCalendarDecorations,
} from './preferences';
import './personalization.css';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const palette = ['#7454a7', '#4f8064', '#b77c36'] as const;
type Ink = (typeof palette)[number];
const inkNames: Record<Ink, string> = {
  '#7454a7': '라벤더',
  '#4f8064': '세이지',
  '#b77c36': '꿀색',
};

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

export function DeskCalendar({ userId, timezone }: { userId: string; timezone: string }) {
  const today = todayInZone(timezone);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [tool, setTool] = useState<'sticker' | 'draw' | ''>('');
  const [ink, setInk] = useState<Ink>(palette[0]);
  const [decorations, setDecorations] = useState<CalendarDecorations>({ days: {}, months: {} });
  const scheduleQuery = usePagedApi(
    'listSchedules',
    { query: { limit: 100 } },
    open && Boolean(userId),
  );
  useEffect(() => {
    if (
      open &&
      scheduleQuery.hasNextPage &&
      !scheduleQuery.isFetchingNextPage &&
      !scheduleQuery.isFetchNextPageError
    )
      void scheduleQuery.fetchNextPage();
  }, [
    open,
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
      enabled: open && Boolean(userId),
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
  useEffect(() => {
    if (!userId) return;
    setDecorations(readCalendarDecorations(userId));
  }, [userId]);

  function save(next: CalendarDecorations) {
    setDecorations(next);
    if (userId) writeCalendarDecorations(userId, next);
  }

  function addSticker(pose: MascotId) {
    const existing = decorations.days[selected] || [];
    if (existing.length >= 5) return;
    save({
      ...decorations,
      days: {
        ...decorations.days,
        [selected]: [...existing, { id: crypto.randomUUID(), mascot: pose }],
      },
    });
  }

  function removeSticker(stickerId: string) {
    const nextStickers = (decorations.days[selected] || []).filter(
      (sticker) => sticker.id !== stickerId,
    );
    const days = { ...decorations.days };
    if (nextStickers.length) days[selected] = nextStickers;
    else delete days[selected];
    save({ ...decorations, days });
  }

  function saveStrokes(strokes: CalendarDecorations['months'][string]) {
    const months = { ...decorations.months };
    if (strokes.length) months[month] = strokes;
    else delete months[month];
    save({ ...decorations, months });
  }
  const monthStrokes = decorations.months[month] || [];

  function shiftMonth(delta: number) {
    const date = new Date(`${month}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    const next = isoDate(date).slice(0, 7);
    setMonth(next);
    setSelected(`${next}-01`);
  }

  const monthTitle = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
  }).format(new Date(`${month}-01T00:00:00Z`));
  return (
    <>
      <button
        type="button"
        className="personalization-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setSelected(today);
          setMonth(today.slice(0, 7));
          setOpen(true);
        }}
      >
        달력
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="내 일정 달력" wide>
        <div className="calendar-studio">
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
                <p className="calendar-studio-overline">기록 노트</p>
                <h3 aria-live="polite">{monthTitle}</h3>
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
              src="/desk-assets/calendar/stationery.webp"
              alt=""
              width={180}
              height={100}
              unoptimized
            />
          </header>
          <div className="calendar-workspace">
            <section className="calendar-sheet" aria-label={`${monthTitle} 일정 달력`}>
              <div className={`desk-calendar${tool === 'draw' ? ' is-drawing' : ''}`}>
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
                                alt=""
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
                  key={month + tool + open}
                  enabled={tool === 'draw'}
                  ink={ink}
                  strokes={monthStrokes}
                  onStroke={(stroke) => saveStrokes([...monthStrokes, stroke])}
                />
              </div>
            </section>
            <aside className="calendar-tool-tray" aria-label="달력 꾸미기 도구">
              <div className="calendar-tray-heading">
                <p className="calendar-studio-overline">선택한 날짜</p>
                <h3 aria-live="polite">
                  {Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일
                </h3>
              </div>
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
              </div>
              {tool === 'draw' && (
                <>
                  <fieldset className="calendar-ink-colors">
                    <legend>펜 색</legend>
                    {palette.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`calendar-ink-swatch${ink === color ? ' is-selected' : ''}`}
                        style={{ '--calendar-ink-color': color } as CSSProperties}
                        aria-label={`${inkNames[color]} 펜`}
                        aria-pressed={ink === color}
                        onClick={() => setInk(color)}
                      >
                        <span aria-hidden="true" />
                      </button>
                    ))}
                  </fieldset>
                  <button
                    type="button"
                    className="calendar-undo"
                    onClick={() => saveStrokes(monthStrokes.slice(0, -1))}
                    disabled={!monthStrokes.length}
                  >
                    <span aria-hidden="true">↶</span> 마지막 선 지우기
                  </button>
                </>
              )}
              {tool === 'sticker' && (
                <fieldset className="desk-calendar-palette">
                  <legend>날짜에 붙일 스티커</legend>
                  {deskMascots.map(({ id, label, image }) => (
                    <button
                      key={id}
                      type="button"
                      className="desk-calendar-sticker-choice"
                      onClick={() => addSticker(id)}
                      disabled={(decorations.days[selected] || []).length >= 5}
                      aria-label={`${label} 스티커 붙이기`}
                    >
                      <Image
                        src={`/desk-assets/mascots/${image}`}
                        alt=""
                        width={32}
                        height={32}
                        unoptimized
                      />
                      <span>{label}</span>
                    </button>
                  ))}
                </fieldset>
              )}
              {(decorations.days[selected] || []).length > 0 && (
                <fieldset className="desk-calendar-applied">
                  <legend>붙인 스티커</legend>
                  {(decorations.days[selected] || []).map((sticker) => (
                    <button
                      key={sticker.id}
                      type="button"
                      className="desk-calendar-applied-sticker"
                      onClick={() => removeSticker(sticker.id)}
                      aria-label={`${deskMascots.find((item) => item.id === sticker.mascot)?.label} 스티커 떼기`}
                    >
                      <Image
                        src={`/desk-assets/mascots/${deskMascots.find((item) => item.id === sticker.mascot)?.image}`}
                        alt=""
                        width={24}
                        height={24}
                        unoptimized
                      />
                      <span>떼기</span>
                    </button>
                  ))}
                </fieldset>
              )}
              <section className="calendar-agenda" aria-labelledby="calendar-agenda-title">
                <h4 id="calendar-agenda-title">이날 일정</h4>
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
                {scheduleQuery.isPending && <p role="status">일정 불러오는 중</p>}
                {scheduleQuery.error && <ErrorState error={scheduleQuery.error} />}
                {occurrencesLoading && !scheduleQuery.isPending && (
                  <p role="status">일정 항목 불러오는 중</p>
                )}
                {occurrenceError && <ErrorState error={occurrenceError} />}
                {!monthEvents.get(selected)?.length &&
                  !scheduleQuery.isPending &&
                  !scheduleQuery.error &&
                  !occurrencesLoading &&
                  !occurrenceError && <p className="calendar-agenda-empty">일정 없음</p>}
              </section>
            </aside>
          </div>
        </div>
      </Modal>
    </>
  );
}
