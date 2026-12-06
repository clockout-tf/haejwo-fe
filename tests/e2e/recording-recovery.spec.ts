import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import {
  assertExecutionRunId,
  assertVirtualActor,
  validateReportTestTarget,
} from './report-isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID || '';
const backendProject = process.env.HAEJWO_BACKEND_PROJECT || '';

async function countLocalRecords(page: Page, userId: string, kind: string) {
  return page.evaluate(
    async ({ expectedUserId, expectedKind }) => {
      const request = indexedDB.open('haejwo-browser-v1', 1);
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const rows = await new Promise<Array<{ userId: string; kind: string }>>((resolve, reject) => {
        const transaction = database.transaction('records', 'readonly');
        const query = transaction.objectStore('records').getAll();
        query.onsuccess = () => resolve(query.result);
        query.onerror = () => reject(query.error);
      });
      database.close();
      return rows.filter((row) => row.userId === expectedUserId && row.kind === expectedKind)
        .length;
    },
    { expectedUserId: userId, expectedKind: kind },
  );
}

test.use({
  storageState: authorState || { cookies: [], origins: [] },
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

test('녹음 전송이 끊긴 뒤 새로고침해 IndexedDB 조각을 복구한다', async ({ page, baseURL }) => {
  test.setTimeout(60_000);
  if (process.env.E2E_ALLOW_MUTATIONS !== '1' || !authorState) {
    throw new Error('격리 실행과 가상 작성자 세션이 필요합니다.');
  }

  const base = validateReportTestTarget(baseURL || '', runId, backendProject);
  const isolation = await page.request.get(new URL('/test/isolation', base).toString(), {
    headers: { 'X-Test-Key': 'local-test-only' },
    maxRedirects: 0,
  });
  expect(isolation.status()).toBe(200);
  assertExecutionRunId((await isolation.json()).run_id, runId);

  const identity = await page.request.get(new URL('/api/v1/me', base).toString(), {
    maxRedirects: 0,
  });
  expect(identity.status()).toBe(200);
  const userId = assertVirtualActor('author', (await identity.json()).data);
  await page.context().grantPermissions(['microphone'], { origin: base.origin });

  await page.route('**/api/v1/recordings/*/chunks/*', (route) => route.abort());
  await page.goto('/');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();
  await page.getByRole('button', { name: '녹음으로 시작' }).click();
  await page.getByRole('button', { name: '선택한 업무 시작' }).click();

  const recordingMode = page.getByRole('checkbox', { name: '녹음', exact: true });
  if (!(await recordingMode.isChecked())) await recordingMode.check();
  await page.getByRole('checkbox', { name: '녹음·서버 전송 및 음성 처리에 동의' }).check();
  const started = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/api\/v1\/runs\/[^/]+\/recordings$/.test(response.url()),
  );
  await page.getByRole('button', { name: '녹음 시작' }).click();
  const startResponse = await started;
  expect(startResponse.status()).toBe(201);
  const recordingId = ((await startResponse.json()).data as { id: string }).id;

  await expect
    .poll(() => countLocalRecords(page, userId, 'audio'), { timeout: 15_000 })
    .toBeGreaterThan(0);

  await page.getByRole('button', { name: '녹음 종료' }).click();
  const recoveryButton = page.getByRole('button', { name: '저장 구간 복구' });
  await expect(recoveryButton).toBeVisible();
  await page.unroute('**/api/v1/recordings/*/chunks/*');
  await page.reload();
  await expect(page.getByRole('button', { name: '저장 구간 복구' })).toBeVisible();

  const recovered = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      response.url().includes(`/api/v1/recordings/${recordingId}/chunks/`),
  );
  await page.getByRole('button', { name: '저장 구간 복구' }).click();
  expect((await recovered).ok()).toBe(true);
  await expect(
    page.getByText('저장된 녹음 전송 및 전사 등록 요청 완료. 전사 상태를 확인하세요.'),
  ).toBeVisible();

  const serverState = await page.request.get(
    new URL(`/api/v1/recordings/${recordingId}`, base).toString(),
    { maxRedirects: 0 },
  );
  expect(serverState.ok()).toBe(true);
  expect((await serverState.json()).data.status).toBe('ready');
  await expect.poll(() => countLocalRecords(page, userId, 'audio')).toBe(0);
  await expect.poll(() => countLocalRecords(page, userId, 'recording')).toBe(0);
});
