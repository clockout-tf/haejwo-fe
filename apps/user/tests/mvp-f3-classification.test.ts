import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { classificationLabel, classificationSummaryLabel } from '@/features/classification';
import { ClassificationChangeModeDecision } from '@/features/classification/ClassificationChangeModeDecision';
import { classificationChangePresentation } from '@/features/classification/change-mode-presentation';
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

test('서버 변경 모드마다 본인 확인·독립 승인·불가 행동을 구분한다', () => {
  expect(classificationChangePresentation('owner_confirmation')).toEqual({
    title: '본인 확인으로 등급 변경',
    description: '서버가 본인 확인 경로를 허용했습니다. 확인 후 등급이 즉시 적용됩니다.',
    actionLabel: '본인 확인 후 변경',
    canSubmit: true,
  });
  expect(classificationChangePresentation('independent_review')).toMatchObject({
    title: '독립 승인으로 등급 변경',
    actionLabel: '독립 등급 변경 요청',
    canSubmit: true,
  });
  expect(classificationChangePresentation('unavailable')).toMatchObject({
    title: '현재 등급 변경 불가',
    actionLabel: '등급 변경 불가',
    canSubmit: false,
  });
});

test('본인 확인 모드는 명시 체크 전 제출 버튼을 비활성화하고 불가 모드는 제출 버튼을 숨긴다', () => {
  const ownerMarkup = renderToStaticMarkup(
    createElement(ClassificationChangeModeDecision, {
      mode: 'owner_confirmation',
      onOwnerConfirm: async () => undefined,
      onIndependentReview: async () => undefined,
    }),
  );
  const unavailableMarkup = renderToStaticMarkup(
    createElement(ClassificationChangeModeDecision, {
      mode: 'unavailable',
      onOwnerConfirm: async () => undefined,
      onIndependentReview: async () => undefined,
    }),
  );

  expect(ownerMarkup).toContain('본인 확인으로 이 자료의 기밀 등급만 변경');
  expect(ownerMarkup).toMatch(/<button[^>]*disabled=""[^>]*>본인 확인 후 변경<\/button>/);
  expect(unavailableMarkup).toContain('현재 등급 변경 불가');
  expect(unavailableMarkup).not.toContain('본인 확인 후 변경');
  expect(unavailableMarkup).not.toContain('독립 등급 변경 요청');
});
