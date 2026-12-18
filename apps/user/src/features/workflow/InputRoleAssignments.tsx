'use client';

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
  view,
  onChange,
}: {
  view: InputRoleViewModel;
  onChange: (assignments: InputRoleAssignment[]) => void;
}) {
  const assignedSources = new Set(view.assignments.flatMap((assignment) => assignment.sourceIds));
  const ready = isRoleAssignmentReady(view);

  return (
    <section aria-label="자료 역할 연결">
      <h3>자료 역할 연결</h3>
      <p>양식이 요구하는 역할에 자료를 직접 연결하세요. AI는 자료 역할을 추정하지 않습니다.</p>
      {view.roles.map((role) => {
        const roleName = role.display_name || role.id;
        const candidates = view.candidates.filter((candidate) => candidate.valid);
        const matching = candidates.filter((candidate) => candidate.roleId === role.id);
        const selected = view.assignments.find((assignment) => assignment.roleId === role.id);
        const needsResolution = !selected && matching.length !== 1;

        return (
          <div key={role.id}>
            <label>
              {roleName} {role.required ? '(필수)' : '(선택)'}
              <select
                multiple
                aria-label={`${roleName} 자료`}
                value={selected?.sourceIds ?? []}
                onChange={(event) => {
                  const sourceIds = Array.from(
                    event.target.selectedOptions,
                    (option) => option.value,
                  );
                  onChange(
                    updateRoleAssignment(
                      view.assignments,
                      role.id,
                      sourceIds,
                      selected?.titleQuery ?? '',
                    ),
                  );
                }}
              >
                <option value="">자료를 선택하세요</option>
                {candidates.map((candidate) => (
                  <option
                    key={candidate.id}
                    value={candidate.id}
                    disabled={
                      assignedSources.has(candidate.id) &&
                      !selected?.sourceIds.includes(candidate.id)
                    }
                  >
                    {candidate.label}
                  </option>
                ))}
              </select>
            </label>
            {role.guidance && <p>{role.guidance}</p>}
            {needsResolution && (
              <p role="status">
                {matching.length === 0
                  ? '연결할 유효 자료가 없습니다. 자료를 추가하거나 선택하세요.'
                  : '여러 자료가 후보입니다. 사용할 자료를 직접 선택하세요.'}
              </p>
            )}
          </div>
        );
      })}
      {!ready && (
        <p role="alert">
          서버가 입력 준비 상태를 차단했습니다. 필수 역할의 누락 자료를 확인하고 다시 시도하세요.
        </p>
      )}
      {missingRequiredRoles(view).map((role) => (
        <p role="status" key={role.id}>
          필수 역할 {role.display_name || role.id}에 유효 자료가 연결되지 않았습니다.
        </p>
      ))}
      {ready && <p role="status">서버가 입력 준비 상태를 확인했습니다.</p>}
    </section>
  );
}
