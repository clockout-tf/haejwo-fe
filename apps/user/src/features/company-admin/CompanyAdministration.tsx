'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { TemplateRegistrationPanel } from '@/features/settings';
import type { CompanyMember, MyCompany } from '@/shared/api/generated/types';
import { walkPages } from '@/shared/api/pagination';
import { QueryState } from '@/shared/ui';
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
  const [active, setActive] = useState<Section>('소속과 팀');
  const roster = useQuery({
    queryKey: ['listCompanyMembers', { company_id: company.id }, 'directory'],
    queryFn: async ({ signal }) => {
      const members: CompanyMember[] = [];
      for await (const member of walkPages(
        'listCompanyMembers',
        { path: { company_id: company.id }, query: { limit: 100 } },
        signal,
      ))
        members.push(member);
      return members;
    },
    retry: false,
  });
  const members = roster.data ?? [];
  const eligible = members.filter((member) => member.active);
  return (
    <div className="company-workspace">
      <fieldset className="admin-sections" aria-label="회사 관리 업무">
        {sections.map((section) => (
          <button
            key={section}
            type="button"
            aria-pressed={active === section}
            onClick={() => setActive(section)}
          >
            {section}
          </button>
        ))}
      </fieldset>
      <div hidden={active === '사용량'}>
        <QueryState query={roster}>
          <div hidden={active !== '소속과 팀'}>
            <CompanyMembers company={company} items={members} />
            <CompanyTeams company={company} members={eligible} />
          </div>
          <div hidden={active !== '업무와 일정'}>
            <CompanyWorkSummary scope={scope} members={members} />
          </div>
          <div hidden={active !== '자료와 양식'}>
            <CompanyAssets company={company} members={eligible} />
            <TemplateRegistrationPanel companyId={company.id} />
          </div>
        </QueryState>
      </div>
      {active === '사용량' && <CompanyUsagePanel companyId={company.id} />}
    </div>
  );
}
