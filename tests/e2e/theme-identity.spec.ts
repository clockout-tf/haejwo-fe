import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('테마 선택이 실제 업무 화면의 색상과 서체에 반영된다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  await page.getByRole('button', { name: '테마', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '화면 테마' });
  const samples = new Map<string, string[]>();
  for (const theme of [
    'smooooth',
    'rofl-smooooth',
    'pixel',
    'rofl-pixel',
    'sci-fi',
    'rofl-sci-fi',
    'minimal',
    'rofl-minimal',
    'ukiyo-e',
    'rofl-ukiyo-e',
    'platformer',
    'rofl-platformer',
    'terminal',
    'rofl-terminal',
    'sketch',
    'rofl-sketch',
    '3d',
    'rofl-3d',
  ]) {
    await dialog.locator(`input[value="${theme}"]`).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const sample = await page
      .locator('.desk-card > .panel')
      .first()
      .evaluate((element) => {
        const panel = getComputedStyle(element);
        const heading = element.querySelector('h2');
        return [
          panel.backgroundColor,
          panel.borderRadius,
          heading && getComputedStyle(heading).fontFamily,
        ].join('|');
      });
    samples.set(sample, [...(samples.get(sample) || []), theme]);
  }
  expect([...samples.values()].filter((group) => group.length > 1)).toEqual([]);
  await dialog.locator('input[value="sketch"]').check();
  await expect(page.locator('.desk-card h2').first()).toHaveCSS('font-family', /Nanum Pen Script/);
});

test('푸른 하늘과 두 스케치 테마가 각자의 배경과 카드 스타일을 표시한다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  await page.goto('/');
  await page.getByRole('button', { name: '테마', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '화면 테마' });
  await dialog.locator('input[value="rofl-platformer"]').check();
  await expect(page.locator('.workdesk')).toHaveCSS('background-color', 'rgb(216, 239, 255)');
  const buttonStyle = await page.evaluate(() => {
    const button = document.createElement('button');
    button.className = 'primary-wide';
    document.querySelector('.workdesk')?.append(button);
    const style = getComputedStyle(button);
    const result = { background: style.backgroundColor, color: style.color };
    button.remove();
    return result;
  });
  expect(buttonStyle.background).toBe('rgb(244, 180, 27)');
  expect(buttonStyle.color).toBe('rgb(44, 33, 11)');
  const activeButton = page.locator('.desk-card[data-card="work"] .primary-wide');
  if (await activeButton.count()) {
    await expect(activeButton).toHaveCSS('background-color', 'rgb(244, 180, 27)');
  }
  await dialog.locator('input[value="sketch"]').check();
  await expect(page.locator('.workdesk')).toHaveCSS('background-color', 'rgb(239, 247, 252)');
  await expect(page.locator('.desk-card > .panel').first()).toHaveCSS('border-top-style', 'solid');
  await dialog.locator('input[value="rofl-sketch"]').check();
  await expect(page.locator('.workdesk')).toHaveCSS('background-color', 'rgb(252, 244, 229)');
  await expect(page.locator('.desk-card > .panel').first()).toHaveCSS('border-top-style', 'dashed');
});
