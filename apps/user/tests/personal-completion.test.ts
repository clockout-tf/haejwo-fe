import { expect, test } from 'vitest';
import {
  canFinalizeActiveRun,
  canPreparePersonalPdf,
} from '@/features/report/personal-completion-policy';

const editableRun = {
  id: 'active-run',
  status: 'editing',
  slot_held: true,
  completion_policy: 'private_finalize',
} as const;

test('개인 완료는 현재 활성 슬롯을 보유한 개인 확정 업무에만 허용한다', () => {
  expect(canFinalizeActiveRun(editableRun, 'active-run')).toBe(true);
  expect(canFinalizeActiveRun(editableRun, 'previous-run')).toBe(false);
  expect(canFinalizeActiveRun({ ...editableRun, slot_held: false }, 'active-run')).toBe(false);
  expect(
    canFinalizeActiveRun({ ...editableRun, completion_policy: 'independent_review' }, 'active-run'),
  ).toBe(false);
});

test('L3 개인 보고서에서는 완료 상태와 분리해 PDF 출력을 제한한다', () => {
  expect(canPreparePersonalPdf('L1')).toBe(true);
  expect(canPreparePersonalPdf('L2')).toBe(true);
  expect(canPreparePersonalPdf('L3')).toBe(false);
});
