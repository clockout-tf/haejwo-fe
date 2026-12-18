import type {
  Block,
  CalculationPlan,
  FieldRole,
  Registration,
  TemplateDefinition,
} from '@/shared/api/generated/types';
import { isRecord } from '@/shared/api/schema';

export const calculatedRatioAnswer = '분자·분모와 자료로 계산';
type Question = Registration['questions'][number];
type RatioSettings = {
  keyColumn: string;
  timeColumn: string;
  stateColumn: string;
  timeZone: string;
  numerator: string;
  denominator: string;
  start: string;
  end: string;
  csv: string;
  expected: string;
};

function ratioTarget(candidate: TemplateDefinition, question: Question) {
  if (
    candidate.owner.kind !== 'user' ||
    candidate.calculation_plan.mode !== 'none' ||
    !question.options.includes(calculatedRatioAnswer)
  )
    return;
  const label = /^‘(.+)’을 직접 작성할지/.exec(question.prompt)?.[1];
  if (!label) return;
  const fieldId = question.field_id;
  const block = candidate.document_spec.blocks.find(
    (item) =>
      (item.kind === 'field' &&
        item.binding.origin === 'authored' &&
        item.binding.field_id === fieldId) ||
      (item.kind === 'table' &&
        item.row_source.origin === 'authored' &&
        item.row_source.field_id === fieldId),
  );
  if (block?.kind === 'field' && block.label === label) return { label, block };
  const sample = candidate.sample_data.authored[fieldId];
  if (block?.kind !== 'table' || !sample || typeof sample !== 'object') return;
  const labelColumn = block.columns.find(
    (column) => column.role === 'fixed' && column.binding.kind === 'row',
  )?.binding;
  if (labelColumn?.kind !== 'row') return;
  const rowId = sample.order.find((id) => sample.rows[id]?.[labelColumn.field_id] === label);
  if (rowId) return { label, block, rowId, sample };
}

export function canConfigureRegistrationRatio(
  candidate: TemplateDefinition,
  question: Question,
): boolean {
  return !!ratioTarget(candidate, question);
}

function updatedRatioPlan(
  settings: RatioSettings,
  output: { ratio: string; numerator: string; denominator: string },
): Extract<CalculationPlan, { mode: 'declarative' }> {
  const [key, time, state] = [settings.keyColumn, settings.timeColumn, settings.stateColumn].map(
    (value) => value.trim(),
  );
  const header = settings.csv.split(/\r?\n/, 1)[0].replace(/^\uFEFF/, '');
  if (
    new Set([key, time, state]).size !== 3 ||
    ![key, time, state].every(
      (name) =>
        /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/.test(name) && header.split(',').includes(name),
    )
  )
    throw new Error('서로 다른 키·일시·상태 열이 검증 CSV 머리글에 있어야 합니다.');
  const numerator = settings.numerator.trim();
  const denominator = [
    ...new Set(
      settings.denominator
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ];
  if (!numerator || !denominator.includes(numerator))
    throw new Error('분모에 분자 상태를 포함하세요.');
  const { start, end, timeZone } = settings;
  const offsetTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;
  if (!offsetTime.test(start) || !offsetTime.test(end) || !(Date.parse(start) < Date.parse(end))) {
    throw new Error('검증 기간의 시작·종료에 UTC 오프셋을 포함하고 시간 순서를 확인하세요.');
  }
  try {
    new Intl.DateTimeFormat('ko-KR', { timeZone }).format();
  } catch {
    throw new Error('자료 시간대를 IANA 이름으로 입력하세요.');
  }
  const expected = settings.expected.trim();
  if (!/^(0|[1-9]\d{0,2})(\.\d{1,12})?$/.test(expected) || Number(expected) > 100) {
    throw new Error('실제 검증 CSV에서 기대하는 비율을 0~100 사이 숫자로 입력하세요.');
  }
  const expectedPercent = expected.includes('.')
    ? expected.replace(/0+$/, '').replace(/\.$/, '')
    : expected;
  const caseInputs = (csv: string) => ({
    period_start: start,
    period_end: end,
    sources: { records: { format: 'csv', content: csv } },
  });
  return {
    mode: 'declarative',
    rule_version: 1,
    input_roles: [
      {
        id: 'records',
        display_name: '검증 자료',
        guidance: '키·일시·상태 열을 포함한 CSV 자료를 선택하세요.',
        formats: ['csv'],
        columns: [
          { name: key, type: 'string', nullable: false, unit: 'none' },
          { name: time, type: 'datetime', nullable: false, unit: 'none' },
          { name: state, type: 'string', nullable: false, unit: 'none' },
        ],
        key_columns: [key],
        time_column: time,
        timezone: timeZone,
        duplicate_policy: 'reject',
        required: true,
      },
    ],
    steps: [
      {
        id: 'denominator_rows',
        op: 'select',
        role_id: 'records',
        period: 'report_period',
        filters: [{ column: state, operator: 'in', value: denominator }],
      },
      {
        id: 'numerator_rows',
        op: 'select',
        role_id: 'records',
        period: 'report_period',
        filters: [{ column: state, operator: 'eq', value: numerator }],
      },
      {
        id: 'denominator_count',
        op: 'aggregate',
        input_id: 'denominator_rows',
        function: 'count_distinct',
        column: key,
        group_by: [],
        null_policy: 'reject',
        unit: 'count',
      },
      {
        id: 'numerator_count',
        op: 'aggregate',
        input_id: 'numerator_rows',
        function: 'count_distinct',
        column: key,
        group_by: [],
        null_policy: 'reject',
        unit: 'count',
      },
      {
        id: 'ratio',
        op: 'ratio_percent',
        numerator_id: 'numerator_count',
        denominator_id: 'denominator_count',
        unit: 'percent',
      },
    ],
    outputs: {
      [output.ratio]: 'ratio',
      [output.numerator]: 'numerator_count',
      [output.denominator]: 'denominator_count',
    },
    precision: { scale: 12, rounding: 'half_even' },
    tests: [
      {
        case_id: 'provided_csv',
        inputs: caseInputs(settings.csv),
        expected: { [output.ratio]: { value: expectedPercent, status: 'available' } },
      },
      {
        case_id: 'zero_denominator',
        inputs: caseInputs(`${header}\n`),
        expected: { [output.ratio]: { value: null, status: 'not_observed' } },
      },
    ],
  };
}

function calculationField(
  id: string,
  meaning: string,
  valueType: 'integer' | 'decimal',
  unit: string,
): FieldRole {
  return {
    field_id: id,
    origin: 'facts',
    meaning,
    value_type: valueType,
    unit,
    required_for_completion: false,
  };
}

export function buildRegistrationRatio(
  candidate: TemplateDefinition,
  question: Question,
  settings: RatioSettings,
): TemplateDefinition {
  const target = ratioTarget(candidate, question);
  if (!target) throw new Error('계산값으로 바꿀 작성 항목을 확인하세요.');
  const fieldId = question.field_id;
  const output = {
    ratio: target.rowId ? `${fieldId}_ratio` : fieldId,
    numerator: `${fieldId}_numerator`,
    denominator: `${fieldId}_denominator`,
  };
  const calculatedFields = [
    calculationField(output.ratio, target.label, 'decimal', 'percent'),
    calculationField(output.numerator, `${target.label} 분자 건수`, 'integer', 'count'),
    calculationField(output.denominator, `${target.label} 분모 건수`, 'integer', 'count'),
  ];
  const fields = candidate.fields.filter((field) => target.rowId || field.field_id !== fieldId);
  if (calculatedFields.some((field) => fields.some((old) => old.field_id === field.field_id))) {
    throw new Error('계산 항목과 기존 양식 항목의 ID가 겹칩니다.');
  }
  const calculationPlan = updatedRatioPlan(settings, output);
  const authored = { ...candidate.sample_data.authored };
  const properties = {
    ...(isRecord(candidate.authored_schema.properties) ? candidate.authored_schema.properties : {}),
  };
  if (target.rowId && target.sample) {
    const rows = { ...target.sample.rows };
    delete rows[target.rowId];
    authored[fieldId] = { order: target.sample.order.filter((id) => id !== target.rowId), rows };
  } else {
    delete authored[fieldId];
    delete properties[fieldId];
  }
  const blocks: Block[] = calculatedFields.map((field, index) => ({
    id: index === 0 && !target.rowId ? target.block.id : `metric_${field.field_id}`,
    kind: 'field',
    visibility_group: target.block.visibility_group,
    style: target.block.style,
    label: field.meaning,
    level: 'metric',
    required_display: true,
    binding: { origin: 'facts', field_id: field.field_id },
  }));
  const factProperties = Object.fromEntries(
    calculatedFields.map((field) => [
      field.field_id,
      {
        type: 'object',
        additionalProperties: false,
        required: ['value', 'unit', 'status', 'verification', 'evidence_ids'],
        properties: {
          value: {
            anyOf: [
              { type: field.value_type === 'integer' ? 'integer' : 'string' },
              { type: 'null' },
            ],
          },
          unit: { const: field.unit },
          status: { enum: ['available', 'not_observed'] },
          verification: { const: 'raw_computed' },
          evidence_ids: { type: 'array', items: { type: 'string' }, minItems: 1 },
        },
      },
    ]),
  );
  return {
    ...candidate,
    calculation_plan: calculationPlan,
    fields: [...fields, ...calculatedFields],
    authored_schema: { ...candidate.authored_schema, properties },
    facts_schema: {
      type: 'object',
      additionalProperties: false,
      properties: factProperties,
      required: Object.keys(factProperties),
    },
    sample_data: { ...candidate.sample_data, authored },
    document_spec: {
      ...candidate.document_spec,
      blocks: candidate.document_spec.blocks.flatMap((block) =>
        block.id !== target.block.id ? [block] : target.rowId ? [block, ...blocks] : blocks,
      ),
    },
  };
}
