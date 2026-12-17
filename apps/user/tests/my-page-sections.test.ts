import { describe, expect, it } from 'vitest';
import { myPageSections, resolveMyPageSection } from '@/features/settings/my-page-sections';

describe('마이페이지 section 쿼리', () => {
  it.each(myPageSections.map(({ id }) => [id]))('유효한 섹션 %s를 유지한다', (section) => {
    expect(resolveMyPageSection(section)).toBe(section);
  });

  it.each([
    ['account', 'profile'],
    ['sources', 'connections'],
    ['channels', 'connections'],
    ['notifications', 'environment'],
    ['appearance', 'environment'],
    ['retention', 'connections'],
  ])('기존 별칭 %s를 %s로 연결한다', (alias, expected) => {
    expect(resolveMyPageSection(alias)).toBe(expected);
  });

  it.each([
    null,
    '',
    'unknown',
    'constructor',
    'toString',
    'valueOf',
    'hasOwnProperty',
    '__proto__',
  ])('유효하지 않은 섹션 %s는 profile로 처리한다', (section) => {
    expect(resolveMyPageSection(section)).toBe('profile');
  });
});
