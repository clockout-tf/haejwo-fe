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

  it('회사 업무 재개는 CSRF와 멱등성 보호를 적용하고 상태 버전을 받는다', () => {
    const operation = memberContract.operations.resumeCompanyRun;
    expect(operation.method).toBe('POST');
    expect(operation.path).toBe('/runs/{run_id}/resume');
    expect(operation.csrf).toBe(true);
    expect(operation.idempotency).toBe(true);
    expect(memberContract.schemas.ResumeRunInput).toHaveProperty('required', [
      'expected_state_version',
      'expected_assignment_epoch',
    ]);
    expect(memberContract.schemas.Run).toHaveProperty('properties.assignment_epoch');
    expect(operation.uiErrorAction).toContain('회사 소속');
  });

  it('운영자용 계약에는 운영 경로와 운영 전용 스키마가 있다', () => {
    expect(operatorContract.operations.listOpsTeams.path).toBe('/ops/teams');
    expect(operatorContract.schemas.OpsTeam).toBeDefined();
  });
});
