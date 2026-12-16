import { describe, expect, it } from 'vitest';
import { contract } from '../src/shared/api/generated/contract';
import { validate } from '../src/shared/api/schema';

describe('현재 사용자 응답 계약', () => {
  const user = {
    id: 'd5949981-26e8-402b-a69c-0b35667b71de',
    display_name: '테스트 사용자',
    email: 'user@example.test',
    timezone: 'Asia/Seoul',
    status: 'active',
    is_org_admin: false,
    state_version: 0,
    admin_org_ids: [],
    is_service_admin: false,
  };

  it('서비스 관리자 권한을 포함한 사용자 응답을 허용한다', () => {
    expect(validate(contract.operations.getMe.responseSchema, user)).toEqual([]);
  });

  it('계약에 없는 필드는 계속 거부한다', () => {
    expect(
      validate(contract.operations.getMe.responseSchema, { ...user, unexpected: true }),
    ).not.toEqual([]);
  });

  it('회원 계약에는 운영 경로와 운영 전용 스키마가 없다', () => {
    expect(Object.values(contract.operations).some(({ path }) => path.startsWith('/ops/'))).toBe(
      false,
    );
    expect(contract.schemas).not.toHaveProperty('OpsTeam');
    expect(contract.schemas).not.toHaveProperty('OpsUsage');
  });
});
