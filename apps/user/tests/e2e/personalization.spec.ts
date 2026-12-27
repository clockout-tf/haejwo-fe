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

// 회원 메인 시안 테마 목록(#271: 시안 1 바이올렛, 시안 5 하늘·주황). 제품 코드와 따로 적어 두어 목록이 바뀌면 실패한다.
const themeIds = [
  'violet',
  'sky',
  'win98',
  'win98v',
  'pulse',
  'midnight',
  'cream',
  'warm',
  'softgray',
  'mono',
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
  await page.goto('/');
  await expect(themeDial(page)).toBeAttached();
}

// T 다이얼: 화면 오른쪽 가운데의 테마 구슬 묶음(진짜 선택 단추)
function themeDial(page: Page) {
  return page.getByRole('group', { name: '화면 테마' });
}

function themeLink(page: Page) {
  return page.getByRole('banner').getByRole('link', { name: '테마', exact: true });
}

async function expectTheme(page: Page, id: string) {
  await expect(page.locator('html')).toHaveAttribute('data-theme', id);
}

function settingsDialog(page: Page) {
  return page.getByRole('dialog', { name: '화면 설정' });
}

async function openScreenSettings(page: Page) {
  if (new URL(page.url()).pathname !== '/') await page.goto('/');
  await page.getByRole('button', { name: '화면 설정', exact: true }).click();
  const dialog = settingsDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 이미 고른 값을 다시 고르면 변경 이벤트가 없어 저장되지 않는다. 기본값은 마지막에 고른다.
function defaultLast<T>(items: T[]) {
  return [...items.slice(1), items[0]];
}

function walker(page: Page) {
  // 마스코트 본체만 고른다(멈추면 옆에 '다시 움직이기'·'숨기기' 단추가 함께 나온다).
  return page.getByRole('button', { name: /^날아다니는 마스코트\./ });
}

// 다른 단추 위에 있는 동안은 클릭을 통과시키므로, 누를 수 있을 때 눌러 그 자리에 멈춘다.
async function holdMascot(mascot: ReturnType<typeof walker>) {
  await expect(async () => {
    expect(await mascot.evaluate((element) => getComputedStyle(element).pointerEvents)).not.toBe(
      'none',
    );
    await mascot.click({ force: true });
    await expect(mascot).toHaveAttribute('data-movement', 'held', { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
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

test('T 다이얼은 시안 테마를 키보드로 고르고 새로고침 후에도 유지한다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '');
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    // Given: 예전 테마 10종 중 하나로 저장된 계정
    await page.goto('/');
    await page.evaluate(
      ([key]) => localStorage.setItem(key, JSON.stringify({ theme: 'rofl-sketch' })),
      [`haejwo.personalization:${authorId}`],
    );
    await openAppearance(page);
    // Then: 예전 값은 기본 테마(바이올렛)로 돌아간다
    await expectTheme(page, 'violet');
    const dial = themeDial(page);
    expect(
      await dial
        .locator('input[type="radio"]')
        .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value)),
      '시안 테마 목록',
    ).toEqual(themeIds);
    for (const id of defaultLast(themeIds)) {
      // When: 키보드로 T 다이얼에 들어가 테마를 고른다
      const radio = dial.getByRole('radio', { name: /테마$/ }).nth(themeIds.indexOf(id));
      await radio.focus();
      await page.keyboard.press('Space');
      await expect(radio).toBeChecked();
      await expect(dial.locator('.hz-dial-card').nth(themeIds.indexOf(id))).toBeVisible();
      await expectTheme(page, id);
      expect((await savedPreferences(page, authorId))?.theme).toBe(id);
      await page.reload();
      await expectTheme(page, id);
      await expect(themeDial(page).locator(`input[value="${id}"]`)).toBeChecked();
    }
    // Esc로 다이얼을 닫으면 초점이 빠진다
    await themeDial(page).locator('input:checked').focus();
    await page.keyboard.press('Escape');
    await expect(themeDial(page).locator('input:checked')).not.toBeFocused();
  } finally {
    await context.close();
  }
});

test('테마 버튼은 테마 페이지를 열고 고른 테마를 사용 중으로 보여 준다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '');
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    await openAppearance(page);
    await expect(page.getByRole('button', { name: '어두운 화면' })).toHaveCount(0);
    await themeLink(page).click();
    await expect(page).toHaveURL(/\/theme$/);
    await expect(page.getByRole('heading', { level: 1, name: '테마' })).toBeVisible();
    await expect(themeLink(page)).toHaveAttribute('aria-current', 'page');
    const list = page.getByRole('group', { name: '화면 테마 목록' });
    const violet = list.getByRole('radio', { name: '바이올렛', exact: true });
    await expect(violet).toBeChecked();
    // 이미 고른 테마를 다시 누르면 아무 일이 없어도 통과하므로, 다른 테마로 바꿨다가 돌아온다.
    for (const [id, radio] of [
      ['sky', list.getByRole('radio', { name: '하늘·주황' })],
      ['violet', violet],
    ] as const) {
      await radio.focus();
      await page.keyboard.press('Space');
      await expect(radio).toBeChecked();
      await expect(list.getByText('사용 중')).toHaveCount(1);
      await expectTheme(page, id);
    }
  } finally {
    await context.close();
  }
});

test('Win98에서 본문 창을 닫거나 접은 뒤 새 업무를 누르면 창이 다시 열리고 새 업무 칸이 보인다', async ({
  browser,
}) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', {
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    // Given: Win98 바탕화면 테마를 쓰는 계정
    await page.goto('/');
    await page.evaluate(
      ([key]) => localStorage.setItem(key, JSON.stringify({ theme: 'win98' })),
      [`haejwo.personalization:${authorId}`],
    );
    await page.goto('/');
    await expectTheme(page, 'win98');
    const mainWindow = page.locator('.hz-main');
    const newWork = page.getByRole('button', { name: /^새 업무/ });
    for (const hide of ['닫기', '접기'] as const) {
      // When: 업무 데스크 창을 닫거나(×) 접은(_) 뒤 왼쪽 '새 업무'를 누르면
      // (작업표시줄에도 같은 이름의 닫기 단추가 있어 창 제목 막대 쪽만 고른다)
      await mainWindow.getByRole('button', { name: `업무 데스크 창 ${hide}`, exact: true }).click();
      await expect(mainWindow).toBeHidden();
      await newWork.click();
      // Then: 본문 창이 다시 열리고 새 업무 칸이 보이며 초점을 받는다
      await expect(mainWindow).toBeVisible();
      await expect(page.locator('#new-work')).toBeVisible();
      await expect(page.locator('#new-work')).toBeFocused();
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

test('돌아다니는 마스코트를 한 번 누르면 그 자리에 멈추고 X를 누르면 사라진다', async ({
  browser,
}) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', {
    reducedMotion: 'no-preference',
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    const authorId = await currentActorId(page, 'author');
    await page.goto('/');
    const mascot = walker(page);
    await expect(mascot).toBeVisible();
    // When: 한 번 누른다 → Then: 그 자리에 멈추고 숨기기 단추가 보인다
    await holdMascot(mascot);
    const before = await mascot.evaluate((element) => element.style.transform);
    await page.waitForTimeout(1500);
    expect(await mascot.evaluate((element) => element.style.transform)).toBe(before);
    const hide = page.getByRole('button', { name: '날아다니는 마스코트 숨기기' });
    await expect(hide).toBeVisible();
    // When: X를 누른다 → Then: 사라지고, 다시 열어도 숨김이 유지된다
    await hide.click();
    await expect(mascot).toHaveCount(0);
    expect((await savedPreferences(page, authorId))?.companionEnabled).toBe(false);
    await page.reload();
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeAttached();
    await expect(mascot).toHaveCount(0);
    // 화면 설정에서 다시 켤 수 있다
    const settings = await openScreenSettings(page);
    await settings.getByLabel('화면을 날아다니는 마스코트 표시').check();
    await expect(mascot).toHaveCount(1);
  } finally {
    await context.close();
  }
});

test('비고 소개는 마스코트를 연속 10번 눌렀을 때 열린다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', {
    reducedMotion: 'no-preference',
  });
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    await page.goto('/');
    const mascot = walker(page);
    const profile = page.getByRole('dialog', { name: '마스코트 소개' });
    await holdMascot(mascot);
    // 멈추려고 누른 횟수가 이어지지 않게 연속 누르기 간격(1초)을 넘긴다.
    await page.waitForTimeout(1_200);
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
    await (await openScreenSettings(page)).getByLabel('날아다닐 마스코트').selectOption('overdue');
    await expect(walker(page)).toHaveAttribute('src', mascotSource('overdue'));

    // 로그아웃 없이 쿠키만 검토자 것으로 바꿔 같은 브라우저 저장소를 공유하는 상황을 만든다.
    await context.clearCookies();
    await context.addCookies(reviewerCookies);
    await openAppearance(page);
    const reviewerId = await currentActorId(page, 'reviewer');
    assertDistinctActors([authorId, reviewerId]);
    expect(await savedPreferences(page, reviewerId)).toBeNull();
    await expectTheme(page, 'violet');
    await expect((await openScreenSettings(page)).getByLabel('날아다닐 마스코트')).toHaveValue(
      'coffee',
    );
    await expect(walker(page)).toHaveAttribute('src', mascotSource('coffee'));

    await context.clearCookies();
    await context.addCookies(authorCookies);
    await openAppearance(page);
    await currentActorId(page, 'author');
    await expect((await openScreenSettings(page)).getByLabel('날아다닐 마스코트')).toHaveValue(
      'overdue',
    );
    expect(await savedPreferences(page, authorId)).toMatchObject({
      theme: 'violet',
      mascot: 'overdue',
    });
  } finally {
    await context.close();
  }
});

test('모바일 화면에서 메뉴·화면 설정·T 다이얼이 화면 안에 들어온다', async ({ browser }) => {
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const context = await openContext(browser, base, authorState || '', {
    viewport: mobileViewport,
    hasTouch: true,
    isMobile: true,
  });
  function inside(box: { x: number; width: number } | null, label: string) {
    expect(box, label).not.toBeNull();
    expect(box?.x ?? -1, label).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? Number.POSITIVE_INFINITY), label).toBeLessThanOrEqual(
      mobileViewport.width,
    );
  }
  try {
    const page = await context.newPage();
    await dismissReminders(page);
    // 첫 방문 안내는 화면이 뜬 뒤 늦게 열려 메뉴와 설정을 가리므로 열리면 닫는다.
    await page.addLocatorHandler(
      page.getByRole('dialog').filter({ has: page.getByRole('button', { name: '건너뛰기' }) }),
      (guide) => guide.getByRole('button', { name: '건너뛰기' }).click(),
    );
    await currentActorId(page, 'author');
    await openAppearance(page);

    // 처음에는 왼쪽 메뉴가 닫혀 있고, 메뉴 단추로 연다.
    const menu = page.getByRole('navigation', { name: '주 메뉴' });
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: '메뉴 열기' }).click();
    await expect(menu).toBeVisible();
    // 메뉴는 왼쪽에서 밀려 들어오므로, 다 들어온 뒤의 위치를 잰다.
    await expect
      .poll(async () => (await page.locator('#app-navigation').boundingBox())?.x ?? -1)
      .toBeGreaterThanOrEqual(0);
    inside(await page.locator('#app-navigation').boundingBox(), '왼쪽 메뉴 위치');

    const settings = await openScreenSettings(page);
    inside(await settings.boundingBox(), '화면 설정 창 위치');
    await settings.getByRole('button', { name: /닫기/ }).click();
    // T 다이얼은 메뉴가 닫혀 있을 때만 보인다.
    await page.getByRole('button', { name: '메뉴 닫기' }).click();
    await expect(menu).toBeHidden();

    inside(await themeDial(page).boundingBox(), 'T 다이얼 위치');
    await setViewportAndExpectMenu(page);
  } finally {
    await context.close();
  }
});

// PC 크기로 넓히면 메뉴 단추 없이 왼쪽 메뉴가 항상 보인다.
async function setViewportAndExpectMenu(page: Page) {
  await page.setViewportSize(desktopViewport);
  await expect(page.getByRole('navigation', { name: '주 메뉴' })).toBeVisible();
  await expect(page.getByRole('button', { name: '메뉴 열기' })).toBeHidden();
}
