import { describe, expect, it } from 'vitest';
import { contract } from '@/shared/api/generated/contract';
import type { OperationId } from '@/shared/api/generated/types';
import { validate } from '@/shared/api/schema';
import { createMockApi, findOperation, loadFixtures } from '../mock/api.mjs';

const fixtures = loadFixtures();
const api = createMockApi({ operations: contract.operations, fixtures });
const errorSchema = { $ref: '#/components/schemas/Error' };

describe('개발용 Mock API', () => {
  it('test_계약의_메서드와_경로로_operation을_찾는다', () => {
    expect(findOperation(contract.operations, 'GET', '/api/v1/me')).toEqual({
      operationId: 'getMe',
      params: {},
    });
    expect(
      findOperation(contract.operations, 'GET', '/api/v1/workflows/w-1/runs')?.operationId,
    ).toBe('listRuns');
    expect(findOperation(contract.operations, 'DELETE', '/api/v1/me')).toBeUndefined();
  });

  it('test_준비된_응답은_공통_envelope로_감싸고_Mock_표시_헤더를_붙인다', () => {
    const res = api.handle('GET', '/api/v1/me');
    expect(res.status).toBe(200);
    expect(res.headers['x-haejwo-mock']).toBe('1');
    expect(res.headers['x-csrf-token']).toBeTruthy();
    expect(res.body.data).toEqual(fixtures.getMe);
    expect(typeof res.body.request_id).toBe('string');
    expect(typeof res.body.server_time).toBe('string');
  });

  it('test_응답이_준비되지_않은_API는_성공을_흉내내지_않고_501_계약_오류를_돌려준다', () => {
    const res = api.handle('POST', '/api/v1/workflows');
    expect(res.status).toBe(501);
    expect(res.headers['x-haejwo-mock']).toBe('1');
    expect(validate(errorSchema, res.body.error)).toEqual([]);
    expect(res.body.error.code).toBe('MOCK_NOT_IMPLEMENTED');
  });

  it('test_계약에_없는_경로는_404_계약_오류를_돌려준다', () => {
    const res = api.handle('GET', '/api/v1/not-in-contract');
    expect(res.status).toBe(404);
    expect(validate(errorSchema, res.body.error)).toEqual([]);
  });

  it('test_모든_Mock_응답_데이터는_계약의_응답_스키마를_통과한다', () => {
    const ids = Object.keys(fixtures);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(id in contract.operations, `${id}: 계약에 없는 operation`).toBe(true);
      const schema = contract.operations[id as OperationId].responseSchema;
      expect(validate(schema, fixtures[id]), id).toEqual([]);
    }
  });
});
