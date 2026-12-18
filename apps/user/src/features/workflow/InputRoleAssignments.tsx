'use client';

import { call } from '@/shared/api/client';
import type { InputRole as ApiInputRole, InputItem } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';

const MAX_INPUTS_PER_ROLE = 20;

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

export function roleSelectionRequest(roleId: string, inputIds: string[], stateVersion: number) {
  return {
    role_id: roleId,
    input_ids: inputIds,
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

  function saveRoleSelection(roleId: string, inputIds: string[]) {
    if (!canEditRoleSelection(editable, action.busy)) return;
    void action.run(async () => {
      await submitRoleSelection(
        () =>
          call('replaceInputRoleSelection', {
            path: { run_id: runId },
            body: roleSelectionRequest(roleId, inputIds, stateVersion),
          }),
        onRefresh,
      );
    }, '자료 역할 연결을 저장했습니다.');
  }

  function toggleRoleInput(
    roleId: string,
    inputId: string,
    checked: boolean,
    selectedInputIds: string[],
  ) {
    const nextInputIds = checked
      ? [...selectedInputIds, inputId]
      : selectedInputIds.filter((selectedId) => selectedId !== inputId);
    if (nextInputIds.length > MAX_INPUTS_PER_ROLE) return;
    saveRoleSelection(roleId, nextInputIds);
  }

  return (
    <section aria-label="자료 역할 연결">
      <h3>자료 역할 연결</h3>
      <p>유효한 기존 입력을 역할에 연결하세요. AI는 역할을 추정하지 않습니다.</p>
      {roles.map((role) => {
        const roleName = inputRoleName(role);
        const selected = inputs
          .filter((input) => input.role_id === role.id)
          .map((input) => input.id);
        const selectedInputSet = new Set(selected);
        const roleInputs = inputs.filter(
          (input) => input.status === 'valid' || selectedInputSet.has(input.id),
        );
        return (
          <div key={role.id}>
            <fieldset>
              <legend>
                {roleName} 자료 {role.required ? '(필수)' : '(선택)'}
              </legend>
              {roleInputs.map((input) => {
                const filename = input.client_filename || input.source_kind;
                const isSelected = selectedInputSet.has(input.id);
                const assignedToAnotherRole = assignedSources.has(input.id) && !isSelected;
                const atSelectionLimit = selected.length >= MAX_INPUTS_PER_ROLE && !isSelected;
                return (
                  <label key={input.id}>
                    <input
                      type="checkbox"
                      aria-label={`${roleName} ${filename}`}
                      checked={isSelected}
                      disabled={
                        !canEditRoleSelection(editable, action.busy) ||
                        assignedToAnotherRole ||
                        (!isSelected && input.status !== 'valid') ||
                        atSelectionLimit
                      }
                      onChange={(event) =>
                        toggleRoleInput(role.id, input.id, event.currentTarget.checked, selected)
                      }
                    />
                    {filename}
                    {input.status !== 'valid' ? ` (${input.status})` : ''}
                  </label>
                );
              })}
              <p role="status">{selected.length}개 자료 연결</p>
              {selected.length > 0 && (
                <button
                  type="button"
                  disabled={!canEditRoleSelection(editable, action.busy)}
                  onClick={() => saveRoleSelection(role.id, [])}
                >
                  이 역할의 입력 연결 해제
                </button>
              )}
              {selected.length >= MAX_INPUTS_PER_ROLE && (
                <p role="status">역할마다 최대 20개 기존 입력을 연결할 수 있습니다.</p>
              )}
            </fieldset>
            {role.guidance && <p>{role.guidance}</p>}
            {role.required && !selected.length && (
              <p role="status">필수 역할입니다. 기존 유효 입력을 연결하세요.</p>
            )}
          </div>
        );
      })}
      {missingRequired.length > 0 && (
        <p role="status">
          누락된 필수 역할: {missingRequired.map((role) => role.display_name || role.id).join(', ')}
        </p>
      )}
      {readiness ? (
        <p role="status">서버가 입력 준비 상태를 확인했습니다.</p>
      ) : (
        <p role="alert">
          서버가 입력 준비 상태를 차단했습니다. 필수 역할과 입력 상태를 확인하세요.
        </p>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
