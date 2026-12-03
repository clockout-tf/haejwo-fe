import { describe, expect, it } from 'vitest';
import { contract } from '@/shared/api/generated/contract';
import { validate } from '@/shared/api/schema';

describe('Vitest 설정과 생성 계약', () => {
  it('test_@/_별칭으로_실제_코드를_불러온다', () => {
    expect(validate({ type: 'string' }, '해줘')).toEqual([]);
    expect(validate({ type: 'string' }, 1)).toEqual(['$: 문자열 필요']);
  });

  it('test_생성_계약은_타입이_있는_모듈로_operation과_스키마를_함께_제공한다', () => {
    const meta = contract.operations.listOpsTeams;
    expect(meta.method).toBe('GET');
    expect(meta.path).toBe('/ops/teams');
    expect(contract.schemas.OpsTeamList?.required).toContain('total_count');
  });
});
