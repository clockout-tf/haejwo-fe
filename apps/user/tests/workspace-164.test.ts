import { expect, it } from 'vitest';
import { getWorkspaceNavigation } from '@/features/auth/workspace-navigation';
import { getSafeErrorMessage } from '@/shared/api/error-message';

it('업무 데스크 바로 아래에서 진행 중인 업무를 연다', () => {
  const group = getWorkspaceNavigation(false, true)[0];
  if (group.kind !== 'group') throw Error();
  expect(group.links[1].href).toBe('/?view=active');
  expect(
    getWorkspaceNavigation(false)
      .flatMap((e) => (e.kind === 'group' ? e.links : []))
      .some((link) => link.id === 'active'),
  ).toBe(false);
});
it('결과 불명은 입력 오류와 구분한다', () => {
  expect(getSafeErrorMessage('RESULT_UNKNOWN', '요청 조건을 확인하세요')).toContain(
    '서버 처리 결과',
  );
});
