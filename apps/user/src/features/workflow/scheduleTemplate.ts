import type {
  ReportDefaults,
  Schedule,
  SchedulePatch,
  ScopeValues,
} from '@/shared/api/generated/types';

type ScheduleTemplateChangeOptions = {
  companyFlowScopeValues?: ScopeValues;
  clearCompanyScopeValues?: boolean;
};

export function scheduleTemplateChange(
  schedule: Schedule,
  templateId: string,
  applyToPending: boolean,
  options?: ScheduleTemplateChangeOptions,
): SchedulePatch {
  const defaults = {
    ...schedule.config.defaults,
    template_id: templateId,
    ...(options?.companyFlowScopeValues !== undefined
      ? {
          ...(schedule.config.defaults.template_id !== templateId
            ? {
                input_modes: ['direct'] as ReportDefaults['input_modes'],
                input_source_ids: [],
                output_source_ids: [],
                recipients: [],
                role_mappings: [],
              }
            : {}),
          completion_policy: 'independent_review' as const,
          scope_values: options.companyFlowScopeValues,
        }
      : {}),
  };
  if (options?.clearCompanyScopeValues) {
    delete defaults.scope_values;
    delete defaults.role_mappings;
    delete defaults.title_query;
    defaults.input_modes = ['direct'];
    defaults.input_source_ids = [];
  }
  return {
    expected_schedule_version: schedule.schedule_version,
    apply_template_to_pending: applyToPending,
    config: {
      ...schedule.config,
      defaults,
    },
  };
}
