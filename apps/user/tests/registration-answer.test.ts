import { expect, test } from 'vitest';
import { blankWeeklyAnswer } from './e2e/support/blank-weekly-answer';

const knownQuestion = {
  id: 'ratio_123456abcdef123456abcdef',
  field_id: 'weekly_rate',
  prompt: '‘완료율’을 직접 작성할지 또는 분자·분모와 원자료를 지정해 계산할지 선택하세요.',
  options: ['작성값으로 직접 입력', '분자·분모와 자료로 계산'],
  required: true,
};
const candidate = {
  fields: [
    {
      field_id: 'weekly_rate',
      origin: 'authored' as const,
      meaning: '완료율',
      value_type: 'text' as const,
      unit: 'text',
      required_for_completion: true,
    },
  ],
  document_spec: { blocks: [] },
  sample_data: { authored: {} },
};

test('승인한 빈 주간 양식의 완료율만 직접 작성으로 확인한다', () => {
  expect(blankWeeklyAnswer(knownQuestion, candidate)).toBe('작성값으로 직접 입력');
  expect(
    blankWeeklyAnswer({ ...knownQuestion, field_id: 'other_rate' }, candidate),
  ).toBeUndefined();
  expect(
    blankWeeklyAnswer(
      { ...knownQuestion, prompt: knownQuestion.prompt.replace('완료율', '전환율') },
      candidate,
    ),
  ).toBeUndefined();
  expect(
    blankWeeklyAnswer({ ...knownQuestion, options: ['분자·분모와 자료로 계산'] }, candidate),
  ).toBeUndefined();
});

test('표에서 나온 비율 질문도 같은 작성 표의 고정 완료율 행을 참조해야 한다', () => {
  const tableCandidate = {
    fields: [],
    document_spec: {
      blocks: [
        {
          kind: 'table',
          id: 'summary_table',
          visibility_group: 'owner',
          required_display: true,
          style: {},
          title: '처리 현황',
          row_source: { origin: 'authored', field_id: 'weekly_rate' },
          columns: [
            {
              id: 'label',
              title: '항목',
              role: 'fixed',
              style: {},
              binding: { kind: 'row', field_id: 'c1' },
            },
          ],
          repeat_header: true,
          empty_policy: 'empty_message',
        },
      ],
    },
    sample_data: {
      authored: { weekly_rate: { order: ['r1'], rows: { r1: { c1: '완료율' } } } },
    },
  } satisfies NonNullable<Parameters<typeof blankWeeklyAnswer>[1]>;
  expect(blankWeeklyAnswer(knownQuestion, tableCandidate)).toBe('작성값으로 직접 입력');
  expect(
    blankWeeklyAnswer(knownQuestion, { ...tableCandidate, sample_data: { authored: {} } }),
  ).toBeUndefined();
});
