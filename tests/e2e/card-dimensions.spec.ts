import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
const baseURL = process.env.E2E_BASE_URL;

async function openAccount(browser: Browser) {
  const context = await browser.newContext({
    storageState: authorState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
    viewport: { width: 1440, height: 1000 },
  });
  return { context, page: await context.newPage() };
}

test('메인 카드의 수치 크기와 자동 크기를 계정별로 적용하고 모바일에서 읽을 수 있다', async ({
  browser,
}) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const author = await openAccount(browser);
  try {
    await author.page.goto('/');
    await author.page.getByRole('button', { name: '설정', exact: true }).click();
    const settings = author.page.getByRole('dialog', { name: '화면 설정' });
    await settings.getByLabel('새 업무 가로 (%)').fill('60');
    await settings.getByLabel('새 업무 세로 (px)').fill('128');
    await settings.getByLabel('새 업무 세로 (px)').press('Enter');

    const workCard = author.page.locator('[data-card="work"]');
    await expect(workCard).toHaveClass(/desk-card-custom-width/);
    await expect(workCard).toHaveClass(/desk-card-custom-height/);
    const grid = author.page.locator('.dashboard-grid');
    const gridBox = await grid.boundingBox();
    const cardBox = await workCard.boundingBox();
    expect(gridBox).not.toBeNull();
    expect(cardBox).not.toBeNull();
    expect(Math.abs((cardBox?.width || 0) - (gridBox?.width || 0) * 0.6)).toBeLessThan(4);
    expect(Math.abs((cardBox?.height || 0) - 128)).toBeLessThan(2);
    const panel = workCard.locator(':scope > .panel');
    await expect
      .poll(() => panel.evaluate((element) => element.scrollHeight > element.clientHeight))
      .toBe(true);

    await settings
      .locator('[data-layout-card="work"]')
      .getByRole('button', { name: '자동 크기' })
      .click();
    await expect(workCard).not.toHaveClass(/desk-card-custom-width/);
    await expect(workCard).not.toHaveClass(/desk-card-custom-height/);
    await settings.getByLabel('새 업무 가로 (%)').fill('60');
    await settings.getByLabel('새 업무 세로 (px)').fill('128');
    await settings.getByLabel('새 업무 세로 (px)').press('Enter');
    await author.page.getByRole('button', { name: '화면 설정 닫기' }).click();

    await author.page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => author.page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(390);
    const mobileGridBox = await grid.boundingBox();
    const mobileCardBox = await workCard.boundingBox();
    expect(mobileGridBox).not.toBeNull();
    expect(mobileCardBox).not.toBeNull();
    expect(Math.abs((mobileCardBox?.width || 0) - (mobileGridBox?.width || 0))).toBeLessThan(2);
    await expect
      .poll(() => panel.evaluate((element) => element.scrollHeight > element.clientHeight))
      .toBe(true);
  } finally {
    await author.context.close();
  }
});
