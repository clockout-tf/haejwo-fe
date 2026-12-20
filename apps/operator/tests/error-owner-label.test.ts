import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OpsError } from '../src/features/service-ops/OpsAccess';
import { ApiError } from '../src/shared/api/client';
import type { Error as ErrorInfo } from '../src/shared/api/generated/types';
import { ErrorState } from '../src/shared/ui';

function error(owner: ErrorInfo['resolution_owner']) {
  const info: ErrorInfo = {
    code: 'METHOD_NOT_ALLOWED',
    message: '요청 메서드를 확인하시기 바랍니다.',
    request_id: 'test-request-id',
    retryable: false,
    origin: 'backend',
    resolution_owner: owner,
    stage: 'other',
    external_result: 'not_applicable',
  };
  return new ApiError(info.message, info, 405);
}

describe('오류 화면 해결 담당 표시', () => {
  for (const [screen, component] of [
    ['일반 사용자', ErrorState],
    ['운영자', OpsError],
  ] as const) {
    it(`${screen} 화면에서 미확정 담당을 확인 필요로 표시한다`, () => {
      const html = renderToStaticMarkup(createElement(component, { error: error('undetermined') }));
      expect(html).toContain('해결 담당: 확인 필요');
      expect(html).toContain('METHOD_NOT_ALLOWED');
      expect(html).toContain('test-request-id');
      expect(html).not.toContain('undetermined');
    });
    it(`${screen} 화면에서 명확한 담당은 그대로 표시한다`, () => {
      const html = renderToStaticMarkup(createElement(component, { error: error('backend') }));
      expect(html).toContain('해결 담당: backend');
    });
  }
});
