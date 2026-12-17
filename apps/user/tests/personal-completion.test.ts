import { expect, test } from 'vitest';
import { canDownloadClassifiedFile } from '@/features/classification';
import {
  canFinalizeActiveRun,
  canPreparePersonalPdf,
} from '@/features/report/personal-completion-policy';
import type { ClassificationSummary } from '@/shared/api/generated/types';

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

test('PDF 출력은 미확정 정책과 L3에서 차단하고 확인된 L1·L2에서 허용한다', () => {
  const classification: ClassificationSummary = {
    current_classification: 'L1',
    effective_classification: 'L1',
    confirmation_state: 'confirmed',
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 1,
  };
  const l2Confirmed = {
    ...classification,
    current_classification: 'L2',
    effective_classification: 'L2',
  } as const;
  const l2Unconfirmed = {
    ...l2Confirmed,
    confirmation_state: 'unconfirmed',
  } as const;
  const l1Unconfirmed = {
    ...classification,
    confirmation_state: 'unconfirmed',
  } as const;
  const l3Confirmed = {
    ...classification,
    current_classification: 'L3',
    effective_classification: 'L3',
  } as const;
  expect(canPreparePersonalPdf(classification)).toBe(true);
  expect(canDownloadClassifiedFile(classification)).toBe(true);
  expect(canPreparePersonalPdf(l2Confirmed)).toBe(true);
  expect(canDownloadClassifiedFile(l2Confirmed)).toBe(false);
  expect(canPreparePersonalPdf(l1Unconfirmed)).toBe(false);
  expect(canDownloadClassifiedFile(l1Unconfirmed)).toBe(false);
  expect(canPreparePersonalPdf(l2Unconfirmed)).toBe(false);
  expect(canDownloadClassifiedFile(l2Unconfirmed)).toBe(false);
  expect(canPreparePersonalPdf(l3Confirmed)).toBe(false);
  expect(canDownloadClassifiedFile(l3Confirmed)).toBe(false);
});
