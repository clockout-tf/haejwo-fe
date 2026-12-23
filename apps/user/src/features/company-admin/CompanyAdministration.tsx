'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { TemplateRegistrationPanel } from '@/features/settings';
import { ApiError } from '@/shared/api/client';
import type { MyCompany } from '@/shared/api/generated/types';
import { fetchPage } from '@/shared/api/pagination';
import { QueryState } from '@/shared/ui';
import { useHistoryPages } from '@/shared/ui/HistoryRange';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { useVisitedSection } from '@/shared/ui/useVisitedSection';
import { CompanyAssets } from './CompanyAssets';
import { CompanyMembers } from './CompanyMembers';
import { CompanyTeams } from './CompanyTeams';
import { CompanyUsagePanel } from './CompanyUsagePanel';
import { CompanyWorkSummary } from './CompanyWorkSummary';
import './company-admin.css';

const sections = ['소속과 팀', '업무와 일정', '자료와 양식', '사용량'] as const;
type Section = (typeof sections)[number];

export function CompanyAdministration({ scope }: { scope: MyCompany }) {
  const { company } = scope;
  const { active, visited, select } = useVisitedSection<Section>('소속과 팀');
  const roster = useInfiniteQuery({
    queryKey: ['listCompanyMembers', { company_id: company.id }, 'directory-pages'],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      fetchPage(
        'listCompanyMembers',
        { path: { company_id: company.id }, query: { limit: 1000 } },
        pageParam,
        signal,
      ),
    getNextPageParam: (last, _pages, _param, params) => {
      if (last.next_cursor && params.includes(last.next_cursor)) return undefined;
      return last.next_cursor ?? undefined;
    },
    retry: false,
  });
  const pending = useHistoryPages(true, roster);
  const cursor = roster.data?.pages.at(-1)?.next_cursor;
  const repeated = cursor && roster.data?.pageParams.includes(cursor);
  const members = roster.data?.pages.flatMap((page) => page.items) ?? [];
  const eligible = members.filter((member) => member.active);
  return (
    <div className="company-workspace">
      <fieldset className="admin-sections" aria-label="회사 관리 업무">
        {sections.map((section) => (
          <button
            key={section}
            type="button"
            aria-pressed={active === section}
            onClick={() => select(section)}
          >
            {section}
          </button>
        ))}
      </fieldset>
      <div hidden={active === '사용량'}>
        <QueryState
          query={
            repeated
              ? {
                  ...roster,
                  error: new ApiError('목록 상태가 변경되었습니다. 다시 조회해야 합니다.'),
                }
              : roster
          }
        >
          <div hidden={active !== '소속과 팀'}>
            <div inert={pending} aria-busy={pending}>
              <CompanyMembers company={company} items={members} />
            </div>
            {!pending && <CompanyTeams company={company} members={eligible} />}
          </div>
          {pending && active !== '소속과 팀' && <LoadingSkeleton />}
          <div hidden={active !== '업무와 일정'}>
            {!pending && visited.includes('업무와 일정') && (
              <CompanyWorkSummary scope={scope} members={members} />
            )}
          </div>
          <div hidden={active !== '자료와 양식'}>
            {!pending && visited.includes('자료와 양식') && (
              <>
                <CompanyAssets company={company} members={eligible} />
                <TemplateRegistrationPanel companyId={company.id} />
              </>
            )}
          </div>
        </QueryState>
      </div>
      {active === '사용량' && <CompanyUsagePanel companyId={company.id} />}
    </div>
  );
}
