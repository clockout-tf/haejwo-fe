import { expect, test } from '@playwright/test';

test('홈 카드 네 방향 크기 조절은 반대 축을 자동으로 키우지 않는다', async ({ page }) => {
  const now = '2026-12-16T00:00:00Z';
  const defaults = {
    recipients: [],
    input_source_ids: [],
    output_source_ids: [],
    input_modes: ['direct'],
  };
  const dataByPath: Record<string, unknown> = {
    '/api/v1/me': {
      id: '00000000-0000-4000-8000-000000000001',
      display_name: '레이아웃 검증 사용자',
      email: 'layout@example.test',
      timezone: 'Asia/Seoul',
      status: 'active',
      is_org_admin: false,
      state_version: 1,
      admin_org_ids: [],
      is_service_admin: false,
    },
    '/api/v1/settings': {
      settings_version: 1,
      timezone: 'Asia/Seoul',
      defaults,
      alarm_interval_min: 5,
      sound_enabled: false,
      all_alerts_excluded: false,
      deletion_default: 'ask',
      version_display: 'numeric',
      guide_progress: { step: 1, completed: true, skipped: false },
    },
    '/api/v1/dashboard': {
      active_run: null,
      checklist: [],
      review_pending: [],
      defaults,
      templates: [],
    },
    '/api/v1/sync': {
      state_version: 1,
      server_time: now,
      active_run: null,
      requests: [],
      review_pending: [],
      pending_pc_commands: [],
    },
  };

  await page.addInitScript(() => {
    Object.defineProperty(window, 'EventSource', {
      configurable: true,
      value: class extends EventTarget {
        static readonly CONNECTING = 0;
        static readonly OPEN = 1;
        static readonly CLOSED = 2;
        readonly readyState = 1;
        close() {}
      },
    });
  });
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = dataByPath[path] ?? { items: [], next_cursor: null };
    await route.fulfill({
      json: {
        data,
        request_id: '00000000-0000-4000-8000-000000000002',
        server_time: now,
        state_version: 1,
      },
      headers: path === '/api/v1/me' ? { 'x-csrf-token': 'test-csrf-token' } : undefined,
    });
  });

  await page.goto('/?view=desk');
  await expect(page.getByRole('button', { name: '배치 편집' })).toBeVisible();
  await page.getByRole('button', { name: '배치 편집' }).click();

  const card = page.locator('.dashboard-grid.is-layout-editing .desk-card[data-card="checklist"]');
  await expect(card).toBeVisible();
  const cases = [
    { edge: 'right', deltaX: -150, deltaY: 0, axis: 'width' },
    { edge: 'left', deltaX: 20, deltaY: 0, axis: 'width' },
    { edge: 'bottom', deltaX: 0, deltaY: -20, axis: 'height' },
    { edge: 'top', deltaX: 0, deltaY: 20, axis: 'height' },
  ] as const;

  for (const resize of cases) {
    await card.evaluate((element, edge) => {
      element.scrollIntoView({ block: edge === 'bottom' ? 'end' : 'start', inline: 'nearest' });
    }, resize.edge);
    const bounds = await card.boundingBox();
    if (!bounds) throw new Error('홈 카드의 크기 조절 영역을 찾지 못했습니다.');

    const x =
      resize.edge === 'left'
        ? bounds.x + 2
        : resize.edge === 'right'
          ? bounds.x + bounds.width - 2
          : bounds.x + bounds.width / 2;
    const y =
      resize.edge === 'top'
        ? bounds.y + 2
        : resize.edge === 'bottom'
          ? bounds.y + bounds.height - 2
          : bounds.y + Math.min(80, bounds.height / 2);
    const before = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + resize.deltaX, y + resize.deltaY, { steps: 4 });
    const during = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    await page.mouse.up();
    const after = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(during[resize.axis]).toBeLessThan(before[resize.axis]);
    expect(after[resize.axis]).toBeLessThan(before[resize.axis]);
    const fixedAxis = resize.axis === 'width' ? 'height' : 'width';
    expect(
      Math.abs(during[fixedAxis] - before[fixedAxis]),
      `${resize.edge} 손잡이는 반대 축 크기를 바꾸면 안 됩니다.`,
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(after[fixedAxis] - before[fixedAxis]),
      `${resize.edge} 손잡이의 반대 축 크기는 놓은 뒤에도 유지되어야 합니다.`,
    ).toBeLessThanOrEqual(2);
  }

  const widthBeforeFinish = await card.evaluate((element) => element.getBoundingClientRect().width);
  await page.getByRole('button', { name: '배치 편집 완료' }).click();
  await expect(page.locator('.dashboard-grid')).not.toHaveClass(/is-layout-editing/);
  const finishedCard = page.locator('.dashboard-grid .desk-card[data-card="checklist"]');
  await expect(finishedCard).toBeVisible();
  const widthAfterFinish = await finishedCard.evaluate(
    (element) => element.getBoundingClientRect().width,
  );
  expect(
    Math.abs(widthAfterFinish - widthBeforeFinish),
    '편집 종료 후에도 저장한 카드 너비를 유지해야 합니다.',
  ).toBeLessThanOrEqual(2);
  const homeWidth = await page
    .locator('.dashboard-grid')
    .evaluate((element) => element.getBoundingClientRect().width);
  expect(widthAfterFinish).toBeLessThan(homeWidth * 0.6);
});
