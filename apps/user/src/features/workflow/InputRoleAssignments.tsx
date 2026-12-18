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
  if (view.readiness !== 'ready') return false;
  const validSourceIds = new Set(
    view.candidates.filter((candidate) => candidate.valid).map((candidate) => candidate.id),
  );
  const roleIds = new Set<string>();

  for (const assignment of view.assignments) {
    if (!view.roles.some((role) => role.id === assignment.roleId)) return false;
    if (
      assignment.sourceIds.length < 1 ||
      assignment.sourceIds.length > 20 ||
      new Set(assignment.sourceIds).size !== assignment.sourceIds.length ||
      assignment.titleQuery.length > 200 ||
      assignment.sourceIds.some((sourceId) => !validSourceIds.has(sourceId))
    )
      return false;
    if (roleIds.has(assignment.roleId)) return false;
    roleIds.add(assignment.roleId);
  }

  return view.roles.every((role) => !role.required || roleIds.has(role.id));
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
                  const next = view.assignments.filter(
                    (assignment) => assignment.roleId !== role.id,
                  );
                  if (sourceIds.length)
                    next.push({
                      roleId: role.id,
                      sourceIds,
                      titleQuery: selected?.titleQuery ?? '',
                    });
                  onChange(next);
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
          필수 자료 연결과 서버 준비 상태를 확인해야 다음 단계로 진행할 수 있습니다.
        </p>
      )}
      {ready && <p role="status">필수 자료 연결이 완료되었습니다.</p>}
    </section>
  );
}
