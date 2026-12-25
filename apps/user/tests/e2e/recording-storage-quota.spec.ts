import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { localChromiumOnly, remoteBrowser } from './support/browser-conditions';
import { assertIsolatedApiComposeTarget } from './support/docker-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const backendProject = process.env.HAEJWO_BACKEND_PROJECT;
const backendComposeFile = process.env.E2E_BACKEND_COMPOSE_FILE;

test.use({
  storageState: authorState || { cookies: [], origins: [] },
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

test('저장 공간이 부족하면 청크를 전송하지 않고 녹음을 중단한다', async ({ page, baseURL }) => {
  test.skip(remoteBrowser, localChromiumOnly);
  test.setTimeout(60_000);
  if (process.env.E2E_ALLOW_MUTATIONS !== '1' || !authorState) {
    throw new Error('격리 실행과 가상 작성자 세션이 필요합니다.');
  }

  const base = await verifyIsolatedServer(baseURL || '', runId);
  assertIsolatedApiComposeTarget(backendProject || '', runId || '', backendComposeFile || '');
  await page.addInitScript(() => {
    Object.defineProperty(navigator.storage, 'estimate', {
      configurable: true,
      value: async () => ({ quota: 0, usage: 0 }),
    });
  });

  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  const user = (await identity.json()).data as { id: string; email: string };
  expect(user.email).toBe('author@example.test');
  expect(user.id).toMatch(/^[a-f0-9-]{36}$/i);
  const initialDashboard = await page.request.get(`${base}/api/v1/dashboard`, {
    maxRedirects: 0,
  });
  expect(initialDashboard.status()).toBe(200);
  expect((await initialDashboard.json()).data.active_run).toBeNull();

  let createdRunId: string | undefined;
  let createdRecordingId: string | undefined;
  let testError: unknown;
  let cleanupError: unknown;
  try {
    await page.goto('/');
    const skipGuide = page.getByRole('button', { name: '건너뛰기' });
    if (await skipGuide.isVisible()) await skipGuide.click();
    await page.getByLabel('보고 양식').selectOption({ label: '주간 업무 보고서 · v1' });
    await page.getByRole('button', { name: '녹음으로 시작' }).click();
    const workflowStarted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/workflows' &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: '선택한 업무 시작' }).click();
    const workflowResponse = await workflowStarted;
    expect(workflowResponse.status()).toBe(201);
    createdRunId = ((await workflowResponse.json()).data as { run?: { id?: string } }).run?.id;
    expect(createdRunId).toMatch(/^[a-f0-9-]{36}$/i);

    const recordingMode = page.getByRole('checkbox', { name: '녹음', exact: true });
    if (!(await recordingMode.isChecked())) await recordingMode.check();
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급', exact: true })
      .getByRole('radio', { name: '일반', exact: true })
      .check();
    await page.getByRole('checkbox', { name: '녹음·서버 전송 및 음성 처리에 동의' }).check();
    const recordingRequests: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (
        /\/api\/v1\/runs\/[^/]+\/recordings$/.test(path) ||
        /\/api\/v1\/recordings\/[^/]+\/chunks\/\d+$/.test(path)
      ) {
        recordingRequests.push(`${request.method()} ${path}`);
      }
    });

    const recordingStarted = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/runs/${createdRunId}/recordings`,
    );
    await page.getByRole('button', { name: '녹음 시작' }).click();
    const startResponse = await recordingStarted;
    expect(startResponse.status()).toBe(201);
    createdRecordingId = ((await startResponse.json()).data as { id: string }).id;
    expect(createdRecordingId).toMatch(/^[a-f0-9-]{36}$/i);

    const interrupted = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/recordings/${createdRecordingId}/interrupt`,
    );
    await expect(
      page.getByRole('status').filter({ hasText: '저장 공간/오류로 녹음을 중단합니다.' }),
    ).toBeVisible({ timeout: 15_000 });
    expect((await interrupted).ok()).toBe(true);

    const recordingResponse = await page.request.get(
      `${base}/api/v1/recordings/${createdRecordingId}`,
      { maxRedirects: 0 },
    );
    expect(recordingResponse.ok()).toBe(true);
    const recording = (await recordingResponse.json()).data;
    expect(recording.status).toBe('interrupted');
    expect(recording.received_sequences).toEqual([]);
    expect(recordingRequests).toEqual([`POST /api/v1/runs/${createdRunId}/recordings`]);
  } catch (error) {
    testError = error;
  }

  try {
    if (createdRecordingId) {
      const csrfResponse = await page.request.get(`${base}/api/v1/me`);
      const csrf = csrfResponse.headers()['x-csrf-token'];
      if (!csrfResponse.ok() || !csrf)
        throw new Error('테스트 녹음을 정리할 가상 작성자 세션을 확인하지 못했습니다.');
      const recordingResponse = await page.request.get(
        `${base}/api/v1/recordings/${createdRecordingId}`,
      );
      if (recordingResponse.ok()) {
        const recording = (await recordingResponse.json()).data as { status?: string };
        if (recording.status === 'recording' || recording.status === 'uploading') {
          const interrupted = await page.request.post(
            `${base}/api/v1/recordings/${createdRecordingId}/interrupt`,
            {
              data: {},
              headers: {
                Origin: new URL(base).origin,
                'X-CSRF-Token': csrf,
                'X-Haejwo-User': user.id,
                'Idempotency-Key': randomUUID(),
              },
            },
          );
          if (!interrupted.ok()) throw new Error('테스트 녹음 정리에 실패했습니다.');
        }
      }
    }

    const dashboard = await page.request.get(`${base}/api/v1/dashboard`);
    if (!dashboard.ok()) throw new Error('테스트 실행 후 작성자 슬롯을 확인하지 못했습니다.');
    const activeRun = (await dashboard.json()).data.active_run as { id?: string } | null;
    if (activeRun?.id && activeRun.id !== createdRunId) {
      throw new Error('작성자 슬롯이 테스트 생성 업무와 달라 정리를 중단했습니다.');
    }
    if (activeRun?.id && createdRunId) {
      const csrfResponse = await page.request.get(`${base}/api/v1/me`);
      const csrf = csrfResponse.headers()['x-csrf-token'];
      if (!csrfResponse.ok() || !csrf) throw new Error('테스트 업무를 정리할 세션이 없습니다.');
      const ended = await page.request.post(`${base}/api/v1/runs/${createdRunId}/end`, {
        data: {},
        headers: {
          Origin: new URL(base).origin,
          'X-CSRF-Token': csrf,
          'X-Haejwo-User': user.id,
          'Idempotency-Key': randomUUID(),
        },
      });
      if (!ended.ok()) throw new Error('저장 한도 E2E가 만든 업무를 정리하지 못했습니다.');
    }
  } catch (error) {
    cleanupError = error;
  }

  if (testError && cleanupError) {
    throw new AggregateError(
      [testError, cleanupError],
      '저장 한도 시나리오와 정리가 모두 실패했습니다.',
    );
  }
  if (testError) throw testError;
  if (cleanupError) throw cleanupError;
});
