import { describe, expect, test } from 'vitest';
import { validate } from '@/shared/api/schema';

const inputSelection = {
  type: 'object',
  allOf: [
    {
      if: { required: ['company_document_version_id'] },
      // biome-ignore lint/suspicious/noThenProperty: JSON Schema 조건 키워드
      then: { not: { required: ['upload_id'] } },
      else: { required: ['upload_id'] },
    },
  ],
};
const authoredText = {
  type: 'object',
  maxProperties: 1,
  propertyNames: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' },
  additionalProperties: { type: 'string' },
};
const width = { type: 'number', exclusiveMinimum: 0, maximum: 100 };

describe('flow_v2 계약의 경계 조건', () => {
  test('회사 자료 식별자와 개인 업로드 식별자의 혼용을 거절한다', () => {
    expect(validate(inputSelection, { company_document_version_id: 'company' })).toEqual([]);
    expect(validate(inputSelection, { upload_id: 'personal' })).toEqual([]);
    expect(
      validate(inputSelection, { company_document_version_id: 'company', upload_id: 'personal' }),
    ).not.toEqual([]);
    expect(validate(inputSelection, {})).not.toEqual([]);
  });

  test('작성 필드 키의 형식과 개수 제한을 검사한다', () => {
    expect(validate(authoredText, { summary: '수치를 18에서 21로 교체' })).toEqual([]);
    expect(validate(authoredText, { '잘못된/경로': '내용' })).not.toEqual([]);
    expect(validate(authoredText, { summary: '초안', detail: '추가' })).not.toEqual([]);
  });

  test('너비 0을 거절하고 최대 너비를 허용한다', () => {
    expect(validate(width, 0)).not.toEqual([]);
    expect(validate(width, 100)).toEqual([]);
  });

  test('객체 최소 속성 수를 검사하고 객체가 아닌 값에는 키워드를 적용하지 않는다', () => {
    const schema = { minProperties: 1 };
    expect(validate(schema, {})).not.toEqual([]);
    expect(validate(schema, { text_align: 'center' })).toEqual([]);
    expect(validate(schema, '문자열')).toEqual([]);
    expect(validate({ type: 'object', minProperties: 1 }, [])).not.toEqual([]);
  });
});
