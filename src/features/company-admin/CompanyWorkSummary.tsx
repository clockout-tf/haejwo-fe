'use client';

import { useState } from 'react';
import type { MyCompany } from '@/shared/api/generated/types';
import { useApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Status } from '@/shared/ui';
import { companyWorkSummaryQuery } from './company-work-summary';

export function CompanyWorkSummary({ scope }: { scope: MyCompany }) {
  const [today] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()),
  );
  const [start, setStart] = useState(`${today.slice(0, 7)}-01`);
  const [end, setEnd] = useState(today);
  const [team, setTeam] = useState('');
  const [query, setQuery] = useState(() => companyWorkSummaryQuery(start, end, ''));
  const filters = companyWorkSummaryQuery(start, end, team);
  const summary = useApi(
    'getCompanyWorkSummary',
    { path: { company_id: scope.company.id }, query: query ?? { start_at: '', end_at: '' } },
    !!query,
  );
  const statuses = Object.entries(summary.data?.counts_by_status ?? {});
  return (
    <Panel title="기간별 회사 업무">
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (filters) setQuery(filters);
        }}
      >
        <label>
          업무 생성 시작일 (한국 시간)
          <input
            type="date"
            required
            value={start}
            max={end}
            onChange={(event) => setStart(event.target.value)}
          />
        </label>
        <label>
          업무 생성 종료일 (한국 시간)
          <input
            type="date"
            required
            value={end}
            min={start}
            onChange={(event) => setEnd(event.target.value)}
          />
        </label>
        <label>
          집계할 팀
          <select value={team} onChange={(event) => setTeam(event.target.value)}>
            <option value="">회사 전체</option>
            {scope.teams
              .filter((item) => item.status === 'active')
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
        <button type="submit" disabled={!filters || summary.isFetching}>
          업무 현황 조회
        </button>
      </form>
      <QueryState query={summary}>
        {summary.data && (
          <ul aria-label="최근 업무 상태별 건수">
            {statuses.map(([status, count]) => (
              <li key={status}>
                {status === 'unassigned' ? '미배정' : <Status value={status} />}{' '}
                {count.toLocaleString('ko-KR')}건
              </li>
            ))}
          </ul>
        )}
        {summary.data && !statuses.length && <Empty text="이 기간에 생성한 업무가 없습니다." />}
      </QueryState>
    </Panel>
  );
}
