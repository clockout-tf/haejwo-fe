import { expect, test } from '@playwright/test';

test('홈 카드 네 방향 크기 조절은 반대 축을 자동으로 키우지 않는다', async ({ page }) => {
  await page.goto(process.env.E2E_BASE_URL || 'http://localhost:3101/');
  await page.evaluate(() => localStorage.clear());

  const testAccount = page.locator('details.test-account');
  await expect(testAccount).toBeVisible({ timeout: 10000 });

  await testAccount.locator('summary').click();
  await testAccount.getByLabel('테스트 역할').selectOption('flow');
  await testAccount.getByRole('button', { name: '가상 계정 로그인' }).click();
  await expect(page.getByRole('button', { name: '배치 편집' })).toBeVisible();
  await page.getByRole('button', { name: '배치 편집' }).click();

  const card = page.locator('.dashboard-grid.is-layout-editing .desk-card[data-card="checklist"]');
  await expect(card).toBeVisible();
  const cases = [
    { edge: 'right', deltaX: -150, deltaY: 0, axis: 'width' },
    { edge: 'left', deltaX: 20, deltaY: 0, axis: 'width' },
    { edge: 'bottom', deltaX: 0, deltaY: -20, axis: 'height' },
    { edge: 'top', deltaX: 0, deltaY: 20, axis: 'height' },
  ] as const;

  for (const resize of cases) {
    await card.evaluate((element, edge) => {
      element.scrollIntoView({ block: edge === 'bottom' ? 'end' : 'start', inline: 'nearest' });
    }, resize.edge);
    const bounds = await card.boundingBox();
    if (!bounds) throw new Error('홈 카드의 크기 조절 영역을 찾지 못했습니다.');

    const x =
      resize.edge === 'left'
        ? bounds.x + 2
        : resize.edge === 'right'
          ? bounds.x + bounds.width - 2
          : bounds.x + bounds.width / 2;
    const y =
      resize.edge === 'top'
        ? bounds.y + 2
        : resize.edge === 'bottom'
          ? bounds.y + bounds.height - 2
        : bounds.y + Math.min(80, bounds.height / 2);
    const before = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + resize.deltaX, y + resize.deltaY, { steps: 4 });
    const during = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    await page.mouse.up();
    const after = await card.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    expect(during[resize.axis]).toBeLessThan(before[resize.axis]);
    expect(after[resize.axis]).toBeLessThan(before[resize.axis]);
    const fixedAxis = resize.axis === 'width' ? 'height' : 'width';
    expect(
      Math.abs(during[fixedAxis] - before[fixedAxis]),
      `${resize.edge} 손잡이는 반대 축 크기를 바꾸면 안 됩니다.`,
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(after[fixedAxis] - before[fixedAxis]),
      `${resize.edge} 손잡이의 반대 축 크기는 놓은 뒤에도 유지되어야 합니다.`,
    ).toBeLessThanOrEqual(2);
  }

  const widthBeforeFinish = await card.evaluate((element) => element.getBoundingClientRect().width);
  await page.getByRole('button', { name: '배치 편집 완료' }).click();
  await expect(page.locator('.dashboard-grid')).not.toHaveClass(/is-layout-editing/);
  const finishedCard = page.locator('.dashboard-grid .desk-card[data-card="checklist"]');
  await expect(finishedCard).toBeVisible();
  const widthAfterFinish = await finishedCard.evaluate(
    (element) => element.getBoundingClientRect().width,
  );
  expect(
    Math.abs(widthAfterFinish - widthBeforeFinish),
    '편집 종료 후에도 저장한 카드 너비를 유지해야 합니다.',
  ).toBeLessThanOrEqual(2);
  const homeWidth = await page.locator('.dashboard-grid').evaluate(
    (element) => element.getBoundingClientRect().width,
  );
  expect(widthAfterFinish).toBeLessThan(homeWidth * 0.6);
});
