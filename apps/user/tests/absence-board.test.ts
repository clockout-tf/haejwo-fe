import { describe, expect, it } from 'vitest';
import { coveredDaysIn, describeAbsence } from '@/features/settings/AbsenceBoard';
import type { Absence } from '@/shared/api/generated/types';

const absence = (start_at: string, end_at: string, absence_type: Absence['absence_type']) =>
  ({ id: 'a1', start_at, end_at, timezone: 'Asia/Seoul', absence_type }) satisfies Absence;

describe('휴가 관리 목록·달력 날짜 계산', () => {
  // 서버는 부재 기간 길이를 제한하지 않는다(400일을 넘는 기간도 그대로 받는다).
  const long = absence('2026-12-01T00:00:00Z', '2028-03-01T00:00:00Z', 'annual_leave');

  it('400일을 넘는 기간도 목록의 마지막 날과 일수를 원래 기간으로 계산한다', () => {
    // 서울 시간 2026-12-01 09:00 ~ 2028-03-01 09:00: 2026-12-01부터 2028-03-01까지 457일
    expect(describeAbsence(long)).toEqual({
      title: '연차 · 12월 1일 ~ 3월 1일',
      sub: '457일',
    });
  });

  it('400일을 넘는 기간도 보고 있는 달의 휴가 날짜를 모두 칠한다', () => {
    // 2028년 2월(윤년 29일)은 기간 안이다
    expect(coveredDaysIn(long, 2028, 2)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
    expect(coveredDaysIn(long, 2028, 3)).toEqual([1]);
    expect(coveredDaysIn(long, 2028, 4)).toEqual([]);
    expect(coveredDaysIn(long, 2026, 11)).toEqual([]);
  });

  it('부재 시간대 자정에 끝나는 기간은 끝 날을 넣지 않는다', () => {
    // 서울 2026-12-29 00:00 ~ 2027-01-01 00:00 → 12월 29·30·31일, 3일
    const short = absence('2026-12-28T15:00:00Z', '2026-12-31T15:00:00Z', 'vacation');
    expect(describeAbsence(short)).toEqual({ title: '휴가 · 12월 29일 ~ 12월 31일', sub: '3일' });
    expect(coveredDaysIn(short, 2026, 12)).toEqual([29, 30, 31]);
    expect(coveredDaysIn(short, 2027, 1)).toEqual([]);
  });

  it('하루 안의 반차는 날짜와 오전·오후, 시각으로 보여 준다', () => {
    const half = absence('2026-12-30T04:00:00Z', '2026-12-30T08:00:00Z', 'half_day');
    expect(describeAbsence(half)).toEqual({
      title: '반차 · 12월 30일 오후',
      sub: '13:00 ~ 17:00',
    });
    expect(coveredDaysIn(half, 2026, 12)).toEqual([30]);
  });
});
