'use client';

import type { InputRole, InputRoleMapping, Source } from '@/shared/api/generated/types';

const maximumSourcesPerRole = 20;

export function inputRoleMappingsForStart(
  roles: InputRole[],
  selectedSourceIds: string[],
  mappings: InputRoleMapping[],
): InputRoleMapping[] {
  const sourceIds = new Set(selectedSourceIds);
  const mappingsByRole = new Map(mappings.map((mapping) => [mapping.role_id, mapping]));

  return roles.flatMap((role) => {
    const mapping = mappingsByRole.get(role.id);
    if (
      !mapping ||
      mapping.title_query.length > 200 ||
      mapping.source_ids.length > maximumSourcesPerRole
    )
      return [];

    const mappedSourceIds = [...new Set(mapping.source_ids.filter((id) => sourceIds.has(id)))];
    if (mappedSourceIds.length === 0) return [];

    return [{ ...mapping, source_ids: mappedSourceIds }];
  });
}

export function updateInputRoleMapping(
  mappings: InputRoleMapping[],
  roleId: string,
  sourceIds: string[],
  titleQuery: string,
): InputRoleMapping[] {
  const next = mappings.filter((mapping) => mapping.role_id !== roleId);
  const uniqueSourceIds = [...new Set(sourceIds.filter(Boolean))];
  if (uniqueSourceIds.length > maximumSourcesPerRole) return mappings;
  if (uniqueSourceIds.length > 0) {
    next.push({ role_id: roleId, source_ids: uniqueSourceIds, title_query: titleQuery });
  }
  return next;
}

export function InputRoleSourceMappings({
  roles,
  sources,
  selectedSourceIds,
  value,
  onChange,
}: {
  roles: InputRole[];
  sources: Source[];
  selectedSourceIds: string[];
  value: InputRoleMapping[];
  onChange: (mappings: InputRoleMapping[]) => void;
}) {
  const selectedSources = sources.filter((source) => selectedSourceIds.includes(source.id));

  if (roles.length === 0) return null;

  return (
    <section aria-label="자료 역할별 자동 수집">
      <h3>자료 역할별 자동 수집</h3>
      <p>
        선택한 폴더를 자료 역할에 연결하세요. 같은 폴더에 여러 파일이 있다면 역할별 제목 조건으로
        구분하세요.
      </p>
      {roles.map((role) => {
        const mapping = value.find((item) => item.role_id === role.id);
        const roleName = role.display_name || role.id;

        return (
          <fieldset key={role.id}>
            <legend>
              {roleName} {role.required ? '(필수)' : '(선택)'}
            </legend>
            {role.guidance && <p>{role.guidance}</p>}
            <p className="muted">역할마다 최대 20개 입력 폴더를 선택할 수 있습니다.</p>
            <label>
              {roleName} 수집 폴더
              <select
                multiple
                aria-label={`${roleName} 수집 폴더`}
                value={mapping?.source_ids ?? []}
                onChange={(event) => {
                  const sourceIds = Array.from(
                    event.currentTarget.selectedOptions,
                    (option) => option.value,
                  );
                  onChange(
                    updateInputRoleMapping(value, role.id, sourceIds, mapping?.title_query ?? ''),
                  );
                }}
              >
                {selectedSources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.kind === 'drive' ? 'Google Drive' : 'PC 폴더'} · {source.locator}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {roleName} 제목 조건
              <input
                maxLength={200}
                value={mapping?.title_query ?? ''}
                onChange={(event) =>
                  onChange(
                    updateInputRoleMapping(
                      value,
                      role.id,
                      mapping?.source_ids ?? [],
                      event.currentTarget.value,
                    ),
                  )
                }
              />
            </label>
          </fieldset>
        );
      })}
    </section>
  );
}
