'use client';

import { useState } from 'react';
import { useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import type { ReportDefaults, Schedule } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { CompanyFlowScheduleStatus } from './CompanyFlowScheduleStatus';
import { CompanyScheduleForm } from './CompanyScheduleForm';
import { isCompanyScheduleTemplateSupported } from './company-schedule';
import { scheduleTemplateChange } from './scheduleTemplate';
import { mergeEnabledPersonalTemplates, templatesForWorkContext } from './template-context';
import { usePersonalTemplates } from './usePersonalTemplates';

export function Schedules({ defaults, timezone }: { defaults: ReportDefaults; timezone: string }) {
  const q = usePagedApi('listSchedules', { query: { limit: 100 } });
  const dashboard = useApi('getDashboard');
  const user = useSession();
  const action = useAction();
  const [form, setForm] = useState(false);
  const [editing, setEditing] = useState('');
  return (
    <Panel title="정기 보고" sub="매일 · 매주 · 매월">
      <button type="submit" onClick={() => setForm(!form)}>
        {form ? '닫기' : '일정 등록'}
      </button>
      {form && (
        <SchemaForm
          op="createSchedule"
          initial={{
            frequency: 'weekly',
            timezone,
            local_time: '09:00',
            weekday: 0,
            period_rule: {},
            defaults,
            enabled: true,
          }}
          onSuccess={() => setForm(false)}
          label="정기 일정 저장"
        />
      )}
      {dashboard.data && <CompanyScheduleForm dashboard={dashboard.data} timezone={timezone} />}
      <QueryState query={q}>
        {q.data?.items.map((s) => {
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
            <div className="item" key={s.id}>
              {companyScope && <strong>{company?.company.name ?? '회사'} 일정</strong>}
              <p>
                {s.config.frequency} · {s.config.local_time} · {s.config.timezone} ·{' '}
                {s.config.enabled ? '활성' : '비활성'}
              </p>
              <button
                type="submit"
                className="secondary"
                onClick={() => setEditing(editing === s.id ? '' : s.id)}
              >
                {companyScope ? '회사 일정 회차' : '일정 설정 / 회차'}
              </button>
              {editing === s.id && (
                <>
                  {!companyScope && (
                    <SchemaForm
                      op="updateSchedule"
                      path={{ schedule_id: s.id }}
                      initial={{ expected_schedule_version: s.schedule_version, config: s.config }}
                      label="일정 변경"
                    />
                  )}
                  {companyScope && editable && (
                    <button
                      type="button"
                      disabled={action.busy}
                      onClick={() => {
                        const enabled = !s.config.enabled;
                        void action.run(
                          () =>
                            call('updateSchedule', {
                              path: { schedule_id: s.id },
                              body: {
                                expected_schedule_version: s.schedule_version,
                                config: { ...s.config, enabled },
                              },
                            }),
                          enabled ? '회사 일정을 재개했습니다.' : '회사 일정을 중지했습니다.',
                        );
                      }}
                    >
                      {s.config.enabled ? '회사 일정 중지' : '회사 일정 재개'}
                    </button>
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
  const q = useApi('listOccurrences', { path: { schedule_id: schedule.id } });
  const action = useAction();
  const [choosingTemplate, setChoosingTemplate] = useState(false);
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
                if (confirm('미실행 회차를 취소할까요?'))
                  void action.run(() =>
                    call('cancelOccurrence', { path: { occurrence_id: o.id }, body: {} }),
                  );
              }}
            >
              취소
            </button>
          )}
        </div>
      ))}
      {choosingTemplate && (
        <ScheduleTemplateSelection schedule={schedule} onClose={() => setChoosingTemplate(false)} />
      )}
      <Result error={action.error} notice={action.notice} />
    </QueryState>
  );
}

function ScheduleTemplateSelection({
  schedule,
  onClose,
}: {
  schedule: Schedule;
  onClose: () => void;
}) {
  const dashboard = useApi('getDashboard');
  const action = useAction();
  const [templateId, setTemplateId] = useState('');
  const [scope, setScope] = useState<'future' | 'pending' | ''>('');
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

  async function save() {
    if (!selectedTemplateSupported || !scope) return;
    const result = await action.run(
      () =>
        call('updateSchedule', {
          path: { schedule_id: schedule.id },
          body: scheduleTemplateChange(schedule, templateId, scope === 'pending'),
        }),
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
            <option value="">양식을 선택하세요</option>
            {templates.map((template) => {
              const supported = isCompanyScheduleTemplateSupported(context, template);
              return (
                <option key={template.id} value={template.id} disabled={!supported}>
                  {template.title} · v{template.version}
                  {supported ? '' : ' · 예약 API 미지원'}
                </option>
              );
            })}
          </select>
        </label>
        {hasUnsupportedTemplates && (
          <p id="schedule-template-support-note" role="note">
            회사 flow_v2 계산형 예약은 서버가 아직 지원하지 않아 선택과 저장을 차단합니다. 공용
            DOCX를 선택할 수 있습니다.
          </p>
        )}
        {personalCatalog.isLoading && <p role="status">등록한 양식을 확인하고 있습니다.</p>}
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
        disabled={!selectedTemplateSupported || !scope || action.busy}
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
