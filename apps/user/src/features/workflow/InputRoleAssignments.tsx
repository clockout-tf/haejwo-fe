'use client';

import { call } from '@/shared/api/client';
import type { InputRole as ApiInputRole, InputItem } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';

export type InputRole = {
  id: string;
  display_name?: string;
  guidance?: string;
  required: boolean;
};

export type InputCandidate = {
  id: string;
  label: string;
  roleId: string | null;
  valid: boolean;
  sourceKind: 'direct' | 'company_library' | 'recording' | 'drive' | 'pc';
};

export type InputRoleAssignment = {
  roleId: string;
  sourceIds: string[];
  titleQuery: string;
};

export type InputRoleViewModel = {
  roles: InputRole[];
  candidates: InputCandidate[];
  assignments: InputRoleAssignment[];
  readiness: 'ready' | 'blocked';
};

export function inputRoleName(role: Pick<ApiInputRole, 'id' | 'display_name'>): string {
  return role.display_name || role.id;
}

function inputRoleLabel(roleName: string): string {
  return roleName.endsWith('자료') ? roleName : `${roleName} 자료`;
}

export function roleSelectionRequest(roleId: string, inputId: string | null, stateVersion: number) {
  return {
    role_id: roleId,
    input_ids: inputId ? [inputId] : [],
    expected_state_version: stateVersion,
  };
}

export function canEditRoleSelection(editable: boolean, isBusy: boolean): boolean {
  return editable && !isBusy;
}

export async function submitRoleSelection<T>(
  submit: () => Promise<T>,
  refresh: () => Promise<unknown>,
): Promise<T> {
  const result = await submit();
  await refresh();
  return result;
}

export function updateRoleAssignment(
  assignments: InputRoleAssignment[],
  roleId: string,
  sourceIds: string[],
  titleQuery: string,
): InputRoleAssignment[] {
  const next = assignments.filter((assignment) => assignment.roleId !== roleId);
  const uniqueSourceIds = [...new Set(sourceIds.filter(Boolean))];
  if (uniqueSourceIds.length > 0) next.push({ roleId, sourceIds: uniqueSourceIds, titleQuery });
  return next;
}

export function resolveInitialRoleAssignments(
  roles: InputRole[],
  candidates: InputCandidate[],
): InputRoleAssignment[] {
  const assignments: InputRoleAssignment[] = [];
  for (const role of roles) {
    const matches = candidates.filter(
      (candidate) => candidate.valid && candidate.roleId === role.id,
    );
    if (matches.length !== 1) continue;
    assignments.push({ roleId: role.id, sourceIds: [matches[0].id], titleQuery: '' });
  }
  return assignments;
}

export function isRoleAssignmentReady(view: InputRoleViewModel): boolean {
  return view.readiness === 'ready';
}

export function missingRequiredRoles(view: InputRoleViewModel): InputRole[] {
  const validSourceIds = new Set(
    view.candidates.filter((candidate) => candidate.valid).map((candidate) => candidate.id),
  );
  const roleIds = new Set<string>();

  for (const assignment of view.assignments) {
    if (!view.roles.some((role) => role.id === assignment.roleId)) continue;
    if (
      assignment.sourceIds.length < 1 ||
      assignment.sourceIds.length > 20 ||
      new Set(assignment.sourceIds).size !== assignment.sourceIds.length ||
      assignment.titleQuery.length > 200 ||
      assignment.sourceIds.some((sourceId) => !validSourceIds.has(sourceId))
    )
      continue;
    if (roleIds.has(assignment.roleId)) continue;
    roleIds.add(assignment.roleId);
  }

  return view.roles.filter((role) => role.required && !roleIds.has(role.id));
}

export function InputRoleAssignments({
  runId,
  stateVersion,
  roles,
  inputs,
  readiness,
  editable,
  onRefresh,
}: {
  runId: string;
  stateVersion: number;
  roles: ApiInputRole[];
  inputs: InputItem[];
  readiness: boolean;
  editable: boolean;
  onRefresh: () => Promise<unknown>;
}) {
  const action = useAction();
  const assignedSources = new Set(inputs.filter((input) => input.role_id).map((input) => input.id));
  const missingRequired = roles.filter(
    (role) =>
      role.required &&
      !inputs.some((input) => input.role_id === role.id && input.status === 'valid'),
  );

  function saveRoleSelection(roleId: string, inputId: string | null) {
    if (!canEditRoleSelection(editable, action.busy)) return;
    void action.run(async () => {
      await submitRoleSelection(
        () =>
          call('replaceInputRoleSelection', {
            path: { run_id: runId },
            body: roleSelectionRequest(roleId, inputId, stateVersion),
          }),
        onRefresh,
      );
    }, '자료 역할을 저장했습니다.');
  }

  const requiredCount = roles.filter((role) => role.required).length;
  const hasFiles = inputs.some((input) => input.status === 'valid');
  return (
    <section className="role-map" aria-label="자료 역할 연결">
      <header>
        <h3>자료 역할 연결</h3>
        {requiredCount > 0 && (
          <span role="status">
            필수 {requiredCount - missingRequired.length}/{requiredCount}
          </span>
        )}
      </header>
      {roles.map((role) => {
        const roleName = inputRoleName(role);
        const roleLabel = inputRoleLabel(roleName);
        const selected = inputs
          .filter((input) => input.role_id === role.id)
          .map((input) => input.id);
        const selectedInputId = selected.length === 1 ? selected[0] : '';
        const roleInputs = inputs.filter(
          (input) => input.status === 'valid' || input.role_id === role.id,
        );
        return (
          <div key={role.id}>
            <div className="role-line">
              <span>
                {roleName}
                {!role.required && ' (선택)'}
              </span>
              {!roleInputs.length ? (
                <small>미연결</small>
              ) : (
                <select
                  aria-label={roleLabel}
                  value={selectedInputId}
                  disabled={!canEditRoleSelection(editable, action.busy)}
                  onChange={(event) =>
                    saveRoleSelection(role.id, event.currentTarget.value || null)
                  }
                >
                  <option value="">{selected.length ? '연결 해제' : '파일 선택'}</option>
                  {roleInputs.map((input) => (
                    <option
                      key={input.id}
                      value={input.id}
                      disabled={
                        (assignedSources.has(input.id) && input.role_id !== role.id) ||
                        (input.status !== 'valid' && input.role_id !== role.id)
                      }
                    >
                      {input.client_filename || input.source_kind}
                      {input.status !== 'valid' ? ` (${input.status})` : ''}
                    </option>
                  ))}
                </select>
              )}
              {selected.length > 0 && (
                <button
                  type="button"
                  aria-label="이 역할의 입력 연결 해제"
                  className="text-button"
                  disabled={!canEditRoleSelection(editable, action.busy)}
                  onClick={() => saveRoleSelection(role.id, null)}
                >
                  해제
                </button>
              )}
            </div>
            {role.guidance && <p>{role.guidance}</p>}
          </div>
        );
      })}
      {!hasFiles && editable && <small>파일을 올리거나 자동 수집한 뒤 연결하시기 바랍니다.</small>}
      {!readiness && !missingRequired.length && (
        <small role="status">연결한 자료의 준비 상태를 확인하시기 바랍니다.</small>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
