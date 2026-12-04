import { expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
test.use({ storageState: authorState || { cookies: [], origins: [] } });

const themes = [
  ['smooooth', 'Jua', 'Gowun Dodum'],
  ['rofl-smooooth', 'Dongle', 'Spoqa Han Sans Neo'],
  ['pixel', 'Galmuri11', 'Noto Sans KR'],
  ['rofl-pixel', 'NeoDunggeunmo', 'Nanum Gothic'],
  ['sci-fi', 'Orbit', 'IBM Plex Sans KR'],
  ['rofl-sci-fi', 'Gugi', 'Gothic A1'],
  ['minimal', 'Pretendard', 'Pretendard'],
  ['rofl-minimal', 'SUIT', 'SUIT'],
  ['ukiyo-e', 'Song Myung', 'Noto Serif KR'],
  ['rofl-ukiyo-e', 'Yeon Sung', 'Gowun Batang'],
  ['platformer', 'DNFBitBitv2', 'Wanted Sans'],
  ['rofl-platformer', 'MapleStory', 'Asta Sans'],
  ['terminal', 'D2Coding', 'D2Coding'],
  ['rofl-terminal', 'Nanum Gothic Coding', 'Nanum Gothic Coding'],
  ['sketch', 'Nanum Pen Script', 'Poor Story'],
  ['rofl-sketch', 'Gamja Flower', 'Gaegu'],
  ['3d', 'Bagel Fat One', 'NanumSquareRound'],
  ['rofl-3d', 'Black Han Sans', 'Sunflower'],
] as const;

test('각 테마에 지정된 한글 제목과 본문 폰트가 로드된다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  test.setTimeout(180_000);
  await page.goto('/');
  await page.getByRole('button', { name: '테마', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '화면 테마' });
  for (const [theme, heading, body] of themes) {
    await dialog.locator(`input[value="${theme}"]`).check();
    await expect(page.locator(`link[data-theme-fonts="${theme}"]`)).toHaveCount(1);
    await expect(page.locator('.desk-card h2').first()).toHaveCSS(
      'font-family',
      new RegExp(heading),
    );
    await expect(page.locator('body')).toHaveCSS('font-family', new RegExp(body));
    await expect
      .poll(
        async () =>
          page.evaluate(
            async ([h, b]) => {
              const [head, content] = await Promise.all([
                document.fonts.load(`400 20px "${h}"`, '해줘 업무'),
                document.fonts.load(`400 20px "${b}"`, '해줘 업무'),
              ]);
              return head.length > 0 && content.length > 0;
            },
            [heading, body],
          ),
        { timeout: 20_000 },
      )
      .toBe(true);
  }
});

test('새로 연 화면은 현재 테마 외 다른 테마의 글꼴을 요청하지 않는다', async ({ page }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const requested = new Set<string>();
  const fontFiles = new Set<string>();
  const legacyFonts = new Set<string>();
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/theme-fonts/')) requested.add(path);
    if (path.startsWith('/fonts/')) fontFiles.add(path);
    if (path.startsWith('/desk-assets/fonts/')) legacyFonts.add(path);
  });
  await page.goto('/');
  await expect(page.locator('link[data-theme-fonts]')).toHaveCount(1);
  const active = await page.locator('html').getAttribute('data-theme');
  await expect.poll(() => requested.has(`/theme-fonts/${active}.css`)).toBe(true);
  expect([...requested].every((path) => path === `/theme-fonts/${active}.css`)).toBe(true);
  await page.getByRole('button', { name: '테마', exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  const link = page.locator('link[data-theme-fonts]');
  const stylesheet = await link.getAttribute('href');
  const css = await page.request.get(stylesheet || '');
  const source = await css.text();
  expect([...legacyFonts]).toEqual([]);
  expect(fontFiles.size).toBeGreaterThan(0);
  expect([...fontFiles].every((path) => source.includes(path))).toBe(true);
});
