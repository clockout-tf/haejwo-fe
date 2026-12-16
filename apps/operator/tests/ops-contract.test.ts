import { describe, expect, it } from 'vitest';
import { contract } from '../src/shared/api/generated/contract';
import { type Schema, validate } from '../src/shared/api/schema';

const teamSchema: Schema = { $ref: '#/components/schemas/OpsTeam' };
const lookupSchema: Schema = { $ref: '#/components/schemas/OpsUserLookupResult' };
const validateOperator = (schema: Schema, value: unknown) =>
  validate(schema, value, '$', contract.schemas);

describe('서비스 운영 팀 응답 계약', () => {
  const team = {
    id: 'd5949981-26e8-402b-a69c-0b35667b71de',
    name: '테스트 팀',
    status: 'active',
    purge_due_at: null,
    active_member_count: 3,
    active_admin_count: 1,
    revision: 1,
  };

  it('활성 팀의 삭제 기한 null을 허용한다', () => {
    expect(validateOperator(teamSchema, team)).toEqual([]);
  });

  it('제거된 팀의 삭제 기한 날짜를 허용한다', () => {
    const retired = { ...team, status: 'retired', purge_due_at: '2027-03-01T00:00:00Z' };
    expect(validateOperator(teamSchema, retired)).toEqual([]);
  });

  it('삭제 기한이 날짜나 null이 아니면 거부한다', () => {
    expect(validateOperator(teamSchema, { ...team, purge_due_at: 123 })).not.toEqual([]);
    expect(validateOperator(teamSchema, { ...team, purge_due_at: '내일' })).not.toEqual([]);
  });

  it('가입 계정이 없으면 user_id null을 허용하고 UUID 형식이 아니면 거부한다', () => {
    expect(validateOperator(lookupSchema, { user_id: null, membership: null })).toEqual([]);
    expect(validateOperator(lookupSchema, { user_id: 'not-uuid', membership: null })).not.toEqual(
      [],
    );
  });

  it('팀 목록은 페이지와 관계없는 전체 팀 수를 함께 받는다', () => {
    const list = contract.operations.listOpsTeams.responseSchema;
    const page = { items: [team], next_cursor: 'next' };
    expect(validateOperator(list, { ...page, total_count: 120 })).toEqual([]);
    expect(validateOperator(list, { items: [], next_cursor: null, total_count: 0 })).toEqual([]);
    expect(validateOperator(list, page)).not.toEqual([]);
    expect(validateOperator(list, { ...page, total_count: -1 })).not.toEqual([]);
  });

  it('운영 변경 명령은 CSRF와 멱등 키를 요구한다', () => {
    const { createOpsTeam, retireOpsTeam, setOpsMembership } = contract.operations;
    for (const op of [createOpsTeam, retireOpsTeam, setOpsMembership]) {
      expect(op.csrf).toBe(true);
      expect(op.idempotency).toBe(true);
    }
  });

  it('운영자용 계약에는 운영 경로와 운영 전용 스키마가 있다', () => {
    expect(contract.operations.listOpsTeams.path).toBe('/ops/teams');
    expect(contract.schemas.OpsTeam).toBeDefined();
  });
});
