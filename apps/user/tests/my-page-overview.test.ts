import { describe, expect, it } from 'vitest';
import { defaultTemplateLabel } from '@/features/settings/MyPageOverview';

describe('마이페이지 요약의 기본 양식 표시', () => {
  it('기본 양식을 고르지 않았으면 미지정으로 보여 준다', () => {
    expect(defaultTemplateLabel(null, undefined, false)).toBe('미지정');
    expect(defaultTemplateLabel(undefined, '주간 보고', false)).toBe('미지정');
  });

  it('양식 목록 조회 중에는 사용할 수 없는 양식으로 단정하지 않는다', () => {
    expect(defaultTemplateLabel('t1', undefined, false)).toBe('불러오는 중');
  });

  it('양식 목록 조회에 실패하면 사용할 수 없는 양식이 아니라 확인하지 못했다고 보여 준다', () => {
    expect(defaultTemplateLabel('t1', undefined, true)).toBe('확인 못 함');
  });

  it('목록을 받은 뒤에는 찾은 제목을, 목록에 없을 때만 사용할 수 없는 양식을 보여 준다', () => {
    expect(defaultTemplateLabel('t1', '주간 업무 보고서', false)).toBe('주간 업무 보고서');
    expect(defaultTemplateLabel('t1', null, false)).toBe('사용할 수 없는 양식');
  });
});
