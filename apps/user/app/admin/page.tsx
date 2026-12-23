'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useSession } from '@/features/auth';
import { CompanyAdministration } from '@/features/company-admin';
import { adminScope } from '@/features/company-admin/admin-scope';
import { TeamWorkspace } from '@/features/team-admin';
import { useApi } from '@/shared/api/hooks';
import { Panel } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { MemberSessionGate } from '../member-session-gate';
import './admin.css';

function Admin() {
  const user = useSession();
  const params = useSearchParams();
  const dashboard = useApi('getDashboard', {}, !!user);
  const { companies, independent, companyMode } = adminScope(
    user?.admin_org_ids ?? [],
    dashboard.data?.company_contexts,
    params.get('view'),
  );
  const [org, setOrg] = useState('');
  const [companyId, setCompanyId] = useState('');
  const scope = companies.find((item) => item.company.id === companyId) ?? companies[0];
  const selectedOrg = independent.includes(org) ? org : independent[0];
  if (dashboard.isPending)
    return (
      <main>
        <LoadingSkeleton variant="page" label="관리 권한을 확인하고 있습니다." />
      </main>
    );
  if (dashboard.error)
    return (
      <main className="workspace">
        <Panel title="관리 권한을 확인하지 못했습니다.">
          <p role="alert">회사와 팀 정보를 불러오지 못했습니다.</p>
          <button
            type="button"
            disabled={dashboard.isFetching}
            onClick={() => void dashboard.refetch()}
          >
            다시 조회
          </button>
        </Panel>
      </main>
    );
  if (!user || (!selectedOrg && companies.length === 0))
    return (
      <main>
        <Panel title="접근 권한이 없습니다.">
          <a href="/">메인으로 →</a>
        </Panel>
      </main>
    );

  return (
    <main className="workspace admin-workdesk">
      <div className="workspace-heading admin-heading">
        <h1>{companyMode ? '회사 관리자' : '팀 관리자'}</h1>
        {companyMode ? (
          <div className="admin-org">
            {companies.length === 1 ? (
              <strong className="admin-company-name">{scope.company.name}</strong>
            ) : (
              <label>
                관리할 회사
                <select
                  value={scope.company.id}
                  onChange={(event) => setCompanyId(event.target.value)}
                >
                  {companies.map(({ company }) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        ) : (
          independent.length > 1 && (
            <div className="admin-org">
              <label>
                관리 팀
                <select value={selectedOrg} onChange={(event) => setOrg(event.target.value)}>
                  {independent.map((id, index) => (
                    <option key={id} value={id}>
                      독립 팀 {index + 1} · {id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )
        )}
      </div>
      {companyMode ? (
        <CompanyAdministration key={scope.company.id} scope={scope} />
      ) : (
        <TeamWorkspace key={selectedOrg} orgId={selectedOrg} />
      )}
    </main>
  );
}
export default function Page() {
  return (
    <MemberSessionGate>
      <Suspense
        fallback={<LoadingSkeleton variant="page" label="관리 권한을 확인하고 있습니다." />}
      >
        <Admin />
      </Suspense>
    </MemberSessionGate>
  );
}
