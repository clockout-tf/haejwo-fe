import { z } from 'zod';
import type {
  Company,
  PersonalTemplate,
  ScopeValues,
  StartInput,
  Template,
  WorkContext,
} from '@/shared/api/generated/types';
import { isRecord } from '@/shared/api/schema';

export function templatesForWorkContext(
  templates: Template[],
  context: WorkContext,
  personalTemplateIds?: ReadonlySet<string>,
): Template[] {
  return templates.filter((template) => {
    if (template.catalog_visibility === 'excluded') return false;
    if (context.kind !== 'company') return template.owner?.kind !== 'company';
    if (template.definition_format === 'flow_v2') {
      return template.owner?.kind === 'company' && template.owner.company_id === context.company_id;
    }
    return (
      template.owner?.kind === 'public' ||
      (!template.owner &&
        personalTemplateIds !== undefined &&
        !personalTemplateIds.has(template.id))
    );
  });
}

export function mergeEnabledPersonalTemplates(
  availableTemplates: Template[],
  personalTemplates: PersonalTemplate[] | undefined,
): Template[] {
  const templates = new Map(availableTemplates.map((template) => [template.id, template]));
  for (const template of personalTemplates ?? []) {
    if (
      template.enabled &&
      template.catalog_visibility !== 'excluded' &&
      !templates.has(template.id)
    ) {
      templates.set(template.id, template);
    }
  }
  return [...templates.values()];
}

export function workflowInputModes(
  context: WorkContext,
  template: Pick<Template, 'definition_format'> | undefined,
  chosen: StartInput['input_modes'],
): StartInput['input_modes'] {
  return context.kind === 'company' || template?.definition_format === 'flow_v2'
    ? ['direct']
    : chosen;
}

type ScopeField = {
  id: string;
  label: string;
  required: boolean;
  input: 'boolean' | 'integer' | 'text' | 'date' | 'month' | 'unsupported';
  format?: RegExp;
  minLength?: number;
  maxLength?: number;
};

export function scopeFields(schema: unknown): ScopeField[] {
  if (!isRecord(schema) || !isRecord(schema.properties)) return [];
  const required = Array.isArray(schema.required) ? schema.required : [];
  const labels: Record<string, string> = {
    report_date: '보고 기준일',
    month: '보고 기준월',
    zone_id: '권역 ID',
    company: '기업',
    theme: '테마',
  };
  return Object.entries(schema.properties).flatMap(([id, raw]) => {
    if (!isRecord(raw)) return [];
    const input: ScopeField['input'] =
      raw.type === 'boolean' || raw.type === 'integer'
        ? raw.type
        : raw.type !== 'string'
          ? 'unsupported'
          : raw.format === 'date'
            ? 'date'
            : id === 'month'
              ? 'month'
              : 'text';
    return [
      {
        id,
        input,
        required: required.includes(id),
        label: typeof raw.title === 'string' ? raw.title : (labels[id] ?? id),
        format: typeof raw.pattern === 'string' ? new RegExp(raw.pattern) : undefined,
        minLength: typeof raw.minLength === 'number' ? raw.minLength : undefined,
        maxLength: typeof raw.maxLength === 'number' ? raw.maxLength : undefined,
      },
    ];
  });
}

export function scopeValuesForStart(
  fields: ScopeField[],
  values: ScopeValues,
): ScopeValues | undefined {
  const normalized: ScopeValues = {};
  for (const field of fields) {
    const raw = values[field.id];
    const value = field.input === 'text' && typeof raw === 'string' ? raw.trim() : raw;
    if (value !== undefined && value !== null && value !== '') normalized[field.id] = value;
  }
  return scopeValuesAreValid(fields, normalized) ? normalized : undefined;
}

export function scopeValuesAreValid(fields: ScopeField[], values: ScopeValues): boolean {
  return fields.every((field) => {
    const value = values[field.id];
    if (value === undefined || value === null || value === '') return !field.required;
    if (field.input === 'boolean') return typeof value === 'boolean';
    if (field.input === 'integer') return typeof value === 'number' && Number.isSafeInteger(value);
    if (field.input === 'unsupported' || typeof value !== 'string') return false;
    if (field.input === 'date') return z.iso.date().safeParse(value).success;
    return (
      (field.format?.test(value) ?? true) &&
      value.length >= (field.minLength ?? 0) &&
      value.length <= (field.maxLength ?? Infinity)
    );
  });
}

export function companyWorkIsWritable(
  status: Company['status'],
  activeMembership: boolean,
): boolean {
  return status === 'active' && activeMembership;
}
