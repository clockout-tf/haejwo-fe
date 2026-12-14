import { expect, test } from 'vitest';
import { companyWorkSummaryQuery } from '@/features/company-admin/company-work-summary';

test('회사 업무 요약은 한국 날짜 전체와 선택한 회사 팀만 조회한다', () => {
  expect(companyWorkSummaryQuery('2026-12-01', '2026-12-11', 'team')).toEqual({
    start_at: '2026-11-30T15:00:00.000Z',
    end_at: '2026-12-11T15:00:00.000Z',
    org_id: 'team',
  });
  expect(companyWorkSummaryQuery('2026-12-11', '2026-12-11', '')).toEqual({
    start_at: '2026-12-10T15:00:00.000Z',
    end_at: '2026-12-11T15:00:00.000Z',
  });
});

test('회사 업무 요약은 유효한 날짜가 없거나 순서가 잘못되면 요청하지 않는다', () => {
  expect(companyWorkSummaryQuery('', '2026-12-11', '')).toBeUndefined();
  expect(companyWorkSummaryQuery('2026-12-13', '2026-12-11', '')).toBeUndefined();
  expect(companyWorkSummaryQuery('2026-02-30', '2026-03-01', '')).toBeUndefined();
});
