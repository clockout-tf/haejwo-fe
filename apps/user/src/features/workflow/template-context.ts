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
    if (template.owner?.kind === 'public') return true;
    if (template.definition_format === 'flow_v2') {
      return template.owner?.kind === 'company' && template.owner.company_id === context.company_id;
    }
    return (
      !template.owner && personalTemplateIds !== undefined && !personalTemplateIds.has(template.id)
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
  minimum?: number;
  maximum?: number;
  enumValues?: ScopeValues[string][];
};

type ScopePrimitiveType = 'string' | 'integer' | 'boolean';

const scopeObjectKeywords = new Set([
  '$id',
  '$schema',
  'additionalProperties',
  'description',
  'examples',
  'properties',
  'required',
  'title',
  'type',
]);
const scopeFieldKeywords = new Set([
  'description',
  'enum',
  'examples',
  'format',
  'maximum',
  'maxLength',
  'minimum',
  'minLength',
  'pattern',
  'title',
  'type',
]);

function scopeInputType(id: string, raw: Record<string, unknown>): ScopeField['input'] {
  if (raw.type === 'boolean' || raw.type === 'integer') return raw.type;
  if (raw.type !== 'string') return 'unsupported';
  if (raw.format === 'date') return 'date';
  if (raw.format !== undefined) return 'unsupported';
  return id === 'month' ? 'month' : 'text';
}

function enumValuesFor(
  raw: Record<string, unknown>,
  type: ScopePrimitiveType,
): ScopeValues[string][] | undefined | null {
  if (raw.enum === undefined) return undefined;
  if (!Array.isArray(raw.enum) || raw.enum.length === 0) return null;
  if (
    raw.enum.some((value) => {
      if (value === null) return true;
      if (type === 'string') return typeof value !== 'string';
      if (type === 'integer') return typeof value !== 'number' || !Number.isSafeInteger(value);
      return typeof value !== 'boolean';
    })
  )
    return null;
  const uniqueValues = new Set(raw.enum.map((value) => `${typeof value}:${String(value)}`));
  if (uniqueValues.size !== raw.enum.length) return null;
  return raw.enum as ScopeValues[string][];
}

function supportedPattern(value: unknown): RegExp | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return null;
  try {
    return new RegExp(value);
  } catch {
    return null;
  }
}

export function scopeSchemaIsRepresentable(schema: unknown): boolean {
  if (!isRecord(schema) || schema.type !== 'object') return false;
  const schemaProperties = schema.properties;
  if (!isRecord(schemaProperties)) return false;
  if (Object.keys(schema).some((key) => !scopeObjectKeywords.has(key))) return false;
  if (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== 'boolean')
    return false;
  const required = schema.required ?? [];
  if (
    !Array.isArray(required) ||
    required.some((id) => typeof id !== 'string' || !Object.hasOwn(schemaProperties, id)) ||
    new Set(required).size !== required.length ||
    required.length > 32
  )
    return false;
  const properties = Object.entries(schemaProperties);
  return properties.every(([id, raw]) => {
    if (!isRecord(raw)) return false;
    if (Object.keys(raw).some((key) => !scopeFieldKeywords.has(key))) return false;
    if (raw.format !== undefined && (raw.type !== 'string' || raw.format !== 'date')) return false;
    const input = scopeInputType(id, raw);
    if (input === 'unsupported') return false;
    if (raw.pattern !== undefined && !['text', 'date', 'month'].includes(input)) return false;
    if (enumValuesFor(raw, raw.type as ScopePrimitiveType) === null) return false;
    if (supportedPattern(raw.pattern) === null) return false;
    if (input === 'integer') {
      if (
        (raw.minimum !== undefined &&
          (typeof raw.minimum !== 'number' || !Number.isFinite(raw.minimum))) ||
        (raw.maximum !== undefined &&
          (typeof raw.maximum !== 'number' || !Number.isFinite(raw.maximum))) ||
        (raw.minimum !== undefined && raw.maximum !== undefined && raw.minimum > raw.maximum) ||
        raw.exclusiveMinimum !== undefined ||
        raw.exclusiveMaximum !== undefined ||
        raw.multipleOf !== undefined
      )
        return false;
    } else if (
      raw.minimum !== undefined ||
      raw.maximum !== undefined ||
      raw.exclusiveMinimum !== undefined ||
      raw.exclusiveMaximum !== undefined ||
      raw.multipleOf !== undefined
    ) {
      return false;
    }
    if (
      input === 'text' || input === 'date' || input === 'month'
        ? (raw.minLength !== undefined &&
            (typeof raw.minLength !== 'number' ||
              !Number.isSafeInteger(raw.minLength) ||
              raw.minLength < 0)) ||
          (raw.maxLength !== undefined &&
            (typeof raw.maxLength !== 'number' ||
              !Number.isSafeInteger(raw.maxLength) ||
              raw.maxLength < 0)) ||
          (raw.minLength !== undefined &&
            raw.maxLength !== undefined &&
            raw.minLength > raw.maxLength)
        : raw.minLength !== undefined || raw.maxLength !== undefined
    )
      return false;
    return true;
  });
}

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
    const input = scopeInputType(id, raw);
    const enumValues =
      input === 'unsupported' ? null : enumValuesFor(raw, raw.type as ScopePrimitiveType);
    const pattern = supportedPattern(raw.pattern);
    return [
      {
        id,
        input: enumValues === null || pattern === null ? 'unsupported' : input,
        required: required.includes(id),
        label: typeof raw.title === 'string' ? raw.title : (labels[id] ?? id),
        format: pattern || undefined,
        minLength: typeof raw.minLength === 'number' ? raw.minLength : undefined,
        maxLength: typeof raw.maxLength === 'number' ? raw.maxLength : undefined,
        minimum: typeof raw.minimum === 'number' ? raw.minimum : undefined,
        maximum: typeof raw.maximum === 'number' ? raw.maximum : undefined,
        enumValues: Array.isArray(enumValues) ? enumValues : undefined,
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
    const value =
      field.input === 'text' && typeof raw === 'string' && !field.enumValues ? raw.trim() : raw;
    const nullableEnumValue = field.enumValues?.some((candidate) => Object.is(candidate, value));
    if (value !== undefined && (nullableEnumValue || (value !== null && value !== '')))
      normalized[field.id] = value;
  }
  return scopeValuesAreValid(fields, normalized) ? normalized : undefined;
}

export function scopeValuesAreValid(fields: ScopeField[], values: ScopeValues): boolean {
  const fieldIds = new Set(fields.map((field) => field.id));
  if (Object.keys(values).length > 32 || Object.keys(values).some((id) => !fieldIds.has(id)))
    return false;
  return fields.every((field) => {
    const value = values[field.id];
    if (value === undefined) return !field.required;
    if (value === null)
      return field.enumValues?.some((candidate) => Object.is(candidate, value)) ?? !field.required;
    if (field.enumValues && !field.enumValues.some((candidate) => Object.is(candidate, value)))
      return false;
    if (field.input === 'boolean') return typeof value === 'boolean';
    if (field.input === 'integer')
      return (
        typeof value === 'number' &&
        Number.isSafeInteger(value) &&
        value >= (field.minimum ?? -Infinity) &&
        value <= (field.maximum ?? Infinity)
      );
    if (field.input === 'unsupported' || typeof value !== 'string') return false;
    if (field.input === 'date' && !z.iso.date().safeParse(value).success) return false;
    const codePointLength = Array.from(value).length;
    return (
      (field.format?.test(value) ?? true) &&
      codePointLength >= (field.minLength ?? 0) &&
      codePointLength <= (field.maxLength ?? Infinity)
    );
  });
}

export function companyWorkIsWritable(
  status: Company['status'],
  activeMembership: boolean,
): boolean {
  return status === 'active' && activeMembership;
}
