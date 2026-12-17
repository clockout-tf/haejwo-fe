import { describe, expect, test } from 'vitest';
import { contract } from '../src/shared/api/generated/contract';
import { validate } from '../src/shared/api/schema';

const dashboard = {
  active_run: null,
  checklist: [],
  review_pending: [],
  defaults: {
    recipients: [],
    input_source_ids: [],
    output_source_ids: [],
    input_modes: ['direct'],
  },
  templates: [],
};

describe('통합 대시보드 응답 계약', () => {
  test('회사 업무 맥락이 없는 서버 응답을 허용한다', () => {
    expect(
      validate(contract.operations.getDashboard.responseSchema, {
        ...dashboard,
        company_contexts: [],
      }),
    ).toEqual([]);
  });

  test('회사 업무 맥락이 생략된 기존 응답도 허용한다', () => {
    expect(validate(contract.operations.getDashboard.responseSchema, dashboard)).toEqual([]);
  });

  test('알 수 없는 필드와 잘못된 회사 맥락은 계속 거부한다', () => {
    const schema = contract.operations.getDashboard.responseSchema;
    expect(validate(schema, { ...dashboard, unexpected: true })).not.toEqual([]);
    expect(validate(schema, { ...dashboard, company_contexts: [null] })).not.toEqual([]);
  });
});
