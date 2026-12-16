import type { Finding } from '@/shared/api/generated/types';

const SAFETY_WARNING_LABELS: Partial<Record<Finding['kind'], string>> = {
  link_warning: '외부 링크 확인 필요',
  instruction_warning: '원문 AI 지시 인용',
};

export function safetyWarningLabel(kind: Finding['kind']): string | undefined {
  return SAFETY_WARNING_LABELS[kind];
}
