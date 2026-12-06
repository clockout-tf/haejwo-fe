import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useApi } = vi.hoisted(() => ({ useApi: vi.fn() }));

vi.mock('@/shared/api/hooks', () => ({ useApi }));

import { ServiceStatus } from '../src/features/support/ServiceStatus';

describe('고객용 서비스 상태 안내', () => {
  beforeEach(() => useApi.mockReset());

  it('정상 응답을 간단한 안내로 표시한다', () => {
    useApi.mockReturnValue({
      data: { status: 'ok' },
      error: null,
      isPending: false,
      isFetching: false,
      refetch: vi.fn(),
    });

    const html = renderToStaticMarkup(createElement(ServiceStatus));

    expect(html).toContain('theme-mascot');
    expect(html).toContain('서비스가 정상적으로 응답하고 있습니다.');
    expect(html).toContain('상태 다시 확인');
  });

  it('저하 응답을 정상으로 표시하지 않는다', () => {
    useApi.mockReturnValue({
      data: { status: 'degraded' },
      error: null,
      isPending: false,
      isFetching: false,
      refetch: vi.fn(),
    });

    const html = renderToStaticMarkup(createElement(ServiceStatus));

    expect(html).toContain('theme-mascot');
    expect(html).toContain('일부 기능의 상태가 저하되어 있습니다.');
    expect(html).not.toContain('서비스가 정상적으로 응답하고 있습니다.');
  });

  it('조회 실패 시 내부 오류를 노출하지 않고 수동 재시도를 안내한다', () => {
    useApi.mockReturnValue({
      data: undefined,
      error: new Error('internal diagnostic detail'),
      isPending: false,
      isFetching: false,
      refetch: vi.fn(),
    });

    const html = renderToStaticMarkup(createElement(ServiceStatus));

    expect(html).toContain('theme-mascot');
    expect(html).toContain('현재 서비스 상태를 확인할 수 없습니다.');
    expect(html).toContain('다시 확인');
    expect(html).not.toContain('internal diagnostic detail');
  });
});
