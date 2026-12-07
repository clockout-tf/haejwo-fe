'use client';

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { isBoardTheme, useOpsThemeValue } from './OpsTheme';
import styles from './service-ops.module.css';

/** 날짜는 모두 'YYYY-MM-DD'(UTC) 문자열로 주고받는다. */
const DAY_MS = 86_400_000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function toTime(value: string): number {
  return Date.parse(`${value}T00:00:00.000Z`);
}

function toValue(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function addDays(value: string, days: number): string {
  return toValue(toTime(value) + days * DAY_MS);
}

function formatDay(value: string): string {
  const date = new Date(toTime(value));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}. ${m}. ${d} (${WEEKDAYS[date.getUTCDay()]})`;
}

function clamp(value: string, min?: string, max?: string): string {
  if (min && value < min) return min;
  if (max && value > max) return max;
  return value;
}

type DateInputProps = {
  label: string;
  value: string;
  min?: string;
  max?: string;
  /** 보드 달력에서 시작~종료 사이를 옅게 칠할 때 쓴다 */
  rangeStart?: string;
  rangeEnd?: string;
  onChange: (value: string) => void;
};

/**
 * 기간 입력칸. 시안 2는 브라우저 기본 날짜 입력을 그대로 쓰고,
 * 보드 테마(시안 5)는 브라우저 달력 팝업의 모양을 바꿀 수 없어서 직접 그린 달력을 연다.
 */
export function OpsDateInput(props: DateInputProps) {
  const theme = useOpsThemeValue();
  if (!isBoardTheme(theme)) {
    const { label, value, min, max, onChange } = props;
    return (
      <label>
        {label}
        <input
          type="date"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    );
  }
  return <BoardDatePicker {...props} />;
}

function BoardDatePicker({
  label,
  value,
  min,
  max,
  rangeStart,
  rangeEnd,
  onChange,
}: DateInputProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [focusDay, setFocusDay] = useState(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const focusDate = new Date(toTime(focusDay));
  const year = focusDate.getUTCFullYear();
  const month = focusDate.getUTCMonth();
  const firstOfMonth = Date.UTC(year, month, 1);
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const leading = new Date(firstOfMonth).getUTCDay();
  const prevMonthLast = toValue(firstOfMonth - DAY_MS);
  const nextMonthFirst = toValue(Date.UTC(year, month + 1, 1));
  const canPrev = !min || prevMonthLast >= min;
  const canNext = !max || nextMonthFirst <= max;

  // 바깥을 누르면 닫는다.
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  // 열려 있는 동안 키보드 초점을 고른(옮긴) 날짜에 둔다.
  useEffect(() => {
    if (!open) return;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [open, focusDay]);

  function openPicker() {
    setFocusDay(clamp(value, min, max));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function choose(day: string) {
    onChange(day);
    close();
  }

  function moveMonth(step: number) {
    const date = new Date(toTime(focusDay));
    const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step + 1, 0));
    const day = Math.min(date.getUTCDate(), lastDay.getUTCDate());
    setFocusDay(clamp(toValue(target + (day - 1) * DAY_MS), min, max));
  }

  function onDayKey(event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (event.key in moves) {
      event.preventDefault();
      setFocusDay(clamp(addDays(focusDay, moves[event.key]), min, max));
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      moveMonth(event.key === 'PageUp' ? -1 : 1);
    }
  }

  const cells: (string | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toValue(firstOfMonth + i * DAY_MS)),
  ];
  const today = toValue(Date.now() - (Date.now() % DAY_MS));

  return (
    <div className={styles.dateField} ref={rootRef}>
      <span id={`${id}-label`}>{label}</span>
      <button
        ref={triggerRef}
        className={styles.dateTrigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? setOpen(false) : openPicker())}
      >
        <span id={`${id}-value`}>{formatDay(value)}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>

      {open && (
        <div
          className={styles.datePop}
          role="dialog"
          aria-label={`${label} 고르기`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              close();
            }
          }}
        >
          <div className={styles.dateHead}>
            <button
              className={styles.dateNav}
              type="button"
              aria-label="이전 달"
              disabled={!canPrev}
              onClick={() => moveMonth(-1)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
            <strong className={styles.dateTitle} aria-live="polite">
              {year}년 {month + 1}월
            </strong>
            <button
              className={styles.dateNav}
              type="button"
              aria-label="다음 달"
              disabled={!canNext}
              onClick={() => moveMonth(1)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </div>

          <div className={styles.dateWeek} aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day} className={styles.dateWeekDay}>
                {day}
              </span>
            ))}
          </div>

          <div className={styles.dateGrid} ref={gridRef}>
            {cells.map((day, index) =>
              day === null ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: 달 첫날 앞 빈칸은 순서만 의미가 있다
                <span key={`blank-${index}`} />
              ) : (
                <button
                  key={day}
                  type="button"
                  className={styles.dateDay}
                  data-day={day}
                  data-selected={day === value || undefined}
                  data-in-range={
                    (rangeStart && rangeEnd && day > rangeStart && day < rangeEnd) || undefined
                  }
                  data-edge={day === rangeStart || day === rangeEnd || undefined}
                  data-today={day === today || undefined}
                  aria-pressed={day === value}
                  aria-label={formatDay(day)}
                  tabIndex={day === focusDay ? 0 : -1}
                  disabled={(min !== undefined && day < min) || (max !== undefined && day > max)}
                  onClick={() => choose(day)}
                  onKeyDown={onDayKey}
                >
                  {Number(day.slice(8))}
                </button>
              ),
            )}
          </div>

          <div className={styles.dateFoot}>
            <span>UTC 기준</span>
            <button
              className={styles.dateToday}
              type="button"
              disabled={(min !== undefined && today < min) || (max !== undefined && today > max)}
              onClick={() => choose(today)}
            >
              오늘
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
