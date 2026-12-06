import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('달력 펜은 임의의 HEX 색과 굵기를 적용하고 지우개만 제공한다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  await page.getByRole('button', { name: '달력 열기', exact: true }).click();
  await expect(page.locator('.calendar-stationery-art')).toHaveAttribute(
    'src',
    /mascots\/schedule\.webp/,
  );
  const calendar = page.getByRole('main');
  await expect(calendar.getByRole('heading', { name: '내 일정 달력', exact: true })).toBeVisible();
  await calendar.getByRole('button', { name: '그리기' }).click();

  await calendar.getByLabel('HEX 색상').fill('#1a2b3c');
  await expect(calendar.getByLabel('펜 색상')).toHaveValue('#1a2b3c');
  await calendar.getByLabel('펜 굵기').fill('12');
  const drawing = calendar.locator('.desk-calendar-ink');
  await drawing.scrollIntoViewIfNeeded();
  const bounds = await drawing.boundingBox();
  if (!bounds) throw new Error('달력 그리기 영역이 없습니다.');
  await page.mouse.move(bounds.x + 100, bounds.y + 140);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 160, bounds.y + 170);
  await page.mouse.up();
  const stroke = drawing.locator('polyline');
  await expect(stroke).toHaveCount(1);
  await expect(stroke).toHaveAttribute('stroke', '#1a2b3c');
  await expect(stroke).toHaveAttribute('stroke-width', '12');

  await page.reload();
  await calendar.getByRole('button', { name: '그리기' }).click();
  await expect(stroke).toHaveAttribute('stroke', '#1a2b3c');
  await expect(stroke).toHaveAttribute('stroke-width', '12');
  await expect(calendar.getByRole('button', { name: '실행 취소' })).toHaveCount(0);
  await expect(calendar.getByRole('button', { name: '지우개' })).toBeVisible();
});

test('스티커를 날짜 칸 사이에 옮기고 새로고침 후에도 위치를 유지한다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  await page.getByRole('button', { name: '달력 열기', exact: true }).click();
  const calendar = page.getByRole('main');
  await calendar.getByRole('button', { name: '스티커', exact: true }).click();
  await calendar.getByRole('button', { name: '커피 스티커 붙이기' }).click();
  const sticker = calendar.getByRole('button', { name: '커피 스티커 이동' });
  await calendar.locator('.desk-calendar').scrollIntoViewIfNeeded();
  const from = await sticker.boundingBox();
  const firstDay = await calendar.locator('.desk-calendar-day').nth(14).boundingBox();
  const secondDay = await calendar.locator('.desk-calendar-day').nth(15).boundingBox();
  if (!from || !firstDay || !secondDay) throw new Error('스티커 또는 날짜 칸 위치가 없습니다.');
  const position = {
    x: (firstDay.x + firstDay.width + secondDay.x) / 2,
    y: firstDay.y + firstDay.height / 2,
  };
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(position.x, position.y, { steps: 8 });
  await page.mouse.up();
  const moved = await sticker.boundingBox();
  if (!moved) throw new Error('이동한 스티커가 없습니다.');
  expect(Math.abs(moved.x + moved.width / 2 - position.x)).toBeLessThan(8);
  expect(Math.abs(moved.y + moved.height / 2 - position.y)).toBeLessThan(8);

  await page.reload();
  await expect(sticker).toBeVisible();
  const restored = await sticker.boundingBox();
  const restoredFirst = await calendar.locator('.desk-calendar-day').nth(14).boundingBox();
  const restoredSecond = await calendar.locator('.desk-calendar-day').nth(15).boundingBox();
  if (!restored || !restoredFirst || !restoredSecond)
    throw new Error('저장한 위치를 찾지 못했습니다.');
  expect(
    Math.abs(
      restored.x +
        restored.width / 2 -
        (restoredFirst.x + restoredFirst.width + restoredSecond.x) / 2,
    ),
  ).toBeLessThan(8);
  expect(
    Math.abs(restored.y + restored.height / 2 - (restoredFirst.y + restoredFirst.height / 2)),
  ).toBeLessThan(8);
  await calendar.getByRole('button', { name: '스티커', exact: true }).click();
  await sticker.click();
  await calendar.getByRole('button', { name: '선택한 스티커 삭제' }).click();
  await expect(sticker).toHaveCount(0);
});

test('기존 날짜 스티커를 같은 달의 이동 가능한 스티커로 보존한다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  const user = await page.request.get('/api/v1/me');
  expect(user.ok()).toBe(true);
  const userId = (await user.json()).data.id as string;
  await page.getByRole('button', { name: '달력 열기', exact: true }).click();
  const day = await page.locator('.desk-calendar-day.is-today').getAttribute('data-calendar-date');
  if (!day) throw new Error('오늘 날짜를 찾지 못했습니다.');
  await page.evaluate(
    ({ userId, day }) => {
      localStorage.setItem(
        `haejwo.calendar.decorations:${userId}`,
        JSON.stringify({ days: { [day]: ['coffee'] }, months: {} }),
      );
    },
    { userId, day },
  );
  await page.reload();
  const sticker = page.getByRole('button', { name: '커피 스티커 이동' });
  await expect(sticker).toBeVisible();
  const saved = await page.evaluate((userId) => {
    const value = localStorage.getItem(`haejwo.calendar.decorations:${userId}`);
    return value ? JSON.parse(value) : null;
  }, userId);
  expect(saved.days[day]).toBeUndefined();
  expect(saved.stickers[day.slice(0, 7)]).toHaveLength(1);
});

test('모바일에서 스티커를 터치로 옮기고 키보드로 크기를 바꾼다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const context = await browser.newContext({
    storageState: authorState,
    baseURL: process.env.E2E_BASE_URL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: '달력 열기', exact: true }).tap();
    const calendar = page.getByRole('main');
    await calendar.getByRole('button', { name: '스티커', exact: true }).tap();
    await calendar.getByRole('button', { name: '커피 스티커 붙이기' }).tap();
    const sticker = calendar.getByRole('button', { name: '커피 스티커 이동' });
    await calendar.locator('.desk-calendar').scrollIntoViewIfNeeded();
    const before = await sticker.boundingBox();
    if (!before) throw new Error('스티커 위치가 없습니다.');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: before.x + before.width / 2, y: before.y + before.height / 2 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: before.x + before.width / 2 + 40, y: before.y + before.height / 2 + 30 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    const moved = await sticker.boundingBox();
    if (!moved) throw new Error('이동한 스티커가 없습니다.');
    expect(moved.x - before.x).toBeGreaterThan(25);
    expect(moved.y - before.y).toBeGreaterThan(20);
    const resize = calendar.getByRole('button', { name: '커피 스티커 크기 조절' });
    await resize.focus();
    await page.keyboard.press('ArrowUp');
    await expect
      .poll(async () => (await sticker.boundingBox())?.width || 0)
      .toBeGreaterThan(before.width);
  } finally {
    await context.close();
  }
});

test('지우개와 꾸미기 초기화는 실제 일정을 변경하지 않는다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const beforeResponse = await page.request.get('/api/v1/schedules?limit=100');
  expect(beforeResponse.ok()).toBe(true);
  const beforeSchedules = (await beforeResponse.json()).data;
  await page.goto('/');
  await page.getByRole('button', { name: '달력 열기', exact: true }).click();
  const calendar = page.getByRole('main');
  await calendar.getByRole('button', { name: '그리기' }).click();
  const drawing = calendar.locator('.desk-calendar-ink');
  await drawing.scrollIntoViewIfNeeded();
  const bounds = await drawing.boundingBox();
  if (!bounds) throw new Error('달력 그리기 영역이 없습니다.');
  for (const offset of [140, 210]) {
    await page.mouse.move(bounds.x + 100, bounds.y + offset);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 160, bounds.y + offset);
    await page.mouse.up();
  }
  const strokes = drawing.locator('polyline:not([data-eraser-hit])');
  await expect(strokes).toHaveCount(2);
  const eraser = calendar.getByRole('button', { name: '지우개', exact: true });
  await expect(eraser).toBeVisible({ timeout: 3000 });
  await eraser.click();
  await drawing.scrollIntoViewIfNeeded();
  const eraseBounds = await drawing.boundingBox();
  if (!eraseBounds) throw new Error('달력 지우개 영역이 없습니다.');
  await page.mouse.click(eraseBounds.x + 130, eraseBounds.y + 140);
  await expect(strokes).toHaveCount(1);
  await calendar.getByRole('button', { name: '스티커', exact: true }).click();
  await calendar.getByRole('button', { name: '커피 스티커 붙이기' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await calendar.getByRole('button', { name: '꾸미기 초기화' }).click();
  await expect(strokes).toHaveCount(0);
  await expect(calendar.getByRole('button', { name: '커피 스티커 이동' })).toHaveCount(0);
  const afterResponse = await page.request.get('/api/v1/schedules?limit=100');
  expect(afterResponse.ok()).toBe(true);
  expect((await afterResponse.json()).data).toEqual(beforeSchedules);
});

test('저장소를 사용할 수 없으면 꾸미기가 저장되지 않았음을 알린다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  await page.getByRole('button', { name: '달력 열기', exact: true }).click();
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('haejwo.calendar.decorations:')) throw new DOMException('저장 공간 부족');
      write.call(this, key, value);
    };
  });
  await page.getByRole('button', { name: '스티커', exact: true }).click();
  await page.getByRole('button', { name: '커피 스티커 붙이기' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('저장하지 못했습니다', {
    timeout: 3000,
  });
});
