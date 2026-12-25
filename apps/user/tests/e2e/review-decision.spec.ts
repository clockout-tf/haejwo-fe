import { expect, test } from '@playwright/test';

test('독립 검토자가 확정한 버전만 승인되고 다른 탭의 대기 목록에서도 사라진다', async ({
  browser,
}) => {
  const reviewId = process.env.E2E_PENDING_REVIEW_ID;
  const session = process.env.E2E_REVIEWER_STATE;
  test.skip(
    !reviewId || !session || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리된 대기 검토와 검토자 세션 필요',
  );
  const context = await browser.newContext({ storageState: session });
  try {
    const queue = await context.newPage();
    await queue.goto('/review');
    const assigned = queue.locator(`a[href="/review?id=${reviewId}"]`);
    await expect(assigned).toBeVisible();

    const detail = await context.newPage();
    // 로컬 시험 빌드는 승인 뒤 수신자 실습 계정으로 전환하며 공유 검토자 세션을 폐기한다.
    // 뒤따르는 시나리오가 같은 세션을 쓰므로 계정 전환 요청만 막는다.
    await detail.route('**/test/session**', (route) => route.fulfill({ status: 200, json: {} }));
    await detail.goto(`/review?id=${reviewId}`);
    const approve = detail.getByRole('button', { name: '승인 및 전달' });
    await expect(approve).toBeEnabled();
    detail.once('dialog', (dialog) => dialog.accept());
    const decision = detail.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith(`/review-requests/${reviewId}/approve`),
    );
    await approve.click();
    expect((await decision).status()).toBe(201);
    await expect(detail).toHaveURL(/\/(review|\?view=library)$/);
    await queue.bringToFront();
    await expect(assigned).toHaveCount(0, { timeout: 15000 });
  } finally {
    await context.close();
  }
});
