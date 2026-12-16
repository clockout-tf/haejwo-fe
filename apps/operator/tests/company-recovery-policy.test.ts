import { expect, test } from 'vitest';
import { recoverableCompanyAdmin } from '../src/features/service-ops/company-recovery-policy';

test('회사 관리자 복구에는 관리자 공석과 활성 복구 대상이 필요하다', () => {
  expect(recoverableCompanyAdmin('admin_vacant', { active: true })).toBe(true);
  expect(recoverableCompanyAdmin('active', { active: true })).toBe(false);
  expect(recoverableCompanyAdmin('admin_vacant', { active: false })).toBe(false);
  expect(recoverableCompanyAdmin('admin_vacant', undefined)).toBe(false);
});
