import { expect, test } from 'vitest';
import {
  companyScheduleConfig,
  companyScheduleReassignment,
} from '@/features/workflow/company-schedule';
import type { Schedule } from '@/shared/api/generated/types';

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
