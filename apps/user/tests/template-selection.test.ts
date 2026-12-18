import { describe, expect, test } from 'vitest';
import { publicTemplatesForDisplay } from '../src/features/settings/templateSelection';
import { scheduleTemplateChange } from '../src/features/workflow/scheduleTemplate';

const publicTemplate = {
  id: 'public',
  title: '공용',
  template_key: 'public',
  version: 1,
  schema: {},
};
const personalTemplate = {
  id: 'personal',
  title: '개인',
  template_key: 'personal',
  version: 1,
  schema: {},
  enabled: true,
};

describe('양식 선택', () => {
  test('개인 목록이 실패하거나 아직 모든 페이지를 읽지 못하면 공용 목록을 표시하지 않는다', () => {
    expect(publicTemplatesForDisplay([publicTemplate, personalTemplate], undefined, false)).toEqual(
      [],
    );
    expect(publicTemplatesForDisplay([publicTemplate, personalTemplate], [], false)).toEqual([]);
    expect(
      publicTemplatesForDisplay([publicTemplate, personalTemplate], [personalTemplate], true),
    ).toEqual([publicTemplate]);
  });

  test('선택한 양식만 변경하고 미실행 회차 적용 동의를 명시한다', () => {
    const schedule = {
      id: 'schedule',
      schedule_version: 3,
      config: {
        frequency: 'daily' as const,
        timezone: 'Asia/Seoul',
        local_time: '09:00',
        period_rule: {},
        enabled: true,
        defaults: {
          template_id: 'old',
          recipients: [],
          input_source_ids: [],
          output_source_ids: [],
          input_modes: ['direct' as const],
          scope_values: { report_date: '2026-12-17' },
        },
      },
    };
    const change = scheduleTemplateChange(schedule, 'public', true);
    expect(change.expected_schedule_version).toBe(3);
    expect(change.apply_template_to_pending).toBe(true);
    expect(change.config).toEqual({
      ...schedule.config,
      defaults: { ...schedule.config.defaults, template_id: 'public' },
    });
    expect(change.config.defaults.scope_values).toEqual({ report_date: '2026-12-17' });
    expect(scheduleTemplateChange(schedule, 'public', false).apply_template_to_pending).toBe(false);
  });

  test('회사 flow_v2 양식 변경은 새 범위를 검증해 직접 입력 설정으로 보내고 이전 범위는 재사용하지 않는다', () => {
    const schedule = {
      id: 'company-schedule',
      schedule_version: 7,
      config: {
        frequency: 'weekly' as const,
        timezone: 'Asia/Seoul',
        local_time: '09:00',
        period_rule: {},
        enabled: true,
        defaults: {
          template_id: 'old-flow',
          recipients: [],
          input_source_ids: [],
          output_source_ids: [],
          input_modes: ['direct' as const],
          role_mappings: [],
          work_context: { kind: 'company' as const, company_id: 'company-a', org_id: null },
          completion_policy: 'independent_review' as const,
          scope_values: { report_date: '2026-12-01' },
        },
      },
    };
    const changed = scheduleTemplateChange(schedule, 'new-flow', false, {
      companyFlowScopeValues: { report_date: '2026-12-18' },
    });
    expect(changed.expected_schedule_version).toBe(7);
    expect(changed.apply_template_to_pending).toBe(false);
    expect(changed.config.defaults).toMatchObject({
      template_id: 'new-flow',
      work_context: { kind: 'company', company_id: 'company-a', org_id: null },
      input_modes: ['direct'],
      input_source_ids: [],
      output_source_ids: [],
      recipients: [],
      role_mappings: [],
      completion_policy: 'independent_review',
      scope_values: { report_date: '2026-12-18' },
    });
    expect(changed.config.defaults.scope_values).not.toEqual(schedule.config.defaults.scope_values);

    const changedToDocx = scheduleTemplateChange(schedule, 'docx-template', false, {
      clearCompanyScopeValues: true,
    });
    expect(changedToDocx.config.defaults.scope_values).toBeUndefined();
  });
});
