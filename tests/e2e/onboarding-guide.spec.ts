import { expect, test } from '@playwright/test';
import { assertVirtualActor } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('신규 사용자는 첫 접속에서 가이드를 자동으로 보고, 건너뛴 뒤 상단 가이드로 다시 열 수 있다', async ({
  page,
  baseURL,
}) => {
  test.skip(!authorState || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1', '격리 작성자 필요');
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  assertVirtualActor('author', (await identity.json()).data);

  const initialSettings = await page.request.get(`${base}/api/v1/settings`, {
    maxRedirects: 0,
  });
  expect(initialSettings.status()).toBe(200);
  const initialProgress = (await initialSettings.json()).data.guide_progress;
  const initialStep: number = initialProgress.step;
  const stepTitles = ['작업 공간', '업무 흐름', '새 업무', '내 체크리스트', '검토와 기본값'];

  const writes: Array<{ path: string; body?: unknown }> = [];
  page.on('request', (request) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return;
    const path = new URL(request.url()).pathname;
    writes.push({
      path,
      body: path === '/api/v1/settings/guide-progress' ? request.postDataJSON() : undefined,
    });
  });

  const guide = page.getByRole('dialog');
  if (!initialProgress.completed && !initialProgress.skipped) {
    // AT-21: 완료·건너뛰기 기록이 없는 신규 사용자는 첫 접속에서 가이드가 자동으로 열린다.
    await page.goto(`${base}/`);
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide.getByRole('heading', { name: stepTitles[initialStep - 1] })).toBeVisible();
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    await expect(guide).toHaveCount(0);
    const skipped = await page.request.get(`${base}/api/v1/settings`, { maxRedirects: 0 });
    expect(skipped.status()).toBe(200);
    expect((await skipped.json()).data.guide_progress).toMatchObject({
      step: initialStep,
      completed: false,
      skipped: true,
    });
  }

  await page.goto(`${base}/`);
  await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
  await expect(guide).toHaveCount(0);
  await page.getByRole('link', { name: '가이드', exact: true }).click();
  await expect(guide.getByRole('heading', { name: stepTitles[initialStep - 1] })).toBeVisible();
  for (let step = initialStep; step > 1; step -= 1) {
    await guide.getByRole('button', { name: '이전' }).click();
    await expect(guide.getByRole('heading', { name: stepTitles[step - 2] })).toBeVisible();
  }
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

  await guide.getByRole('button', { name: '이전' }).click();
  await expect(guide.getByRole('heading', { name: '작업 공간' })).toBeVisible();
  await expect(guide.getByRole('button', { name: '이전' })).toBeDisabled();

  for (const title of stepTitles.slice(1)) {
    await guide.getByRole('button', { name: '다음 영역 보기' }).click();
    await expect(guide.getByRole('heading', { name: title })).toBeVisible();
  }
  await guide.getByRole('button', { name: '가이드 완료' }).click();
  await expect(guide).toHaveCount(0);

  const completedSettings = await page.request.get(`${base}/api/v1/settings`, {
    maxRedirects: 0,
  });
  expect(completedSettings.status()).toBe(200);
  expect((await completedSettings.json()).data.guide_progress).toMatchObject({
    step: 5,
    completed: true,
    skipped: false,
  });
  expect(writes.length).toBeGreaterThan(0);
  const allowedWrites = ['/api/v1/settings/guide-progress', '/api/v1/devices/heartbeat'];
  const businessWrites = writes.filter(({ path }) => !allowedWrites.includes(path));
  expect(
    businessWrites.map(({ path }) => path),
    '가이드 중 업무 변경 요청이 없어야 한다',
  ).toEqual([]);
  const guideWrites = writes.filter(({ path }) => path === '/api/v1/settings/guide-progress');
  expect(guideWrites.length).toBeGreaterThan(0);
  expect(
    guideWrites.every(({ body }) => {
      if (!body || typeof body !== 'object') return false;
      return Object.keys(body).every((key) => ['step', 'completed', 'skipped'].includes(key));
    }),
  ).toBe(true);
});
