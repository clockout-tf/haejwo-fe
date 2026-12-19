import { expect, test } from 'vitest';
import {
  companyScheduleConfig,
  companyScheduleReassignment,
  companyScheduleTemplateSupportMessage,
  isCompanyScheduleTemplateSupported,
  scheduleMutationIdentity,
} from '@/features/workflow/company-schedule';
import type { Schedule, Template } from '@/shared/api/generated/types';

const config = {
  frequency: 'weekly',
  local_time: '09:00',
  timezone: 'Asia/Seoul',
  weekday: 0,
  period_rule: {},
  enabled: true,
} as const;
const context = { kind: 'company', company_id: 'company-a', org_id: 'team-a' } as const;
const schedule: Schedule = {
  id: 'schedule-a',
  schedule_version: 3,
  config: companyScheduleConfig(config, context, 'template-a'),
};

test('회사 일정은 등록 시 선택한 회사와 팀·공용 양식·직접 입력을 고정한다', () => {
  expect(schedule.config).toEqual({
    ...config,
    defaults: {
      work_context: context,
      template_id: 'template-a',
      input_modes: ['direct'],
      input_source_ids: [],
      output_source_ids: [],
      recipients: [],
    },
  });
});

test('회사 일정은 DOCX와 서버가 허용한 계산 모드만 지원하고 미확정 모드는 차단한다', () => {
  const templates: Array<[Pick<Template, 'definition_format' | 'calculation_mode'>, boolean]> = [
    [{ definition_format: 'docx_v1' }, true],
    [{ definition_format: 'flow_v2', calculation_mode: 'none' }, true],
    [{ definition_format: 'flow_v2', calculation_mode: 'declarative' }, true],
    [{ definition_format: 'flow_v2', calculation_mode: 'domain' }, false],
    [{ definition_format: 'flow_v2' }, false],
    [{}, false],
  ];

  for (const [template, supported] of templates) {
    expect(isCompanyScheduleTemplateSupported(context, template)).toBe(supported);
  }
  expect(
    isCompanyScheduleTemplateSupported({ kind: 'personal' }, { definition_format: 'flow_v2' }),
  ).toBe(true);
  expect(
    companyScheduleTemplateSupportMessage(context, {
      definition_format: 'flow_v2',
      calculation_mode: 'domain',
    }),
  ).toContain('domain');
  expect(
    companyScheduleTemplateSupportMessage(context, { definition_format: 'flow_v2' }),
  ).toContain('계산 모드');
});

test('flow_v2 회사 일정 요청은 직접 입력·빈 역할 매핑·검증된 범위·독립 검토를 보낸다', () => {
  const flowSchedule = companyScheduleConfig(config, context, 'flow-template', {
    report_date: '2026-12-18',
  });

  expect(flowSchedule.defaults).toMatchObject({
    work_context: context,
    template_id: 'flow-template',
    input_modes: ['direct'],
    input_source_ids: [],
    output_source_ids: [],
    role_mappings: [],
    recipients: [],
    completion_policy: 'independent_review',
    scope_values: { report_date: '2026-12-18' },
  });
});

test('같은 일정 요청은 재시도 키를 유지하고 payload가 바뀌면 새 키를 만든다', () => {
  const payload = { defaults: { template_id: 'template-a', scope_values: { day: '2026-12-18' } } };
  const first = scheduleMutationIdentity(payload, null);
  const retry = scheduleMutationIdentity(structuredClone(payload), first);
  const changed = scheduleMutationIdentity(
    { defaults: { template_id: 'template-a', scope_values: { day: '2026-12-19' } } },
    retry,
  );

  expect(retry.key).toBe(first.key);
  expect(changed.key).not.toBe(first.key);
});

test('회사 일정은 해당 회사의 중지된 일정만 최신 버전으로 재배정한다', () => {
  const paused = { ...schedule, config: { ...schedule.config, enabled: false } };
  expect(
    companyScheduleReassignment({ id: 'company-a', revision: 8 }, schedule, 'user-b'),
  ).toBeUndefined();
  expect(
    companyScheduleReassignment({ id: 'company-b', revision: 8 }, paused, 'user-b'),
  ).toBeUndefined();
  expect(companyScheduleReassignment({ id: 'company-a', revision: 8 }, paused, '')).toBeUndefined();
  expect(companyScheduleReassignment({ id: 'company-a', revision: 8 }, paused, 'user-b')).toEqual({
    expected_company_revision: 8,
    expected_schedule_version: 3,
    assignee_user_id: 'user-b',
  });
});
