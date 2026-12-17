import { expect, test } from 'vitest';
import { classificationLabel, classificationSummaryLabel } from '@/features/classification';
import type { ClassificationSummary } from '@/shared/api/generated/types';

const summary: ClassificationSummary = {
  current_classification: 'L2',
  effective_classification: 'L3',
  confirmation_state: 'unconfirmed',
  owner_only_read: true,
  sole_viewer_user_id: 'viewer',
  policy_version: 4,
};

test('기밀 등급 표시에서 현재·유효 등급과 미확정·단일 열람 제한을 함께 알린다', () => {
  expect(classificationLabel('L3')).toBe('L3 · 기밀');
  expect(classificationSummaryLabel(summary)).toBe(
    'L2 · 내부용 · 적용 등급 L3 · 기밀 · 미확정 · 단일 열람 제한',
  );
});

test('정상 확인된 동일 등급은 중복 표현하지 않는다', () => {
  expect(
    classificationSummaryLabel({
      ...summary,
      current_classification: 'L1',
      effective_classification: 'L1',
      confirmation_state: 'confirmed',
      owner_only_read: false,
      sole_viewer_user_id: null,
    }),
  ).toBe('L1 · 일반');
});
