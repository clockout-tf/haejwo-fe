import type { Occurrence } from '@/shared/api/generated/types';

type CompanyFlowOccurrence = Pick<
  Occurrence,
  'schedule_version' | 'scheduled_at' | 'period_start' | 'period_end' | 'status'
>;

const statusLabels: Record<Occurrence['status'], string> = {
  scheduled: '예정',
  queued: '대기 중',
  started: '시작됨',
  cancelled: '취소됨',
};

export function CompanyFlowScheduleStatus({ occurrence }: { occurrence: CompanyFlowOccurrence }) {
  return (
    <section aria-label="회사 계산형 예약 회차 상태" className="item">
      <h3>예약 회차</h3>
      <dl>
        <dt>상태</dt>
        <dd>{statusLabels[occurrence.status]}</dd>
        <dt>고정 일정 버전</dt>
        <dd>v{occurrence.schedule_version}</dd>
        <dt>예정 시각</dt>
        <dd>{occurrence.scheduled_at}</dd>
        <dt>대상 기간</dt>
        <dd>
          {occurrence.period_start} – {occurrence.period_end}
        </dd>
      </dl>
    </section>
  );
}
