import path from 'node:path';
import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
const baseURL = process.env.E2E_BASE_URL;
const previewDir = process.env.CALENDAR_PREVIEW_DIR;
const previewStage = process.env.CALENDAR_PREVIEW_STAGE;

async function openAccount(browser: Browser, mobile: boolean) {
  const context = await browser.newContext({
    storageState: authorState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  return { context, page: await context.newPage() };
}

async function captureCalendar(browser: Browser, mobile: boolean) {
  const account = await openAccount(browser, mobile);
  try {
    await account.page.goto('/');
    const trigger = account.page.getByRole('button', { name: '달력 열기', exact: true });
    await expect(trigger).toBeVisible({ timeout: 8000 });
    if (mobile) await trigger.tap();
    else await trigger.click();
    const calendar = account.page.getByRole('main');
    await expect(
      calendar.getByRole('heading', { name: '내 일정 달력', exact: true }),
    ).toBeVisible();
    await expect(account.page.getByRole('dialog', { name: '내 일정 달력' })).toHaveCount(0);
    const dayCount = await calendar.locator('.desk-calendar-day').count();
    expect(dayCount).toBeGreaterThanOrEqual(28);
    expect(dayCount % 7).toBe(0);
    await expect(calendar.locator('.desk-calendar-day.is-selected')).toHaveCount(1);
    await expect(calendar.locator('.desk-calendar')).toBeVisible();
    await expect(calendar.getByRole('toolbar', { name: '꾸미기 도구' })).toBeVisible();
    expect(
      await calendar
        .locator('.calendar-tool-button')
        .evaluateAll((buttons) =>
          buttons.every((button) => button.scrollWidth <= button.clientWidth),
        ),
    ).toBe(true);
    const columns = await calendar
      .locator('.desk-calendar-days')
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(7);
    const workspaceColumns = await calendar
      .locator('.calendar-workspace')
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
    expect(workspaceColumns).toBe(mobile ? 1 : 2);
    expect(
      await account.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(
      await calendar.locator('.calendar-month-switcher h2').evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        return text.getClientRects().length === 1;
      }),
    ).toBe(true);
    const prefix = previewStage ? `calendar-${previewStage}-` : 'calendar-';
    const filename = `${prefix}${mobile ? 'mobile' : 'desktop'}.png`;
    await account.page.screenshot({
      path: previewDir ? path.join(previewDir, filename) : undefined,
      fullPage: true,
    });
  } finally {
    await account.context.close();
  }
}

test('캘린더 화면을 실제 일정 API 데이터와 함께 확인한다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await captureCalendar(browser, false);
});

test('모바일 캘린더는 화면 안에서 열리고 날짜를 선택할 수 있다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await captureCalendar(browser, true);
});
