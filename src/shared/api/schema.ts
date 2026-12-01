import { z } from 'zod';
import contract from './generated/contract.json';
export interface Schema {
  $ref?: string;
  type?: string | string[];
  format?: string;
  description?: string;
  enum?: (string | number | boolean | null)[];
  const?: unknown;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  additionalProperties?: boolean | Schema;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
  writeOnly?: boolean;
  uniqueItems?: boolean;
  if?: Schema;
  then?: Schema;
}
// JSON 추론 타입은 oneOf 분기마다 없는 속성을 `?: undefined`로 채워 Schema와 맞지 않는다.
// 생성된 계약 데이터를 Schema로 읽는 경계에서만 단언하고, 실제 값 검사는 validate가 담당한다.
const schemas = contract.schemas as unknown as Record<string, Schema>;
const uuidSchema = z.string().uuid();
const dateTimeSchema = z.string().datetime({ offset: true });
const emailSchema = z.string().email();
export function deref(schema: Schema): Schema {
  if (!schema.$ref) return schema;
  const name = schema.$ref.split('/').pop() || '';
  const target = schemas[name];
  if (!target) throw new Error('정의되지 않은 계약 스키마');
  return { ...target, description: schema.description || target.description };
}
export function validate(schema: Schema, value: unknown, path = '$'): string[] {
  const s = deref(schema);
  const fail = (message: string) => [`${path}: ${message}`];
  if (Array.isArray(s.type)) {
    const variants = s.type.map((type) => ({ ...s, type }));
    return variants.some((v) => validate(v, value, path).length === 0)
      ? []
      : fail('허용 형식 불일치');
  }
  if (s.enum && !s.enum.some((v) => Object.is(v, value))) return fail('허용 값이 아닙니다.');
  if ('const' in s && !Object.is(s.const, value)) return fail('고정값 불일치');
  if (s.anyOf && !s.anyOf.some((v) => validate(v, value, path).length === 0))
    return fail('허용 형식 불일치');
  if (s.oneOf && s.oneOf.filter((v) => validate(v, value, path).length === 0).length !== 1)
    return fail('단일 형식 불일치');
  if (s.type === 'null' && value !== null) return fail('null 필요');
  if (s.type === 'boolean' && typeof value !== 'boolean') return fail('참/거짓 필요');
  if (s.type === 'integer' || s.type === 'number') {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      (s.type === 'integer' && !Number.isInteger(value))
    )
      return fail('숫자 필요');
    if (value < (s.minimum ?? -Infinity) || value > (s.maximum ?? Infinity))
      return fail('범위 초과');
  }
  if (s.type === 'string') {
    if (s.format === 'binary') return value instanceof Blob ? [] : fail('파일 필요');
    if (typeof value !== 'string') return fail('문자열 필요');
    if (s.format === 'uuid' && !uuidSchema.safeParse(value).success) return fail('UUID 형식 필요');
    if (s.format === 'date-time' && !dateTimeSchema.safeParse(value).success)
      return fail('UTC 또는 오프셋 날짜 필요');
    if (s.format === 'email' && !emailSchema.safeParse(value).success)
      return fail('이메일 형식 필요');
    if (value.length < (s.minLength ?? 0) || value.length > (s.maxLength ?? Infinity))
      return fail('길이 제한');
    if (s.pattern && !new RegExp(s.pattern).test(value)) return fail('형식 불일치');
  }
  const errors: string[] = [];
  if (s.type === 'array') {
    if (!Array.isArray(value)) return fail('목록 필요');
    if (value.length < (s.minItems ?? 0) || value.length > (s.maxItems ?? Infinity))
      return fail('목록 개수 제한');
    if (s.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length)
      return fail('중복 항목');
    value.forEach((v, i) => {
      errors.push(...validate(s.items || {}, v, `${path}[${i}]`));
    });
  }
  if (s.type === 'object' || s.properties || s.required) {
    if (!isRecord(value)) return fail('객체 필요');
    for (const k of s.required || []) if (!(k in value)) errors.push(`${path}.${k}: 필수 값`);
    for (const [k, v] of Object.entries(value)) {
      const p = s.properties?.[k];
      if (p) errors.push(...validate(p, v, `${path}.${k}`));
      else if (s.additionalProperties === false) errors.push(`${path}.${k}: 미정의 항목`);
      else if (typeof s.additionalProperties === 'object')
        errors.push(...validate(s.additionalProperties, v, `${path}.${k}`));
    }
  }
  for (const clause of s.allOf || []) {
    if (clause.if) {
      if (!validate(clause.if, value, path).length && clause.then)
        errors.push(...validate(clause.then, value, path));
    } else errors.push(...validate(clause, value, path));
  }
  return errors;
}
export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
