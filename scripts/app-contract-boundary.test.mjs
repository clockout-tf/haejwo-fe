import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assertMemberContractExcludesOperatorApis,
  operatorApiMarkers,
} from './app-contract-boundary.mjs';

test('양쪽 계약에 같은 operationId가 있어도 회원 계약의 운영 경로를 거부한다', () => {
  const memberContract = {
    operations: {
      getOpsUsage: { path: '/ops/usage' },
    },
  };
  const operatorContract = {
    operations: {
      getOpsUsage: { path: '/ops/usage' },
    },
  };

  assert.throws(
    () => assertMemberContractExcludesOperatorApis(memberContract),
    /getOpsUsage \(\/ops\/usage\)/,
  );
  assert.deepEqual(
    [...operatorApiMarkers(operatorContract, memberContract)].sort(),
    ['/api/v1/ops/usage', '/ops/usage', 'getOpsUsage'],
  );
});

test('경로가 정확히 /ops이거나 /ops 하위인 경우 운영 경로로 판별한다', () => {
  const contract = {
    operations: {
      getOpsRoot: { path: '/ops' },
      getOpsUsage: { path: '/ops/usage' },
      getNestedOpsUsage: { path: '/api/v1/ops/usage' },
      getTopics: { path: '/support/topics' },
    },
  };

  assert.throws(() => assertMemberContractExcludesOperatorApis(contract), /getOpsRoot/);
});
