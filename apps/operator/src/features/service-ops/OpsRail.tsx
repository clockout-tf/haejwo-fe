'use client';

import { useState } from 'react';
import { teamListData, useOpsTeams } from './api';
import type { OpsTab } from './ServiceOps';
import styles from './service-ops.module.css';

export const SHORTCUTS = [
  ['teams', '팀 등록', '정확한 이메일로 첫 팀 관리자 확인'],
  ['ai', '개인 AI 사용량', '사용자 1명 · UTC 최대 31일'],
  ['storage', '팀 필터 저장량', '단일·다중 소속 구분'],
] as const satisfies readonly (readonly [OpsTab, string, string])[];

export const AUDIT_TITLE = '운영 조회·변경·거부는 서버에서 감사됩니다.';
export const AUDIT_TEXT =
  '감사 저장이 실패하면 조회를 막고 변경을 되돌립니다. 권한 부여·회수는 이 화면이 아닌 운영 절차로만 처리합니다.';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function utcDayKey(year: number, month: number, day: number) {
  return `${year}-${month}-${day}`;
}

/** 이번 달 달력(UTC). 이미 불러온 팀 목록에서 삭제 예정일만 점으로 표시하고, 따로 서버를 조회하지 않는다. */
function OpsCalendar() {
  const now = new Date();
  const [view, setView] = useState({ year: now.getUTCFullYear(), month: now.getUTCMonth() });
  const { items } = teamListData(useOpsTeams(false));

  const purgeDays = new Set(
    items.flatMap((team) => {
      if (team.status !== 'retired' || !team.purge_due_at) return [];
      const date = new Date(team.purge_due_at);
      return [utcDayKey(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())];
    }),
  );
  const todayKey = utcDayKey(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const firstWeekday = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
  const dayCount = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const weekCount = Math.ceil((firstWeekday + dayCount) / 7);
  // 칸마다 고유한 키를 미리 붙인다(빈 칸은 위치로, 날짜 칸은 날짜로).
  const cells = Array.from({ length: weekCount * 7 }, (_, position) => {
    const day = position - firstWeekday + 1;
    return day >= 1 && day <= dayCount
      ? { key: utcDayKey(view.year, view.month, day), day }
      : { key: `blank-${position}`, day: 0 };
  });
  const weeks = Array.from({ length: weekCount }, (_, week) => cells.slice(week * 7, week * 7 + 7));

  function move(step: number) {
    setView(({ year, month }) => {
      const next = new Date(Date.UTC(year, month + step, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  const title = `${MONTHS[view.month]} ${view.year}`;

  return (
    <section className={styles.railSection} aria-label="달력">
      <div className={styles.railHead}>
        <h2 className={styles.calTitle}>{title}</h2>
        <span className={styles.calNav}>
          <button
            className={styles.calButton}
            type="button"
            aria-label="이전 달"
            onClick={() => move(-1)}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M13 8H3M7 4 3 8l4 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            className={styles.calButton}
            type="button"
            aria-label="다음 달"
            onClick={() => move(1)}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M3 8h10M9 4l4 4-4 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </span>
      </div>
      <table className={styles.calendar}>
        <caption className={styles.srOnly}>{`${view.year}년 ${view.month + 1}월 (UTC)`}</caption>
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].key}>
              {week.map(({ key, day }) => {
                if (!day) return <td key={key} />;
                const isToday = key === todayKey;
                const isPast =
                  Date.UTC(view.year, view.month, day) <
                  Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
                const hasPurge = purgeDays.has(key);
                return (
                  <td key={key}>
                    <span
                      className={
                        isToday ? styles.calToday : isPast ? styles.calPast : styles.calDay
                      }
                      aria-current={isToday ? 'date' : undefined}
                    >
                      {day}
                      {hasPurge && (
                        <>
                          <i className={styles.calDot} aria-hidden="true" />
                          <span className={styles.srOnly}> 팀 삭제 예정일</span>
                        </>
                      )}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.calLegend}>
        <span className={styles.legendItem}>
          <i className={styles.legendToday} aria-hidden="true" />
          오늘 (UTC)
        </span>
        <span className={styles.legendItem}>
          <i className={styles.legendPurge} aria-hidden="true" />
          불러온 팀의 삭제 예정일
        </span>
      </p>
    </section>
  );
}

export function OpsRail({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  return (
    <aside className={styles.rail} aria-label="달력과 바로 가기">
      <OpsCalendar />
      <section className={styles.railSection} aria-label="바로 가기">
        <div className={styles.railHead}>
          <h2>바로 가기</h2>
        </div>
        {SHORTCUTS.map(([target, title, hint]) => (
          <button
            key={target}
            className={styles.railShortcut}
            type="button"
            onClick={() => onNavigate(target)}
          >
            <span className={styles.railText}>
              <strong>{title}</strong>
              <small>{hint}</small>
            </span>
            <i className={styles.railArrow} aria-hidden="true">
              →
            </i>
          </button>
        ))}
      </section>
      <section className={styles.railAudit} aria-label="감사와 권한 경계">
        <strong>{AUDIT_TITLE}</strong>
        <p className={styles.railAuditText}>{AUDIT_TEXT}</p>
      </section>
    </aside>
  );
}
