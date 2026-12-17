import { describe, expect, it } from 'vitest';
import { ApiError } from '@/shared/api/client';
import type { Error as ErrorInfo } from '@/shared/api/generated/types';

const errorInfo = (code: string): ErrorInfo => ({
  code,
  message: '보호값-시험문자열',
  request_id: 'test-request',
  retryable: false,
  origin: 'backend',
  resolution_owner: 'operator',
  stage: 'other',
  external_result: 'not_applicable',
});

describe('운영 앱 민감정보 오류', () => {
  it.each(['SENSITIVE_DATA_BLOCKED', 'SENSITIVE_CHECK_UNAVAILABLE'])(
    '%s 오류 메시지에 서버 원본 값을 노출하지 않는다',
    (code) => {
      const info = errorInfo(code);
      expect(new ApiError(info.message, info).message).not.toContain('보호값-시험문자열');
    },
  );

  it('다른 오류의 서버 메시지를 유지한다', () => {
    const info = errorInfo('AI_POLICY_BLOCKED');
    expect(new ApiError(info.message, info).message).toBe(info.message);
  });
});
