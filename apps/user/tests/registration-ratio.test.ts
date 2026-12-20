import { expect, test } from 'vitest';
import { buildRegistrationRatio } from '@/features/settings/registration-ratio';
import type { TemplateDefinition } from '@/shared/api/generated/types';

const candidate: TemplateDefinition = {
  definition_format: 'flow_v2',
  template_key: 'weekly',
  title: '주간',
  catalog_visibility: 'template_only',
  owner: { kind: 'user', user_id: '9d726d94-850b-445c-b938-26f81852bee0' },
  facts_schema: { type: 'object', properties: {}, additionalProperties: false },
  authored_schema: {
    type: 'object',
    properties: { summary: { type: 'object' } },
    additionalProperties: false,
  },
  scope_schema: { type: 'object', properties: {}, additionalProperties: false },
  fields: [
    {
      field_id: 'summary',
      origin: 'authored',
      meaning: '처리 현황',
      value_type: 'rows',
      unit: 'none',
      required_for_completion: false,
    },
  ],
  writing_guide: '',
  calculation_plan: { mode: 'none', input_roles: [], outputs: [] },
  document_spec: {
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 42,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [{ id: 'report', title: '보고서' }],
    default_style: {},
    blocks: [
      {
        id: 'summary',
        kind: 'table',
        visibility_group: 'report',
        required_display: true,
        style: {},
        title: '처리 현황',
        row_source: { field_id: 'summary', origin: 'authored' },
        repeat_header: true,
        empty_policy: 'hide',
        columns: [
          {
            id: 'label',
            title: '항목',
            binding: { kind: 'row', field_id: 'label' },
            role: 'fixed',
            style: {},
          },
        ],
      },
    ],
  },
  sample_data: {
    facts: {},
    authored: {
      summary: {
        order: ['progress', 'notes'],
        rows: { progress: { label: '완료율' }, notes: { label: '기타 메모' } },
      },
    },
    label: '검증',
  },
  asset_keys: [],
  render_spec: { renderer_key: 'reportlab_flow_v1', font_manifest_sha256: null, layout_version: 1 },
  source_definition_digest: null,
};
const fields = {
  keyColumn: 'task_id',
  timeColumn: 'date',
  stateColumn: 'state',
  timeZone: 'Asia/Seoul',
  numerator: 'done',
  denominator: 'planned, done',
  start: '2025-01-01T00:00:00+09:00',
  end: '2025-02-01T00:00:00+09:00',
  csv: 'task_id,date,state\na,2025-01-03T12:00:00+09:00,done\nb,2025-01-04T12:00:00+09:00,planned',
  expected: '50',
};
const question = {
  id: 'ratio_one',
  field_id: 'summary',
  prompt: '‘완료율’을 직접 작성할지 또는 분자·분모와 원자료를 지정해 계산할지 선택합니다.',
  options: ['작성값으로 직접 입력', '분자·분모와 자료로 계산'],
  required: true,
};

test('빈 비율 행을 명시적인 기간·분자·분모 규칙과 잠긴 계산 필드로 변환한다', () => {
  const result = buildRegistrationRatio(candidate, question, fields);
  expect(result.calculation_plan).toMatchObject({
    mode: 'declarative',
    steps: [
      { op: 'select', filters: [{ operator: 'in', value: ['planned', 'done'] }] },
      { op: 'select', filters: [{ operator: 'eq', value: 'done' }] },
      { op: 'aggregate', function: 'count_distinct', column: 'task_id' },
      { op: 'aggregate', function: 'count_distinct', column: 'task_id' },
      { op: 'ratio_percent', denominator_id: 'denominator_count', numerator_id: 'numerator_count' },
    ],
    tests: [
      { expected: { summary_ratio: { value: '50', status: 'available' } } },
      { expected: { summary_ratio: { value: null, status: 'not_observed' } } },
    ],
  });
  expect(result.sample_data.authored.summary).toEqual({
    order: ['notes'],
    rows: { notes: { label: '기타 메모' } },
  });
  expect(result.document_spec.blocks).toContainEqual(
    expect.objectContaining({
      kind: 'field',
      label: '완료율',
      binding: { origin: 'facts', field_id: 'summary_ratio' },
    }),
  );
  expect(candidate.sample_data.authored.summary).toMatchObject({ order: ['progress', 'notes'] });
});

test('기간·분모·CSV 열을 확인하기 전에는 규칙을 만들 수 없다', () => {
  expect(() =>
    buildRegistrationRatio(candidate, question, { ...fields, denominator: 'planned' }),
  ).toThrow(/분모/);
  expect(() =>
    buildRegistrationRatio(candidate, question, { ...fields, csv: 'x,y,z\na,b,c' }),
  ).toThrow(/CSV/);
  expect(() =>
    buildRegistrationRatio(candidate, question, { ...fields, end: fields.start }),
  ).toThrow(/기간/);
  expect(() =>
    buildRegistrationRatio(candidate, { ...question, field_id: 'missing' }, fields),
  ).toThrow(/작성/);
});
