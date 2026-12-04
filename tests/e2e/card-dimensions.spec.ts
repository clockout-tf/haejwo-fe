import {
  type Browser,
  type BrowserContextOptions,
  expect,
  type Page,
  test,
} from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
const baseURL = process.env.E2E_BASE_URL;

async function openAccount(browser: Browser, mobile = false) {
  const context = await browser.newContext({
    storageState: authorState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  return { context, page: await context.newPage() };
}

async function startWithDefaultCardLayout(page: Page) {
  await page.goto('/');
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('haejwo.desk.layout:')) localStorage.removeItem(key);
    }
  });
  await page.reload();
  await page.getByRole('button', { name: '배치 편집', exact: true }).click();
}

test('카드 모서리를 드래그하고 키보드로 크기 조절·초기화할 수 있다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const author = await openAccount(browser);
  try {
    await startWithDefaultCardLayout(author.page);
    const card = author.page.locator('[data-card="work"]');
    const handle = author.page.locator('[data-resize-handle="work"]');
    await handle.scrollIntoViewIfNeeded();
    const initial = await card.boundingBox();
    const grip = await handle.boundingBox();
    expect(initial).not.toBeNull();
    expect(grip).not.toBeNull();

    const pointerX = (grip?.x || 0) + (grip?.width || 0) / 2;
    const pointerY = (grip?.y || 0) + (grip?.height || 0) / 2;
    const anchoredRight = await handle.evaluate((element) =>
      element.classList.contains('desk-card-resize-handle-left'),
    );
    const deltaX = anchoredRight ? -60 : 60;
    await author.page.mouse.move(pointerX, pointerY);
    await author.page.mouse.down();
    await author.page.mouse.move(pointerX + deltaX, pointerY + 40, { steps: 6 });
    const preview = await card.boundingBox();
    expect(preview).not.toBeNull();
    if (anchoredRight) {
      expect(
        Math.abs(
          (preview?.x || 0) + (preview?.width || 0) - ((initial?.x || 0) + (initial?.width || 0)),
        ),
      ).toBeLessThan(3);
    } else {
      expect(Math.abs((preview?.x || 0) - (initial?.x || 0))).toBeLessThan(3);
    }
    expect(Math.abs((preview?.y || 0) - (initial?.y || 0))).toBeLessThan(3);
    expect(preview?.width || 0).toBeGreaterThan((initial?.width || 0) + 45);
    const previewGrip = await handle.boundingBox();
    expect(
      Math.abs((previewGrip?.x || 0) + (previewGrip?.width || 0) / 2 - pointerX - deltaX),
    ).toBeLessThan(8);
    await author.page.mouse.up();
    await expect(card).toHaveClass(/desk-card-custom-width/);
    await expect(card).toHaveClass(/desk-card-custom-height/);

    const stored = await author.page.evaluate(
      () =>
        Object.entries(localStorage).find(([key]) => key.startsWith('haejwo.desk.layout:'))?.[1],
    );
    expect(stored).toContain('"width"');

    await handle.focus();
    await handle.press(anchoredRight ? 'ArrowLeft' : 'ArrowRight');
    const afterKeyboard = await card.boundingBox();
    expect(afterKeyboard?.width || 0).toBeGreaterThan(preview?.width || 0);
    await handle.press('r');
    await expect(card).not.toHaveClass(/desk-card-custom-width/);
    await expect(card).not.toHaveClass(/desk-card-custom-height/);

    await author.page.mouse.move(pointerX, pointerY);
    await author.page.mouse.down();
    await author.page.mouse.move(pointerX + deltaX - 10, pointerY + 40, { steps: 4 });
    await handle.evaluate((element) => {
      element.dispatchEvent(
        new PointerEvent('pointercancel', { bubbles: true, pointerId: 1, pointerType: 'mouse' }),
      );
    });
    await author.page.mouse.up();
    await expect(card).not.toHaveClass(/desk-card-custom-width/);
    await expect(card).not.toHaveClass(/desk-card-custom-height/);
  } finally {
    await author.context.close();
  }
});

test('터치 드래그는 카드 너비와 높이를 바꾸고 화면 밖 가로 넘침을 만들지 않는다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const mobile = await openAccount(browser, true);
  try {
    await startWithDefaultCardLayout(mobile.page);
    const card = mobile.page.locator('[data-card="work"]');
    const handle = mobile.page.locator('[data-resize-handle="work"]');
    await handle.scrollIntoViewIfNeeded();
    const initial = await card.boundingBox();
    const grip = await handle.boundingBox();
    expect(initial).not.toBeNull();
    expect(grip).not.toBeNull();

    const cdp = await mobile.context.newCDPSession(mobile.page);
    const x = (grip?.x || 0) + (grip?.width || 0) / 2;
    const y = (grip?.y || 0) + (grip?.height || 0) / 2;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x - 36, y: y + 28, id: 1 }],
    });
    const preview = await card.boundingBox();
    expect(preview?.width || 0).toBeLessThan((initial?.width || 0) - 20);
    expect(preview?.height || 0).toBeGreaterThan((initial?.height || 0) + 20);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(card).toHaveClass(/desk-card-custom-width/);
    await expect(card).toHaveClass(/desk-card-custom-height/);
    await expect
      .poll(() => mobile.page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390);
    await cdp.detach();
  } finally {
    await mobile.context.close();
  }
});

test('오른쪽 열 카드의 왼쪽 아래 손잡이는 첫 드래그부터 포인터와 행 위치를 유지한다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const author = await openAccount(browser);
  try {
    await startWithDefaultCardLayout(author.page);
    const grid = author.page.locator('.dashboard-grid');
    const gridBox = await grid.boundingBox();
    const cardId = await author.page
      .locator('.dashboard-grid > .desk-card')
      .evaluateAll((cards) => {
        const gridRect = cards[0]?.parentElement?.getBoundingClientRect();
        if (!gridRect) return null;
        return cards
          .find((card) => {
            const rect = card.getBoundingClientRect();
            return rect.left + rect.width / 2 > gridRect.left + gridRect.width / 2;
          })
          ?.getAttribute('data-card');
      });
    expect(cardId).not.toBeNull();
    const card = author.page.locator(`[data-card="${cardId}"]`);
    const handle = author.page.locator(`[data-resize-handle="${cardId}"]`);
    await handle.scrollIntoViewIfNeeded();
    await expect(handle).toHaveClass(/desk-card-resize-handle-left/);
    const before = await card.boundingBox();
    const grip = await handle.boundingBox();
    expect(gridBox).not.toBeNull();
    expect(before).not.toBeNull();
    expect(grip).not.toBeNull();
    const x = (grip?.x || 0) + (grip?.width || 0) / 2;
    const y = (grip?.y || 0) + (grip?.height || 0) / 2;
    await author.page.mouse.move(x, y);
    await author.page.mouse.down();
    await author.page.mouse.move(x - 50, y + 24, { steps: 5 });
    const preview = await card.boundingBox();
    const previewHandle = await handle.boundingBox();
    expect(Math.abs((preview?.y || 0) - (before?.y || 0))).toBeLessThan(3);
    expect(
      Math.abs(
        (preview?.x || 0) + (preview?.width || 0) - ((before?.x || 0) + (before?.width || 0)),
      ),
    ).toBeLessThan(3);
    expect(
      Math.abs((previewHandle?.x || 0) + (previewHandle?.width || 0) / 2 - (x - 50)),
    ).toBeLessThan(8);
    await author.page.mouse.up();
    await expect(card).toHaveClass(/desk-card-custom-width-end/);
    const committed = await card.boundingBox();
    const committedHandle = await handle.boundingBox();
    expect(committed).not.toBeNull();
    expect(committedHandle).not.toBeNull();
    expect(
      Math.abs((committedHandle?.x || 0) + (committedHandle?.width || 0) / 2 - (x - 50)),
    ).toBeLessThan(8);

    await author.page.reload();
    await author.page.getByRole('button', { name: '배치 편집', exact: true }).click();
    const persistedCard = author.page.locator(`[data-card="${cardId}"]`);
    const persistedHandle = author.page.locator(`[data-resize-handle="${cardId}"]`);
    await expect(persistedCard).toHaveClass(/desk-card-custom-width-end/);
    await expect(persistedHandle).toHaveClass(/desk-card-resize-handle-left/);
    const afterReload = await persistedCard.boundingBox();
    const afterReloadHandle = await persistedHandle.boundingBox();
    expect(afterReload).not.toBeNull();
    expect(afterReloadHandle).not.toBeNull();
    expect(Math.abs((afterReload?.width || 0) - (committed?.width || 0))).toBeLessThan(1);
    expect(
      Math.abs((afterReloadHandle?.x || 0) + (afterReloadHandle?.width || 0) / 2 - (x - 50)),
    ).toBeLessThan(8);
  } finally {
    await author.context.close();
  }
});
