import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { ErrorState } from '@/shared/ui';

it('열람할 수 없는 항목은 해결 안내와 접힌 문의 정보를 표시한다', () => {
  const message = '요청 조건을 확인하세요.';
  const error = new ApiError(
    message,
    {
      code: 'RESOURCE_NOT_FOUND',
      message,
      stage: 'other',
      resolution_owner: 'user',
      request_id: 'test-request',
      origin: 'backend',
      retryable: false,
      external_result: 'not_applicable',
    },
    404,
  );
  const html = renderToStaticMarkup(createElement(ErrorState, { error }));
  expect(html).toContain('열람 권한');
  expect(html).toContain('새로고침');
  expect(html).not.toContain(message);
  expect(html).not.toContain('해결 담당');
  expect(html).toMatch(/<details>.*문의용 정보.*RESOURCE_NOT_FOUND.*test-request.*<\/details>/);
});
