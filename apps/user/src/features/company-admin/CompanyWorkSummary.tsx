'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyMember,
  CompanyWorkItem,
  MyCompany,
} from '@/shared/api/generated/types';
import { useAction, useApi, useCompleteList, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import { CompanySchedules } from './CompanySchedules';
import { companyWorkSummaryQuery } from './company-work-summary';

const seoulDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'Asia/Seoul' });
export function CompanyWorkSummary({
  scope,
  members,
}: {
  scope: MyCompany;
  members: CompanyMember[];
}) {
  const [reassignments, setReassignments] = useState(0);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [today] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()),
  );
  const [start, setStart] = useState(`${today.slice(0, 7)}-01`);
  const [end, setEnd] = useState(today);
  const [team, setTeam] = useState('');
  const [query, setQuery] = useState(() => companyWorkSummaryQuery(start, end, ''));
  const filters = companyWorkSummaryQuery(start, end, team);
  const filtersChanged =
    filters?.start_at !== query?.start_at ||
    filters?.end_at !== query?.end_at ||
    filters?.org_id !== query?.org_id;
  const [submitted, setSubmitted] = useState(false);
  const teams = useCompleteList('listCompanyTeams', {
    path: { company_id: scope.company.id },
    query: { limit: 100 },
  });
  const workflows = usePagedApi('listCompanyWorkflows', {
    path: { company_id: scope.company.id },
    query: { limit: 50, ...query },
  });
  const items =
    workflows.data?.items.filter((item) => !blockedOnly || item.status === 'blocked') ?? [];
  const teamName = query?.org_id
    ? (teams.data?.items.find((item) => item.id === query.org_id)?.name ?? '선택한 팀')
    : '회사 전체';
  return (
    <>
      <Panel title="기간별 회사 업무">
        <form
          className="company-controls company-work-filters"
          onSubmit={(event) => {
            event.preventDefault();
            if (!filters || workflows.isFetching) return;
            setSubmitted(true);
            if (filtersChanged) setQuery(filters);
            else void workflows.refetch();
          }}
        >
          <label>
            업무 생성 시작일
            <input
              type="date"
              required
              value={start}
              max={end}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label>
            업무 생성 종료일
            <input
              type="date"
              required
              value={end}
              min={start}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
          <label>
            조회할 팀
            <select value={team} onChange={(event) => setTeam(event.target.value)}>
              <option value="">회사 전체</option>
              {teams.data?.items
                .filter((item) => item.status === 'active')
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          <button type="submit" disabled={!filters || workflows.isFetching}>
            {workflows.isFetching ? '조회 중…' : '업무 현황 조회'}
          </button>
        </form>
        {teams.isError && (
          <div>
            <Result error={teams.error} notice="" />
            <button type="button" onClick={() => void teams.refetch()}>
              팀 목록 다시 조회
            </button>
          </div>
        )}
        <div className="company-work-toolbar">
          <span className="muted" role="status">
            {query && filtersChanged ? (
              <>
                적용 중 · {teamName} · {seoulDate.format(Date.parse(query.start_at))} ~{' '}
                {seoulDate.format(Date.parse(query.end_at) - 1)} (한국 시간)
              </>
            ) : submitted && workflows.isSuccess && !workflows.isFetching ? (
              <>
                조회 완료 ·{' '}
                {new Date(workflows.dataUpdatedAt).toLocaleTimeString('ko-KR', {
                  timeZone: 'Asia/Seoul',
                })}
              </>
            ) : null}
          </span>
          <label className="row">
            <input
              type="checkbox"
              checked={blockedOnly}
              onChange={(event) => setBlockedOnly(event.target.checked)}
            />
            해결 필요만 보기
          </label>
        </div>
        {reassignments > 0 && (
          <CompletionToast
            key={reassignments}
            label="담당자를 변경했습니다. 새 담당자가 업무를 인수할 수 있습니다."
          />
        )}
        <QueryState query={workflows}>
          {!items.length && (
            <Empty
              text={
                workflows.hasNextPage
                  ? '불러온 목록에 해당 업무가 없습니다. 더 보기를 눌러 다음 업무를 확인할 수 있습니다.'
                  : blockedOnly
                    ? '해결이 필요한 업무가 없습니다.'
                    : '선택한 기간과 팀에 해당하는 업무가 없습니다.'
              }
            />
          )}
          {items.length > 0 && (
            <table className="company-work-table" aria-label="회사 업무 목록">
              <thead>
                <tr>
                  <th scope="col">업무명</th>
                  <th scope="col">상태</th>
                  <th scope="col">담당자</th>
                </tr>
              </thead>
              {items.map((item) => (
                <CompanyWork
                  key={item.workflow_id}
                  company={scope.company}
                  item={item}
                  onReassigned={() => setReassignments((count) => count + 1)}
                  onRefresh={() => void workflows.refetch()}
                  members={members}
                />
              ))}
            </table>
          )}
          <PageMore query={workflows} />
        </QueryState>
      </Panel>
      <CompanySchedules company={scope.company} members={members} />
    </>
  );
}

function CompanyWork({
  company,
  item,
  onReassigned,
  onRefresh,
  members,
}: {
  company: Company;
  item: CompanyWorkItem;
  onReassigned: () => void;
  onRefresh: () => void;
  members: CompanyMember[];
}) {
  const [assignee, setAssignee] = useState('');
  const action = useAction();
  const run = useApi(
    'getRun',
    { path: { run_id: item.run_id ?? '' } },
    item.status === 'blocked' && !!item.run_id,
  );
  const canReassign =
    run.data?.blocked_stage === 'assignee_unavailable' &&
    run.data.state_version === item.state_version;
  const candidates = members.filter(
    (member) => member.active && member.user_id !== item.assignee_user_id,
  );
  const currentName =
    members.find((member) => member.user_id === item.assignee_user_id)?.display_name ??
    (item.assignee_user_id ? '이름 확인 필요' : '미배정');
  const selected = candidates.find((member) => member.user_id === assignee);
  function reassign() {
    if (!selected || !canReassign || action.busy) return;
    void action.run(async () => {
      await call('reassignCompanyWorkflow', {
        path: { company_id: company.id, workflow_id: item.workflow_id },
        body: {
          expected_company_revision: company.revision,
          expected_state_version: item.state_version,
          assignee_user_id: selected.user_id,
        },
      });
      setAssignee('');
      onReassigned();
    }, '');
  }
  return (
    <tbody>
      <tr>
        <th scope="row">{item.title}</th>
        <td>
          <Status value={item.status} />
        </td>
        <td>
          {item.status === 'blocked' && canReassign ? (
            <div className="company-reassign">
              <select
                aria-label="새 담당자"
                disabled={action.busy || !candidates.length}
                value={selected?.user_id ?? ''}
                onChange={(event) => setAssignee(event.target.value)}
              >
                <option value="">{currentName}</option>
                {candidates.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="업무 담당자 재배정"
                disabled={action.busy || !selected}
                onClick={reassign}
              >
                재배정
              </button>
            </div>
          ) : item.status === 'blocked' && run.isError ? (
            <>
              <Result error={run.error} notice="" />
              <button type="button" onClick={() => void run.refetch()}>
                상태 다시 확인
              </button>
            </>
          ) : item.status === 'blocked' &&
            run.data &&
            run.data.state_version !== item.state_version ? (
            <button type="button" onClick={onRefresh}>
              업무 목록 새로고침
            </button>
          ) : (
            currentName
          )}
        </td>
      </tr>
      {action.error != null && (
        <tr>
          <td colSpan={3}>
            <Result error={action.error} notice="" />
          </td>
        </tr>
      )}
    </tbody>
  );
}
