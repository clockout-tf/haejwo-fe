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
    expect(scheduleTemplateChange(schedule, 'public', false).apply_template_to_pending).toBe(false);
  });
});
