import type { ClassificationSummary } from '@/shared/api/generated/types';

export type ClassificationLevel = ClassificationSummary['current_classification'];

export const classificationLevels: readonly ClassificationLevel[] = ['L1', 'L2', 'L3'];

export const levelNames: Record<ClassificationLevel, string> = {
  L1: '일반',
  L2: '내부용',
  L3: '기밀',
};

export const unsetClassificationLabel = '미설정 · 내부용(미확정)';
export const classificationPolicyGuidance =
  '일반은 기존 권한과 일반 처리 정책을 적용합니다. 내부용은 외부 AI 처리 시 데이터 미보존 증빙과 보호 값 검사가 필요하고 전달 대상이 제한됩니다. 기밀은 외부 AI 생성·검수와 외부 반출·출력이 금지되며 내부 음성 변환과 직접 작성은 허용됩니다. 미확정 내부용은 등급 확인 전 외부 AI 처리와 전달을 보류합니다.';
