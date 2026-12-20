'use client';

import { useState } from 'react';
import { Modal } from '@/features/personalization';
import { companyScheduleReassignment } from '@/features/workflow/company-schedule';
import { call } from '@/shared/api/client';
import type { Company, CompanyMember, Schedule } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';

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
        {!schedules.length && !query.hasNextPage && (
          <Empty text="이 회사의 정기 일정이 없습니다." />
        )}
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
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const { config } = schedule;
  const current = members.find(({ user_id }) => user_id === schedule.assignee_user_id);
  const assignee =
    current?.display_name ?? (schedule.assignee_user_id ? '이름 확인 필요' : '미배정');
  const interval = { daily: '매일', weekly: '매주', monthly: '매월' }[config.frequency];
  const day =
    config.frequency === 'weekly' && config.weekday != null
      ? `${'월화수목금토일'[config.weekday]}요일`
      : config.frequency === 'monthly' && config.month_day != null
        ? `${config.month_day}일`
        : '';
  const timing = [interval, day, config.local_time].filter(Boolean).join(' ');
  return (
    <section className="item company-schedule">
      <div>
        <strong>{timing}</strong>{' '}
        <span className="muted">
          ({config.timezone}) · {config.enabled ? '활성' : '중지'}
        </span>
        <p>담당자 {assignee}</p>
        {config.enabled && <small>일정을 중지한 후 담당자를 변경할 수 있습니다.</small>}
      </div>
      <button
        type="button"
        className="secondary"
        aria-haspopup="dialog"
        disabled={config.enabled}
        onClick={() => {
          setSaved(false);
          setEditing(true);
        }}
      >
        담당자 재배정
      </button>
      {editing && (
        <ReassignScheduleDialog
          company={company}
          schedule={schedule}
          members={members}
          summary={`${timing} · 현재 담당자 ${assignee}`}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setSaved(true);
          }}
        />
      )}
      {saved && (
        <CompletionToast label="담당자를 변경했습니다. 새 담당자가 일정을 확인한 뒤 직접 재개할 수 있습니다." />
      )}
    </section>
  );
}

function ReassignScheduleDialog({
  company,
  members,
  schedule,
  summary,
  onSaved,
  onClose,
}: {
  company: Company;
  members: CompanyMember[];
  schedule: Schedule;
  summary: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [assigneeId, setAssigneeId] = useState('');
  const action = useAction();
  const candidates = members.filter(
    ({ active, user_id }) => active && user_id !== schedule.assignee_user_id,
  );
  const command = companyScheduleReassignment(company, schedule, assigneeId);
  const eligible = candidates.some(({ user_id }) => user_id === assigneeId);
  function close() {
    if (!action.busy) onClose();
  }
  return (
    <Modal title="일정 담당자 재배정" open iconClose onClose={close}>
      <p>{summary}</p>
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!eligible || !command) return;
          const saved = await action.run(
            () =>
              call('reassignCompanySchedule', {
                path: { company_id: company.id, schedule_id: schedule.id },
                body: command,
              }),
            '',
          );
          if (saved) onSaved();
        }}
      >
        <label>
          새 일정 담당자
          <select
            required
            disabled={action.busy}
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
          >
            <option value="">담당자를 선택합니다</option>
            {candidates.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.display_name}
              </option>
            ))}
          </select>
        </label>
        <small>
          재배정하면 기존 입력 자료, 저장 위치, 수신자 설정이 초기화됩니다. 새 담당자가 설정을
          확인하고 일정을 재개해야 합니다.
        </small>
        <Result error={action.error} notice="" />
        <div className="company-actions">
          <button type="button" className="secondary" disabled={action.busy} onClick={close}>
            취소
          </button>
          <button type="submit" disabled={!eligible || !command || action.busy}>
            일정 담당자 재배정
          </button>
        </div>
      </form>
    </Modal>
  );
}
