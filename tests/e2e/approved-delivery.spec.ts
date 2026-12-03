import { expect, test } from '@playwright/test';

const approval = process.env.E2E_APPROVAL_ID;
const recipient = process.env.E2E_RECIPIENT_STATE;
const assignee = process.env.E2E_ASSIGNEE_STATE;

test.describe('승인한 업무의 전달과 증빙', () => {
  test.beforeEach(() => {
    test.skip(!approval || process.env.E2E_ALLOW_MUTATIONS !== '1', '새 격리 승인 건 필요');
  });

  test('수신자는 받은 보고서를 열고 직접 수신을 확인한다', async ({ browser }) => {
    test.skip(!recipient, '수신자 테스트 세션 필요');
    const context = await browser.newContext({ storageState: recipient });
    try {
      const page = await context.newPage();
      await page.goto('/');
      await page.getByRole('button', { name: '수신 보고서·증빙·원본 보기' }).click();
      const panel = page
        .getByRole('heading', { name: '수신 보고서', exact: true })
        .locator('..')
        .locator('..');
      await panel.getByRole('button').first().click();
      const confirm = panel.getByRole('button', { name: '확인했습니다' });
      const response = page.waitForResponse(
        (r) => r.request().method() === 'POST' && r.url().endsWith('/confirm'),
      );
      await confirm.click();
      expect((await response).ok()).toBe(true);
      await expect(confirm).toBeDisabled();
      await expect(panel.getByText('수신 확인 완료', { exact: false }).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('담당자가 결과를 제출하면 서버 판정이 증빙 목록에 반영된다', async ({ browser }) => {
    test.skip(!assignee, '증빙 담당자 테스트 세션 필요');
    const context = await browser.newContext({ storageState: assignee });
    try {
      const page = await context.newPage();
      await page.goto('/');
      await page.getByRole('button', { name: '수신 보고서·증빙·원본 보기' }).click();
      const panel = page
        .getByRole('heading', { name: '후속 업무 증빙' })
        .locator('..')
        .locator('..');
      await panel.getByRole('button', { name: '결과 설명으로 증빙' }).click();
      await panel.getByLabel('설명', { exact: true }).fill('승인된 업무의 결과를 전달했습니다.');
      const response = page.waitForResponse(
        (r) => r.request().method() === 'POST' && r.url().endsWith('/submissions'),
      );
      await panel.getByRole('button', { name: '증빙 제출' }).click();
      expect((await response).ok()).toBe(true);
      await expect(panel.getByText('충족', { exact: true }).first()).toBeVisible();
      await expect(panel.getByText('승인된 업무의 결과를 전달했습니다.')).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
