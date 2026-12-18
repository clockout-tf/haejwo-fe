import { describe, expect, it } from 'vitest';
import {
  filterTickets,
  isTeamCreationTicket,
  TEAM_CREATION_TYPE,
  TEAM_HELD_REPLY,
  teamCreatedReply,
} from '../src/features/service-ops/TeamCreationRequest';
import {
  classifyCreateFailure,
  clearPending,
  loadPending,
  readPending,
  savePending,
  teamCreationKey,
} from '../src/features/service-ops/team-creation-state';
import { ApiError } from '../src/shared/api/client';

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

function apiError(status: number | undefined, code?: string) {
  return new ApiError(
    'x',
    code
      ? ({ code, message: 'x' } as unknown as ConstructorParameters<typeof ApiError>[1])
      : undefined,
    status,
  );
}

describe('팀 등록 실패 결과 구분', () => {
  it('404는 등록 보류로 확정한다', () => {
    expect(classifyCreateFailure(apiError(404, 'RESOURCE_NOT_FOUND'))).toBe('held');
  });

  it('서버가 거절한 요청은 확정 실패로 본다', () => {
    expect(classifyCreateFailure(apiError(409, 'INVALID_STATE'))).toBe('rejected');
    expect(classifyCreateFailure(apiError(422, 'VALIDATION_ERROR'))).toBe('rejected');
    expect(classifyCreateFailure(apiError(400))).toBe('rejected');
    expect(classifyCreateFailure(apiError(403, 'ACCESS_DENIED'))).toBe('rejected');
  });

  it('응답 유실·서버 오류·멱등 충돌은 결과 불명확으로 본다', () => {
    expect(classifyCreateFailure(apiError(undefined))).toBe('unknown');
    expect(classifyCreateFailure(new Error('Network Error'))).toBe('unknown');
    expect(classifyCreateFailure(new TypeError('Failed to fetch'))).toBe('unknown');
    expect(classifyCreateFailure(apiError(500, 'INTERNAL_ERROR'))).toBe('unknown');
    expect(classifyCreateFailure(apiError(502))).toBe('unknown');
    expect(classifyCreateFailure(apiError(408))).toBe('unknown');
    expect(classifyCreateFailure(apiError(429))).toBe('unknown');
  });

  it('같은 키에 다른 내용이면 이 문의로 이미 팀이 등록된 것으로 본다', () => {
    expect(classifyCreateFailure(apiError(409, 'IDEMPOTENCY_CONFLICT'))).toBe('conflict');
  });
});

describe('결과 불명확 팀 등록 요청 보관', () => {
  function memoryStorage(): Storage {
    const map = new Map<string, string>();
    return {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      getItem: (key) => map.get(key) ?? null,
      key: (index) => [...map.keys()][index] ?? null,
      removeItem: (key) => void map.delete(key),
      setItem: (key, value) => void map.set(key, value),
    };
  }

  it('같은 문의의 키와 이름을 그대로 되돌려 주고 작성자 UUID는 저장하지 않는다', () => {
    const store = memoryStorage();
    savePending('ticket-1', { key: 'key-1', name: '기획팀' }, store);
    expect(loadPending('ticket-1', store)).toEqual({ key: 'key-1', name: '기획팀' });
    expect(loadPending('ticket-2', store)).toBeNull();
    expect(store.getItem('haejwo.ops.team-creation:ticket-1')).not.toMatch(
      /initial_admin|requester/,
    );
  });

  it('확인이 끝나면 지우고, 깨진 값은 없는 것으로 본다', () => {
    const store = memoryStorage();
    savePending('ticket-1', { key: 'key-1', name: '기획팀' }, store);
    clearPending('ticket-1', store);
    expect(loadPending('ticket-1', store)).toBeNull();
    store.setItem('haejwo.ops.team-creation:ticket-3', '{broken');
    expect(loadPending('ticket-3', store)).toBeNull();
    store.setItem('haejwo.ops.team-creation:ticket-4', '{"key":1}');
    expect(loadPending('ticket-4', store)).toBeNull();
  });

  it('저장소를 쓸 수 없어도 오류를 내지 않는다', () => {
    expect(() => savePending('t', { key: 'k', name: 'n' }, null)).not.toThrow();
    expect(loadPending('t', null)).toBeNull();
  });
});

describe('문의별 고정 멱등 키', () => {
  it('같은 문의는 저장소와 상관없이 항상 같은 키를 쓴다', () => {
    const ticketId = '8f6c2d0e-1b2a-4c3d-9e8f-0a1b2c3d4e5f';
    expect(teamCreationKey(ticketId)).toBe(teamCreationKey(ticketId));
    expect(teamCreationKey(ticketId)).not.toBe(
      teamCreationKey('00000000-0000-4000-8000-000000000000'),
    );
  });

  it('서버 키 길이 제한(1~128자) 안에 들어간다', () => {
    const key = teamCreationKey('8f6c2d0e-1b2a-4c3d-9e8f-0a1b2c3d4e5f');
    expect(key.length).toBeGreaterThan(0);
    expect(key.length).toBeLessThanOrEqual(128);
  });
});

describe('보관 기록을 읽을 수 없는 경우', () => {
  function throwingStorage(): Storage {
    const fail = () => {
      throw new Error('SecurityError');
    };
    return {
      length: 0,
      clear: fail,
      getItem: fail,
      key: fail,
      removeItem: fail,
      setItem: fail,
    } as unknown as Storage;
  }

  it('저장소 접근이 실패하면 기록 없음이 아니라 읽을 수 없음으로 알린다', () => {
    expect(readPending('t', throwingStorage())).toEqual({ status: 'unreadable' });
  });

  it('손상된 기록도 읽을 수 없음으로 알린다', () => {
    const store = new Map<string, string>([['haejwo.ops.team-creation:t', '{broken']]);
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
    } as unknown as Storage;
    expect(readPending('t', storage)).toEqual({ status: 'unreadable' });
  });

  it('기록이 없으면 없음, 있으면 그 기록을 돌려준다', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as unknown as Storage;
    expect(readPending('t', storage)).toEqual({ status: 'none' });
    expect(savePending('t', { key: 'k', name: '기획팀' }, storage)).toBe(true);
    expect(readPending('t', storage)).toEqual({
      status: 'pending',
      pending: { key: 'k', name: '기획팀' },
    });
  });

  it('저장에 실패하면 false를 돌려준다', () => {
    expect(savePending('t', { key: 'k', name: 'n' }, throwingStorage())).toBe(false);
    expect(savePending('t', { key: 'k', name: 'n' }, null)).toBe(false);
  });
});
