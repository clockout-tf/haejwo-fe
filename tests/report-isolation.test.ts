import { describe, expect, it } from 'vitest';
import {
  assertDistinctActors,
  assertExecutionRunId,
  assertVirtualActor,
  validateReportTestTarget,
} from './e2e/report-isolation';

describe('보고서 E2E 격리 검증', () => {
  const runId = 'haejwo-e2e-1234567890abcdef';

  it('실행 ID와 일치하는 loopback 테스트 대상만 허용한다', () => {
    expect(validateReportTestTarget('http://localhost:3273/', runId, `${runId}-api`).port).toBe(
      '3273',
    );
    expect(() =>
      validateReportTestTarget('https://production.example.com/', runId, `${runId}-api`),
    ).toThrow();
    expect(() =>
      validateReportTestTarget('http://localhost:3273/', 'other-run', `${runId}-api`),
    ).toThrow();
    expect(() =>
      validateReportTestTarget('http://localhost:3273/', runId, 'production-api'),
    ).toThrow();
  });

  it('서버 실행 ID가 다르면 중단한다', () => {
    expect(() => assertExecutionRunId(runId, runId)).not.toThrow();
    expect(() => assertExecutionRunId('another-run', runId)).toThrow();
  });

  it('가상 계정 역할 이메일만 허용하고 세 역할의 ID가 달라야 한다', () => {
    expect(assertVirtualActor('author', { id: 'author-id', email: 'author@example.test' })).toBe(
      'author-id',
    );
    expect(() =>
      assertVirtualActor('recipient', { id: 'real-id', email: 'real@example.com' }),
    ).toThrow();
    expect(() => assertDistinctActors(['author-id', 'reviewer-id', 'recipient-id'])).not.toThrow();
    expect(() => assertDistinctActors(['same-id', 'same-id', 'recipient-id'])).toThrow();
  });
});
