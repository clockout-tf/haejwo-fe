import type {
  Company,
  CompanyScheduleReassign,
  Schedule,
  ScheduleInput,
  Template,
  WorkContext,
} from '@/shared/api/generated/types';

export function isCompanyScheduleTemplateSupported(
  context: WorkContext,
  template: Pick<Template, 'definition_format'>,
): boolean {
  return context.kind !== 'company' || template.definition_format !== 'flow_v2';
}

export function companyScheduleConfig(
  timing: Omit<ScheduleInput, 'defaults'>,
  context: Extract<WorkContext, { kind: 'company' }>,
  templateId: string,
): ScheduleInput {
  return {
    ...timing,
    defaults: {
      work_context: context,
      template_id: templateId,
      input_modes: ['direct'],
      input_source_ids: [],
      output_source_ids: [],
      recipients: [],
    },
  };
}

export function companyScheduleReassignment(
  company: Pick<Company, 'id' | 'revision'>,
  schedule: Schedule,
  assigneeId: string,
): CompanyScheduleReassign | undefined {
  const context = schedule.config.defaults.work_context;
  if (context?.kind !== 'company' || context.company_id !== company.id || schedule.config.enabled)
    return;
  if (!assigneeId) return;
  return {
    expected_company_revision: company.revision,
    expected_schedule_version: schedule.schedule_version,
    assignee_user_id: assigneeId,
  };
}
