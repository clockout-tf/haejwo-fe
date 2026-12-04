import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
const recipientState = process.env.E2E_RECIPIENT_STATE;
const assigneeState = process.env.E2E_ASSIGNEE_STATE;
const baseURL = process.env.E2E_BASE_URL;

function required<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`${name} is required for this isolated E2E run.`);
  return value;
}

async function openAccount(
  browser: Browser,
  storageState: NonNullable<BrowserContextOptions['storageState']>,
  mobile = false,
) {
  const context = await browser.newContext({
    storageState,
    baseURL,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  return { context, page: await context.newPage() };
}

test('18개 테마를 하나의 선택창에서 고르고 계정별로 저장한다', async ({ browser }) => {
  test.skip(!authorState || !recipientState, '격리된 작성자·수신자 세션 필요');
  const author = await openAccount(browser, required(authorState, 'E2E_AUTHOR_STATE'));
  try {
    await author.page.goto('/mypage?section=appearance');
    await author.page
      .getByRole('banner')
      .getByRole('button', { name: '테마', exact: true })
      .click();
    const dialog = author.page.getByRole('dialog', { name: '화면 테마' });
    const themes = dialog.locator('.theme-grid input[type="radio"]');
    await expect(themes).toHaveCount(18);
    for (let index = 0; index < 18; index += 1) {
      await themes.nth(index).click();
      await expect(themes.nth(index)).toBeChecked();
    }
    const chosenTheme = dialog.locator('input[value="rofl-pixel"]');
    await chosenTheme.click();
    await expect(chosenTheme).toBeChecked();
    await author.page.getByRole('button', { name: '화면 테마 닫기' }).click();
    await author.page.reload();
    await author.page
      .getByRole('banner')
      .getByRole('button', { name: '테마', exact: true })
      .click();
    await expect(
      author.page.getByRole('dialog', { name: '화면 테마' }).locator('input[value="rofl-pixel"]'),
    ).toBeChecked();
  } finally {
    await author.context.close();
  }

  const recipient = await openAccount(
    browser,
    required(recipientState, 'E2E_RECIPIENT_STATE'),
    true,
  );
  try {
    await recipient.page.goto('/mypage?section=appearance');
    await recipient.page
      .getByRole('banner')
      .getByRole('button', { name: '테마', exact: true })
      .tap();
    const dialog = recipient.page.getByRole('dialog', { name: '화면 테마' });
    await expect(dialog.locator('input[value="rofl-pixel"]')).not.toBeChecked();
    await recipient.page.screenshot({
      path: 'test-results/personalization-mobile-themes.png',
      fullPage: true,
    });
  } finally {
    await recipient.context.close();
  }
});

test('카드 너비 설정은 데스크톱과 터치 화면에서 각각 저장된다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const author = await openAccount(browser, required(authorState, 'E2E_AUTHOR_STATE'));
  let mobileState: NonNullable<BrowserContextOptions['storageState']> | undefined;
  try {
    await author.page.goto('/mypage?section=appearance');
    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    const preferences = author.page.getByRole('dialog', { name: '화면 설정' });
    const checklist = preferences.getByRole('listitem').filter({ hasText: '내 체크리스트' });
    await checklist.getByRole('combobox', { name: '크기', exact: true }).selectOption('wide');
    await preferences.getByRole('button', { name: '화면 설정 닫기' }).click();
    await author.page.goto('/');
    await expect(author.page.locator('[data-card="checklist"]')).toHaveClass(/desk-card-wide/);
    await author.page.screenshot({
      path: 'test-results/personalization-desktop-card.png',
      fullPage: true,
    });
    mobileState = await author.context.storageState();
  } finally {
    await author.context.close();
  }

  const mobile = await openAccount(browser, required(mobileState, 'Saved author state'), true);
  try {
    await mobile.page.goto('/');
    const card = await mobile.page.locator('[data-card="checklist"]').boundingBox();
    const grid = await mobile.page.locator('.dashboard-grid').boundingBox();
    expect(card && grid && card.width).toBeGreaterThanOrEqual((grid?.width || 0) - 1);
    await mobile.page.goto('/mypage?section=appearance');
    await mobile.page.getByRole('button', { name: '설정', exact: true }).tap();
    const preferences = mobile.page.getByRole('dialog', { name: '화면 설정' });
    await expect(
      preferences
        .getByRole('listitem')
        .filter({ hasText: '내 체크리스트' })
        .getByRole('combobox', { name: '크기', exact: true }),
    ).toHaveValue('regular');
    await mobile.page.screenshot({
      path: 'test-results/personalization-touch-card.png',
      fullPage: true,
    });
  } finally {
    await mobile.context.close();
  }
});

test('달력 스티커와 월 그림은 터치 입력 후 새로고침과 계정 변경 뒤에도 분리된다', async ({
  browser,
}) => {
  test.skip(!authorState || !recipientState, '격리된 작성자·수신자 세션 필요');
  const author = await openAccount(browser, required(authorState, 'E2E_AUTHOR_STATE'), true);
  try {
    await author.page.goto('/');
    await author.page.getByRole('button', { name: '달력 열기', exact: true }).tap();
    const calendar = author.page.getByRole('main');
    await calendar.getByRole('button', { name: '스티커', exact: true }).tap();
    const today = calendar.locator('.desk-calendar-day.is-today');
    await today.tap();
    await calendar.getByRole('button', { name: '커피 스티커 붙이기' }).tap();
    await expect(calendar.getByRole('button', { name: '커피 스티커 이동' })).toHaveCount(1);
    await calendar.getByRole('button', { name: '그리기', exact: true }).tap();
    const ink = calendar.locator('.desk-calendar-ink');
    await expect(ink).toHaveCSS('pointer-events', 'auto');
    await ink.evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    const bounds = await ink.boundingBox();
    if (!bounds) throw new Error('터치 달력 그리기 영역을 찾지 못했습니다.');
    await expect
      .poll(() =>
        author.page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 180) || '없음',
          { x: bounds.x + 22, y: bounds.y + 22 },
        ),
      )
      .toContain('desk-calendar-ink');
    const cdp = await author.context.newCDPSession(author.page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: bounds.x + 22, y: bounds.y + 22, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: bounds.x + 70, y: bounds.y + 56, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(ink.locator('polyline')).toHaveCount(1);
    await author.page.reload();
    const persisted = author.page.getByRole('main');
    await expect(persisted.getByRole('button', { name: '커피 스티커 이동' })).toHaveCount(1);
    await expect(persisted.locator('.desk-calendar-ink polyline')).toHaveCount(1);
    await persisted.getByRole('button', { name: '이전 달' }).tap();
    await expect(persisted.locator('.desk-calendar-ink polyline')).toHaveCount(0);
    await persisted.getByRole('button', { name: '다음 달' }).tap();
    await expect(persisted.locator('.desk-calendar-ink polyline')).toHaveCount(1);
    await author.page.screenshot({
      path: 'test-results/personalization-touch-calendar.png',
      fullPage: true,
    });
  } finally {
    await author.context.close();
  }

  const recipient = await openAccount(
    browser,
    required(recipientState, 'E2E_RECIPIENT_STATE'),
    true,
  );
  try {
    await recipient.page.goto('/');
    await recipient.page.getByRole('button', { name: '달력 열기', exact: true }).tap();
    const calendar = recipient.page.getByRole('main');
    await expect(calendar.getByRole('button', { name: '커피 스티커 이동' })).toHaveCount(0);
    await expect(calendar.locator('.desk-calendar-ink polyline')).toHaveCount(0);
  } finally {
    await recipient.context.close();
  }
});

test('선택한 전신 마스코트는 10초 안에 표정이 바뀌고 되돌아오며 설정에서 멈춘다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  test.setTimeout(60_000);
  const author = await openAccount(browser, required(authorState, 'E2E_AUTHOR_STATE'));
  try {
    await author.page.goto('/mypage?section=appearance');
    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    let preferences = author.page.getByRole('dialog', { name: '화면 설정' });
    await preferences.getByLabel('날아다닐 마스코트').selectOption('working');
    await preferences.getByLabel('움직임 일시 정지').check();
    await preferences.getByRole('button', { name: '화면 설정 닫기' }).click();
    const mascot = author.page.locator('.desk-effects-walker');
    await expect(mascot).toHaveAttribute('src', /working\.webp/);
    await expect(mascot).toHaveClass(/is-still/);
    await expect(mascot).toHaveCSS('pointer-events', 'none');
    const pausedPose = await mascot.getAttribute('src');
    await author.page.waitForTimeout(6800);
    await expect(mascot).toHaveAttribute('src', pausedPose || '');

    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    preferences = author.page.getByRole('dialog', { name: '화면 설정' });
    await preferences.getByLabel('움직임 일시 정지').uncheck();
    await preferences.getByRole('button', { name: '화면 설정 닫기' }).click();
    const basePose = await mascot.getAttribute('src');
    await expect
      .poll(() => mascot.getAttribute('src'), { timeout: 8500, intervals: [150, 300, 500] })
      .not.toBe(basePose);
    await expect(mascot).toHaveAttribute('src', basePose || '', { timeout: 2500 });

    await author.page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(mascot).toHaveClass(/is-still/);
    await expect(mascot).toHaveCSS('pointer-events', 'none');
    const reducedPose = await mascot.getAttribute('src');
    await author.page.waitForTimeout(6800);
    await expect(mascot).toHaveAttribute('src', reducedPose || '');
    await author.page.emulateMedia({ reducedMotion: 'no-preference' });
    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    preferences = author.page.getByRole('dialog', { name: '화면 설정' });
    await preferences.getByLabel('화면을 날아다니는 마스코트 표시').uncheck();
    await preferences.getByRole('button', { name: '화면 설정 닫기' }).click();
    await expect(mascot).toHaveCount(0);
    await author.page.screenshot({
      path: 'test-results/personalization-desktop-mascot-off.png',
      fullPage: true,
    });
    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    preferences = author.page.getByRole('dialog', { name: '화면 설정' });
    await preferences.getByLabel('화면을 날아다니는 마스코트 표시').check();
    await preferences.getByRole('button', { name: '화면 설정 닫기' }).click();
    await expect(mascot).toBeVisible();
  } finally {
    await author.context.close();
  }
});

test('알림 효과 미리보기는 실제 알림을 만들지 않고 3개 마스코트를 키워서 보여준다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const author = await openAccount(browser, required(authorState, 'E2E_AUTHOR_STATE'));
  try {
    await author.page.goto('/mypage?section=appearance');
    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    const preferences = author.page.getByRole('dialog', { name: '화면 설정' });
    await preferences.getByRole('button', { name: '알림 효과 미리보기' }).click();
    const flockImages = author.page.locator('.desk-effects-flock img');
    await expect(flockImages).toHaveCount(3);
    const initialSizes = await flockImages.evaluateAll((images) =>
      images.map((image) => image.getBoundingClientRect().width),
    );
    await expect(author.page.getByRole('alertdialog', { name: '업무 리마인드' })).toHaveCount(0);
    await author.page.waitForTimeout(3600);
    const grownSizes = await flockImages.evaluateAll((images) =>
      images.map((image) => image.getBoundingClientRect().width),
    );
    expect(grownSizes.some((size, index) => size > (initialSizes[index] || 0))).toBe(true);
    await author.page.screenshot({
      path: 'test-results/personalization-reminder-preview.png',
      fullPage: true,
    });
  } finally {
    await author.context.close();
  }
});

test('실제 evidence 요청은 미래 marker를 소비하지 않고 due 시각에 자연 비행한다', async ({
  browser,
}) => {
  test.skip(!assigneeState, '격리 증빙 담당자 세션 필요');
  test.setTimeout(60_000);
  const current = await openAccount(browser, required(assigneeState, 'E2E_ASSIGNEE_STATE'));
  try {
    const response = await current.context.request.get('/api/v1/sync');
    expect(response.ok()).toBe(true);
    const sync = (await response.json()) as {
      data?: {
        server_time?: string;
        requests?: Array<{
          id: string;
          kind: string;
          status: string;
          next_notify_at: string | null;
        }>;
      };
    };
    const serverTime = sync.data?.server_time;
    const evidenceRequest = sync.data?.requests?.find(
      (request) => request.kind === 'evidence' && request.status === 'open',
    );
    expect(serverTime, 'the real sync response must include server time').toBeTruthy();
    expect(
      evidenceRequest,
      'the assignee fixture must contain an open evidence request',
    ).toBeTruthy();
    const marker = evidenceRequest?.next_notify_at;
    expect(marker, 'the real evidence request must provide its next reminder marker').toBeTruthy();
    const serverNow = Date.parse(serverTime || '');
    const markerTime = Date.parse(marker || '');
    expect(markerTime).toBeGreaterThan(serverNow);

    await current.page.clock.install({ time: new Date(serverNow) });
    await current.page.goto('/?view=checklist');
    await expect(current.page.getByRole('heading', { name: '확인할 요청' })).toBeVisible();
    const evidenceCard = current.page
      .locator('.checklist-entry')
      .filter({ hasText: '후속 업무 증빙' });
    await expect(evidenceCard.first()).toBeVisible();
    await expect(current.page.getByRole('alertdialog', { name: '업무 리마인드' })).toHaveCount(0);

    // Let the mount-time notification tick finish acquiring its browser lease
    // before the long time jump. A clock jump fires the 1-second interval only
    // once, so a tick blocked on IndexedDB could otherwise miss the due window.
    await current.page.clock.runFor(1500);
    await expect(current.page.getByRole('alertdialog', { name: '업무 리마인드' })).toHaveCount(0);

    await current.page.clock.fastForward(markerTime - serverNow + 1000);
    // Give the due tick's lease transaction and React updates time to settle.
    await current.page.clock.runFor(1500);
    const flockImages = current.page.locator('.desk-effects-flock img');
    await expect
      .poll(() => flockImages.count(), { timeout: 8000, intervals: [100, 250, 500] })
      .toBeGreaterThanOrEqual(1);
    expect(await flockImages.count()).toBeLessThanOrEqual(5);
    await expect(current.page.getByRole('alertdialog', { name: '업무 리마인드' })).toBeVisible();
    await current.page.screenshot({
      path: 'test-results/personalization-real-evidence-due-flock.png',
      fullPage: true,
    });

    await current.page
      .getByRole('alertdialog', { name: '업무 리마인드' })
      .getByRole('button', {
        name: '이번 알림 닫기',
      })
      .click();
    await expect(current.page.getByRole('alertdialog', { name: '업무 리마인드' })).toHaveCount(0);
    await current.page.clock.runFor(5600);
    await expect(flockImages).toHaveCount(0);
  } finally {
    await current.context.close();
  }
});
