import type { Schedule, SchedulePatch } from '@/shared/api/generated/types';

export function scheduleTemplateChange(
  schedule: Schedule,
  templateId: string,
  applyToPending: boolean,
): SchedulePatch {
  return {
    expected_schedule_version: schedule.schedule_version,
    apply_template_to_pending: applyToPending,
    config: {
      ...schedule.config,
      defaults: { ...schedule.config.defaults, template_id: templateId },
    },
  };
}
