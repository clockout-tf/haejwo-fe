import { describe, expect, it } from 'vitest';
import type { Schema } from '@/shared/api/schema';
import { validate } from '@/shared/api/schema';

describe('JSON Schema 타입별 키워드 적용', () => {
  it('type 없이 숫자 범위를 실제 숫자 값에 적용한다', () => {
    const schema: Schema = { minimum: 1, maximum: 5, exclusiveMinimum: 1 };

    expect(validate(schema, 2)).toEqual([]);
    expect(validate(schema, 1)).not.toEqual([]);
    expect(validate(schema, 6)).not.toEqual([]);
  });

  it('숫자 범위 키워드는 숫자가 아닌 값에 적용하지 않는다', () => {
    const schema: Schema = { minimum: 1, maximum: 5 };

    expect(validate(schema, '문자열')).toEqual([]);
    expect(validate(schema, null)).toEqual([]);
  });

  it('type 없이 문자열 길이 제한을 실제 문자열 값에 적용한다', () => {
    const schema: Schema = { minLength: 2, maxLength: 4 };

    expect(validate(schema, '가나')).toEqual([]);
    expect(validate(schema, '가')).not.toEqual([]);
    expect(validate(schema, '가나다라마')).not.toEqual([]);
  });

  it('minLength와 maxLength에서 Unicode code point를 센다', () => {
    const schema: Schema = { minLength: 1, maxLength: 1 };

    expect(validate(schema, '😀')).toEqual([]);
  });

  it('type 없이 문자열 패턴을 실제 문자열 값에 적용한다', () => {
    const schema: Schema = { pattern: '^[A-Z]+$' };

    expect(validate(schema, 'ABC')).toEqual([]);
    expect(validate(schema, 'AbC')).not.toEqual([]);
  });

  it('type 없이 배열 항목 수 제한을 실제 배열 값에 적용한다', () => {
    const schema: Schema = { minItems: 1, maxItems: 2 };

    expect(validate(schema, ['a'])).toEqual([]);
    expect(validate(schema, [])).not.toEqual([]);
    expect(validate(schema, ['a', 'b', 'c'])).not.toEqual([]);
  });

  it('type 없이 items 스키마를 실제 배열 항목에 적용한다', () => {
    const schema: Schema = { items: { type: 'string' } };

    expect(validate(schema, ['a', 'b'])).toEqual([]);
    expect(validate(schema, ['a', 2])).not.toEqual([]);
  });

  it('type 없이 uniqueItems를 실제 배열 값에 적용한다', () => {
    const schema: Schema = { uniqueItems: true };

    expect(validate(schema, [{ id: 1 }, { id: 2 }])).toEqual([]);
    expect(validate(schema, [{ id: 1 }, { id: 1 }])).not.toEqual([]);
    expect(
      validate(schema, [
        { id: 1, name: 'value' },
        { name: 'value', id: 1 },
      ]),
    ).not.toEqual([]);
  });

  it('type 없이 객체 키워드를 객체에 적용하고 다른 값에는 무시한다', () => {
    const schema: Schema = {
      minProperties: 1,
      maxProperties: 1,
      required: ['name'],
      properties: { name: { type: 'string' } },
      additionalProperties: false,
    };

    expect(validate(schema, { name: '보고서' })).toEqual([]);
    expect(validate(schema, {})).not.toEqual([]);
    expect(validate(schema, { name: '보고서', extra: true })).not.toEqual([]);
    expect(validate(schema, '문자열')).toEqual([]);
  });

  it('조건부 하위 스키마의 type 없는 배열 제약을 적용한다', () => {
    const schema: Schema = {
      if: {
        properties: { status: { const: 'available' } },
        required: ['status'],
      },
      // biome-ignore lint/suspicious/noThenProperty: JSON Schema 조건 키워드
      then: { properties: { evidence_ids: { minItems: 1 } } },
      else: { properties: { value: { type: 'null' } } },
    };

    expect(validate(schema, { status: 'available', evidence_ids: ['source'] })).toEqual([]);
    expect(validate(schema, { status: 'available', evidence_ids: [] })).not.toEqual([]);
    expect(validate(schema, { status: 'not_observed', value: null })).toEqual([]);
  });
});
