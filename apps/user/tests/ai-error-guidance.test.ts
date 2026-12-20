import { describe, expect, it } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type { Error as ApiErrorInfo } from '@/shared/api/generated/types';
import { getAiErrorGuidance } from '@/shared/ui/ai-error-guidance';

const jobErrorCases: Array<{
  code: string;
  message: string;
  resolution_owner: ApiErrorInfo['resolution_owner'];
  expectedGuidance: string;
}> = [
  {
    code: 'AI_POLICY_BLOCKED',
    message: '현재 자료의 기밀·외부 전송 정책으로 AI 호출을 진행할 수 없습니다.',
    resolution_owner: 'user',
    expectedGuidance: '정책을 우회해 자동 재시도하지 않아야 합니다.',
  },
  {
    code: 'COMPANY_AI_BUDGET_EXCEEDED',
    message: '회사 AI 일간 예산 한도를 초과했습니다.',
    resolution_owner: 'operator',
    expectedGuidance: '호출을 반복하지 말고 기간 갱신',
  },
  {
    code: 'COMPANY_AI_BUDGET_CONFIG_UNAVAILABLE',
    message: '회사 AI 일·월 예산 한도 설정이 필요합니다.',
    resolution_owner: 'operator',
    expectedGuidance: '운영 설정이 복구될 때까지',
  },
  {
    code: 'AI_PROVIDER_CONFIG_UNAVAILABLE',
    message: '요청 조건을 확인합니다.',
    resolution_owner: 'user',
    expectedGuidance: '검증된 설정 복구를 요청',
  },
  {
    code: 'AI_COST_LIMIT',
    message: '요청 비용 한도를 넘습니다.',
    resolution_owner: 'user',
    expectedGuidance: 'USD 0.30을 넘을 것으로 예상됩니다.',
  },
  {
    code: 'SENSITIVE_DATA_BLOCKED',
    message: '보호가 필요한 정보가 감지되었습니다.',
    resolution_owner: 'user',
    expectedGuidance: '원본 값은 표시하지 않습니다. 자동 재시도하지 말고',
  },
  {
    code: 'SENSITIVE_CHECK_UNAVAILABLE',
    message: '민감정보 검사를 완료할 수 없습니다.',
    resolution_owner: 'operator',
    expectedGuidance: '통과 처리하거나 자동 재시도하지 않습니다.',
  },
];

describe('AI 오류별 사용자 안내', () => {
  it.each(jobErrorCases)(
    '$code 작업 오류는 계약 메시지와 별도로 해결 안내를 제공한다',
    (jobError) => {
      const error: ApiErrorInfo = {
        code: jobError.code,
        message: jobError.message,
        request_id: 'request-id',
        retryable: false,
        origin: 'backend',
        resolution_owner: jobError.resolution_owner,
        stage: 'other',
        external_result: 'not_applicable',
      };
      expect(getAiErrorGuidance(error.code)).toContain(jobError.expectedGuidance);
    },
  );

  it('모르는 오류 코드에 임의의 조치를 덧붙이지 않는다', () => {
    expect(getAiErrorGuidance('UNKNOWN_AI_FAILURE')).toBeUndefined();
  });

  it.each(['SENSITIVE_DATA_BLOCKED', 'SENSITIVE_CHECK_UNAVAILABLE'])(
    '%s 서버 메시지에 보호 값이 포함되어도 고정 문구만 표시한다',
    (code) => {
      expect(getSafeErrorMessage(code, '보호값-시험문자열')).not.toContain('보호값-시험문자열');
    },
  );

  it('동기 API 오류에서도 보호 값이 오류 메시지로 전파되지 않는다', () => {
    const info: ApiErrorInfo = {
      code: 'SENSITIVE_DATA_BLOCKED',
      message: '보호값-시험문자열',
      request_id: 'request-id',
      retryable: false,
      origin: 'backend',
      resolution_owner: 'user',
      stage: 'other',
      external_result: 'not_applicable',
    };
    expect(new ApiError(info.message, info).message).not.toContain('보호값-시험문자열');
  });

  it('다른 오류의 서버 메시지는 유지한다', () => {
    expect(getSafeErrorMessage('AI_POLICY_BLOCKED', '정책 차단')).toBe('정책 차단');
  });
});
