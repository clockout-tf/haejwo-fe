import { describe, expect, it } from 'vitest';
import { safetyWarningLabel } from '../src/features/review/findingPresentation';

describe('검토 Finding 표시', () => {
  it('test_외부_링크_안전_경고를_구분한다', () => {
    expect(safetyWarningLabel('link_warning')).toBe('외부 링크 확인 필요');
  });

  it('test_원문_AI_지시_안전_경고를_구분한다', () => {
    expect(safetyWarningLabel('instruction_warning')).toBe('원문 AI 지시 인용');
  });

  it('test_일반_AI_검수_후보는_안전_경고로_표시하지_않는다', () => {
    expect(safetyWarningLabel('duplicate')).toBeUndefined();
    expect(safetyWarningLabel('missing')).toBeUndefined();
    expect(safetyWarningLabel('contradiction')).toBeUndefined();
    expect(safetyWarningLabel('uncertain')).toBeUndefined();
  });
});
