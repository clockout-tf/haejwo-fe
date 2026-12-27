'use client';

import { useState } from 'react';
import { useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import type { Absence } from '@/shared/api/generated/types';
import { useAction, useCompleteList } from '@/shared/api/hooks';
import { useTheme } from '@/shared/theme/ThemeProvider';
import { QueryState, Result } from '@/shared/ui';
import { absenceTypeLabels } from '@/shared/ui/absence';
import { DeskMascot } from '@/shared/ui/DeskMascot';
import { AbsenceForm } from './AbsenceForm';

type DayParts = { year: number; month: number; day: number; hour: number; minute: number };

function partsIn(value: string | number | Date, timezone: string): DayParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const v = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(v.year),
    month: Number(v.month),
    day: Number(v.day),
    hour: Number(v.hour),
    minute: Number(v.minute),
  };
}

/** 날짜만 비교하기 위한 값(시간대와 무관한 달력 날짜) */
const dayKey = (year: number, month: number, day: number) => `${year}-${month}-${day}`;
const pad = (n: number) => String(n).padStart(2, '0');

const DAY_MS = 86_400_000;

/** 부재 기간이 덮는 첫날·마지막 날(UTC 자정 값, 부재 시간대의 달력 날짜). 자정에 끝나면 그날은 넣지 않는다. */
function coveredRange(absence: Absence) {
  const start = partsIn(absence.start_at, absence.timezone);
  const end = partsIn(absence.end_at, absence.timezone);
  const first = Date.UTC(start.year, start.month - 1, start.day);
  let last = Date.UTC(end.year, end.month - 1, end.day);
  if (end.hour === 0 && end.minute === 0 && last > first) last -= DAY_MS;
  return { first, last: Math.max(first, last) };
}

/** 부재 기간 중 보고 있는 달(year·month)에 들어가는 날짜들. 기간이 길어도 그 달만 센다. */
export function coveredDaysIn(absence: Absence, year: number, month: number) {
  const { first, last } = coveredRange(absence);
  const from = Math.max(first, Date.UTC(year, month - 1, 1));
  const to = Math.min(last, Date.UTC(year, month, 0));
  const days: number[] = [];
  for (let t = from; t <= to; t += DAY_MS) days.push(new Date(t).getUTCDate());
  return days;
}

/** 목록 한 줄의 제목과 아랫줄(시안 1: '연차 · 12월 29일 ~ 12월 31일' / '3일') */
export function describeAbsence(absence: Absence) {
  const label = absenceTypeLabels[absence.absence_type || 'unspecified'];
  const start = partsIn(absence.start_at, absence.timezone);
  const end = partsIn(absence.end_at, absence.timezone);
  const { first, last: lastValue } = coveredRange(absence);
  const count = Math.round((lastValue - first) / DAY_MS) + 1;
  if (count <= 1) {
    const half = absence.absence_type === 'half_day' ? (start.hour >= 12 ? ' 오후' : ' 오전') : '';
    return {
      title: `${label} · ${start.month}월 ${start.day}일${half}`,
      sub: `${pad(start.hour)}:${pad(start.minute)} ~ ${pad(end.hour)}:${pad(end.minute)}`,
    };
  }
  const last = new Date(lastValue);
  return {
    title: `${label} · ${start.month}월 ${start.day}일 ~ ${last.getUTCMonth() + 1}월 ${last.getUTCDate()}일`,
    sub: `${count}일`,
  };
}

function CalendarIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

/**
 * 시안 1(바이올렛) 휴가 관리: 왼쪽 등록 칸 + 내 휴가 일정, 오른쪽 달력.
 * 목록·등록·변경·해제는 서버의 부재 기간 API만 쓰고, 달력은 받은 목록으로만 칠한다.
 */
export function AbsenceBoard() {
  const user = useSession();
  const timezone = user?.timezone || 'Asia/Seoul';
  const q = useCompleteList('listAbsences', { query: { limit: 100 } });
  const action = useAction();
  const [editing, setEditing] = useState('');
  const items = q.data?.items ?? [];
  const today = partsIn(Date.now(), timezone);
  const [month, setMonth] = useState({ year: today.year, month: today.month });
  const { theme } = useTheme();

  const marks = new Map<string, 'off' | 'half'>();
  for (const absence of items)
    for (const day of coveredDaysIn(absence, month.year, month.month)) {
      const key = dayKey(month.year, month.month, day);
      if (absence.absence_type === 'half_day') {
        if (!marks.has(key)) marks.set(key, 'half');
      } else marks.set(key, 'off');
    }
  const firstWeekday = new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const todayValue = Date.UTC(today.year, today.month - 1, today.day);
  const move = (step: number) =>
    setMonth(({ year, month: m }) => {
      const next = new Date(Date.UTC(year, m - 1 + step, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 };
    });

  return (
    <div className="hz-abs">
      <div className="hz-abs-main">
        <section className="hz-abs-card" aria-labelledby="hz-abs-new">
          <div className="hz-abs-ch">
            <h2 id="hz-abs-new">부재 기간 등록</h2>
            <span className="hz-abs-zone">
              {timezone === 'Asia/Seoul' ? '서울 시간 기준' : `${timezone} 기준`}
            </span>
          </div>
          <AbsenceForm
            layout="row"
            timezone={timezone}
            submitLabel="부재 기간 등록"
            onSave={(body, key) => call('createAbsence', { body, key })}
          />
        </section>
        <section className="hz-abs-card" aria-labelledby="hz-abs-list">
          <div className="hz-abs-ch">
            <h2 id="hz-abs-list">내 휴가 일정</h2>
            {q.data && <span className="hz-abs-cnt">{items.length}건</span>}
          </div>
          <QueryState query={q}>
            {q.data && !items.length && <p className="hz-abs-empty">등록한 휴가가 없어요.</p>}
            {items.map((a) => {
              const { title, sub } = describeAbsence(a);
              return (
                <div key={a.id} className="hz-abs-item">
                  <div className="hz-abs-li">
                    <span className="hz-abs-ico">
                      <CalendarIcon />
                    </span>
                    <span className="hz-abs-t">
                      <b>
                        {/* 시작 시각을 기계가 읽을 수 있게 남긴다(화면 읽기·시험이 같은 휴가를 찾는 기준) */}
                        <time dateTime={a.start_at}>{title}</time>
                      </b>
                      <small>{sub}</small>
                    </span>
                    <span className="hz-abs-r">
                      <button
                        type="button"
                        className="hz-abs-ob"
                        aria-expanded={editing === a.id}
                        onClick={() => setEditing(editing === a.id ? '' : a.id)}
                      >
                        변경
                      </button>
                      <button
                        type="button"
                        className="hz-abs-ob"
                        disabled={action.busy}
                        onClick={() => {
                          if (confirm('부재 기간을 해제합니다.'))
                            void action.run(() =>
                              call('removeAbsence', { path: { absence_id: a.id } }),
                            );
                        }}
                      >
                        해제
                      </button>
                    </span>
                  </div>
                  {editing === a.id && (
                    <AbsenceForm
                      key={`${a.id}:${a.start_at}:${a.end_at}:${a.absence_type}`}
                      layout="row"
                      timezone={timezone}
                      absence={a}
                      submitLabel="변경 저장"
                      onSave={(body, key) =>
                        call('updateAbsence', { path: { absence_id: a.id }, body, key })
                      }
                      onDone={() => setEditing('')}
                    />
                  )}
                </div>
              );
            })}
          </QueryState>
          <Result error={action.error} notice={action.notice} />
        </section>
      </div>
      <aside className="hz-abs-pane" aria-labelledby="hz-abs-month">
        <div className="hz-abs-ch">
          <h2 id="hz-abs-month">
            {theme === 'cream' ? (
              // 에디토리얼: 눈에는 '2026.12.', 화면 읽기 프로그램에는 '2026년 12월'
              <>
                <span aria-hidden="true">{`${month.year}.${String(month.month).padStart(2, '0')}.`}</span>
                <span className="visually-hidden">
                  {month.year}년 {month.month}월
                </span>
              </>
            ) : (
              <>
                {month.year}년 {month.month}월
              </>
            )}
          </h2>
          <span className="hz-abs-nav">
            <button
              type="button"
              className="hz-abs-ob"
              aria-label="이전 달"
              onClick={() => move(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="hz-abs-ob"
              aria-label="다음 달"
              onClick={() => move(1)}
            >
              ›
            </button>
          </span>
        </div>
        <div className="hz-abs-cal">
          {['일', '월', '화', '수', '목', '금', '토'].map((w, i) => (
            <span key={w} className={i === 0 ? 'w sun' : 'w'} aria-hidden="true">
              {w}
            </span>
          ))}
          {Array.from({ length: firstWeekday }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 달 첫 주의 빈 칸은 순서가 곧 자리다
            <span key={`blank-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const value = Date.UTC(month.year, month.month - 1, day);
            const mark = marks.get(dayKey(month.year, month.month, day));
            const sunday = (firstWeekday + i) % 7 === 0;
            const classes = [
              'd',
              value < todayValue && !mark ? 'past' : '',
              value === todayValue ? 'now' : '',
              mark ?? '',
              sunday ? 'sun' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const label = mark === 'off' ? ', 휴가' : mark === 'half' ? ', 반차' : '';
            return (
              <span key={day} className={classes}>
                {day}
                {(value === todayValue || label) && (
                  <span className="visually-hidden">
                    {value === todayValue ? ' 오늘' : ''}
                    {label}
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <div className="hz-abs-lg" aria-hidden="true">
          <span>
            <i className="is-off" />
            휴가·연차
          </span>
          <span>
            <i className="is-half" />
            반차
          </span>
          <span>
            <i className="is-now" />
            오늘
          </span>
        </div>
        <div className="hz-abs-note">
          <DeskMascot name="cat-relax" width={44} height={42} />
          <p>
            휴가는 <b>미리 등록</b>해 두면 일정 확인이 쉬워요.
          </p>
        </div>
      </aside>
    </div>
  );
}
