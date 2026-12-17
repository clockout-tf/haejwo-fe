import type { Absence } from '@/shared/api/generated/types';

export const absenceTypeLabels: Record<NonNullable<Absence['absence_type']>, string> = {
  vacation: '휴가',
  annual_leave: '연차',
  monthly_leave: '월차',
  half_day: '반차',
  unspecified: '미지정',
};
