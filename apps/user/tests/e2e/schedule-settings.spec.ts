import { expect, test } from '@playwright/test';
import { assertVirtualActor } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('작성자는 정기 보고 일정을 등록·변경·비활성화하고 저장된 설정을 다시 확인한다', async ({
  page,
  baseURL,
}) => {
  test.skip(
    !authorState || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리된 작성자 세션과 변경 허용이 필요합니다.',
  );

  const base = await verifyIsolatedServer(baseURL || '', runId);
  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status(), '격리 작성자 세션을 확인합니다.').toBe(200);
  assertVirtualActor('author', (await identity.json()).data);

  const scheduledAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const scheduledTime = scheduledAt.toISOString().slice(11, 16);
  scheduledAt.setUTCMinutes(scheduledAt.getUTCMinutes() + 1);
  const updatedTime = scheduledAt.toISOString().slice(11, 16);

  await page.goto(`${base}/mypage?section=report`);
  const schedulePanel = page
    .getByRole('heading', { name: '정기 보고', exact: true })
    .locator('..')
    .locator('..');
  await schedulePanel.getByRole('button', { name: '일정 등록' }).click();

  const createForm = page.getByRole('dialog').filter({
    has: page.getByRole('button', { name: '정기 일정 저장' }),
  });
  await createForm.getByLabel('반복 주기').selectOption('daily');
  await createForm.getByLabel('실행 시각', { exact: true }).fill(scheduledTime);
  await createForm.getByText('시간대와 보고 기간').click();
  await createForm.getByLabel('시간대', { exact: true }).fill('UTC');
  await createForm.getByLabel('등록 후 일정 활성화').check();

  const createResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/schedules') && response.request().method() === 'POST',
  );
  await createForm.getByRole('button', { name: '정기 일정 저장' }).click();
  expect((await createResponse).status()).toBe(201);

  let scheduleEntry = schedulePanel
    .locator('.item')
    .filter({ hasText: `매일 · ${scheduledTime} · UTC · 활성` });
  await expect(scheduleEntry).toHaveCount(1);
  await scheduleEntry.getByRole('button', { name: '일정 설정 / 회차' }).click();

  const updateForm = scheduleEntry.getByRole('button', { name: '일정 변경' }).locator('xpath=..');
  await updateForm.getByLabel('사용자 시간대의 예정 실행 시각').fill(updatedTime);
  await updateForm.getByLabel('활성화').uncheck();

  const updateResponse = page.waitForResponse(
    (response) =>
      /\/api\/v1\/schedules\/[^/]+$/.test(response.url()) &&
      response.request().method() === 'PATCH',
  );
  await updateForm.getByRole('button', { name: '일정 변경' }).click();
  expect((await updateResponse).status()).toBe(200);

  scheduleEntry = schedulePanel
    .locator('.item')
    .filter({ hasText: `매일 · ${updatedTime} · UTC · 비활성` });
  await expect(scheduleEntry).toHaveCount(1);
  await page.reload();

  scheduleEntry = page
    .getByRole('heading', { name: '정기 보고', exact: true })
    .locator('..')
    .locator('..')
    .locator('.item')
    .filter({ hasText: `매일 · ${updatedTime} · UTC · 비활성` });
  await expect(scheduleEntry).toHaveCount(1);
});
