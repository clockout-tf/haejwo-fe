import { expect, it } from 'vitest';
import { getWorkspaceNavigation, workspaceView } from '@/features/auth/workspace-navigation';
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
  expect(getSafeErrorMessage('RESULT_UNKNOWN', '요청 조건을 확인합니다')).toContain(
    '서버 처리 결과',
  );
});

it('업무 이력과 개인 메뉴 순서, 요청함의 두 진입점을 구분한다', () => {
  const groups = getWorkspaceNavigation(false, true).filter((entry) => entry.kind === 'group');
  expect(groups.map((group) => [group.title, ...group.links.map((link) => link.label)])).toEqual([
    ['업무', '업무 데스크', '진행 중인 업무', '내 체크리스트', '업무 이력'],
    ['요청함', '검토 대기함', '보고서 보관함', '증빙 관리'],
    ['개인', '마이페이지', '휴가 관리'],
  ]);
  expect(groups[1].links.map((link) => link.href)).toEqual([
    '/review',
    '/?view=library',
    '/?view=evidence',
  ]);
});

it('기존 증빙 링크도 독립된 증빙 관리 화면으로 연결한다', () => {
  expect(workspaceView(new URLSearchParams('view=library'), '#evidence')).toBe('evidence');
  expect(workspaceView(new URLSearchParams('view=library'), '')).toBe('library');
  expect(workspaceView(new URLSearchParams('view=evidence'), '')).toBe('evidence');
});
