import { readFileSync } from 'node:fs';
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  expect,
  type Page,
  test,
} from '@playwright/test';
import { assertDistinctActors, assertVirtualActor, type TestActorRole } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

// 개인화는 브라우저 저장소(localStorage)에 계정별로 저장된다. 서버 상태는 바꾸지 않는다.
// 각 테스트는 새 브라우저 컨텍스트를 쓰고 저장 상태를 파일로 되돌려 쓰지 않으므로 정리할 것이 없다.

const authorState = process.env.E2E_AUTHOR_STATE;
const reviewerState = process.env.E2E_REVIEWER_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const baseURL = process.env.E2E_BASE_URL;

// 상세 기능 명세의 화면 개인화 목록. 제품 코드와 따로 적어 두어 목록이 줄거나 바뀌면 실패한다.
const themeIds = [
  'smooooth',
  'rofl-smooooth',
  'pixel',
  'rofl-sci-fi',
  'minimal',
  'rofl-ukiyo-e',
  'rofl-platformer',
  'terminal',
  'rofl-sketch',
  '3d',
];
const deskMascots = [
  { id: 'coffee', image: 'coffee.webp' },
  { id: 'rest', image: 'rest.webp' },
  { id: 'hooray', image: 'hooray.webp' },
  { id: 'kickoff', image: 'kickoff.webp' },
  { id: 'personal', image: 'personal.webp' },
  { id: 'schedule', image: 'schedule.webp' },
  { id: 'working', image: 'working.webp' },
  { id: 'overdue', image: 'overdue.webp' },
];
const appearancePath = '/mypage?section=appearance';
const mobileViewport = { width: 390, height: 844 };
const desktopViewport = { width: 1280, height: 900 };

test.skip(
  !authorState || !reviewerState || !runId || !baseURL,
  '격리된 작성자·검토자 세션이 필요합니다.',
);

async function openContext(
  browser: Browser,
  base: string,
  storageState: string,
  options: BrowserContextOptions = {},
) {
  return browser.newContext({ baseURL: base, storageState, ...options });
}

// 미완료 요청 리마인드는 언제든 뜰 수 있다. 개인화와 무관하므로 이번 알림만 닫는다.
async function dismissReminders(page: Page) {
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: '업무 리마인드' }),
    async (dialog) => {
      await dialog.getByRole('button', { name: '이번 알림 닫기' }).click();
    },
  );
}

async function currentActorId(page: Page, role: TestActorRole) {
  const me = await page.request.get('/api/v1/me', { maxRedirects: 0 });
  expect(me.status(), `${role} 세션 확인`).toBe(200);
  return assertVirtualActor(role, (await me.json()).data);
}

async function openAppearance(page: Page) {
  await page.goto(appearancePath);
  await expect(page.getByRole('heading', { name: '화면과 마스코트' })).toBeVisible();
}

function themeDialog(page: Page) {
  return page.getByRole('dialog', { name: '화면 테마' });
}

async function chooseTheme(page: Page, id: string) {
  await page.getByRole('button', { name: '테마', exact: true }).click();
  const dialog = themeDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.locator(`input[type="radio"][value="${id}"]`).check();
  await dialog.getByRole('button', { name: '화면 테마 닫기' }).click();
  await expect(dialog).toBeHidden();
}

async function expectTheme(page: Page, id: string) {
  await expect(page.locator('html')).toHaveAttribute('data-theme', id);
  await expect(page.locator(`link[data-theme-fonts="${id}"]`)).toHaveCount(1);
}

function settingsDialog(page: Page) {
  return page.getByRole('dialog', { name: '화면 설정' });
}

// 마스코트와 카드 배치는 화면과 마스코트의 `설정` 버튼으로 여는 창 안에 있다.
async function openScreenSettings(page: Page) {
  await page.getByRole('button', { name: '설정', exact: true }).click();
  const dialog = settingsDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 이미 고른 값을 다시 고르면 변경 이벤트가 없어 저장되지 않는다. 기본값은 마지막에 고른다.
function defaultLast<T>(items: T[]) {
  return [...items.slice(1), items[0]];
}

function walker(page: Page) {
  return page.getByRole('button', { name: /^날아다니는 마스코트/ });
}

function mascotSource(id: string) {
  const mascot = deskMascots.find((item) => item.id === id);
  if (!mascot) throw new Error(`알 수 없는 마스코트: ${id}`);
  return `/desk-assets/mascots/${mascot.image}`;
}

async function savedPreferences(page: Page, userId: string) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || 'null'),
    `haejwo.personalization:${userId}`,
  );
}

async function layoutOrder(page: Page) {
  return page
    .locator('[data-layout-card]')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-layout-card')));
}

test('테마 10종은 각각 선택되고 새로고침 후에도 유지된다', async ({ browser }) => {
  test.setTimeout(180_000);
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '');
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    await openAppearance(page);
    await page.getByRole('button', { name: '테마', exact: true }).click();
    expect(
      await themeDialog(page)
        .locator('input[type="radio"]')
        .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value)),
      '테마 10종 목록',
    ).toEqual(themeIds);
    await themeDialog(page).getByRole('button', { name: '화면 테마 닫기' }).click();
    for (const id of defaultLast(themeIds)) {
      const fonts = await page.request.get(`/theme-fonts/${id}.css`);
      expect(fonts.status(), `${id} 테마 글꼴 파일`).toBe(200);

      await chooseTheme(page, id);
      await expectTheme(page, id);
      expect((await savedPreferences(page, authorId))?.theme).toBe(id);

      await page.reload();
      await expect(page.getByRole('heading', { name: '화면과 마스코트' })).toBeVisible();
      await expectTheme(page, id);
      await page.getByRole('button', { name: '테마', exact: true }).click();
      await expect(themeDialog(page).locator(`input[type="radio"][value="${id}"]`)).toBeChecked();
      await expect(themeDialog(page).locator('input[type="radio"]:checked')).toHaveCount(1);
      await themeDialog(page).getByRole('button', { name: '화면 테마 닫기' }).click();
    }
  } finally {
    await context.close();
  }
});

test('마스코트 8종은 선택·새로고침 복원·끄기가 유지된다', async ({ browser }) => {
  test.setTimeout(120_000);
  const base = await verifyIsolatedServer(baseURL || '', runId);
  // 동작 줄이기를 켜면 표정 변화(6.5초마다)가 멈춰 선택한 마스코트 그림을 정확히 비교할 수 있다.
  const context = await openContext(browser, base, authorState || '', {
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    await openAppearance(page);
    let settings = await openScreenSettings(page);
    const select = () => settings.getByLabel('날아다닐 마스코트');
    expect(
      await select()
        .locator('option')
        .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value)),
      '마스코트 8종 목록',
    ).toEqual(deskMascots.map(({ id }) => id));
    const enabled = () => settings.getByLabel('화면을 날아다니는 마스코트 표시');
    await expect(enabled()).toBeChecked();

    const order = defaultLast(deskMascots);
    for (const { id } of order) {
      await select().selectOption(id);
      await expect(walker(page)).toHaveAttribute('src', mascotSource(id));
      expect((await savedPreferences(page, authorId))?.mascot).toBe(id);

      await page.reload();
      await expect(walker(page)).toHaveAttribute('src', mascotSource(id));
      settings = await openScreenSettings(page);
      await expect(select()).toHaveValue(id);
    }
    const lastMascot = order[order.length - 1].id;

    // 동작을 줄여도 정지된 마스코트의 소개를 열 수 있다.
    await expect(walker(page)).toHaveClass(/is-still/);
    await expect(walker(page)).toHaveAttribute('aria-disabled', 'false');
    await expect(walker(page)).toHaveAttribute('tabindex', '0');

    await enabled().uncheck();
    await expect(walker(page)).toHaveCount(0);
    await page.reload();
    settings = await openScreenSettings(page);
    await expect(enabled()).not.toBeChecked();
    await expect(walker(page)).toHaveCount(0);
    expect((await savedPreferences(page, authorId))?.companionEnabled).toBe(false);

    await enabled().check();
    await expect(walker(page)).toHaveCount(1);
    await page.reload();
    settings = await openScreenSettings(page);
    await expect(enabled()).toBeChecked();
    await expect(walker(page)).toHaveAttribute('src', mascotSource(lastMascot));
  } finally {
    await context.close();
  }
});

test('비고 소개는 마스코트를 연속 10번 눌렀을 때 열린다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', { reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    await page.goto('/');
    const mascot = walker(page);
    const profile = page.getByRole('dialog', { name: '마스코트 소개' });
    await mascot.click({ clickCount: 9 });
    await expect(profile).toHaveCount(0);
    await mascot.click();
    await expect(profile).toContainText('콘스탄틴 18세');
    await page.keyboard.press('Escape');
    await expect(profile).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('동작 줄이기가 꺼져 있으면 일시 정지 설정으로만 마스코트가 멈춘다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', {
    reducedMotion: 'no-preference',
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    await currentActorId(page, 'author');
    await openAppearance(page);

    let settings = await openScreenSettings(page);
    const paused = () => settings.getByLabel('움직임 일시 정지');
    await expect(paused()).not.toBeChecked();
    await expect(walker(page)).not.toHaveClass(/is-still/);
    await expect(walker(page)).toHaveAttribute('aria-disabled', 'false');
    await expect(walker(page)).toHaveAttribute('tabindex', '0');

    await paused().check();
    await expect(walker(page)).toHaveClass(/is-still/);
    await expect(walker(page)).toHaveAttribute('aria-disabled', 'false');
    await page.reload();
    settings = await openScreenSettings(page);
    await expect(paused()).toBeChecked();
    await expect(walker(page)).toHaveClass(/is-still/);

    await paused().uncheck();
    await expect(walker(page)).not.toHaveClass(/is-still/);
    await expect(walker(page)).toHaveAttribute('tabindex', '0');
  } finally {
    await context.close();
  }
});

test('같은 브라우저에서 계정을 바꾸면 개인화 설정이 계정별로 분리된다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const reviewerCookies = (
    JSON.parse(readFileSync(reviewerState || '', 'utf8')) as {
      cookies: Parameters<BrowserContext['addCookies']>[0];
    }
  ).cookies;
  const context = await openContext(browser, base, authorState || '', {
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    const authorCookies = await context.cookies();

    await openAppearance(page);
    await chooseTheme(page, 'terminal');
    await (await openScreenSettings(page)).getByLabel('날아다닐 마스코트').selectOption('overdue');
    await expectTheme(page, 'terminal');
    await expect(walker(page)).toHaveAttribute('src', mascotSource('overdue'));

    // 로그아웃 없이 쿠키만 검토자 것으로 바꿔 같은 브라우저 저장소를 공유하는 상황을 만든다.
    await context.clearCookies();
    await context.addCookies(reviewerCookies);
    await openAppearance(page);
    const reviewerId = await currentActorId(page, 'reviewer');
    assertDistinctActors([authorId, reviewerId]);
    expect(await savedPreferences(page, reviewerId)).toBeNull();
    await expectTheme(page, 'smooooth');
    await expect((await openScreenSettings(page)).getByLabel('날아다닐 마스코트')).toHaveValue(
      'coffee',
    );
    await expect(walker(page)).toHaveAttribute('src', mascotSource('coffee'));

    await context.clearCookies();
    await context.addCookies(authorCookies);
    await openAppearance(page);
    await currentActorId(page, 'author');
    await expectTheme(page, 'terminal');
    await expect((await openScreenSettings(page)).getByLabel('날아다닐 마스코트')).toHaveValue(
      'overdue',
    );
    expect(await savedPreferences(page, authorId)).toMatchObject({
      theme: 'terminal',
      mascot: 'overdue',
    });
  } finally {
    await context.close();
  }
});

test('모바일 화면에서 테마 창이 화면 안에 들어오고 카드 배치는 PC와 따로 저장된다', async ({
  browser,
}) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', {
    viewport: mobileViewport,
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    await openAppearance(page);

    await page.getByRole('button', { name: '테마', exact: true }).click();
    const dialog = themeDialog(page);
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box, '테마 창 위치').not.toBeNull();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? Number.POSITIVE_INFINITY)).toBeLessThanOrEqual(
      mobileViewport.width,
    );
    await dialog.locator('input[type="radio"][value="rofl-sketch"]').check();
    await dialog.getByRole('button', { name: '화면 테마 닫기' }).click();
    await expectTheme(page, 'rofl-sketch');

    let settings = await openScreenSettings(page);
    const settingsBox = await settings.boundingBox();
    expect(settingsBox, '화면 설정 창 위치').not.toBeNull();
    expect(settingsBox?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect(
      (settingsBox?.x ?? 0) + (settingsBox?.width ?? Number.POSITIVE_INFINITY),
    ).toBeLessThanOrEqual(mobileViewport.width);

    // 처음에는 모바일·PC 모두 기본 순서다.
    const desktopOrder = await layoutOrder(page);
    expect(desktopOrder).toHaveLength(4);
    await settings.getByRole('button', { name: '현재 기본값 위로' }).click();
    await expect.poll(() => layoutOrder(page)).not.toEqual(desktopOrder);
    const mobileOrder = await layoutOrder(page);
    expect(mobileOrder.indexOf('defaults')).toBe(desktopOrder.indexOf('defaults') - 1);
    const saved = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) || 'null'),
      `haejwo.desk.layout:${authorId}:mobile`,
    );
    expect(saved?.order).toEqual(mobileOrder);
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        `haejwo.desk.layout:${authorId}:desktop`,
      ),
    ).toBeNull();

    await page.reload();
    await expect(page.getByRole('heading', { name: '화면과 마스코트' })).toBeVisible();
    settings = await openScreenSettings(page);
    expect(await layoutOrder(page)).toEqual(mobileOrder);
    await expectTheme(page, 'rofl-sketch');

    // 같은 계정이라도 PC 크기 화면의 카드 순서는 모바일 변경의 영향을 받지 않는다.
    await page.setViewportSize(desktopViewport);
    await expect.poll(() => layoutOrder(page)).toEqual(desktopOrder);
    await page.setViewportSize(mobileViewport);
    await expect.poll(() => layoutOrder(page)).toEqual(mobileOrder);
  } finally {
    await context.close();
  }
});
