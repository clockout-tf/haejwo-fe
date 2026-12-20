'use client';

import { useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type {
  InputRoleMapping,
  ReportDefaults,
  Schedule,
  Template,
} from '@/shared/api/generated/types';
import { useAction, useCompleteList } from '@/shared/api/hooks';
import { QueryState, Result } from '@/shared/ui';
import { type ScheduleMutationIdentity, scheduleMutationIdentity } from './company-schedule';
import { InputRoleSourceMappings, inputRoleMappingsForStart } from './InputRoleSourceMappings';

export function CompanyScheduleSourcesEditor({
  schedule,
  template,
  onClose,
  onSaved,
}: {
  schedule: Schedule;
  template: Template;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [original] = useState(schedule);
  const changedElsewhere = original.schedule_version !== schedule.schedule_version;
  const sources = useCompleteList('listSources', { query: { limit: 100 } });
  const available = (sources.data?.items ?? []).filter(
    (source) => source.purpose === 'input' && source.status === 'active',
  );
  const [sourceIds, setSourceIds] = useState(original.config.defaults.input_source_ids ?? []);
  const [mappings, setMappings] = useState<InputRoleMapping[]>(
    original.config.defaults.role_mappings ?? [],
  );
  const action = useAction();
  const identity = useRef<ScheduleMutationIdentity | null>(null);
  const normalized = inputRoleMappingsForStart(template.input_roles ?? [], sourceIds, mappings);
  const mappedIds = new Set(normalized.flatMap((mapping) => mapping.source_ids));
  const ready =
    sources.isSuccess &&
    sourceIds.every((id) => available.some((source) => source.id === id) && mappedIds.has(id));
  function toggleSource(id: string, checked: boolean) {
    const next = checked ? [...sourceIds, id] : sourceIds.filter((sourceId) => sourceId !== id);
    setSourceIds(next);
    setMappings((previous) =>
      previous.flatMap((mapping) => {
        const source_ids = mapping.source_ids.filter((sourceId) => next.includes(sourceId));
        return source_ids.length ? [{ ...mapping, source_ids }] : [];
      }),
    );
  }
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!ready || changedElsewhere || schedule.config.enabled || action.busy) return;
        const body = {
          expected_schedule_version: original.schedule_version,
          config: {
            ...schedule.config,
            enabled: false,
            defaults: {
              ...schedule.config.defaults,
              input_modes: (sourceIds.length
                ? ['automatic']
                : ['direct']) as ReportDefaults['input_modes'],
              input_source_ids: sourceIds,
              role_mappings: normalized,
            },
          },
        };
        const saved = await action.run(async () => {
          const request = scheduleMutationIdentity(body, identity.current);
          identity.current = request;
          const result = await call('updateSchedule', {
            path: { schedule_id: schedule.id },
            body,
            key: request.key,
          });
          identity.current = null;
          return result;
        }, '입력 출처 설정을 저장했습니다. 일정은 중지 상태입니다.');
        if (saved) onSaved();
      }}
    >
      <p>현재 계정의 입력 폴더를 역할에 연결합니다. 저장해도 일정은 중지 상태로 유지됩니다.</p>
      <QueryState query={sources}>
        <fieldset disabled={action.busy}>
          <legend>입력 폴더</legend>
          {available.map((source) => (
            <label className="schedule-check" key={source.id}>
              <input
                type="checkbox"
                checked={sourceIds.includes(source.id)}
                onChange={(event) => toggleSource(source.id, event.target.checked)}
              />
              {source.kind === 'drive' ? 'Google Drive' : 'PC'} · {source.locator}
            </label>
          ))}
          {sourceIds.some((id) => !available.some((source) => source.id === id)) && (
            <button
              type="button"
              onClick={() => {
                const known = sourceIds.filter((id) =>
                  available.some((source) => source.id === id),
                );
                setSourceIds(known);
                setMappings((previous) =>
                  inputRoleMappingsForStart(template.input_roles ?? [], known, previous),
                );
              }}
            >
              접근할 수 없는 출처 제외
            </button>
          )}
          {sourceIds.length > 0 && (
            <InputRoleSourceMappings
              roles={template.input_roles ?? []}
              sources={available}
              selectedSourceIds={sourceIds}
              value={mappings}
              onChange={setMappings}
            />
          )}
        </fieldset>
      </QueryState>
      {!ready && sources.isSuccess && (
        <p role="status">선택한 모든 출처를 자료 역할에 연결합니다.</p>
      )}
      {changedElsewhere && <p role="alert">일정이 변경되었습니다. 닫고 최신 설정을 다시 엽니다.</p>}
      <Result error={action.error} notice={action.notice} />
      <div className="row">
        <button
          type="submit"
          disabled={!ready || changedElsewhere || action.busy || schedule.config.enabled}
        >
          입력 출처 저장
        </button>
        <button type="button" disabled={action.busy} onClick={onClose}>
          닫기
        </button>
      </div>
    </form>
  );
}
