import type {
  Company,
  CompanyScheduleReassign,
  InputRoleMapping,
  Schedule,
  ScheduleInput,
  ScopeValues,
  Template,
  WorkContext,
} from '@/shared/api/generated/types';

export type ScheduleMutationIdentity = { payload: string; key: string };

export function previousReportingMonth(now: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  return previous.toISOString().slice(0, 7);
}

export function scheduleMutationIdentity(
  payload: unknown,
  previous: ScheduleMutationIdentity | null,
): ScheduleMutationIdentity {
  const serialized = JSON.stringify(payload);
  if (serialized === undefined) throw new Error('예약 변경 요청을 식별할 수 없습니다.');
  if (previous?.payload === serialized) return previous;
  return { payload: serialized, key: crypto.randomUUID() };
}

export function isCompanyScheduleTemplateSupported(
  context: WorkContext,
  template: Pick<Template, 'definition_format' | 'calculation_mode'>,
): boolean {
  if (context.kind !== 'company') return true;
  if (template.definition_format === 'docx_v1') return true;
  return (
    template.definition_format === 'flow_v2' &&
    (template.calculation_mode === 'none' ||
      template.calculation_mode === 'declarative' ||
      template.calculation_mode === 'domain')
  );
}

export function companyScheduleTemplateSupportMessage(
  context: WorkContext,
  template: Pick<Template, 'definition_format' | 'calculation_mode'>,
): string | undefined {
  if (context.kind !== 'company' || isCompanyScheduleTemplateSupported(context, template))
    return undefined;
  if (template.definition_format !== 'flow_v2') {
    return '서버가 양식 형식을 제공하지 않아 회사 정기 일정 등록을 차단했습니다.';
  }
  if (template.calculation_mode) {
    return '서버가 반환한 계산 모드는 회사 정기 일정에서 지원하지 않습니다.';
  }
  return '서버가 계산 모드를 제공하지 않아 회사 정기 일정 등록을 차단했습니다.';
}

export function companyScheduleConfig(
  timing: Omit<ScheduleInput, 'defaults'>,
  context: Extract<WorkContext, { kind: 'company' }>,
  templateId: string,
  scopeValues?: ScopeValues,
  automaticInputs?: { sourceIds: string[]; roleMappings: InputRoleMapping[] },
): ScheduleInput {
  return {
    ...timing,
    defaults: {
      work_context: context,
      template_id: templateId,
      input_modes: automaticInputs?.sourceIds.length ? ['automatic'] : ['direct'],
      input_source_ids: automaticInputs?.sourceIds ?? [],
      output_source_ids: [],
      recipients: [],
      ...(scopeValues !== undefined
        ? {
            role_mappings: automaticInputs?.roleMappings ?? [],
            completion_policy: 'independent_review' as const,
            scope_values: scopeValues,
          }
        : {}),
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
