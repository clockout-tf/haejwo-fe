import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { verifyIsolatedServer } from './support/isolation';

const personalizationCss = readFileSync('src/features/personalization/personalization.css', 'utf8');

const viewportWidths = [320, 390, 1440, 1920];

test('200% 글자 크기에서도 테마 미리보기 문구가 이웃 카드와 겹치지 않는다', async ({ page }) => {
  await page.setContent(`
    <style>
      :root {
        --edge: #555;
        --button-radius: 8px;
        --rule: #bbb;
        --panel-radius: 8px;
        --canvas: #fff;
        --pattern: none;
        --surface: #fff;
        --primary: #345;
        --selection-bg: #eee;
        --secondary-text: #444;
        --text: #111;
        --line: #ccc;
        --paper: #fff;
        --ink: #111;
        --sub: #444;
        --brand: #345;
        --depth: none;
        font-size: 200%;
      }
      body {
        margin: 0;
        font-family: sans-serif;
        font-size: 200%;
      }
    </style>
    <div class="personalization-dialog personalization-dialog--wide">
      <fieldset class="theme-grid">
        ${Array.from(
          { length: 6 },
          (_, index) => `
          <label class="theme-choice">
            <span class="theme-sample">
              <span class="sample-surface">
                <b>보고서 A1</b>
                <small>12월 · 일정</small>
              </span>
              <span class="sample-action"></span>
            </span>
            <span>
              <strong>화면 테마와 작업 자료 미리보기 ${index + 1}</strong>
              <small>가나다라마바사아자차카타파하가나다라마바사아자차카타파하</small>
            </span>
            <input type="radio" name="theme" />
          </label>
        `,
        ).join('')}
      </fieldset>
    </div>
  `);
  await page.addStyleTag({ content: personalizationCss });

  for (const width of viewportWidths) {
    await page.setViewportSize({ width, height: 1080 });
    const layout = await page.locator('.theme-grid').evaluate((grid) => {
      const cards = Array.from(grid.querySelectorAll<HTMLElement>('.theme-choice'));
      return cards.map((card) => {
        const text = card.querySelector<HTMLElement>(':scope > span:not(.theme-sample)');
        const textStyle = text ? getComputedStyle(text) : null;
        const textNodes = Array.from(card.querySelectorAll<HTMLElement>('strong, small, b'));
        return {
          cardWidth: card.clientWidth,
          cardScrollWidth: card.scrollWidth,
          textWidth: text?.clientWidth ?? 0,
          textScrollWidth: text?.scrollWidth ?? 0,
          wordBreak: textStyle?.wordBreak,
          overflowWrap: textStyle?.overflowWrap,
          textNodes: textNodes.map((node) => ({
            clientWidth: node.clientWidth,
            scrollWidth: node.scrollWidth,
          })),
        };
      });
    });
    expect(layout, `viewport ${width}px`).toHaveLength(6);
    for (const card of layout) {
      expect(
        card.cardScrollWidth,
        `card at ${width}px: ${JSON.stringify(card)}`,
      ).toBeLessThanOrEqual(card.cardWidth + 1);
      expect(card.textScrollWidth, `text container at ${width}px`).toBeLessThanOrEqual(
        card.textWidth + 1,
      );
      expect(card.wordBreak).toBe('keep-all');
      expect(card.overflowWrap).toBe('anywhere');
      for (const node of card.textNodes) {
        expect(node.scrollWidth, `text node at ${width}px`).toBeLessThanOrEqual(
          node.clientWidth + 1,
        );
      }
    }
  }
});

test('실제 화면 테마 설정은 200% 글자 크기에서도 카드가 겹치거나 가로로 넘치지 않는다', async ({
  browser,
}) => {
  const authorState = process.env.E2E_AUTHOR_STATE;
  const runId = process.env.HAEJWO_E2E_RUN_ID;
  const baseURL = process.env.E2E_BASE_URL;
  if (!authorState || !runId || !baseURL) {
    test.skip(true, '격리된 서비스와 작성자 세션이 필요합니다.');
    return;
  }

  const base = await verifyIsolatedServer(baseURL, runId);
  const context = await browser.newContext({ baseURL: base, storageState: authorState });
  try {
    const page = await context.newPage();
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto('/mypage');
    await page.getByRole('button', { name: '화면 꾸미기' }).click();
    await expect(page.getByRole('heading', { name: '마스코트와 카드 배치' })).toBeVisible();
    await page.getByRole('button', { name: '테마', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '화면 테마' });
    await expect(dialog).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      document.body.style.fontSize = '200%';
    });

    for (const width of viewportWidths) {
      await page.setViewportSize({ width, height: 1080 });
      const layout = await dialog.evaluate((element) => {
        const grid = element.querySelector<HTMLElement>('.theme-grid');
        const cards = Array.from(element.querySelectorAll<HTMLElement>('.theme-choice'));
        const boxes = cards.map((card) => {
          const { x, y, right, bottom } = card.getBoundingClientRect();
          return {
            x,
            y,
            right,
            bottom,
            scrollWidth: card.scrollWidth,
            clientWidth: card.clientWidth,
          };
        });
        const intersections: number[] = [];
        for (let first = 0; first < boxes.length; first += 1) {
          for (let second = first + 1; second < boxes.length; second += 1) {
            const a = boxes[first];
            const b = boxes[second];
            if (a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y) {
              intersections.push(first, second);
            }
          }
        }
        return {
          dialogWidth: element.clientWidth,
          dialogScrollWidth: element.scrollWidth,
          gridWidth: grid?.clientWidth ?? 0,
          gridScrollWidth: grid?.scrollWidth ?? 0,
          cards: boxes,
          intersections,
        };
      });

      expect(layout.cards.length, `viewport ${width}px theme cards`).toBeGreaterThan(0);
      expect(layout.dialogScrollWidth, `dialog at ${width}px`).toBeLessThanOrEqual(
        layout.dialogWidth + 1,
      );
      expect(layout.gridScrollWidth, `grid at ${width}px`).toBeLessThanOrEqual(
        layout.gridWidth + 1,
      );
      expect(layout.intersections, `overlapping cards at ${width}px`).toEqual([]);
      for (const card of layout.cards) {
        expect(card.scrollWidth, `card at ${width}px`).toBeLessThanOrEqual(card.clientWidth + 1);
      }
    }
  } finally {
    await context.close();
  }
});
