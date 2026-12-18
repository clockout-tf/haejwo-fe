'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import type { Dashboard, ScheduleInput } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';
import { companyScheduleConfig, isCompanyScheduleTemplateSupported } from './company-schedule';
import { companyWorkIsWritable, templatesForWorkContext } from './template-context';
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
            !localTime ||
            (teamId && !teams.some(({ id }) => id === teamId))
          )
            return;
          void action.run(
            () =>
              call('createSchedule', {
                body: companyScheduleConfig(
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
                ),
              }),
            '회사 정기 일정을 등록했습니다.',
          );
        }}
      >
        <p id="company-schedule-template-support-note">
          공용 DOCX만 회사 정기 일정으로 등록할 수 있습니다. 회사 flow_v2 계산형 예약은 서버가 아직
          지원하지 않아 선택과 저장을 차단합니다.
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
            }}
          >
            <option value="">회사를 선택하세요</option>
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
                onChange={(event) => setTemplateId(event.target.value)}
              >
                <option value="">양식을 선택하세요</option>
                {templates.map((item) => {
                  const supported = isCompanyScheduleTemplateSupported(context, item);
                  return (
                    <option key={item.id} value={item.id} disabled={!supported}>
                      {item.title} · v{item.version}
                      {supported ? '' : ' · 예약 API 미지원'}
                    </option>
                  );
                })}
              </select>
            </label>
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
        <button type="submit" disabled={!scope || !templateSupported || action.busy}>
          회사 정기 일정 저장
        </button>
        {personalCatalog.isLoading && <p role="status">회사 양식을 확인하고 있습니다.</p>}
        <Result error={action.error || personalCatalog.error} notice={action.notice} />
      </form>
    </details>
  );
}
