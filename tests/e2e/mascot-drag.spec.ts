import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';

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

async function closestBorderPoint(page: import('@playwright/test').Page, x: number, y: number) {
  return page.evaluate(
    ({ x, y }) => {
      const candidates = [...document.querySelectorAll('.panel, .workdesk-hero')];
      const points: Array<{ x: number; y: number; distance: number }> = [];
      for (const element of candidates) {
        const rect = element.getBoundingClientRect();
        if (rect.width < 90 || rect.height < 45 || rect.bottom < 0 || rect.top > innerHeight)
          continue;
        const style = getComputedStyle(element);
        if (
          !Number.parseFloat(style.borderTopWidth) ||
          !Number.parseFloat(style.borderLeftWidth) ||
          style.borderTopStyle === 'none' ||
          style.borderLeftStyle === 'none'
        )
          continue;
        const point = { x: rect.left + 40, y: rect.top + 1 };
        points.push({ ...point, distance: Math.hypot(point.x - x, point.y - y) });
      }
      return points.sort((a, b) => a.distance - b.distance)[0] || null;
    },
    { x, y },
  );
}

async function moveSlowly(
  page: import('@playwright/test').Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / 8));
  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    await page.mouse.move(from.x + (to.x - from.x) * progress, from.y + (to.y - from.y) * progress);
    await page.waitForTimeout(24);
  }
  await page.mouse.up();
}

test('마스코트를 천천히 끌어 화면 요소 경계에 붙이고 빠르게 던진 뒤 키보드로 조작한다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const current = await openAccount(browser);
  try {
    await current.page.goto('/?view=checklist');
    const walker = current.page.getByRole('button', { name: /날아다니는 마스코트/ });
    await expect(walker).toBeVisible();
    await expect(walker).toHaveAttribute('aria-disabled', 'false');
    await expect(walker).toHaveAttribute('src', /mascots\//);

    const start = await walker.boundingBox();
    if (!start) throw new Error('날아다니는 마스코트의 시작 위치가 없습니다.');
    const from = { x: start.x + start.width / 2, y: start.y + 29 };
    const edge = await closestBorderPoint(current.page, from.x, from.y);
    if (!edge) throw new Error('화면에 실제 border가 있는 대상 요소가 보여야 합니다.');
    await moveSlowly(current.page, from, { x: edge.x, y: edge.y });
    await expect(walker).toHaveAttribute('data-movement', 'attached');
    await current.page.screenshot({ path: 'test-results/mascot-attached-to-element.png' });

    const attached = await walker.boundingBox();
    if (!attached) throw new Error('붙은 마스코트 위치를 읽을 수 없습니다.');
    await current.page.mouse.move(attached.x + 29, attached.y + 29);
    await current.page.mouse.down();
    await current.page.mouse.move(25, 25, { steps: 1 });
    await current.page.mouse.up();
    await expect(walker).toHaveAttribute('data-movement', 'throwing');
    await expect
      .poll(async () => walker.getAttribute('data-movement'), { timeout: 5000 })
      .toMatch(/attached|auto/);

    await walker.focus();
    await current.page.keyboard.press('ArrowRight');
    await expect(walker).toHaveAttribute('data-movement', /attached|keyboard/);
    await current.page.keyboard.press('Home');
    await expect(walker).toHaveAttribute('data-movement', 'auto');
    const finalBox = await walker.boundingBox();
    const viewport = current.page.viewportSize();
    if (!finalBox || !viewport) throw new Error('마스코트 또는 viewport 측정에 실패했습니다.');
    expect(finalBox.x).toBeGreaterThanOrEqual(0);
    expect(finalBox.y).toBeGreaterThanOrEqual(0);
    expect(finalBox.x + finalBox.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(finalBox.y + finalBox.height).toBeLessThanOrEqual(viewport.height + 1);
  } finally {
    await current.context.close();
  }
});

test('CDP 터치로 마스코트를 viewport 경계에 붙인다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const current = await openAccount(browser, true);
  try {
    await current.page.goto('/');
    const walker = current.page.getByRole('button', { name: /날아다니는 마스코트/ });
    await expect(walker).toBeVisible();
    const box = await walker.boundingBox();
    if (!box) throw new Error('날아다니는 마스코트의 시작 위치가 없습니다.');
    const viewport = current.page.viewportSize();
    if (!viewport) throw new Error('viewport 크기를 읽을 수 없습니다.');
    const from = { x: box.x + 29, y: box.y + 29 };
    const to = {
      x: Math.max(32, Math.min(viewport.width - 32, from.x)),
      y: viewport.height - 18,
    };
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8));
    const cdp = await current.context.newCDPSession(current.page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: from.x, y: from.y }],
    });
    for (let step = 1; step <= steps; step += 1) {
      const progress = step / steps;
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          {
            x: from.x + (to.x - from.x) * progress,
            y: from.y + (to.y - from.y) * progress,
          },
        ],
      });
      await current.page.waitForTimeout(24);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(walker).toHaveAttribute('data-movement', 'attached');
    await current.page.screenshot({ path: 'test-results/mascot-cdp-touch-attached.png' });
    await cdp.detach();
  } finally {
    await current.context.close();
  }
});
