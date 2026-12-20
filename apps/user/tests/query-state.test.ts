import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { ApiError, StaleResponseError } from '@/shared/api/client';
import { QueryState } from '@/shared/ui';

test('이전 응답을 폐기할 때 캐시된 편집 화면과 재조회 안내를 유지한다', () => {
  const render = (error: Error, data: unknown) =>
    renderToStaticMarkup(
      createElement(QueryState, {
        query: { isPending: false, error, data, refetch: () => {} },
        // biome-ignore lint/correctness/noChildrenProp: QueryState requires children in its props type.
        children: createElement('div', null, '작성 중인 화면'),
      }),
    );

  const stale = render(new StaleResponseError(), { id: 'cached' });
  expect(stale).toContain('작성 중인 화면');
  expect(stale).not.toContain('화면을 갱신하지 못했습니다.');
  expect(stale).toContain('다시 조회');
  expect(render(new StaleResponseError(), undefined)).not.toContain('작성 중인 화면');
  expect(render(new ApiError('권한 없음', undefined, 403), { id: 'cached' })).not.toContain(
    '작성 중인 화면',
  );
});
