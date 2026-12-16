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

test('실제 화면 테마 설정은 200% 글자 크기에서도 카드가 겹치거나 가로로 넘치지 않는다', async ({
  page,
}) => {
  const serverTime = '2026-12-16T00:00:00Z';
  const defaults = {
    recipients: [],
    input_source_ids: [],
    output_source_ids: [],
    input_modes: [],
  };
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const dataByPath: Record<string, unknown> = {
      '/api/v1/me': {
        id: '00000000-0000-4000-8000-000000000099',
        display_name: '테마 테스트 사용자',
        email: 'theme-layout@example.test',
        timezone: 'Asia/Seoul',
        status: 'active',
        is_org_admin: false,
        state_version: 1,
        admin_org_ids: [],
        is_service_admin: false,
      },
      '/api/v1/settings': {
        settings_version: 1,
        timezone: 'Asia/Seoul',
        defaults,
        alarm_interval_min: 5,
        sound_enabled: false,
        all_alerts_excluded: false,
        deletion_default: 'ask',
        version_display: 'numeric',
        guide_progress: { step: 0, completed: false, skipped: false },
      },
      '/api/v1/dashboard': {
        active_run: null,
        checklist: [],
        review_pending: [],
        defaults,
        templates: [],
      },
      '/api/v1/sync': {
        state_version: 1,
        server_time: serverTime,
        active_run: null,
        requests: [],
        review_pending: [],
        pending_pc_commands: [],
      },
      '/api/v1/absences': { items: [], next_cursor: null },
    };
    const data = dataByPath[path];
    if (!data) {
      await route.fulfill({ status: 404, json: { error: 'unmocked test API request' } });
      return;
    }
    await route.fulfill({
      json: {
        data,
        request_id: '00000000-0000-4000-8000-000000000001',
        server_time: serverTime,
        state_version: 1,
      },
    });
  });

  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.goto('/mypage');
  await expect(page.getByRole('heading', { name: '마이페이지' })).toBeVisible();
  await page.getByRole('button', { name: '화면 꾸미기' }).click();
  await expect(page.getByRole('heading', { name: '마스코트와 카드 배치' })).toBeVisible();
  await page.getByRole('button', { name: '테마', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '화면 테마' });
  await expect(dialog).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    document.body.style.fontSize = '200%';
  });

  const layouts = [];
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
    layouts.push({ width, ...layout });
  }
  for (const layout of layouts) {
    expect(layout.cards.length, `viewport ${layout.width}px theme cards`).toBeGreaterThan(0);
    expect(
      layout.dialogScrollWidth,
      `dialog at ${layout.width}px (client ${layout.dialogWidth}px)`,
    ).toBeLessThanOrEqual(layout.dialogWidth + 1);
    expect(layout.gridScrollWidth, `grid at ${layout.width}px`).toBeLessThanOrEqual(
      layout.gridWidth + 1,
    );
    expect(layout.intersections, `overlapping cards at ${layout.width}px`).toEqual([]);
    for (const card of layout.cards) {
      expect(card.scrollWidth, `card at ${layout.width}px`).toBeLessThanOrEqual(
        card.clientWidth + 1,
      );
    }
  }
});
