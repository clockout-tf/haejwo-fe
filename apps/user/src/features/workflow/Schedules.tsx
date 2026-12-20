'use client';

import { useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import { ApiError, call } from '@/shared/api/client';
import type {
  ReportDefaults,
  Schedule,
  SchedulePatch,
  ScopeValues,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { CompanyFlowScheduleStatus } from './CompanyFlowScheduleStatus';
import { CompanyScheduleForm, CompanyScheduleScopeFields } from './CompanyScheduleForm';
import { CompanyScheduleSourcesEditor } from './CompanyScheduleSourcesEditor';
import {
  companyScheduleTemplateSupportMessage,
  isCompanyScheduleTemplateSupported,
  type ScheduleMutationIdentity,
  scheduleMutationIdentity,
} from './company-schedule';
import { ScheduleDialog } from './ScheduleDialog';
import { scheduleTemplateChange } from './scheduleTemplate';
import {
  mergeEnabledPersonalTemplates,
  scopeFields,
  scopeSchemaIsRepresentable,
  scopeValuesForStart,
  templatesForWorkContext,
} from './template-context';
import { usePersonalTemplates } from './usePersonalTemplates';

export function Schedules({ defaults, timezone }: { defaults: ReportDefaults; timezone: string }) {
  const q = usePagedApi('listSchedules', { query: { limit: 100 } });
  const dashboard = useApi('getDashboard');
  const user = useSession();
  const action = useAction();
  const updateRequest = useRef<ScheduleMutationIdentity | null>(null);
  const [form, setForm] = useState(false);
  const [editing, setEditing] = useState('');
  const [editingSources, setEditingSources] = useState('');
  const [sourceNotice, setSourceNotice] = useState('');
  return (
    <Panel
      title="정기 보고"
      action={
        <button type="button" onClick={() => setForm(true)}>
          일정 등록
        </button>
      }
    >
      {form && (
        <ScheduleDialog defaults={defaults} timezone={timezone} onClose={() => setForm(false)} />
      )}
      {dashboard.data && <CompanyScheduleForm dashboard={dashboard.data} timezone={timezone} />}
      <QueryState query={q}>
        {q.data?.items.map((s) => {
          const template = dashboard.data?.templates.find(
            (t) => t.id === s.config.defaults.template_id,
          );
          const context = s.config.defaults.work_context;
          const companyScope = context?.kind === 'company';
          const company = companyScope
            ? dashboard.data?.company_contexts?.find(
                ({ company }) => company.id === context.company_id,
              )
            : undefined;
          const editable =
            !companyScope ||
            (s.assignee_user_id === user?.id && company?.company.status === 'active');
          return (
            <div className="item report-schedule-row" key={s.id}>
              <div>
                {template && (
                  <strong>
                    {template.title} · v{template.version}
                  </strong>
                )}
                {companyScope && <strong>{company?.company.name ?? '회사'} 일정</strong>}
                <p>
                  {{ daily: '매일', weekly: '매주', monthly: '매월' }[s.config.frequency]}
                  {s.config.frequency === 'monthly' &&
                    s.config.month_day != null &&
                    ` ${s.config.month_day}일`}
                  {s.config.frequency === 'weekly' &&
                    s.config.weekday != null &&
                    ` ${'월화수목금토일'[s.config.weekday]}요일`}{' '}
                  · {s.config.local_time} · {s.config.timezone} ·{' '}
                  {s.config.enabled ? '활성' : '비활성'}
                </p>
              </div>
              <button
                type="submit"
                className="secondary"
                disabled={!!editingSources}
                onClick={() => setEditing(editing === s.id ? '' : s.id)}
              >
                {companyScope ? '회사 일정 회차' : '일정 설정 / 회차'}
              </button>
              {editing === s.id && (
                <>
                  {!companyScope && (
                    <SchemaForm
                      op="updateSchedule"
                      fields={['config']}
                      onSuccess={() => setEditing('')}
                      path={{ schedule_id: s.id }}
                      initial={{ expected_schedule_version: s.schedule_version, config: s.config }}
                      label="일정 변경"
                    />
                  )}
                  {companyScope && editable && (
                    <button
                      type="button"
                      disabled={action.busy || editingSources === s.id}
                      onClick={() => {
                        const enabled = !s.config.enabled;
                        const body = {
                          expected_schedule_version: s.schedule_version,
                          config: { ...s.config, enabled },
                        };
                        void action.run(
                          async () => {
                            const request = scheduleMutationIdentity(
                              { id: s.id, body },
                              updateRequest.current,
                            );
                            updateRequest.current = request;
                            const updated = await call('updateSchedule', {
                              path: { schedule_id: s.id },
                              body,
                              key: request.key,
                            });
                            updateRequest.current = null;
                            return updated;
                          },
                          enabled ? '회사 일정을 재개했습니다.' : '회사 일정을 중지했습니다.',
                        );
                      }}
                    >
                      {s.config.enabled ? '회사 일정 중지' : '회사 일정 재개'}
                    </button>
                  )}
                  {companyScope &&
                    editable &&
                    !s.config.enabled &&
                    template?.definition_format === 'flow_v2' &&
                    (template.calculation_mode === 'declarative' ||
                      template.calculation_mode === 'domain') && (
                      <>
                        <button
                          type="button"
                          disabled={!!editingSources}
                          onClick={() => {
                            setSourceNotice('');
                            setEditingSources(s.id);
                          }}
                        >
                          입력 출처 설정
                        </button>
                        {editingSources === s.id && (
                          <CompanyScheduleSourcesEditor
                            key={s.id}
                            schedule={s}
                            template={template}
                            onClose={() => setEditingSources('')}
                            onSaved={() => {
                              setEditingSources('');
                              setSourceNotice(
                                '입력 출처 설정을 저장했습니다. 일정은 중지 상태입니다.',
                              );
                            }}
                          />
                        )}
                      </>
                    )}
                  <OccurrenceList schedule={s} editable={editable} companyScope={companyScope} />
                </>
              )}
            </div>
          );
        })}
        {!q.data?.items.length && <Empty text="설정된 정기 보고가 없습니다." />}
        <PageMore query={q} />
      </QueryState>
      <Result error={action.error} notice={action.notice} />
      {sourceNotice && <p role="status">{sourceNotice}</p>}
    </Panel>
  );
}
function OccurrenceList({
  schedule,
  editable,
  companyScope,
}: {
  schedule: Schedule;
  editable: boolean;
  companyScope: boolean;
}) {
  const q = usePagedApi('listOccurrences', { path: { schedule_id: schedule.id } });
  const action = useAction();
  const cancelRequest = useRef<ScheduleMutationIdentity | null>(null);
  const [choosingTemplate, setChoosingTemplate] = useState(false);
  const pendingTemplateChange = useRef<PendingScheduleTemplateChange | null>(null);
  return (
    <QueryState query={q}>
      {q.data?.items.map((o) => (
        <div key={o.id} className={companyScope ? undefined : 'item'}>
          {companyScope ? (
            <CompanyFlowScheduleStatus occurrence={o} />
          ) : (
            <>
              {o.scheduled_at} <Status value={o.status} />
            </>
          )}
          {o.template_action_required && (
            <div role="alert">
              <p>기존 양식을 사용할 수 없어 이 회차의 양식을 다시 선택해야 합니다.</p>
              {editable && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setChoosingTemplate(true)}
                >
                  양식 다시 선택
                </button>
              )}
            </div>
          )}
          {editable && ['scheduled', 'queued', 'pending', 'waiting_slot'].includes(o.status) && (
            <button
              type="submit"
              className="secondary"
              onClick={() => {
                if (confirm('미실행 회차를 취소합니다.'))
                  void action.run(async () => {
                    const request = scheduleMutationIdentity({ id: o.id }, cancelRequest.current);
                    cancelRequest.current = request;
                    const result = await call('cancelOccurrence', {
                      path: { occurrence_id: o.id },
                      body: {},
                      key: request.key,
                    });
                    cancelRequest.current = null;
                    return result;
                  });
              }}
            >
              취소
            </button>
          )}
        </div>
      ))}
      <PageMore query={q} />
      {choosingTemplate && (
        <ScheduleTemplateSelection
          schedule={schedule}
          onClose={() => setChoosingTemplate(false)}
          pendingTemplateChange={pendingTemplateChange}
        />
      )}
      <Result error={action.error} notice={action.notice} />
    </QueryState>
  );
}

type PendingScheduleTemplateChange = {
  intent: string;
  body: SchedulePatch;
  key: string;
};

function ScheduleTemplateSelection({
  schedule,
  onClose,
  pendingTemplateChange,
}: {
  schedule: Schedule;
  onClose: () => void;
  pendingTemplateChange: { current: PendingScheduleTemplateChange | null };
}) {
  const dashboard = useApi('getDashboard');
  const action = useAction();
  const [templateId, setTemplateId] = useState('');
  const [scope, setScope] = useState<'future' | 'pending' | ''>('');
  const [scopeValuesByTemplate, setScopeValuesByTemplate] = useState<Record<string, ScopeValues>>(
    {},
  );
  const context = schedule.config.defaults.work_context ?? { kind: 'personal' };
  const personalCatalog = usePersonalTemplates(true);
  const availableTemplates = mergeEnabledPersonalTemplates(
    dashboard.data?.templates ?? [],
    personalCatalog.templates,
  );
  const templates =
    context.kind === 'company' && !personalCatalog.templates
      ? []
      : templatesForWorkContext(availableTemplates, context, personalCatalog.ids);
  const hasUnsupportedTemplates =
    context.kind === 'company' &&
    templates.some((template) => !isCompanyScheduleTemplateSupported(context, template));
  const selectedTemplate = templates.find((item) => item.id === templateId);
  const selectedTemplateSupported =
    !!selectedTemplate && isCompanyScheduleTemplateSupported(context, selectedTemplate);
  const isCompanyFlow =
    context.kind === 'company' && selectedTemplate?.definition_format === 'flow_v2';
  const selectedScopeFields = isCompanyFlow
    ? scopeFields(selectedTemplate?.editor_definition?.scope_schema)
    : [];
  const hasCompanyFlowScopeSchema =
    isCompanyFlow && scopeSchemaIsRepresentable(selectedTemplate?.editor_definition?.scope_schema);
  const selectedScopeValues = selectedTemplate
    ? (scopeValuesByTemplate[selectedTemplate.id] ?? {})
    : {};
  const normalizedScopeValues = scopeValuesForStart(selectedScopeFields, selectedScopeValues);
  const scopeReady =
    !isCompanyFlow || (hasCompanyFlowScopeSchema && normalizedScopeValues !== undefined);
  const supportMessage = selectedTemplate
    ? companyScheduleTemplateSupportMessage(context, selectedTemplate)
    : undefined;

  function updateScopeValue(fieldId: string, value: ScopeValues[string]) {
    if (!selectedTemplate) return;
    setScopeValuesByTemplate((previous) => ({
      ...previous,
      [selectedTemplate.id]: { ...previous[selectedTemplate.id], [fieldId]: value },
    }));
  }

  async function save() {
    if (!selectedTemplateSupported || !scope || !scopeReady) return;
    const templateChangeOptions =
      context.kind !== 'company'
        ? undefined
        : isCompanyFlow
          ? { companyFlowScopeValues: normalizedScopeValues ?? {} }
          : { clearCompanyScopeValues: true };
    const intent = JSON.stringify({
      schedule_id: schedule.id,
      template_id: templateId,
      apply_to_pending: scope === 'pending',
      options: templateChangeOptions,
    });
    const pending = pendingTemplateChange.current;
    const request =
      pending?.intent === intent
        ? pending
        : {
            intent,
            body: scheduleTemplateChange(
              schedule,
              templateId,
              scope === 'pending',
              templateChangeOptions,
            ),
            key: crypto.randomUUID(),
          };
    pendingTemplateChange.current = request;
    const result = await action.run(
      async () => {
        try {
          const updated = await call('updateSchedule', {
            path: { schedule_id: schedule.id },
            body: request.body,
            key: request.key,
          });
          pendingTemplateChange.current = null;
          return updated;
        } catch (error) {
          if (error instanceof ApiError && error.info?.code === 'SCHEDULE_VERSION_CONFLICT') {
            pendingTemplateChange.current = null;
          }
          throw error;
        }
      },
      scope === 'pending'
        ? '양식을 변경하고 미실행 회차에 적용했습니다.'
        : '앞으로 생성할 회차의 양식을 변경했습니다.',
    );
    if (result) onClose();
  }

  return (
    <section className="item" aria-label="예약 양식 다시 선택">
      <h3>예약 양식 다시 선택</h3>
      <p>선택한 양식은 이 정기 일정의 앞으로 생성될 회차에도 사용됩니다.</p>
      <QueryState query={dashboard}>
        <label>
          사용할 양식
          <select
            value={templateId}
            aria-describedby={
              hasUnsupportedTemplates ? 'schedule-template-support-note' : undefined
            }
            onChange={(event) => setTemplateId(event.target.value)}
          >
            <option value="">양식을 선택합니다</option>
            {templates.map((template) => {
              const supported = isCompanyScheduleTemplateSupported(context, template);
              return (
                <option key={template.id} value={template.id} disabled={!supported}>
                  {template.title} · v{template.version}
                  {supported ? '' : ' · 예약 지원 안 함'}
                </option>
              );
            })}
          </select>
        </label>
        {hasUnsupportedTemplates && (
          <p id="schedule-template-support-note" role="note">
            선택한 양식의 예약 정보를 확인하세요. 자료를 자동으로 수집하려면 입력 출처와 자료 역할을
            연결하세요.
          </p>
        )}
        {isCompanyFlow && hasCompanyFlowScopeSchema && (
          <CompanyScheduleScopeFields
            fields={selectedScopeFields}
            values={selectedScopeValues}
            onChange={updateScopeValue}
            idPrefix="schedule-scope"
          />
        )}
        {isCompanyFlow && !hasCompanyFlowScopeSchema && (
          <p role="status">양식의 업무 범위 조건을 화면에서 검증할 수 없어 저장을 차단했습니다.</p>
        )}
        {isCompanyFlow && hasCompanyFlowScopeSchema && normalizedScopeValues === undefined && (
          <p role="status">
            업무 범위 필수 조건을 충족하지 않거나 입력값이 32개 제한을 초과해 저장을 차단했습니다.
          </p>
        )}
        {supportMessage && <p role="alert">{supportMessage}</p>}
        {personalCatalog.isLoading && (
          <LoadingSkeleton variant="line" label="등록한 양식을 확인하고 있습니다." />
        )}
        {templates.length === 0 && <p>사용 가능한 양식이 없습니다.</p>}
      </QueryState>
      <fieldset>
        <legend>미실행 회차 적용 범위</legend>
        <label>
          <input
            type="radio"
            name={`scope-${schedule.id}`}
            checked={scope === 'pending'}
            onChange={() => setScope('pending')}
          />{' '}
          예정·대기 중인 모든 회차에도 적용
        </label>
        <label>
          <input
            type="radio"
            name={`scope-${schedule.id}`}
            checked={scope === 'future'}
            onChange={() => setScope('future')}
          />{' '}
          앞으로 생성할 회차에만 적용
        </label>
      </fieldset>
      {scope === 'future' && (
        <p>기존 회차는 양식을 다시 선택할 때까지 실행되지 않을 수 있습니다.</p>
      )}
      <button
        type="button"
        className="primary"
        disabled={!selectedTemplateSupported || !scope || !scopeReady || action.busy}
        onClick={() => void save()}
      >
        양식 변경
      </button>
      <button type="button" className="secondary" disabled={action.busy} onClick={onClose}>
        닫기
      </button>
      <Result error={action.error || personalCatalog.error} notice={action.notice} />
    </section>
  );
}
