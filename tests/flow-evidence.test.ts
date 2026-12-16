import { expect, test } from 'vitest';
import { describeBoundEvidence } from '@/features/report/flow-evidence';
import type { Evidence } from '@/shared/api/generated/types';

const calculation: Evidence = {
  kind: 'calculation',
  rule_key: 'weekly_completion',
  rule_version: 2,
  input_version_ids: [],
  input_digest: 'digest',
  scope: { start: '2026-06-01', end: '2026-06-08', timezone: 'Asia/Seoul' },
  selection_digest: 'selection',
  counts: { planned: 10, completed: 8 },
  numerator: '8',
  denominator: '10',
  normalizer_version: '1',
  selection_manifest_ref_id: null,
};

test('근거 목록은 허용된 ID만 표시하고 분자·분모를 작성 문장과 구별한다', () => {
  const shown = describeBoundEvidence(['visible'], { visible: calculation, secret: calculation });
  expect(shown).toHaveLength(1);
  expect(shown[0].details).toContain('분자 8 · 분모 10');
  expect(shown[0].title).toContain('weekly_completion');
  expect(shown[0].details).not.toContain('selection');
});

test('세부 근거가 없는 투영 화면은 실제로 받은 근거 ID만 표시한다', () => {
  expect(describeBoundEvidence(['ref1'], {})).toEqual([
    { id: 'ref1', title: '근거 ref1', details: [] },
  ]);
});
