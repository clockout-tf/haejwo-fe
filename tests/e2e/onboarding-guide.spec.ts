import { expect, test } from '@playwright/test';
import { assertVirtualActor } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('사용자는 상단 가이드에서 안내를 진행하고 건너뛴 뒤 다시 열 수 있다', async ({
  page,
  baseURL,
}) => {
  test.skip(!authorState || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1', '격리 작성자 필요');
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  assertVirtualActor('author', (await identity.json()).data);

  await page.goto(`${base}/`);
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: '가이드', exact: true }).click();

  const guide = page.getByRole('dialog');
  await expect(guide.getByRole('heading', { name: '작업 공간' })).toBeVisible();
  await guide.getByRole('button', { name: '다음 영역 보기' }).click();
  await expect(guide.getByRole('heading', { name: '업무 흐름' })).toBeVisible();
  await guide.getByRole('button', { name: '건너뛰기' }).click();
  await expect(guide).toHaveCount(0);

  const settings = await page.request.get(`${base}/api/v1/settings`, { maxRedirects: 0 });
  expect(settings.status()).toBe(200);
  expect((await settings.json()).data.guide_progress).toMatchObject({
    step: 2,
    completed: false,
    skipped: true,
  });
  await page.reload();
  await expect(guide).toHaveCount(0);
  await page.getByRole('link', { name: '가이드', exact: true }).click();
  await expect(guide.getByRole('heading', { name: '업무 흐름' })).toBeVisible();
});
