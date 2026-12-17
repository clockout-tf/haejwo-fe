import { describe, expect, test } from 'vitest';
import { contract } from '@/shared/api/generated/contract';
import { validate } from '@/shared/api/schema';
import { loadFixtures } from '../mock/api.mjs';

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

  test('available 사실값에 근거를 요구하고 미관측 사실값은 null로 허용한다', () => {
    const fact = contract.schemas.Fact;
    const base = {
      value: 'x',
      unit: 'x',
      status: 'available',
      verification: 'raw_computed',
      evidence_ids: [],
    };

    expect(validate(fact, base)).not.toEqual([]);
    expect(validate(fact, { ...base, evidence_ids: ['source'] })).toEqual([]);
    expect(
      validate(fact, {
        ...base,
        value: null,
        status: 'not_observed',
      }),
    ).toEqual([]);
  });

  test('열 너비 경계와 빈 첫 문단 스타일을 검사한다', () => {
    const style = contract.schemas.Style.properties;
    const columnWidth = style?.column_width_pct;
    const firstParagraphStyle = style?.first_paragraph_style;
    if (!columnWidth || !firstParagraphStyle) throw new Error('Style 계약 필드가 없습니다.');

    expect(validate(columnWidth, 0)).not.toEqual([]);
    expect(validate(columnWidth, 0.1)).toEqual([]);
    expect(validate(columnWidth, 100)).toEqual([]);
    expect(validate(columnWidth, 100.1)).not.toEqual([]);
    expect(validate(firstParagraphStyle, {})).not.toEqual([]);
    expect(validate(firstParagraphStyle, { bold: true })).toEqual([]);
  });

  test('단위 표시의 빈 문자열 특례와 공백 금지 패턴을 적용한다', () => {
    const displayUnitLabel = contract.schemas.Column.properties?.display_unit_label;
    if (!displayUnitLabel) throw new Error('Column.display_unit_label 계약 필드가 없습니다.');

    expect(validate(displayUnitLabel, '')).toEqual([]);
    expect(validate(displayUnitLabel, '원')).toEqual([]);
    expect(validate(displayUnitLabel, '   ')).not.toEqual([]);
  });

  test('반복 필드가 field_id 또는 binding과 role 조합 중 하나만 사용하도록 한다', () => {
    const schema = contract.schemas.RepeatItem;
    const base = { kind: 'field', id: 'repeat', label: '값', level: 'paragraph' };

    expect(validate(schema, { ...base, field_id: 'revenue' })).toEqual([]);
    expect(validate(schema, { ...base, field_id: 'revenue', role: 'fact' })).not.toEqual([]);
    expect(
      validate(schema, {
        ...base,
        binding: { kind: 'row', field_id: 'revenue' },
        role: 'fact',
      }),
    ).toEqual([]);
    expect(
      validate(schema, { ...base, binding: { kind: 'row', field_id: 'revenue' } }),
    ).not.toEqual([]);
  });

  test('정상 Dashboard 응답과 projected Revision을 허용하고 위조 본문을 거절한다', () => {
    const fixtures = loadFixtures();
    const dashboard = {
      ...(fixtures.getDashboard as Record<string, unknown>),
      company_contexts: [],
    };
    expect(validate(contract.operations.getDashboard.responseSchema, dashboard)).toEqual([]);

    const revision = {
      id: 'd5949981-26e8-402b-a69c-0b35667b71de',
      report_id: 'c3c0b19e-1668-4b52-9fc8-5f6f51f97ee1',
      version_no: 1,
      display_label: null,
      title: '읽기 전용 보고서',
      body: null,
      delivery_config: {
        recipients: [],
        attachment_ref_ids: [],
        output_format: 'pdf',
        output_source_ids: [],
      },
      parent_revision_id: null,
      expires_at: '2027-01-01T00:00:00Z',
      access_mode: 'projected',
      document: {
        template_version_id: '3ca3e79f-d890-51a1-a4b3-0c5500a8a0b0',
        revision_id: null,
        document_digest: 'a'.repeat(64),
        audience_key: 'all',
        blocks: [],
        page: {
          size: 'A4',
          orientation: 'portrait',
          margin_pt: 36,
          header: '',
          footer: '',
          page_numbers: false,
        },
        groups: [],
      },
    };
    expect(validate({ $ref: '#/components/schemas/Revision' }, revision)).toEqual([]);
    expect(
      validate({ $ref: '#/components/schemas/Revision' }, { ...revision, body: {} }),
    ).not.toEqual([]);
  });

  test('EditableBody에 서버 사실값을 위조해 추가하지 못한다', () => {
    const body = {
      body_format: 'template_data_v2',
      authored: {},
      authored_evidence: {},
      layout_patch: {
        block_order: [],
        hidden_block_ids: [],
        tables: [],
        styles: [],
      },
      followups: [],
    };

    expect(validate(contract.schemas.EditableBodyV2, body)).toEqual([]);
    expect(
      validate(contract.schemas.EditableBodyV2, {
        ...body,
        facts: { revenue: { value: 100, status: 'available' } },
      }),
    ).not.toEqual([]);
  });
});
