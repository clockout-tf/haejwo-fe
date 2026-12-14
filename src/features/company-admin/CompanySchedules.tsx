'use client';

import { useState } from 'react';
import { companyScheduleReassignment } from '@/features/workflow/company-schedule';
import { call } from '@/shared/api/client';
import type { Company, CompanyMember, Schedule } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';

export function CompanySchedules({
  company,
  members,
}: {
  company: Company;
  members: CompanyMember[];
}) {
  const query = usePagedApi('listSchedules', { query: { limit: 100 } });
  const schedules =
    query.data?.items.filter(
      ({ config }) =>
        config.defaults.work_context?.kind === 'company' &&
        config.defaults.work_context.company_id === company.id,
    ) ?? [];
  return (
    <Panel title="회사 정기 일정">
      <QueryState query={query}>
        {!schedules.length && <Empty text="이 회사의 정기 일정이 없습니다." />}
        {schedules.map((schedule) => (
          <CompanySchedule
            key={schedule.id}
            company={company}
            members={members}
            schedule={schedule}
          />
        ))}
        <PageMore query={query} />
      </QueryState>
    </Panel>
  );
}

function CompanySchedule({
  company,
  members,
  schedule,
}: {
  company: Company;
  members: CompanyMember[];
  schedule: Schedule;
}) {
  const [assigneeId, setAssigneeId] = useState('');
  const action = useAction();
  const current = members.find(({ user_id }) => user_id === schedule.assignee_user_id);
  const candidates = members.filter(
    ({ active, user_id }) => active && user_id !== schedule.assignee_user_id,
  );
  const command = companyScheduleReassignment(company, schedule, assigneeId);
  const eligible = candidates.some(({ user_id }) => user_id === assigneeId);
  return (
    <section className="item">
      <p>
        시작 시각 {schedule.config.local_time} ({schedule.config.timezone}) ·{' '}
        {schedule.config.enabled ? '활성' : '중지'}
      </p>
      <p>담당자 {current?.display_name ?? '현재 회사 구성원 아님'}</p>
      {!schedule.config.enabled && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            if (!eligible || !command) return;
            void action.run(async () => {
              await call('reassignCompanySchedule', {
                path: { company_id: company.id, schedule_id: schedule.id },
                body: command,
              });
              setAssigneeId('');
            }, '담당자를 변경했습니다. 새 담당자가 일정을 확인한 뒤 직접 재개할 수 있습니다.');
          }}
        >
          <label>
            새 일정 담당자
            <select
              required
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              <option value="">담당자를 선택하세요</option>
              {candidates.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.display_name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={!eligible || action.busy}>
            일정 담당자 재배정
          </button>
        </form>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
