import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;

test.use({ storageState: authorState || { cookies: [], origins: [] } });
test.beforeEach(() => test.skip(!authorState, '격리 작성자 세션 필요'));

test('조절된 카드도 충분한 공간이 있으면 같은 행에 배치된다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.evaluate(async () => {
    const response = await fetch('/api/v1/me');
    const user = (await response.json()).data;
    localStorage.setItem(
      `haejwo.desk.layout:${user.id}:desktop`,
      JSON.stringify({
        order: ['reviews', 'work', 'checklist', 'defaults'],
        sizes: { reviews: 'regular', work: 'regular', checklist: 'regular', defaults: 'regular' },
        hidden: [],
        dimensions: {
          reviews: { width: 40, height: null, anchor: 'start' },
          work: { width: 40, height: null, anchor: 'end' },
        },
      }),
    );
  });
  await page.reload();
  const left = await page.locator('[data-card="reviews"]').boundingBox();
  const right = await page.locator('[data-card="work"]').boundingBox();
  if (!left || !right) throw new Error('배치된 카드를 찾지 못했습니다.');
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(left.x + left.width).toBeLessThanOrEqual(right.x);
});

test('배치 편집에서 카드의 가로와 세로를 각각 조절하고 복원한다', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('haejwo.desk.layout:')) localStorage.removeItem(key);
    }
  });
  await page.reload();
  const card = page.locator('[data-card="work"]');
  await expect(card.locator('[data-resize-axis]')).toHaveCount(0);
  await page.getByRole('button', { name: '배치 편집', exact: true }).click();

  const before = await card.boundingBox();
  const widthHandle = card.locator('[data-resize-axis="width"]');
  await widthHandle.scrollIntoViewIfNeeded();
  const widthGrip = await widthHandle.boundingBox();
  if (!before || !widthGrip) throw new Error('가로 조절 손잡이가 없습니다.');
  const direction = (await widthHandle.getAttribute('class'))?.includes('handle-left') ? -1 : 1;
  await page.mouse.move(widthGrip.x + widthGrip.width / 2, widthGrip.y + widthGrip.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    widthGrip.x + widthGrip.width / 2 + 60 * direction,
    widthGrip.y + widthGrip.height / 2 + 35,
    { steps: 6 },
  );
  await page.mouse.up();
  const afterWidth = await card.boundingBox();
  if (!afterWidth) throw new Error('크기를 조절한 카드가 없습니다.');
  expect(afterWidth.width).toBeGreaterThan(before.width + 40);
  expect(Math.abs(afterWidth.height - before.height)).toBeLessThan(2);

  const heightHandle = card.locator('[data-resize-axis="height"]');
  await heightHandle.scrollIntoViewIfNeeded();
  const heightGrip = await heightHandle.boundingBox();
  if (!heightGrip) throw new Error('세로 조절 손잡이가 없습니다.');
  await page.mouse.move(heightGrip.x + heightGrip.width / 2, heightGrip.y + heightGrip.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    heightGrip.x + heightGrip.width / 2 + 35,
    heightGrip.y + heightGrip.height / 2 + 50,
    { steps: 6 },
  );
  await page.mouse.up();
  const afterHeight = await card.boundingBox();
  if (!afterHeight) throw new Error('크기를 조절한 카드가 없습니다.');
  expect(Math.abs(afterHeight.width - afterWidth.width)).toBeLessThan(2);
  expect(afterHeight.height).toBeGreaterThan(afterWidth.height + 40);

  await page.reload();
  const restored = await card.boundingBox();
  if (!restored) throw new Error('저장한 카드를 찾지 못했습니다.');
  expect(Math.abs(restored.width - afterHeight.width)).toBeLessThan(2);
  expect(Math.abs(restored.height - afterHeight.height)).toBeLessThan(2);
});

test('배치 편집에서 카드를 드래그해 순서를 바꾸고 새로고침 후 유지한다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.goto('/');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('haejwo.desk.layout:')) localStorage.removeItem(key);
    }
  });
  await page.reload();
  await page.getByRole('button', { name: '배치 편집', exact: true }).click();
  const cards = page.locator('.dashboard-grid > [data-card]');
  const before = await cards.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-card')),
  );
  const handle = page.getByRole('button', { name: '새 업무 카드 이동' });
  await expect(handle).toBeVisible({ timeout: 3000 });
  const source = await handle.boundingBox();
  const target = await page.locator('[data-card="defaults"]').boundingBox();
  if (!source || !target) throw new Error('이동할 카드나 대상 카드가 없습니다.');
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 });
  await page.mouse.up();
  const after = await cards.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-card')),
  );
  expect(after).not.toEqual(before);
  expect(after.indexOf('work')).toBeGreaterThan(after.indexOf('defaults'));
  await page.reload();
  await expect
    .poll(() =>
      cards.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-card'))),
    )
    .toEqual(after);
});

test('PC와 모바일은 같은 계정에서도 카드 크기를 따로 저장한다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('haejwo.desk.layout:')) localStorage.removeItem(key);
    }
  });
  await page.reload();
  await page.getByRole('button', { name: '배치 편집', exact: true }).click();
  const card = page.locator('[data-card="work"]');
  const heightHandle = card.locator('[data-resize-axis="height"]');
  await heightHandle.focus();
  await heightHandle.press('Shift+ArrowDown');
  const desktopHeight = await card.evaluate((element) =>
    (element as HTMLElement).style.getPropertyValue('--desk-card-height'),
  );
  expect(desktopHeight).not.toBe('');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(card).not.toHaveClass(/desk-card-custom-height/);
  await heightHandle.focus();
  await heightHandle.press('ArrowDown');
  const mobileHeight = await card.evaluate((element) =>
    (element as HTMLElement).style.getPropertyValue('--desk-card-height'),
  );
  expect(mobileHeight).not.toBe('');
  expect(mobileHeight).not.toBe(desktopHeight);

  await page.reload();
  await expect(card).toHaveCSS('height', mobileHeight);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(card).toHaveCSS('height', desktopHeight);
});

test('모바일에서 카드 이동을 터치와 방향키로 조작한다', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: authorState,
    baseURL: process.env.E2E_BASE_URL,
    viewport: { width: 390, height: 1600 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('haejwo.desk.layout:')) localStorage.removeItem(key);
      }
    });
    await page.reload();
    await page.getByRole('button', { name: '배치 편집', exact: true }).tap();
    const cards = page.locator('.dashboard-grid > [data-card]');
    const handle = page.getByRole('button', { name: '새 업무 카드 이동' });
    const source = await handle.boundingBox();
    const target = await page.locator('[data-card="checklist"]').boundingBox();
    if (!source || !target) throw new Error('이동할 카드나 대상 카드가 없습니다.');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: source.x + source.width / 2, y: source.y + source.height / 2 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: target.x + target.width / 2, y: target.y + target.height / 2 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    const order = await cards.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-card')),
    );
    expect(order.indexOf('work')).toBeGreaterThan(order.indexOf('checklist'));
    await handle.focus();
    await handle.press('ArrowUp');
    const keyboardOrder = await cards.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-card')),
    );
    expect(keyboardOrder.indexOf('work')).toBeLessThan(keyboardOrder.indexOf('checklist'));
  } finally {
    await context.close();
  }
});
