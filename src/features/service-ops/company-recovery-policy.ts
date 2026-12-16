import type { Company, CompanyMember } from '@/shared/api/operator-generated/types';

export function recoverableCompanyAdmin(
  status: Company['status'],
  replacement: Pick<CompanyMember, 'active'> | undefined,
): boolean {
  return status === 'admin_vacant' && replacement?.active === true;
}
