import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Guide } from '@/features/settings/Guide';

test('업무 가이드는 공식 다섯 단계를 순서대로 안내한다', () => {
  const client = new QueryClient();
  const markup = renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(Guide, { mode: 'overview', onClose: () => undefined }),
    ),
  );
  const titles = ['시작', '입력', '생성·검수', '버전·승인', '정기 보고·알림'];

  expect(markup).toContain('5단계 · 현재 1단계부터 시작');
  for (let index = 0; index < titles.length; index += 1) {
    const titlePosition = markup.indexOf(`<strong>${titles[index]}</strong>`);
    expect(titlePosition).toBeGreaterThanOrEqual(0);
    if (index > 0) {
      expect(titlePosition).toBeGreaterThan(
        markup.indexOf(`<strong>${titles[index - 1]}</strong>`),
      );
    }
  }
  expect(markup).toContain('원문 근거와 검수 후보');
  expect(markup).toContain('독립 검토를 요청');
  expect(markup).toContain('정기 보고는 새 업무 카드의 설정에서 예약합니다');
  expect(markup).toContain('여기부터');
  expect(markup).toContain('메인 화면에서 안내 시작');
});
