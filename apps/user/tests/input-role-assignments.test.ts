import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import {
  canEditRoleSelection,
  type InputCandidate,
  type InputRole,
  InputRoleAssignments,
  inputRoleName,
  isRoleAssignmentReady,
  missingRequiredRoles,
  resolveInitialRoleAssignments,
  roleSelectionRequest,
  submitRoleSelection,
  updateRoleAssignment,
} from '@/features/workflow/InputRoleAssignments';
import type { InputRole as ApiInputRole, InputItem } from '@/shared/api/generated/types';

const roles: InputRole[] = [
  { id: 'summary', display_name: '요약', required: true },
  { id: 'reference', display_name: '참고', required: false },
];

const candidates: InputCandidate[] = [
  { id: 'direct-1', label: '직접 입력', roleId: 'summary', valid: true, sourceKind: 'direct' },
  {
    id: 'library-1',
    label: '회사 자료',
    roleId: 'reference',
    valid: true,
    sourceKind: 'company_library',
  },
];

describe('자료 역할 연결', () => {
  test('선택 해제는 역할 연결을 제거하고 빈 값이 섞인 선택은 버린다', () => {
    const existing = [{ roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '제목' }];
    expect(updateRoleAssignment(existing, 'summary', [], '')).toEqual([]);
    expect(updateRoleAssignment(existing, 'summary', ['', 'direct-1'], '제목')).toEqual([
      { roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '제목' },
    ]);
    expect(updateRoleAssignment(existing, 'summary', [''], '')).toEqual([]);
  });

  test('유효 후보가 하나뿐인 역할만 자동 연결한다', () => {
    expect(resolveInitialRoleAssignments(roles, candidates)).toEqual([
      { roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '' },
      { roleId: 'reference', sourceIds: ['library-1'], titleQuery: '' },
    ]);
  });

  test('후보가 없거나 여러 개인 역할은 자동 연결하지 않는다', () => {
    const ambiguous = [
      ...candidates,
      {
        id: 'direct-2',
        label: '두 번째 직접 입력',
        roleId: 'summary',
        valid: true,
        sourceKind: 'recording' as const,
      },
    ];
    expect(resolveInitialRoleAssignments(roles, ambiguous)).toEqual([
      { roleId: 'reference', sourceIds: ['library-1'], titleQuery: '' },
    ]);
    expect(resolveInitialRoleAssignments(roles, candidates.slice(1))).toEqual([
      { roleId: 'reference', sourceIds: ['library-1'], titleQuery: '' },
    ]);
  });

  test('서버 준비 상태만 다음 단계의 게이트이고 누락 필수 역할은 수정 안내로 표시한다', () => {
    const incomplete = { roles, candidates, readiness: 'ready' as const, assignments: [] };
    expect(isRoleAssignmentReady(incomplete)).toBe(true);
    expect(missingRequiredRoles(incomplete).map((role) => role.id)).toEqual(['summary']);
    expect(missingRequiredRoles({ ...incomplete, roles: roles.slice(1) })).toEqual([]);
    expect(
      isRoleAssignmentReady({
        roles,
        candidates,
        readiness: 'ready',
        assignments: [{ roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '' }],
      }),
    ).toBe(true);
    expect(
      isRoleAssignmentReady({
        roles,
        candidates,
        readiness: 'blocked',
        assignments: [{ roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '' }],
      }),
    ).toBe(false);
  });

  test('편집 권한과 실행 중 상태가 모두 유효할 때만 역할을 편집한다', () => {
    expect(canEditRoleSelection(true, false)).toBe(true);
    expect(canEditRoleSelection(false, false)).toBe(false);
    expect(canEditRoleSelection(true, true)).toBe(false);
  });

  test('공식 PATCH 요청은 역할별 전체 입력 ID를 전달하고 해제는 빈 목록으로 보낸다', () => {
    expect(roleSelectionRequest('revenue', ['input-a', 'input-b'], 7)).toEqual({
      role_id: 'revenue',
      input_ids: ['input-a', 'input-b'],
      expected_state_version: 7,
    });
    expect(roleSelectionRequest('revenue', [], 7)).toEqual({
      role_id: 'revenue',
      input_ids: [],
      expected_state_version: 7,
    });
  });

  test('역할 선택 UI는 여러 기존 입력을 역할에 연결할 수 있다', () => {
    const markup = renderInputRoleAssignments([
      makeInput('input-a', 'summary'),
      makeInput('input-b', null),
    ]);

    expect(markup).toContain('<legend>요약 자료 (필수)</legend>');
    expect(markup).toContain('input-a.csv');
    expect(markup).toContain('input-b.csv');
    expect(markup).toContain('type="checkbox"');
    expect(markup).toContain('이 역할의 입력 연결 해제');
  });

  test('역할에 이미 연결된 여러 입력을 모두 선택 상태로 표시한다', () => {
    const markup = renderInputRoleAssignments([
      makeInput('input-a', 'summary'),
      makeInput('input-b', 'summary'),
    ]);

    expect(markup).toContain('2개 자료 연결');
    expect(markup.match(/type="checkbox"[^>]*checked=""/g)).toHaveLength(2);
    expect(markup).not.toContain('다중 파일을 확정할 수 없습니다.');
  });

  test('역할당 20개를 선택하면 추가 입력을 선택할 수 없다', () => {
    const selected = Array.from({ length: 20 }, (_, index) =>
      makeInput(`selected-${index}`, 'summary'),
    );
    const markup = renderInputRoleAssignments([...selected, makeInput('overflow', null)]);

    expect(markup).toContain('20개 자료 연결');
    expect(markup).toContain('역할마다 최대 20개 기존 입력을 연결할 수 있습니다.');
    expect(markup).toMatch(/aria-label="요약 overflow\.csv"[^>]*disabled=""/);
  });

  test('409 stale 상태는 오류를 유지하고 갱신하지 않는다', async () => {
    const stale = Object.assign(new Error('stale'), {
      status: 409,
      code: 'STATE_VERSION_MISMATCH',
    });
    let refreshes = 0;
    await expect(
      submitRoleSelection(
        async () => {
          throw stale;
        },
        async () => {
          refreshes += 1;
        },
      ),
    ).rejects.toMatchObject({ status: 409, code: 'STATE_VERSION_MISMATCH' });
    expect(refreshes).toBe(0);
  });

  test('403 권한 회수는 오류로 유지하고 갱신하지 않는다', async () => {
    const revoked = Object.assign(new Error('revoked'), { status: 403, code: 'ACCESS_DENIED' });
    let refreshes = 0;
    await expect(
      submitRoleSelection(
        async () => {
          throw revoked;
        },
        async () => {
          refreshes += 1;
        },
      ),
    ).rejects.toMatchObject({ status: 403, code: 'ACCESS_DENIED' });
    expect(refreshes).toBe(0);
  });

  test('표시 이름이 없으면 역할 ID를 표시한다', () => {
    expect(inputRoleName({ id: 'fallback_role' })).toBe('fallback_role');
    expect(inputRoleName({ id: 'stable_role', display_name: '표시명' })).toBe('표시명');
  });

  test('같은 출처는 다른 역할에서 재사용할 수 있지만 역할 내 중복과 역할 중복은 막는다', () => {
    const sharedSourceAssignments = [
      { roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '' },
      { roleId: 'reference', sourceIds: ['direct-1'], titleQuery: '' },
    ];
    expect(
      isRoleAssignmentReady({
        roles,
        candidates,
        readiness: 'ready',
        assignments: sharedSourceAssignments,
      }),
    ).toBe(true);
    expect(
      isRoleAssignmentReady({
        roles,
        candidates,
        readiness: 'ready',
        assignments: [{ roleId: 'summary', sourceIds: ['direct-1', 'direct-1'], titleQuery: '' }],
      }),
    ).toBe(true);
    expect(
      isRoleAssignmentReady({
        roles,
        candidates,
        readiness: 'ready',
        assignments: [
          { roleId: 'summary', sourceIds: ['direct-1'], titleQuery: '' },
          { roleId: 'summary', sourceIds: ['library-1'], titleQuery: '' },
        ],
      }),
    ).toBe(true);
  });
});

function makeInput(id: string, roleId: string | null): InputItem {
  return {
    id,
    run_id: 'run-id',
    source_kind: 'direct',
    status: 'valid',
    classification: {
      current_classification: 'L1',
      effective_classification: 'L1',
      confirmation_state: 'confirmed',
      owner_only_read: false,
      sole_viewer_user_id: null,
      policy_version: 1,
    },
    document_version_id: `version-${id}`,
    company_document_version_id: null,
    transcript_id: null,
    error_code: null,
    source_id: null,
    external_id: null,
    upload_id: null,
    recording_id: null,
    client_filename: `${id}.csv`,
    excluded_at: null,
    excluded_by: null,
    error: null,
    role_id: roleId ?? undefined,
  };
}

function renderInputRoleAssignments(inputs: InputItem[]): string {
  const role: ApiInputRole = {
    id: 'summary',
    display_name: '요약',
    formats: ['csv'],
    columns: [],
    key_columns: [],
    time_column: null,
    timezone: 'Asia/Seoul',
    duplicate_policy: 'reject',
    required: true,
  };
  const queryClient = new QueryClient();
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(InputRoleAssignments, {
        runId: 'run-id',
        stateVersion: 1,
        roles: [role],
        inputs,
        readiness: false,
        editable: true,
        onRefresh: async () => undefined,
      }),
    ),
  );
}
