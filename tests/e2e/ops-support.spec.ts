import { expect, test } from '@playwright/test';

test('회원이 접수한 문의에 운영자가 답변하고 회원이 발송 상태를 확인한다', async ({ browser }) => {
  const storageState = process.env.E2E_OPS_STATE;
  const author = process.env.E2E_AUTHOR_STATE;
  const memberOrigin = process.env.E2E_MEMBER_ORIGIN;
  test.skip(
    !storageState || !author || !memberOrigin || process.env.E2E_OPS_ALLOW_MUTATIONS !== '1',
    '격리 회원과 운영자 세션이 필요합니다.',
  );
  const member = await browser.newContext({ storageState: author, baseURL: memberOrigin });
  const operator = await browser.newContext({
    storageState,
    baseURL: process.env.E2E_OPERATOR_BASE_URL,
  });
  try {
    const question = `일정 알림 문의 ${Date.now()}`;
    const reply = '마이페이지의 음성 및 알림에서 확인해 주세요.';
    const page = await member.newPage();
    await page.goto('/support');
    await page.getByLabel('문의 내용').fill(question);
    await page.getByRole('button', { name: '문의 등록' }).click();
    await expect(page.getByText(question, { exact: true })).toBeVisible();
    const ops = await operator.newPage();
    await ops.goto('/');
    await ops.getByRole('tab', { name: '고객 문의' }).click();
    await ops.getByRole('button', { name: new RegExp(question) }).click();
    await ops.getByLabel('답변 내용').fill(reply);
    await ops.getByRole('button', { name: '답변 등록' }).click();
    await expect(ops.getByText(reply, { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: new RegExp(question) }).click();
    await expect(page.getByText(reply, { exact: true })).toBeVisible();
    await expect(async () => {
      await page.reload();
      await page.getByRole('button', { name: new RegExp(question) }).click();
      await expect(page.getByText('메일 서비스 접수', { exact: true })).toBeVisible({
        timeout: 1000,
      });
    }).toPass({ timeout: 30000, intervals: [1000, 2000, 3000] });
  } finally {
    await operator.close();
    await member.close();
  }
});
