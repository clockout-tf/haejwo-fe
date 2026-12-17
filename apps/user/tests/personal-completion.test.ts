import { expect, test } from 'vitest';
import { canDownloadClassifiedFile } from '@/features/report/classification-output-policy';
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

test('분류가 확정된 L1·L2만 개인 PDF를 허용하고 완료 상태는 별도로 유지한다', () => {
  const classification = {
    current_classification: 'L1' as const,
    effective_classification: 'L1' as const,
    confirmation_state: 'confirmed' as const,
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 1,
  };

  expect(canPreparePersonalPdf(classification)).toBe(true);
  expect(canDownloadClassifiedFile(classification)).toBe(true);
  expect(
    canPreparePersonalPdf({
      effective_classification: 'L2',
      confirmation_state: 'confirmed',
    }),
  ).toBe(true);
  expect(
    canDownloadClassifiedFile({
      effective_classification: 'L2',
      confirmation_state: 'confirmed',
    }),
  ).toBe(false);
  expect(
    canPreparePersonalPdf({
      effective_classification: 'L2',
      confirmation_state: 'unconfirmed',
    }),
  ).toBe(false);
  expect(
    canDownloadClassifiedFile({
      effective_classification: 'L2',
      confirmation_state: 'unconfirmed',
    }),
  ).toBe(false);
  expect(
    canPreparePersonalPdf({
      effective_classification: 'L3',
      confirmation_state: 'confirmed',
    }),
  ).toBe(false);
  expect(
    canDownloadClassifiedFile({
      effective_classification: 'L3',
      confirmation_state: 'confirmed',
    }),
  ).toBe(false);
  expect(canFinalizeActiveRun(editableRun, 'active-run')).toBe(true);
});
