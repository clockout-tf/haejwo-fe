'use client';

import { useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type {
  Dashboard,
  InputRoleMapping,
  ScheduleInput,
  ScopeValues,
} from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { PageMore, QueryState, Result } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import {
  companyScheduleConfig,
  companyScheduleTemplateSupportMessage,
  isCompanyScheduleTemplateSupported,
  previousReportingMonth,
  type ScheduleMutationIdentity,
  scheduleMutationIdentity,
} from './company-schedule';
import { InputRoleSourceMappings, inputRoleMappingsForStart } from './InputRoleSourceMappings';
import {
  companyWorkIsWritable,
  scopeFields,
  scopeSchemaIsRepresentable,
  scopeValuesForStart,
  templatesForWorkContext,
} from './template-context';
import { usePersonalTemplates } from './usePersonalTemplates';

const companyFrequency = [
  { period: 'daily', label: '매일' },
  { period: 'weekly', label: '매주' },
  { period: 'monthly', label: '매월' },
] as const;
const weekdays = ['월', '화', '수', '목', '금', '토', '일'];

export function CompanyScheduleForm({
  dashboard,
  timezone,
}: {
  dashboard: Dashboard;
  timezone: string;
}) {
  const companies =
    dashboard.company_contexts?.filter(({ company, membership }) =>
      companyWorkIsWritable(company.status, membership.active),
    ) ?? [];
  const [companyId, setCompanyId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [frequency, setFrequency] = useState<ScheduleInput['frequency']>('weekly');
  const [localTime, setLocalTime] = useState('09:00');
  const [weekday, setWeekday] = useState(0);
  const [monthDay, setMonthDay] = useState(1);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [roleMappings, setRoleMappings] = useState<InputRoleMapping[]>([]);
  const sources = usePagedApi('listSources', { query: { limit: 100 } }, !!companyId);
  const availableSources =
    sources.data?.items.filter(
      (source) => source.purpose === 'input' && source.status === 'active',
    ) ?? [];
  const [scopeValuesByTemplate, setScopeValuesByTemplate] = useState<Record<string, ScopeValues>>(
    {},
  );
  const requestIdentity = useRef<ScheduleMutationIdentity | null>(null);
  const action = useAction();
  const scope = companies.find(({ company }) => company.id === companyId);
  const teams = scope?.teams.filter((team) => team.status === 'active') ?? [];
  const context = { kind: 'company', company_id: companyId, org_id: teamId || null } as const;
  const personalCatalog = usePersonalTemplates(!!scope);
  const templates = personalCatalog.templates
    ? templatesForWorkContext(dashboard.templates, context, personalCatalog.ids)
    : [];
  const template = templates.find(({ id }) => id === templateId);
  const templateSupported = !!template && isCompanyScheduleTemplateSupported(context, template);
  const isFlowTemplate = template?.definition_format === 'flow_v2';
  const automaticSupported =
    isFlowTemplate &&
    (template?.calculation_mode === 'declarative' || template?.calculation_mode === 'domain');
  const mappedSources = new Set(
    inputRoleMappingsForStart(template?.input_roles ?? [], sourceIds, roleMappings).flatMap(
      (mapping) => mapping.source_ids,
    ),
  );
  const sourcesReady =
    sourceIds.length === 0 ||
    (automaticSupported && sourceIds.every((id) => mappedSources.has(id)));
  const flowFields = isFlowTemplate ? scopeFields(template?.editor_definition?.scope_schema) : [];
  const hasFlowScopeSchema =
    isFlowTemplate && scopeSchemaIsRepresentable(template?.editor_definition?.scope_schema);
  const savedScopeValues = template ? (scopeValuesByTemplate[template.id] ?? {}) : {};
  const scopeValues =
    frequency === 'monthly' &&
    template?.calculation_mode === 'domain' &&
    flowFields.some((field) => field.id === 'month') &&
    savedScopeValues.month === undefined
      ? { ...savedScopeValues, month: previousReportingMonth(new Date(), 'Asia/Seoul') }
      : savedScopeValues;
  const normalizedScopeValues = scopeValuesForStart(flowFields, scopeValues);
  const scopeReady = !isFlowTemplate || (hasFlowScopeSchema && normalizedScopeValues !== undefined);
  const supportMessage = template
    ? companyScheduleTemplateSupportMessage(context, template)
    : undefined;

  function updateScopeValue(fieldId: string, value: ScopeValues[string]) {
    if (!template) return;
    setScopeValuesByTemplate((previous) => ({
      ...previous,
      [template.id]: { ...previous[template.id], [fieldId]: value },
    }));
  }

  if (!companies.length) return null;
  return (
    <details>
      <summary>회사 일정 등록</summary>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (
            !scope ||
            !templateSupported ||
            !template ||
            !scopeReady ||
            !sourcesReady ||
            !localTime ||
            (teamId && !teams.some(({ id }) => id === teamId))
          )
            return;
          const body = companyScheduleConfig(
            {
              frequency,
              timezone,
              local_time: localTime,
              ...(frequency === 'weekly' ? { weekday } : {}),
              ...(frequency === 'monthly' ? { month_day: monthDay } : {}),
              period_rule: {},
              enabled: true,
            },
            context,
            template.id,
            isFlowTemplate ? (normalizedScopeValues ?? {}) : undefined,
            sourceIds.length
              ? {
                  sourceIds,
                  roleMappings: inputRoleMappingsForStart(
                    template.input_roles ?? [],
                    sourceIds,
                    roleMappings,
                  ),
                }
              : undefined,
          );
          const request = scheduleMutationIdentity(body, requestIdentity.current);
          requestIdentity.current = request;
          void action.run(async () => {
            const created = await call('createSchedule', { body, key: request.key });
            requestIdentity.current = null;
            return created;
          }, '회사 정기 일정을 등록했습니다.');
        }}
      >
        <p id="company-schedule-template-support-note" role="note">
          공용 양식으로 정기 보고를 예약할 수 있습니다. 등록한 폴더를 선택하고 자료 역할에 연결하면
          예약 시각에 자료를 자동으로 수집합니다.
        </p>
        <label>
          일정 소유 회사
          <select
            required
            value={companyId}
            onChange={(event) => {
              setCompanyId(event.target.value);
              setTeamId('');
              setTemplateId('');
              setSourceIds([]);
              setRoleMappings([]);
            }}
          >
            <option value="">회사를 선택합니다</option>
            {companies.map(({ company }) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </label>
        {scope && (
          <>
            <label>
              일정 팀
              <select value={teamId} onChange={(event) => setTeamId(event.target.value)}>
                <option value="">회사 전체</option>
                {teams.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              일정 공용 양식
              <select
                required
                value={templateId}
                aria-describedby="company-schedule-template-support-note"
                onChange={(event) => {
                  setTemplateId(event.target.value);
                  setSourceIds([]);
                  setRoleMappings([]);
                }}
              >
                <option value="">양식을 선택합니다</option>
                {templates.map((item) => {
                  const supported = isCompanyScheduleTemplateSupported(context, item);
                  return (
                    <option key={item.id} value={item.id} disabled={!supported}>
                      {item.title} · v{item.version}
                      {supported ? '' : ' · 예약 지원 안 함'}
                    </option>
                  );
                })}
              </select>
            </label>
            {isFlowTemplate && hasFlowScopeSchema && (
              <CompanyScheduleScopeFields
                fields={flowFields}
                values={scopeValues}
                onChange={updateScopeValue}
                idPrefix="company-schedule-scope"
              />
            )}
            {automaticSupported && (
              <details open={sourceIds.length > 0}>
                <summary>자동 수집 출처</summary>
                <p className="muted">
                  PC 폴더는 연결과 자료에서 해당 회사에 지정한 본인 입력 폴더만 사용할 수 있습니다.
                </p>
                <QueryState query={sources}>
                  {availableSources.map((source) => (
                    <label className="schedule-check" key={source.id}>
                      <input
                        type="checkbox"
                        checked={sourceIds.includes(source.id)}
                        onChange={(event) => {
                          const ids = event.target.checked
                            ? [...sourceIds, source.id]
                            : sourceIds.filter((id) => id !== source.id);
                          setSourceIds(ids);
                          setRoleMappings((previous) =>
                            previous.flatMap((mapping) => {
                              const source_ids = mapping.source_ids.filter((id) =>
                                ids.includes(id),
                              );
                              return source_ids.length ? [{ ...mapping, source_ids }] : [];
                            }),
                          );
                        }}
                      />
                      {source.kind === 'drive' ? 'Google Drive' : 'PC'} · {source.locator}
                    </label>
                  ))}
                  {!availableSources.length && !sources.hasNextPage && (
                    <p>마이페이지의 연결과 자료에서 입력 폴더를 먼저 등록하세요.</p>
                  )}
                  {sources.hasNextPage && <PageMore query={sources} />}
                </QueryState>
                {template && sourceIds.length > 0 && (
                  <InputRoleSourceMappings
                    roles={template.input_roles ?? []}
                    sources={availableSources}
                    selectedSourceIds={sourceIds}
                    value={roleMappings}
                    onChange={setRoleMappings}
                  />
                )}
                {!sourcesReady && (
                  <p role="status">선택한 출처를 자료 역할에 연결해야 저장할 수 있습니다.</p>
                )}
              </details>
            )}
            {isFlowTemplate && !hasFlowScopeSchema && (
              <p role="status">
                양식의 업무 범위 조건을 화면에서 검증할 수 없어 예약을 차단했습니다.
              </p>
            )}
            {isFlowTemplate && hasFlowScopeSchema && normalizedScopeValues === undefined && (
              <p role="status">
                업무 범위 필수 조건을 충족하지 않거나 입력값이 32개 제한을 초과해 예약을
                차단했습니다.
              </p>
            )}
          </>
        )}
        <label>
          일정 빈도
          <select
            value={frequency}
            onChange={(event) => {
              const choice = companyFrequency.find(({ period }) => period === event.target.value);
              if (choice) setFrequency(choice.period);
            }}
          >
            {companyFrequency.map(({ period, label }) => (
              <option key={period} value={period}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {frequency === 'weekly' && (
          <label>
            일정 요일
            <select value={weekday} onChange={(event) => setWeekday(Number(event.target.value))}>
              {weekdays.map((label, day) => (
                <option key={label} value={day}>
                  {label}요일
                </option>
              ))}
            </select>
          </label>
        )}
        {frequency === 'monthly' && (
          <label>
            일정 날짜
            <input
              required
              type="number"
              min={1}
              max={31}
              value={monthDay}
              onChange={(event) => setMonthDay(event.target.valueAsNumber)}
            />
          </label>
        )}
        <label>
          시작 시각 ({timezone})
          <input
            required
            type="time"
            value={localTime}
            onChange={(event) => setLocalTime(event.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={!scope || !templateSupported || !scopeReady || !sourcesReady || action.busy}
        >
          회사 정기 일정 저장
        </button>
        {supportMessage && <p role="alert">{supportMessage}</p>}
        {personalCatalog.isLoading && (
          <LoadingSkeleton variant="line" label="회사 양식을 확인하고 있습니다." />
        )}
        <Result error={action.error || personalCatalog.error} notice={action.notice} />
      </form>
    </details>
  );
}

export function CompanyScheduleScopeFields({
  fields,
  values,
  onChange,
  idPrefix,
}: {
  fields: ReturnType<typeof scopeFields>;
  values: ScopeValues;
  onChange: (fieldId: string, value: ScopeValues[string]) => void;
  idPrefix: string;
}) {
  return (
    <fieldset>
      <legend>업무 범위</legend>
      {fields.map((field) => {
        const id = `${idPrefix}-${field.id}`;
        return (
          <label key={field.id} htmlFor={id}>
            {field.label} {field.required && '(필수)'}
            {field.input === 'unsupported' ? (
              <span id={id}>현재 화면에서 지원하지 않는 범위 형식입니다.</span>
            ) : field.enumValues ? (
              <select
                id={id}
                required={field.required}
                value={(() => {
                  const index = field.enumValues?.findIndex((option) =>
                    Object.is(option, values[field.id]),
                  );
                  return index === undefined || index < 0 ? '' : String(index);
                })()}
                onChange={(event) => {
                  const index = Number(event.target.value);
                  onChange(
                    field.id,
                    event.target.value === '' ? null : (field.enumValues?.[index] ?? null),
                  );
                }}
              >
                <option value="">선택</option>
                {field.enumValues.map((option, index) => (
                  <option key={`${typeof option}-${String(option)}`} value={index}>
                    {option === null
                      ? '값 없음'
                      : typeof option === 'boolean'
                        ? option
                          ? '예'
                          : '아니오'
                        : String(option)}
                  </option>
                ))}
              </select>
            ) : field.input === 'boolean' ? (
              <select
                id={id}
                value={
                  values[field.id] === undefined || values[field.id] === null
                    ? ''
                    : String(values[field.id])
                }
                onChange={(event) =>
                  onChange(
                    field.id,
                    event.target.value === '' ? null : event.target.value === 'true',
                  )
                }
              >
                <option value="">선택</option>
                <option value="true">예</option>
                <option value="false">아니오</option>
              </select>
            ) : (
              <input
                id={id}
                required={field.required}
                type={field.input === 'integer' ? 'number' : field.input}
                min={field.minimum}
                max={field.maximum}
                step={field.input === 'integer' ? 1 : undefined}
                value={String(values[field.id] ?? '')}
                onChange={(event) => {
                  const input = event.target;
                  onChange(
                    field.id,
                    input.value === ''
                      ? null
                      : field.input === 'integer'
                        ? input.valueAsNumber
                        : input.value,
                  );
                }}
              />
            )}
          </label>
        );
      })}
    </fieldset>
  );
}
