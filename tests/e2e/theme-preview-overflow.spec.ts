import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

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
