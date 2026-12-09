import { describe, expect, it } from 'vitest';
import { contract as memberContract } from '../src/shared/api/generated/contract';
import { contract as operatorContract } from '../src/shared/api/operator-generated/contract';

describe('회원용 API 계약 분리', () => {
  it('회원용 계약에는 운영 경로와 운영 전용 스키마가 없다', () => {
    expect(
      Object.values(memberContract.operations).some(({ path }) => path.startsWith('/ops/')),
    ).toBe(false);
    expect(memberContract.schemas).not.toHaveProperty('OpsTeam');
    expect(memberContract.schemas).not.toHaveProperty('OpsUsage');
  });

  it('운영자용 계약에는 운영 경로와 운영 전용 스키마가 있다', () => {
    expect(operatorContract.operations.listOpsTeams.path).toBe('/ops/teams');
    expect(operatorContract.schemas.OpsTeam).toBeDefined();
  });
});
