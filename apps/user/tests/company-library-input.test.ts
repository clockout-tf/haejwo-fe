import { expect, test } from 'vitest';
import { companyLibrarySelection } from '@/features/workflow/CompanyLibraryInput';
import type { InputRole } from '@/shared/api/generated/types';

const roles: InputRole[] = [
  {
    id: 'sales',
    display_name: '매출 자료',
    guidance: '매출 기록이 포함된 CSV 자료',
    formats: ['csv'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: true,
  },
  {
    id: 'finance',
    display_name: '재무 자료',
    guidance: '재무 기록이 포함된 CSV 자료',
    formats: ['csv'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: false,
  },
];

test('계산형 회사 자료는 선택한 회사 버전과 유효한 역할을 함께 전달한다', () => {
  expect(companyLibrarySelection('version-1', 'finance', roles)).toEqual({
    source_kind: 'company_library',
    company_document_version_id: 'version-1',
    role_id: 'finance',
  });
});

test('복수 역할에서 역할 미선택·잘못된 역할·이미 소진된 역할은 요청을 만들지 않는다', () => {
  expect(companyLibrarySelection('version-1', '', roles)).toBeUndefined();
  expect(companyLibrarySelection('version-1', 'unknown', roles)).toBeUndefined();
  expect(companyLibrarySelection('version-1', '', [])).toBeUndefined();
});

test('단일 계산 역할은 기본 선택하고 일반 양식에는 역할을 보내지 않는다', () => {
  expect(companyLibrarySelection('version-1', '', [roles[0]])).toEqual({
    source_kind: 'company_library',
    company_document_version_id: 'version-1',
    role_id: 'sales',
  });
  expect(companyLibrarySelection('version-1', '', undefined)).toEqual({
    source_kind: 'company_library',
    company_document_version_id: 'version-1',
  });
});

test('회사 문서 버전이 없으면 자료 선택 요청을 만들지 않는다', () => {
  expect(companyLibrarySelection('', '', undefined)).toBeUndefined();
});
