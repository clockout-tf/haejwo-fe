import { expect, test } from 'vitest';
import {
  administrationAllowed,
  assetPreviewCurrent,
  personalDocumentCopyRequest,
} from '@/features/company-admin/company-admin-policy';
import { recoverableCompanyAdmin } from '@/features/service-ops/company-recovery-policy';

test('회사 관리자 메뉴는 활성 회사의 활성 관리자에게만 표시한다', () => {
  expect(administrationAllowed('active', { active: true, is_admin: true })).toBe(true);
  expect(administrationAllowed('active', { active: true, is_admin: false })).toBe(false);
  expect(administrationAllowed('active', { active: false, is_admin: true })).toBe(false);
  expect(administrationAllowed('admin_vacant', { active: true, is_admin: true })).toBe(false);
});

test('다른 자원 또는 회사 버전의 삭제 미리보기와 만료된 미리보기는 확인할 수 없다', () => {
  const resource = { kind: 'document', id: 'resource-a' } as const;
  const preview = {
    resource,
    expected_company_revision: 9,
    impact_digest: 'digest',
    affected_items: 1,
    expires_at: '2027-01-01T00:00:00Z',
  };
  const now = Date.parse('2026-12-11T00:00:00Z');
  expect(assetPreviewCurrent(preview, resource, 9, now)).toBe(true);
  expect(assetPreviewCurrent(preview, { ...resource, id: 'resource-b' }, 9, now)).toBe(false);
  expect(assetPreviewCurrent(preview, resource, 10, now)).toBe(false);
  expect(assetPreviewCurrent(preview, resource, 9, Date.parse(preview.expires_at))).toBe(false);
});

test('회사 관리자 복구에는 관리자 공석과 활성 복구 대상이 필요하다', () => {
  expect(recoverableCompanyAdmin('admin_vacant', { active: true })).toBe(true);
  expect(recoverableCompanyAdmin('active', { active: true })).toBe(false);
  expect(recoverableCompanyAdmin('admin_vacant', { active: false })).toBe(false);
  expect(recoverableCompanyAdmin('admin_vacant', undefined)).toBe(false);
});

test('회사 복제는 확인한 직접 입력 자료의 고정 버전을 사용한다', () => {
  const company = { status: 'active', revision: 7 } as const;
  const direct = {
    source_id: null,
    latest_version_id: 'personal-version',
    copy_to_company_allowed: true,
  };
  expect(personalDocumentCopyRequest(company, direct, false)).toBeUndefined();
  expect(
    personalDocumentCopyRequest(company, { ...direct, copy_to_company_allowed: undefined }, true),
  ).toBeUndefined();
  expect(
    personalDocumentCopyRequest(company, { ...direct, source_id: 'external' }, true),
  ).toBeUndefined();
  expect(
    personalDocumentCopyRequest(company, { ...direct, latest_version_id: null }, true),
  ).toBeUndefined();
  expect(
    personalDocumentCopyRequest({ ...company, status: 'admin_vacant' }, direct, true),
  ).toBeUndefined();
  expect(personalDocumentCopyRequest(company, direct, true)).toEqual({
    source_document_version_id: 'personal-version',
    expected_company_revision: 7,
    org_id: null,
    confirm_company_copy: true,
  });
});
