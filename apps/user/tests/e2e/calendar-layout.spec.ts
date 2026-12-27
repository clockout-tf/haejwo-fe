import { expect, test } from '@playwright/test';
import dashboard from '../../mock/fixtures/getDashboard.json';
import user from '../../mock/fixtures/getMe.json';
import settings from '../../mock/fixtures/getSettings.json';
import sync from '../../mock/fixtures/getSync.json';

test('달력 날짜와 월 이동 버튼이 잘리지 않고 체크리스트와 최근 펜 색을 사용할 수 있다', async ({
  page,
}) => {
  const empty = { items: [], next_cursor: null };
  const fixtures = new Map<string, unknown>([
    ['/api/v1/me', user],
    ['/api/v1/dashboard', { ...dashboard, company_contexts: [] }],
    [
      '/api/v1/settings',
      { ...settings, guide_progress: { ...settings.guide_progress, completed: true } },
    ],
    ['/api/v1/sync', sync],
  ]);
  await page.route('**/api/v1/**', (route) => {
    const data = fixtures.get(new URL(route.request().url()).pathname) ?? empty;
    return route.fulfill({
      json: { data, request_id: user.id, server_time: sync.server_time, state_version: 1 },
      headers: { 'x-csrf-token': 'test-csrf' },
    });
  });
  await page.goto('/?view=calendar');
  const sidebar = page.locator('.calendar-sidebar');
  await expect(sidebar.getByRole('heading', { name: '내 체크리스트 0건' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: '전체 보기' })).toHaveAttribute(
    'href',
    '/?view=checklist',
  );
  await sidebar.getByRole('button', { name: '스티커', exact: true }).click();
  const stickers = sidebar.getByRole('button', { name: /스티커 붙이기$/ });
  await expect(stickers).toHaveCount(8);
  await expect(stickers).toHaveText(Array(8).fill(''));
  await expect(stickers.locator('img')).toHaveCount(8);
  const hoverColor = 'rgb(242, 237, 252)';
  // 월 이동 단추(‹ ›)는 동그라미 바탕 없이 화살표 색만 바뀐다(#271 캘린더 머리 줄 통일)
  const nextMonth = page.getByRole('button', { name: '다음 달', exact: true });
  const restingColor = await nextMonth.evaluate((element) => getComputedStyle(element).color);
  await nextMonth.hover();
  await expect(nextMonth).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(nextMonth).not.toHaveCSS('color', restingColor);
  for (const control of [
    stickers.first(),
    page.locator('.desk-calendar-day.is-selected'),
    sidebar.getByRole('link', { name: '전체 보기' }),
    sidebar.getByRole('button', { name: '그리기' }),
  ]) {
    await control.hover();
    await expect(control).toHaveCSS('background-color', hoverColor);
  }
  await sidebar.getByRole('button', { name: '그리기' }).click();
  await sidebar.getByLabel('HEX 색상').fill('#123456');
  await expect(sidebar.getByRole('group', { name: '펜 색', exact: true })).toHaveCount(0);
  await expect(sidebar.getByRole('button', { name: '#123456 색상 선택' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.evaluate(() => document.fonts.ready);
  for (const width of [825, 1165, 320]) {
    await page.setViewportSize({ width, height: 833 });
    const month = await page.locator('.calendar-month-switcher h2').boundingBox();
    const next = await page.getByRole('button', { name: '다음 달', exact: true }).boundingBox();
    expect(month && next && month.x + month.width <= next.x).toBe(true);
    const dates = page.locator('.desk-calendar-day-number');
    await expect(dates.first()).toBeVisible();
    const clipped = await dates.evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const cell = node.closest('button')?.getBoundingClientRect();
          const number = node.getBoundingClientRect();
          return (
            !cell ||
            number.right > cell.right ||
            number.left < cell.left ||
            number.top - cell.top > 10 ||
            number.left - cell.left > 10
          );
        })
        .map((node) => node.textContent),
    );
    expect(clipped, `${width}px`).toEqual([]);
  }
});
