import type { Dashboard } from '@/shared/api/generated/types';
import { administrationAllowed } from './company-admin-policy';
import { independentAdminTeamIds } from './company-team-membership';

export function adminScope(
  adminIds: readonly string[],
  contexts: Dashboard['company_contexts'],
  view: string | null,
) {
  const companies =
    contexts?.filter((item) => administrationAllowed(item.company.status, item.membership)) ?? [];
  const independent = independentAdminTeamIds(adminIds, contexts);
  const companyMode = companies.length > 0 && (independent.length === 0 || view === 'company');
  return { companies, independent, companyMode };
}
