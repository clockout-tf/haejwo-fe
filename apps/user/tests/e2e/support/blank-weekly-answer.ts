import type { Registration, TemplateDefinition } from '@/shared/api/generated/types';

type Question = Registration['questions'][number];
type CandidateStructure = Pick<TemplateDefinition, 'fields'> & {
  document_spec: Pick<TemplateDefinition['document_spec'], 'blocks'>;
  sample_data: Pick<TemplateDefinition['sample_data'], 'authored'>;
};

function addressesCompletionRate(fieldId: string, candidate: CandidateStructure): boolean {
  if (
    candidate.fields.some(
      (field) =>
        field.field_id === fieldId && field.origin === 'authored' && field.meaning === '완료율',
    )
  ) {
    return true;
  }
  const rows = candidate.sample_data.authored[fieldId];
  if (!rows || typeof rows !== 'object') return false;
  return candidate.document_spec.blocks.some(
    (block) =>
      block.kind === 'table' &&
      block.row_source.origin === 'authored' &&
      block.row_source.field_id === fieldId &&
      block.columns.some((column) => {
        if (column.role !== 'fixed' || column.binding.kind !== 'row') return false;
        const columnField = column.binding.field_id;
        return Object.values(rows.rows).some((row) => row[columnField] === '완료율');
      }),
  );
}

export function blankWeeklyAnswer(
  question: Question,
  candidate: CandidateStructure | null,
): string | undefined {
  if (
    question.id === 'confirm_structure' &&
    question.field_id === 'structure' &&
    question.options.length === 1 &&
    question.options[0] === '구조 확인'
  ) {
    return '구조 확인';
  }

  const manual = '작성값으로 직접 입력';
  const calculated = '분자·분모와 자료로 계산';
  if (
    candidate &&
    /^ratio_[0-9a-f]{24}$/.test(question.id) &&
    question.prompt ===
      '‘완료율’을 직접 작성할지 또는 분자·분모와 원자료를 지정해 계산할지 선택하세요.' &&
    question.options.length === 2 &&
    question.options.includes(manual) &&
    question.options.includes(calculated) &&
    addressesCompletionRate(question.field_id, candidate)
  ) {
    return manual;
  }
  return undefined;
}
