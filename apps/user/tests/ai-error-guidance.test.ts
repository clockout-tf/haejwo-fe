import { describe, expect, it } from 'vitest';
import { getAiErrorGuidance } from '@/shared/ui/ai-error-guidance';

describe('AI 오류별 사용자 안내', () => {
  it.each([
    ['AI_POLICY_BLOCKED', '정책을 우회해 자동 재시도하지 마세요.'],
    ['COMPANY_AI_BUDGET_EXCEEDED', '호출을 반복하지 말고 기간 갱신'],
    ['COMPANY_AI_BUDGET_CONFIG_UNAVAILABLE', '운영 설정이 복구될 때까지'],
    ['AI_PROVIDER_CONFIG_UNAVAILABLE', '검증된 설정 복구를 요청'],
    ['AI_COST_LIMIT', 'USD 0.30을 넘을 것으로 예상됩니다.'],
  ])('%s는 계약에 근거한 조치를 안내한다', (code, expectedGuidance) => {
    expect(getAiErrorGuidance(code)).toContain(expectedGuidance);
  });

  it('모르는 오류 코드에 임의의 조치를 덧붙이지 않는다', () => {
    expect(getAiErrorGuidance('UNKNOWN_AI_FAILURE')).toBeUndefined();
  });
});
