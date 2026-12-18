import { describe, expect, test } from 'vitest';
import { sourceClassificationLabel } from '../src/features/workflow/source-classification';
import type { SourceClassificationDefault } from '../src/shared/api/generated/types';

const defaults: SourceClassificationDefault[] = [
  {
    source_id: 'source',
    scope_type: 'personal',
    scope_id: 'user',
    classification_default: 'L1',
    policy_version: 1,
  },
  {
    source_id: 'source',
    scope_type: 'company',
    scope_id: 'company',
    classification_default: 'L3',
    policy_version: 1,
  },
  {
    source_id: 'source',
    scope_type: 'organization',
    scope_id: 'team',
    classification_default: 'L2',
    policy_version: 1,
  },
  {
    source_id: 'source',
    scope_type: 'organization',
    scope_id: 'independent',
    classification_default: null,
    policy_version: 1,
  },
];

describe('자동 수집 기본 등급의 소유 경계', () => {
  test('개인·회사·회사 소속 팀·독립 조직의 서버 설정을 각 경계에서 조회한다', () => {
    expect(sourceClassificationLabel(defaults, { kind: 'personal' }, 'user')).toBe('L1 · 일반');
    expect(
      sourceClassificationLabel(
        defaults,
        { kind: 'company', company_id: 'company', org_id: null },
        'user',
      ),
    ).toBe('L3 · 기밀');
    expect(
      sourceClassificationLabel(
        defaults,
        { kind: 'company', company_id: 'company', org_id: 'team' },
        'user',
      ),
    ).toBe('L3 · 기밀');
    expect(sourceClassificationLabel(defaults, { kind: 'team', org_id: 'team' }, 'user')).toBe(
      'L2 · 내부용',
    );
  });

  test('서버의 명시적 미설정과 범위 응답 부재를 구분한다', () => {
    expect(
      sourceClassificationLabel(defaults, { kind: 'team', org_id: 'independent' }, 'user'),
    ).toBe('미설정 · 미확정 L2');
    expect(sourceClassificationLabel(defaults, { kind: 'team', org_id: 'missing' }, 'user')).toBe(
      '확인 불가',
    );
    expect(sourceClassificationLabel(defaults, { kind: 'personal' }, undefined)).toBe('확인 불가');
  });
});
