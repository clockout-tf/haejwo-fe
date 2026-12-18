import { expect, test } from 'vitest';
import { registrationActions, registrationMode } from '@/features/settings/registration-actions';
import { publicTemplatesForDisplay } from '@/features/settings/templateSelection';
import { isCompanyScheduleTemplateSupported } from '@/features/workflow/company-schedule';
import {
  companyWorkIsWritable,
  scopeFields,
  scopeSchemaIsRepresentable,
  scopeValuesAreValid,
  scopeValuesForStart,
  templatesForWorkContext,
  workflowInputModes,
} from '@/features/workflow/template-context';
import type { Registration, Template } from '@/shared/api/generated/types';

const base: Template = {
  id: 'public',
  template_key: 'd05',
  version: 1,
  title: '보고서',
  schema: {},
};

test('회사 업무는 공용 양식과 선택한 회사의 계산형 양식만 노출한다', () => {
  const templates: Template[] = [
    base,
    { ...base, id: 'public-flow', definition_format: 'flow_v2', owner: { kind: 'public' } },
    {
      ...base,
      id: 'public-flow-excluded',
      definition_format: 'flow_v2',
      catalog_visibility: 'excluded',
      owner: { kind: 'public' },
    },
    {
      ...base,
      id: 'company-a',
      definition_format: 'flow_v2',
      owner: { kind: 'company', company_id: 'a' },
    },
    {
      ...base,
      id: 'company-a-excluded',
      definition_format: 'flow_v2',
      catalog_visibility: 'excluded',
      owner: { kind: 'company', company_id: 'a' },
    },
    { ...base, id: 'company-a-docx', owner: { kind: 'company', company_id: 'a' } },
    {
      ...base,
      id: 'company-b',
      definition_format: 'flow_v2',
      owner: { kind: 'company', company_id: 'b' },
    },
    { ...base, id: 'user', definition_format: 'flow_v2', owner: { kind: 'user', user_id: 'own' } },
    { ...base, id: 'personal-docx' },
  ];
  const context = {
    kind: 'company',
    company_id: 'a',
    org_id: null,
  } as const;
  const selected = templatesForWorkContext(templates, context, new Set(['personal-docx']));
  expect(selected.map((item) => item.id)).toEqual(['public', 'public-flow', 'company-a']);
  expect(workflowInputModes(context, base, ['recording', 'automatic'])).toEqual(['direct']);
  expect(workflowInputModes({ kind: 'personal' }, base, ['recording', 'automatic'])).toEqual([
    'recording',
    'automatic',
  ]);
});

test('회사 예약은 계산형 선택을 막고 DOCX 및 개인 예약 정책을 보존한다', () => {
  const companyContext = { kind: 'company', company_id: 'a', org_id: null } as const;
  const personalContext = { kind: 'personal' } as const;
  const flow = { definition_format: 'flow_v2' } as const;
  const docx = { definition_format: 'docx_v1' } as const;

  expect(isCompanyScheduleTemplateSupported(companyContext, flow)).toBe(false);
  expect(isCompanyScheduleTemplateSupported(companyContext, docx)).toBe(true);
  expect(isCompanyScheduleTemplateSupported(personalContext, flow)).toBe(true);
});

test('D04-03은 개인 선택에만 제공하고 날짜와 기업 필수값, 선택 테마를 시작 요청에 직렬화한다', () => {
  const d04: Template = {
    ...base,
    id: 'd04-03',
    template_key: 'D04-03',
    title: '기업 업데이트',
    definition_format: 'flow_v2',
    catalog_visibility: 'template_only',
    owner: { kind: 'public' },
  };
  const personal = { kind: 'personal' } as const;
  const fields = scopeFields({
    type: 'object',
    properties: {
      report_date: { type: 'string', format: 'date' },
      company: { type: 'string', minLength: 1, maxLength: 120 },
      theme: { type: 'string', minLength: 1, maxLength: 120 },
    },
    required: ['report_date', 'company'],
    additionalProperties: false,
  });
  expect(templatesForWorkContext([base, d04], personal)).toEqual([base, d04]);
  expect(publicTemplatesForDisplay([base, d04], [], true)).toEqual([base]);
  expect(fields.map(({ id, label, required }) => [id, label, required])).toEqual([
    ['report_date', '보고 기준일', true],
    ['company', '기업', true],
    ['theme', '테마', false],
  ]);
  expect(scopeValuesForStart(fields, { report_date: '2025-12-15', company: ' ' })).toBeUndefined();
  expect(scopeValuesForStart(fields, { company: '삼성전자' })).toBeUndefined();
  expect(
    scopeValuesForStart(fields, {
      report_date: '2025-12-15',
      company: ' 삼성전자 ',
      theme: '',
      extra: '무시',
    }),
  ).toEqual({ report_date: '2025-12-15', company: '삼성전자' });
  expect(
    scopeValuesForStart(fields, {
      report_date: '2025-12-15',
      company: '삼성전자',
      theme: '반도체',
    }),
  ).toEqual({ report_date: '2025-12-15', company: '삼성전자', theme: '반도체' });
  expect(workflowInputModes(personal, d04, ['recording', 'automatic'])).toEqual(['direct']);
});

test('양식 전용은 선택할 수 있고 제외 양식과 회사 양식은 개인 목록에 표시하지 않는다', () => {
  const templates: Template[] = [
    base,
    {
      ...base,
      id: 'template-only',
      catalog_visibility: 'template_only',
      owner: { kind: 'public' },
    },
    { ...base, id: 'excluded', catalog_visibility: 'excluded' },
    { ...base, id: 'company-a', owner: { kind: 'company', company_id: 'a' } },
  ];
  expect(templatesForWorkContext(templates, { kind: 'personal' }).map((item) => item.id)).toEqual([
    'public',
    'template-only',
  ]);
});

test('서버 검증 증명이 준비된 후보만 필수 항목 확인 후 활성화한다', () => {
  const state = {
    status: 'ready',
    candidate_digest: 'candidate',
    validated_digest: 'validation-proof',
    questions: [
      { id: 'denominator', field_id: 'rate', prompt: '분모 확인', options: [], required: true },
    ],
    answers: { denominator: '확정' },
    issues: [],
  } satisfies Pick<
    Registration,
    'status' | 'candidate_digest' | 'validated_digest' | 'questions' | 'answers' | 'issues'
  >;
  expect(registrationActions({ ...state, questions: [...state.questions] }, false).activate).toBe(
    true,
  );
  expect(
    registrationActions(
      { ...state, questions: [...state.questions], validated_digest: null },
      false,
    ).activate,
  ).toBe(false);
  expect(
    registrationActions({ ...state, questions: [...state.questions], answers: {} }, false).activate,
  ).toBe(false);
  expect(registrationActions({ ...state, questions: [...state.questions] }, true).activate).toBe(
    false,
  );
});

test('업무 범위 필드를 등록한 스키마에서 읽고 타입과 필수 값을 검증한다', () => {
  const fields = scopeFields({
    type: 'object',
    properties: { report_date: { type: 'string', format: 'date' }, clicks: { type: 'integer' } },
    required: ['report_date'],
  });
  expect(scopeValuesAreValid(fields, {})).toBe(false);
  expect(scopeValuesAreValid(fields, { report_date: '2026-02-30' })).toBe(false);
  expect(scopeValuesAreValid(fields, { report_date: '2026-02-28', clicks: '5' })).toBe(false);
  expect(scopeValuesAreValid(fields, { report_date: '2026-02-28', clicks: 5 })).toBe(true);
});

test('날짜 값은 ISO 날짜와 함께 pattern 및 길이 조건을 검증한다', () => {
  const schema = {
    type: 'object',
    properties: {
      report_date: {
        type: 'string',
        format: 'date',
        pattern: '^2026-',
        minLength: 10,
        maxLength: 10,
      },
    },
    required: ['report_date'],
  };
  const fields = scopeFields(schema);

  expect(scopeSchemaIsRepresentable(schema)).toBe(true);
  expect(scopeValuesForStart(fields, { report_date: '2026-02-28' })).toEqual({
    report_date: '2026-02-28',
  });
  expect(scopeValuesForStart(fields, { report_date: '2027-02-28' })).toBeUndefined();
  expect(scopeValuesForStart(fields, { report_date: '2026-02-30' })).toBeUndefined();
  expect(
    scopeValuesForStart(
      scopeFields({
        ...schema,
        properties: { report_date: { ...schema.properties.report_date, minLength: 11 } },
      }),
      { report_date: '2026-02-28' },
    ),
  ).toBeUndefined();
});

test('빈 문자열도 enum에 있으면 pattern 및 길이 조건을 검증한다', () => {
  const schema = {
    type: 'object',
    properties: {
      label: { type: 'string', enum: [''], minLength: 1 },
    },
  };

  expect(scopeSchemaIsRepresentable(schema)).toBe(true);
  expect(scopeValuesForStart(scopeFields(schema), { label: '' })).toBeUndefined();
});

test('enum 문자열의 앞뒤 공백은 정규화하지 않고 그대로 보낸다', () => {
  const fields = scopeFields({
    type: 'object',
    properties: { label: { type: 'string', enum: [' 반기 '] } },
  });

  expect(scopeValuesForStart(fields, { label: ' 반기 ' })).toEqual({ label: ' 반기 ' });
  expect(scopeValuesForStart(fields, { label: '반기' })).toBeUndefined();
});

test('문자열 길이 제한은 UTF-16 코드 유닛이 아닌 유니코드 코드 포인트로 센다', () => {
  const fields = scopeFields({
    type: 'object',
    properties: { label: { type: 'string', minLength: 1, maxLength: 1 } },
  });

  expect(scopeValuesForStart(fields, { label: '😀' })).toEqual({ label: '😀' });
  expect(scopeValuesForStart(fields, { label: '😀a' })).toBeUndefined();
});

test('업무 범위는 enum·정수 범위와 32개 속성 제한을 검증한다', () => {
  const schema = {
    type: 'object',
    properties: {
      period: { type: 'string', enum: ['quarter', 'annual'] },
      fiscal_year: { type: 'integer', minimum: 2020, maximum: 2030 },
    },
    required: ['period', 'fiscal_year'],
  };
  const fields = scopeFields(schema);

  expect(scopeSchemaIsRepresentable(schema)).toBe(true);
  expect(scopeValuesForStart(fields, { period: 'quarter', fiscal_year: 2025 })).toEqual({
    period: 'quarter',
    fiscal_year: 2025,
  });
  expect(scopeValuesForStart(fields, { period: 'monthly', fiscal_year: 2025 })).toBeUndefined();
  expect(scopeValuesForStart(fields, { period: 'quarter', fiscal_year: 2019 })).toBeUndefined();
  expect(scopeValuesForStart(fields, { period: 'quarter', fiscal_year: 2031 })).toBeUndefined();
  expect(scopeValuesForStart(fields, { period: 'quarter', fiscal_year: 2025.5 })).toBeUndefined();

  const tooManyProperties = {
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length: 33 }, (_, index) => [`scope_${index}`, { type: 'string' }]),
    ),
  };
  const tooManyFields = scopeFields(tooManyProperties);
  const thirtyTwoValues = Object.fromEntries(
    Array.from({ length: 32 }, (_, index) => [`scope_${index}`, `value-${index}`]),
  );
  expect(scopeSchemaIsRepresentable(tooManyProperties)).toBe(true);
  expect(scopeValuesForStart(tooManyFields, thirtyTwoValues)).toEqual(thirtyTwoValues);
  expect(
    scopeValuesForStart(tooManyFields, { ...thirtyTwoValues, scope_32: 'value-32' }),
  ).toBeUndefined();
  expect(
    scopeSchemaIsRepresentable({
      ...tooManyProperties,
      required: Array.from({ length: 33 }, (_, index) => `scope_${index}`),
    }),
  ).toBe(false);
  expect(
    scopeSchemaIsRepresentable({
      type: 'object',
      properties: { scope: { type: 'string', const: 'fixed' } },
    }),
  ).toBe(false);
  expect(
    scopeSchemaIsRepresentable({
      type: 'object',
      properties: { scope: { type: 'string', enum: ['value', null] } },
    }),
  ).toBe(false);
});

test('공식 공용 양식 목록에는 회사 양식과 양식 전용 항목을 표시하지 않는다', () => {
  const templates: Template[] = [
    base,
    {
      ...base,
      id: 'template-only',
      catalog_visibility: 'template_only',
      owner: { kind: 'public' },
    },
    { ...base, id: 'excluded', catalog_visibility: 'excluded' },
    { ...base, id: 'company-a', owner: { kind: 'company', company_id: 'a' } },
  ];
  expect(publicTemplatesForDisplay(templates, [], true)).toEqual([base]);
});

test('관리자 공석 회사는 조회할 수 있지만 새 업무를 시작할 수 없다', () => {
  expect(companyWorkIsWritable('active', true)).toBe(true);
  expect(companyWorkIsWritable('active', false)).toBe(false);
  expect(companyWorkIsWritable('admin_vacant', true)).toBe(false);
  expect(companyWorkIsWritable('retired', true)).toBe(false);
});

test('서버가 차단한 후보는 구조 답변을 마쳐도 검증하거나 활성화하지 않는다', () => {
  const item = {
    status: 'needs_confirmation',
    candidate_digest: 'candidate',
    validated_digest: 'candidate',
    questions: [],
    answers: {},
    issues: [
      {
        code: 'complex_merge',
        field_id: null,
        message: '이 병합은 지원하지 않습니다.',
        blocking: true,
      },
    ],
  } as const;
  expect(
    registrationActions({ ...item, issues: [...item.issues], questions: [] }, false).validate,
  ).toBe(false);
  expect(
    registrationActions(
      { ...item, status: 'ready', issues: [...item.issues], questions: [] },
      false,
    ).activate,
  ).toBe(false);
});

test('flow 양식의 다음 버전은 단일 원본 등록을 열고 구형 양식은 기존 등록을 연다', () => {
  expect(registrationMode('flow_v2')).toBe('flow');
  expect(registrationMode('docx_v1')).toBe('legacy');
  expect(registrationMode(undefined)).toBe('legacy');
});
