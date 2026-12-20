import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import {
  InputRoleSourceMappings,
  inputRoleMappingsForStart,
  updateInputRoleMapping,
} from '@/features/workflow/InputRoleSourceMappings';
import type { InputRole, InputRoleMapping, Source } from '@/shared/api/generated/types';

const roles: InputRole[] = [
  {
    id: 'ledger',
    display_name: '원장 자료',
    guidance: '승인된 원장 CSV 폴더를 선택합니다.',
    formats: ['csv'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: true,
  },
  {
    id: 'notes',
    formats: ['text_document'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: false,
  },
];

const sources: Source[] = [
  {
    id: 'source-one',
    kind: 'drive',
    purpose: 'input',
    locator: '재무/원장',
    status: 'active',
    classification_defaults: [],
  },
];

test('역할별 폴더와 제목 조건을 표시하고 개별 입력 연결을 대신하지 않는다', () => {
  const html = renderToStaticMarkup(
    createElement(InputRoleSourceMappings, {
      roles,
      sources,
      selectedSourceIds: ['source-one'],
      value: [],
      onChange: vi.fn(),
    }),
  );

  expect(html).toContain('자료 역할별 자동 수집');
  expect(html).toContain('원장 자료');
  expect(html).toContain('승인된 원장 CSV 폴더를 선택합니다.');
  expect(html).toContain('notes');
  expect(html).toContain('같은 폴더에 여러 파일이 있다면 역할별 제목 조건으로 구분하세요.');
});

test('폴더 해제는 해당 역할의 매핑을 제거하고 역할별 제목 조건은 유지한다', () => {
  const current: InputRoleMapping[] = [
    { role_id: 'ledger', source_ids: ['source-one'], title_query: 'ledger' },
  ];

  expect(updateInputRoleMapping(current, 'ledger', [], 'ledger')).toEqual([]);
  expect(
    updateInputRoleMapping(current, 'ledger', ['source-one', 'source-one'], 'ledger 2026'),
  ).toEqual([{ role_id: 'ledger', source_ids: ['source-one'], title_query: 'ledger 2026' }]);
});

test('같은 폴더의 역할별 조건은 별도 매핑으로 유지한다', () => {
  const ledger = updateInputRoleMapping([], 'ledger', ['source-one'], 'ledger');

  expect(updateInputRoleMapping(ledger, 'notes', ['source-one'], 'notes')).toEqual([
    { role_id: 'ledger', source_ids: ['source-one'], title_query: 'ledger' },
    { role_id: 'notes', source_ids: ['source-one'], title_query: 'notes' },
  ]);
});

test('OpenAPI 최대 소스 수를 넘는 매핑은 시작 요청에서 fail-closed 한다', () => {
  const sourceIds = Array.from({ length: 21 }, (_, index) => `source-${index}`);
  const mapping: InputRoleMapping = {
    role_id: 'ledger',
    source_ids: sourceIds,
    title_query: '',
  };

  expect(inputRoleMappingsForStart(roles, sourceIds, [mapping])).toEqual([]);
});

test('시작 요청에는 선택 소스와 일치하는 역할 매핑만 보낸다', () => {
  const mappings: InputRoleMapping[] = [
    { role_id: 'ledger', source_ids: ['source-one'], title_query: '2026 ledger' },
    { role_id: 'unknown-role', source_ids: ['source-one'], title_query: '' },
    { role_id: 'notes', source_ids: ['removed-source'], title_query: '' },
  ];

  expect(inputRoleMappingsForStart(roles, ['source-one'], mappings)).toEqual([
    { role_id: 'ledger', source_ids: ['source-one'], title_query: '2026 ledger' },
  ]);
});
