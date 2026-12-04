import { expect, test } from '@playwright/test';

// Seed an owned approval with an uncertain PC write in the isolated stack.
// See verification/PC_RECONCILIATION_FIXTURE.md for the fixture contract.
test.use({ storageState: process.env.E2E_AUTHOR_STATE || { cookies: [], origins: [] } });
test('불명확 PC 저장은 재전송 버튼 대신 읽기 대조를 요청한다', async ({ page }) => {
  test.skip(
    !process.env.E2E_AUTHOR_STATE || !process.env.E2E_PC_WORKFLOW_ID,
    '격리 작성자 세션과 불명확 PC 저장 승인본 fixture 필요',
  );
  await page.goto('/');
  const skip = page.getByRole('button', { name: '건너뛰기' });
  if (await skip.isVisible()) await skip.click();
  await page
    .getByRole('navigation', { name: '업무 메뉴' })
    .getByRole('link', { name: '업무 이력' })
    .click();
  const workflow = page.locator('.item').filter({
    hasText: process.env.E2E_PC_WORKFLOW_ID?.slice(0, 8) || '',
  });
  await workflow.getByRole('button', { name: '보고서', exact: true }).click();
  const storage = page.getByTestId('storage-task').filter({
    has: page.getByRole('button', { name: '읽기 대조 요청' }),
  });
  await expect(storage).toHaveCount(1);
  await expect(storage.getByRole('button', { name: '실패 단계 복구' })).toHaveCount(0);
  const requested = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes('/jobs/') &&
      response.url().endsWith('/reconcile'),
  );
  await storage.getByRole('button', { name: '읽기 대조 요청' }).click();
  expect((await requested).status()).toBe(202);
  await expect(page.getByText('대조 요청을 접수했습니다. 성공 확정이 아닙니다.')).toBeVisible();
});
