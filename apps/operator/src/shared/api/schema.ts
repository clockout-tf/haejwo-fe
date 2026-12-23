import { z } from 'zod';
import { contract } from '@/shared/api/generated/contract';
import type { Schema } from './contract-types';

// CSP 환경에서 동적 코드 생성을 시도하지 않는다.
z.config({ jitless: true });

export type { Schema } from './contract-types';

const schemas = contract.schemas;
const uuidSchema = z.string().uuid();
const dateTimeSchema = z.string().datetime({ offset: true });
const emailSchema = z.string().email();
function stableJsonValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJsonValue).join(',')}]`;
  if (isRecord(value)) {
    const entries = Object.entries(value).sort(([left], [right]) =>
      left < right ? -1 : left > right ? 1 : 0,
    );
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableJsonValue(item)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}
export function deref(schema: Schema, schemaCatalog = schemas): Schema {
  if (!schema.$ref) return schema;
  const name = schema.$ref.split('/').pop() || '';
  const target = schemaCatalog[name];
  if (!target) throw new Error('정의되지 않은 계약 스키마');
  return { ...target, description: schema.description || target.description };
}
export function validate(
  schema: Schema,
  value: unknown,
  path = '$',
  schemaCatalog: Record<string, Schema> = schemas,
): string[] {
  const s = deref(schema, schemaCatalog);
  const fail = (message: string) => [`${path}: ${message}`];
  if (Array.isArray(s.type)) {
    const variants = s.type.map((type) => ({ ...s, type }));
    return variants.some((v) => validate(v, value, path, schemaCatalog).length === 0)
      ? []
      : fail('허용 형식 불일치');
  }
  if (s.enum && !s.enum.some((v) => Object.is(v, value))) return fail('허용 값이 아닙니다.');
  if ('const' in s && !Object.is(s.const, value)) return fail('고정값 불일치');
  if (s.anyOf && !s.anyOf.some((v) => validate(v, value, path, schemaCatalog).length === 0))
    return fail('허용 형식 불일치');
  if (
    s.oneOf &&
    s.oneOf.filter((v) => validate(v, value, path, schemaCatalog).length === 0).length !== 1
  )
    return fail('단일 형식 불일치');
  if (s.not && !validate(s.not, value, path, schemaCatalog).length) return fail('금지된 형식');
  if (s.type === 'null' && value !== null) return fail('null 필요');
  if (s.type === 'boolean' && typeof value !== 'boolean') return fail('참/거짓 필요');
  if (s.type === 'integer' || s.type === 'number') {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      (s.type === 'integer' && !Number.isInteger(value))
    )
      return fail('숫자 필요');
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (
      value < (s.minimum ?? -Infinity) ||
      value > (s.maximum ?? Infinity) ||
      (s.exclusiveMinimum !== undefined && value <= s.exclusiveMinimum)
    )
      return fail('범위 초과');
  }
  if (s.type === 'string') {
    if (s.format === 'binary') return value instanceof Blob ? [] : fail('파일 필요');
    if (typeof value !== 'string') return fail('문자열 필요');
  }
  if (typeof value === 'string') {
    if (s.format === 'uuid' && !uuidSchema.safeParse(value).success) return fail('UUID 형식 필요');
    if (s.format === 'date-time' && !dateTimeSchema.safeParse(value).success)
      return fail('UTC 또는 오프셋 날짜 필요');
    if (s.format === 'email' && !emailSchema.safeParse(value).success)
      return fail('이메일 형식 필요');
    const length = [...value].length;
    if (length < (s.minLength ?? 0) || length > (s.maxLength ?? Infinity)) return fail('길이 제한');
    if (s.pattern && !new RegExp(s.pattern).test(value)) return fail('형식 불일치');
  }
  const errors: string[] = [];
  if (s.type === 'array' && !Array.isArray(value)) return fail('목록 필요');
  if (Array.isArray(value)) {
    if (value.length < (s.minItems ?? 0) || value.length > (s.maxItems ?? Infinity))
      return fail('목록 개수 제한');
    if (s.uniqueItems && new Set(value.map(stableJsonValue)).size !== value.length)
      return fail('중복 항목');
    const itemSchema = s.items;
    if (itemSchema)
      value.forEach((v, i) => {
        errors.push(...validate(itemSchema, v, `${path}[${i}]`, schemaCatalog));
      });
  }
  if (s.type === 'object' && !isRecord(value)) return fail('객체 필요');
  if (isRecord(value)) {
    const entries = Object.entries(value);
    if (s.minProperties !== undefined && entries.length < s.minProperties)
      return fail('객체 항목 개수 제한');
    if (s.maxProperties !== undefined && entries.length > s.maxProperties)
      return fail('객체 항목 개수 제한');
    for (const k of s.required || [])
      if (!Object.hasOwn(value, k)) errors.push(`${path}.${k}: 필수 값`);
    for (const [k, v] of entries) {
      if (s.propertyNames)
        errors.push(...validate(s.propertyNames, k, `${path}.${k}`, schemaCatalog));
      const p = s.properties && Object.hasOwn(s.properties, k) ? s.properties[k] : undefined;
      if (p) errors.push(...validate(p, v, `${path}.${k}`, schemaCatalog));
      else if (s.additionalProperties === false) errors.push(`${path}.${k}: 미정의 항목`);
      else if (typeof s.additionalProperties === 'object')
        errors.push(...validate(s.additionalProperties, v, `${path}.${k}`, schemaCatalog));
    }
  }
  if (s.if) {
    const branch = validate(s.if, value, path, schemaCatalog).length ? s.else : s.then;
    if (branch) errors.push(...validate(branch, value, path, schemaCatalog));
  }
  for (const clause of s.allOf || []) errors.push(...validate(clause, value, path, schemaCatalog));

  return errors;
}
export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
