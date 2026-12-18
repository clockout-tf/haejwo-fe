import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CompanyFlowScheduleStatus } from '@/features/workflow/CompanyFlowScheduleStatus';
import type { Occurrence } from '@/shared/api/generated/types';

const occurrence: Pick<
  Occurrence,
  'schedule_version' | 'scheduled_at' | 'period_start' | 'period_end' | 'status'
> = {
  schedule_version: 4,
  scheduled_at: '2026-12-21T09:00:00+09:00',
  period_start: '2026-12-14',
  period_end: '2026-12-20',
  status: 'queued',
};

test('서버 Occurrence의 일정 버전·예정 시각·기간·상태만 표시한다', () => {
  const markup = renderToStaticMarkup(createElement(CompanyFlowScheduleStatus, { occurrence }));

  expect(markup).toContain('대기 중');
  expect(markup).toContain('v4');
  expect(markup).toContain('2026-12-21T09:00:00+09:00');
  expect(markup).toContain('2026-12-14 – 2026-12-20');
  expect(markup).not.toContain('양식');
  expect(markup).not.toContain('계산 역할');
});

test('실제 Occurrence 상태값을 한국어로 구분한다', () => {
  const statuses: Array<[Occurrence['status'], string]> = [
    ['scheduled', '예정'],
    ['queued', '대기 중'],
    ['started', '시작됨'],
    ['cancelled', '취소됨'],
  ];

  for (const [status, label] of statuses) {
    const markup = renderToStaticMarkup(
      createElement(CompanyFlowScheduleStatus, { occurrence: { ...occurrence, status } }),
    );
    expect(markup).toContain(label);
  }
});
