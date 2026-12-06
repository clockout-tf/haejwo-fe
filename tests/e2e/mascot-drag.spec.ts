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
      const candidates = [...document.querySelectorAll('.panel')];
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

async function touchDrag(
  page: import('@playwright/test').Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  delayMs = 20,
  distancePerStep = 8,
) {
  const context = page.context();
  const cdp = await context.newCDPSession(page);
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / distancePerStep));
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
    if (delayMs) await page.waitForTimeout(delayMs);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

async function touchDragWalker(
  page: import('@playwright/test').Page,
  walker: import('@playwright/test').Locator,
  to: { x: number; y: number },
) {
  const cdp = await page.context().newCDPSession(page);
  await waitForDragReady(walker);
  const box = await walker.boundingBox();
  if (!box) throw new Error('터치 드래그 시작 위치를 읽을 수 없습니다.');
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y }],
  });
  try {
    await expect(walker).toHaveAttribute('data-movement', 'dragging', { timeout: 1500 });
  } catch {
    const hitTest = await page.evaluate(({ x, y }) => {
      const target = document.elementFromPoint(x, y);
      const walkerElement = document.querySelector<HTMLElement>('.desk-effects-walker');
      const rect = walkerElement?.getBoundingClientRect();
      return {
        target: target
          ? {
              tag: target.tagName,
              className: String(target.className),
              role: target.getAttribute('role'),
            }
          : null,
        pointerEvents: walkerElement ? getComputedStyle(walkerElement).pointerEvents : null,
        rect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      };
    }, from);
    throw new Error(
      `모바일 pointerdown이 walker에 도달하지 않았습니다: ${JSON.stringify(hitTest)}`,
    );
  }
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8));
  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress },
      ],
    });
    await page.waitForTimeout(24);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

async function waitForDragReady(walker: import('@playwright/test').Locator) {
  await expect
    .poll(() => walker.evaluate((element) => getComputedStyle(element).pointerEvents), {
      timeout: 15000,
    })
    .toBe('auto');
}

test('마스코트를 천천히 끌어 화면 요소 경계에 붙이고 빠르게 던진 뒤 키보드로 조작한다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const current = await openAccount(browser);
  try {
    await current.page.goto('/?view=checklist');
    await expect(current.page.getByRole('heading', { name: '내 체크리스트' })).toBeVisible();
    await expect(current.page.getByRole('heading', { name: '확인할 요청' })).toBeVisible();
    const walker = current.page.getByRole('button', { name: /날아다니는 마스코트/ });
    await expect(walker).toBeVisible();
    await expect(walker).toHaveAttribute('aria-disabled', 'false');
    await expect(walker).toHaveAttribute('src', /mascots\//);

    await waitForDragReady(walker);
    const start = await walker.boundingBox();
    if (!start) throw new Error('날아다니는 마스코트의 시작 위치가 없습니다.');
    const from = { x: start.x + start.width / 2, y: start.y + 29 };
    const edge = await closestBorderPoint(current.page, from.x, from.y);
    if (!edge) throw new Error('화면에 실제 border가 있는 대상 요소가 보여야 합니다.');
    await moveSlowly(current.page, from, { x: edge.x, y: edge.y });
    await expect(walker).toHaveAttribute('data-movement', 'attached');
    await current.page.screenshot({ path: 'test-results/mascot-attached-to-element.png' });

    await waitForDragReady(walker);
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
    await waitForDragReady(walker);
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

test('모바일 자동 비행은 안전 위치로 반복 점프하지 않는다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const current = await openAccount(browser, true);
  try {
    await current.page.goto('/');
    const walker = current.page.getByRole('button', { name: /날아다니는 마스코트/ });
    await expect(walker).toBeVisible();
    const movement = await current.page.evaluate(
      () =>
        new Promise<{
          maxStep: number;
          largeSteps: number;
          jumps: Array<{
            from: { x: number; y: number; at: number };
            to: { x: number; y: number; at: number };
            scaled: number;
            movement: string | null;
          }>;
        }>((resolve) => {
          const element = document.querySelector<HTMLElement>('.desk-effects-walker');
          if (!element) throw new Error('날아다니는 마스코트가 없습니다.');
          let previous: { x: number; y: number; at: number } | null = null;
          let maxStep = 0;
          let largeSteps = 0;
          const jumps: Array<{
            from: { x: number; y: number; at: number };
            to: { x: number; y: number; at: number };
            scaled: number;
            movement: string | null;
          }> = [];
          const startedAt = performance.now();
          const sample = () => {
            const rect = element.getBoundingClientRect();
            const current = {
              x: rect.x + rect.width / 2,
              y: rect.y + rect.height / 2,
              at: performance.now(),
            };
            if (previous) {
              const elapsed = Math.max(1, current.at - previous.at);
              const distance = Math.hypot(current.x - previous.x, current.y - previous.y);
              const scaledDistance = distance * (100 / elapsed);
              maxStep = Math.max(maxStep, scaledDistance);
              if (scaledDistance > 110) {
                largeSteps += 1;
                jumps.push({
                  from: previous,
                  to: current,
                  scaled: scaledDistance,
                  movement: element.dataset.movement || null,
                });
              }
            }
            previous = current;
            if (performance.now() - startedAt >= 8000) {
              resolve({ maxStep, largeSteps, jumps });
              return;
            }
            window.setTimeout(sample, 100);
          };
          sample();
        }),
    );
    expect(movement.largeSteps, JSON.stringify(movement)).toBe(0);
    expect(movement.maxStep, JSON.stringify(movement)).toBeLessThanOrEqual(110);
  } finally {
    await current.context.close();
  }
});

test('마스코트 표시를 다시 켜도 조작 영역 통과와 터치 드래그가 복구된다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const current = await openAccount(browser, true);
  try {
    await current.page.goto('/mypage?section=appearance');
    await expect(current.page.getByRole('heading', { name: '마이페이지' })).toBeVisible();
    const settings = current.page.getByRole('button', { name: '설정', exact: true });
    await settings.click();
    const preferences = current.page.getByRole('dialog', { name: '화면 설정' });
    const enabled = preferences.getByLabel('화면을 날아다니는 마스코트 표시');
    await enabled.uncheck();
    const walker = current.page.getByRole('button', { name: /날아다니는 마스코트/ });
    await expect(walker).toHaveCount(0);
    await enabled.check();
    await expect(walker).toBeVisible();
    await preferences.getByLabel('움직임 일시 정지').check();
    await preferences.getByRole('button', { name: '화면 설정 닫기' }).click();

    const menu = current.page.getByRole('button', { name: '메뉴' });
    const menuBox = await menu.boundingBox();
    if (!menuBox) throw new Error('모바일 메뉴 위치를 읽을 수 없습니다.');
    await walker.evaluate((element, box) => {
      element.style.position = 'fixed';
      element.style.left = `${box.x}px`;
      element.style.top = `${box.y}px`;
      element.style.right = 'auto';
      element.style.bottom = 'auto';
      element.style.transform = 'none';
    }, menuBox);
    await expect
      .poll(() => walker.evaluate((element) => getComputedStyle(element).pointerEvents))
      .toBe('none');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await menu.click();

    await settings.click();
    const resumedPreferences = current.page.getByRole('dialog', { name: '화면 설정' });
    await resumedPreferences.getByLabel('움직임 일시 정지').uncheck();
    await resumedPreferences.getByRole('button', { name: '화면 설정 닫기' }).click();
    await walker.evaluate((element) => {
      element.style.position = '';
      element.style.left = '';
      element.style.top = '';
      element.style.right = '';
      element.style.bottom = '';
      element.style.transform = '';
    });
    await expect
      .poll(() => walker.evaluate((element) => getComputedStyle(element).pointerEvents))
      .toBe('auto');

    const viewport = current.page.viewportSize();
    if (!viewport) throw new Error('드래그 viewport를 읽을 수 없습니다.');
    await touchDragWalker(current.page, walker, {
      x: viewport.width - 32,
      y: viewport.height - 24,
    });
    await expect(walker).toHaveAttribute('data-movement', 'attached');
  } finally {
    await current.context.close();
  }
});

test('모바일에서 마스코트 부착 후에도 체크리스트 제목·메뉴·테마를 조작한다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const current = await openAccount(browser, true);
  try {
    await current.page.goto('/?view=checklist');
    await expect(current.page.getByRole('heading', { name: '내 체크리스트' })).toBeVisible();
    const checklistTitle = current.page.getByRole('heading', { name: '확인할 요청' });
    await expect(checklistTitle).toBeVisible();
    const panel = current.page.locator('.panel').filter({ has: checklistTitle });
    const panelBox = await panel.boundingBox();
    const walker = current.page.getByRole('button', { name: /날아다니는 마스코트/ });
    if (!panelBox) throw new Error('모바일 체크리스트 카드 위치를 읽지 못했습니다.');

    await waitForDragReady(walker);
    const walkerBox = await walker.boundingBox();
    if (!walkerBox) throw new Error('마스코트 위치를 읽지 못했습니다.');
    await touchDrag(
      current.page,
      { x: walkerBox.x + 29, y: walkerBox.y + 29 },
      { x: panelBox.x + 92, y: panelBox.y + 1 },
    );
    await expect(walker).toHaveAttribute('data-movement', 'attached');
    const attached = await walker.boundingBox();
    const titleBox = await checklistTitle.boundingBox();
    if (!attached || !titleBox)
      throw new Error('부착 위치 또는 체크리스트 제목을 읽지 못했습니다.');
    expect(
      attached.x < titleBox.x + titleBox.width &&
        attached.x + attached.width > titleBox.x &&
        attached.y < titleBox.y + titleBox.height &&
        attached.y + attached.height > titleBox.y,
    ).toBe(false);

    await waitForDragReady(walker);
    await walker.evaluate((element) => {
      const state = window as Window & { mascotThrowObserved?: boolean };
      state.mascotThrowObserved = element.getAttribute('data-movement') === 'throwing';
      const observer = new MutationObserver(() => {
        if (element.getAttribute('data-movement') !== 'throwing') return;
        state.mascotThrowObserved = true;
        observer.disconnect();
      });
      observer.observe(element, { attributes: true, attributeFilter: ['data-movement'] });
    });
    await touchDrag(
      current.page,
      { x: attached.x + 29, y: attached.y + 29 },
      { x: Math.min(350, attached.x + 140), y: Math.min(790, attached.y + 80) },
      10,
      48,
    );
    await expect
      .poll(() =>
        current.page.evaluate(
          () => (window as Window & { mascotThrowObserved?: boolean }).mascotThrowObserved,
        ),
      )
      .toBe(true);
    await expect
      .poll(async () => walker.getAttribute('data-movement'), { timeout: 5000 })
      .toMatch(/attached|auto/);

    const menu = current.page.getByRole('button', { name: '메뉴' });
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await current.page.getByRole('link', { name: '업무 데스크' }).click();
    await expect(current.page.getByRole('heading', { name: '업무 데스크' })).toBeVisible();

    const themeTrigger = current.page.locator(
      '.app-header .header-actions .personalization-trigger',
    );
    await themeTrigger.click();
    const dialog = current.page.getByRole('dialog', { name: '화면 테마' });
    await expect(dialog).toBeVisible();
    const originalTheme = await dialog.locator('input[type="radio"]:checked').getAttribute('value');
    await dialog.locator('input[value="rofl-pixel"]').check();
    await expect(dialog.locator('input[value="rofl-pixel"]')).toBeChecked();
    await expect(current.page.locator('html')).toHaveAttribute('data-theme', 'rofl-pixel');
    if (originalTheme) await dialog.locator(`input[value="${originalTheme}"]`).check();
    await expect(dialog.locator('input[type="radio"]:checked')).toHaveAttribute(
      'value',
      originalTheme || 'smooooth',
    );
    await dialog.getByRole('button', { name: '화면 테마 닫기' }).click();
  } finally {
    await current.context.close();
  }
});
