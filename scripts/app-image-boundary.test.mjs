import assert from 'node:assert/strict';
import test from 'node:test';
import { containsApiPath, containsOperationId } from './app-image-boundary.mjs';

test('operationId 검사는 경로 조각과 다른 operationId를 회원 API로 오인하지 않는다', () => {
  assert.equal(containsOperationId('"logoutOps"', 'logout'), false);
  assert.equal(containsOperationId('"/ops/auth/logout"', 'logout'), false);
  assert.equal(containsOperationId('call("logout")', 'logout'), true);
});

test('API 경로 검사는 더 긴 운영 경로 안의 같은 suffix를 회원 API로 오인하지 않는다', () => {
  assert.equal(containsApiPath('"/ops/auth/logout"', '/auth/logout'), false);
  assert.equal(containsApiPath('"/auth/logout"', '/auth/logout'), true);
});
