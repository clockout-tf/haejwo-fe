import { describe, expect, it } from 'vitest';
import {
  filterTickets,
  isTeamCreationTicket,
  TEAM_CREATION_TYPE,
  TEAM_HELD_REPLY,
  teamCreatedReply,
} from '../src/features/service-ops/TeamCreationRequest';

const tickets = [
  { id: '1', type: '이용 문의' },
  { id: '2', type: '팀 생성 신청' },
  { id: '3', type: ' 팀 생성 신청 ' },
  { id: '4', type: '기타' },
];

describe('팀 생성 신청 문의 구분', () => {
  it('회원 문의 유형과 같은 글자일 때만 팀 생성 신청으로 본다', () => {
    expect(TEAM_CREATION_TYPE).toBe('팀 생성 신청');
    expect(isTeamCreationTicket({ type: '팀 생성 신청' })).toBe(true);
    expect(isTeamCreationTicket({ type: '  팀 생성 신청' })).toBe(true);
    expect(isTeamCreationTicket({ type: '이용 문의' })).toBe(false);
    expect(isTeamCreationTicket({ type: '팀 생성' })).toBe(false);
  });

  it('전체를 고르면 모두, 팀 생성 신청을 고르면 해당 문의만 남긴다', () => {
    expect(filterTickets(tickets, 'all').map((t) => t.id)).toEqual(['1', '2', '3', '4']);
    expect(filterTickets(tickets, 'team_creation').map((t) => t.id)).toEqual(['2', '3']);
    expect(filterTickets([], 'team_creation')).toEqual([]);
  });
});

describe('팀 생성 신청 답변 문구', () => {
  it('등록 결과 문구에 팀 이름과 첫 관리자 지정을 적는다', () => {
    const text = teamCreatedReply('기획팀');
    expect(text).toContain('“기획팀” 팀을 만들었습니다');
    expect(text).toContain('첫 팀 관리자');
  });

  it('보류 문구는 팀을 만들었다고 말하지 않는다', () => {
    expect(TEAM_HELD_REPLY).toContain('보류');
    expect(TEAM_HELD_REPLY).not.toContain('만들었습니다');
  });
});
