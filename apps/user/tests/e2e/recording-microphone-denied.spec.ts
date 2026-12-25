import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { assertIsolatedApiComposeTarget } from './support/docker-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const backendProject = process.env.HAEJWO_BACKEND_PROJECT;
const backendComposeFile = process.env.E2E_BACKEND_COMPOSE_FILE;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('마이크 권한 거부 시 녹음을 만들지 않고 다시 시도할 수 있다', async ({
  page,
  baseURL,
}, testInfo) => {
  test.setTimeout(90_000);
  test.skip(
    !authorState || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리 실행과 가상 작성자 세션이 필요합니다.',
  );

  const base = await verifyIsolatedServer(baseURL || '', runId);
  assertIsolatedApiComposeTarget(backendProject || '', runId || '', backendComposeFile || '');

  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  const user = (await identity.json()).data;
  expect(user.email).toBe('author@example.test');
  expect(user.id).toMatch(/^[a-f0-9-]{36}$/i);

  const dashboardResponse = await page.request.get(`${base}/api/v1/dashboard`, {
    maxRedirects: 0,
  });
  expect(dashboardResponse.status()).toBe(200);
  expect((await dashboardResponse.json()).data.active_run).toBeNull();

  const recordingRequests: Array<{ method: string; pathname: string }> = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (
      /\/api\/v1\/runs\/[^/]+\/recordings$/.test(pathname) ||
      /\/api\/v1\/recordings\/[^/]+\/chunks\/\d+$/.test(pathname)
    )
      recordingRequests.push({ method: request.method(), pathname });
  });

  let createdRunId: string | undefined;
  let createdRecordingId: string | undefined;
  let duplicateChunkStatus: number | undefined;
  let duplicateChunkSequences: number[] | undefined;
  let testError: unknown;
  let cleanupError: unknown;
  try {
    // Headless Chromium reports no audio device; model only the browser's denial exception.
    await page.addInitScript(() => {
      const testState = window as Window & { microphoneRequestCount?: number };
      testState.microphoneRequestCount = 0;
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        configurable: true,
        value: () => {
          testState.microphoneRequestCount = (testState.microphoneRequestCount ?? 0) + 1;
          if (testState.microphoneRequestCount === 1)
            return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
          const audioContext = new AudioContext();
          const oscillator = audioContext.createOscillator();
          const destination = audioContext.createMediaStreamDestination();
          oscillator.connect(destination);
          oscillator.start();
          (testState as Window & { testAudioContext?: AudioContext }).testAudioContext =
            audioContext;
          return Promise.resolve(destination.stream);
        },
      });
    });
    await page.route('**/api/v1/recordings/*/chunks/*', async (route) => {
      const response = await route.fetch();
      if (duplicateChunkStatus === undefined) {
        const duplicate = await route.fetch();
        duplicateChunkStatus = duplicate.status();
        if (duplicate.ok()) {
          const body = await duplicate.json();
          duplicateChunkSequences = (body.data as { received_sequences: number[] })
            .received_sequences;
        }
      }
      await route.fulfill({ response });
    });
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
    const created = await workflowStarted;
    expect(created.ok()).toBe(true);
    createdRunId = ((await created.json()).data as { run?: { id?: string } }).run?.id;
    expect(createdRunId, '테스트가 만든 업무 ID를 확인합니다.').toBeTruthy();
    await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).toBeVisible();
    await expect(page.locator('#active-panel .run-progress [aria-current="step"]')).toContainText(
      '자료 준비',
    );
    await expect(page.locator('#active-panel').getByText('자료 확보 중')).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath('recording-active-workflow.png'),
      fullPage: true,
    });

    const recordingMode = page.getByRole('checkbox', { name: '녹음', exact: true });
    if (!(await recordingMode.isChecked())) await recordingMode.check();
    await page.getByRole('checkbox', { name: '녹음·서버 전송 및 음성 처리에 동의' }).check();
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급' })
      .getByText('일반', { exact: true })
      .click();
    const startButton = page.getByRole('button', { name: '녹음 시작' });
    await startButton.click();

    const permissionError = page
      .locator('.error[role="alert"]')
      .filter({ hasText: '마이크 권한이 거부되었습니다.' });
    await expect(permissionError).toContainText('마이크 권한이 거부되었습니다.');
    await expect(permissionError).toContainText(
      '브라우저 사이트 설정에서 마이크를 허용한 뒤 다시 시도합니다.',
    );
    await expect(startButton).toBeEnabled();
    expect(recordingRequests).toEqual([]);

    const startRecording = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/runs/${createdRunId}/recordings`,
    );
    await startButton.click();
    const started = await startRecording;
    expect(started.status()).toBe(201);
    createdRecordingId = ((await started.json()).data as { id: string }).id;
    expect(createdRecordingId).toMatch(/^[a-f0-9-]{36}$/i);
    expect(
      await page.evaluate(
        () => (window as Window & { microphoneRequestCount?: number }).microphoneRequestCount,
      ),
    ).toBe(2);

    const firstChunkRequest = page.waitForRequest(
      (request) =>
        request.method() === 'PUT' &&
        new URL(request.url()).pathname.startsWith(
          `/api/v1/recordings/${createdRecordingId}/chunks/`,
        ),
    );
    const firstChunkResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname.startsWith(
          `/api/v1/recordings/${createdRecordingId}/chunks/`,
        ),
    );
    const chunkRequest = await firstChunkRequest;
    const chunkResponse = await firstChunkResponse;
    expect(chunkResponse.status()).toBe(200);
    expect(await chunkRequest.postDataBuffer()).toBeTruthy();
    expect(duplicateChunkStatus).toBe(200);
    expect(duplicateChunkSequences).toEqual([0]);

    const finish = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/recordings/${createdRecordingId}/finish`,
    );
    await page.getByRole('button', { name: '녹음 종료' }).click();
    await page.getByRole('button', { name: '종료하고 저장' }).click();
    expect((await finish).ok()).toBe(true);
    const recordingResponse = await page.request.get(
      `${base}/api/v1/recordings/${createdRecordingId}`,
    );
    expect(recordingResponse.ok()).toBe(true);
    const recording = (await recordingResponse.json()).data;
    expect(recording.status).toBe('ready');
    expect(recording.received_sequences[0]).toBe(0);
    expect(recording.received_sequences).toEqual(
      recording.received_sequences.map((_: number, index: number) => index),
    );
    expect(recording.missing_ranges).toEqual([]);
    expect(recordingRequests).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          method: 'POST',
          pathname: `/api/v1/runs/${createdRunId}/recordings`,
        }),
        expect.objectContaining({
          method: 'PUT',
          pathname: `/api/v1/recordings/${createdRecordingId}/chunks/0`,
        }),
      ]),
    );
  } catch (error) {
    testError = error;
  }

  try {
    if (createdRecordingId) {
      const recordingResponse = await page.request.get(
        `${base}/api/v1/recordings/${createdRecordingId}`,
      );
      if (recordingResponse.ok()) {
        const recording = (await recordingResponse.json()).data as { status?: string };
        if (recording.status === 'recording' || recording.status === 'uploading') {
          const csrfResponse = await page.request.get(`${base}/api/v1/me`);
          const csrf = csrfResponse.headers()['x-csrf-token'];
          if (!csrfResponse.ok() || !csrf)
            throw new Error('테스트 녹음을 중단할 세션을 확인하지 못했습니다.');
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
      if (!csrfResponse.ok() || !csrf) throw new Error('테스트 실행을 정리할 세션이 없습니다.');
      // 저장한 녹음의 전사가 끝나기 전에는 종료가 잠시 거절될 수 있다.
      await expect
        .poll(
          async () => {
            const ended = await page.request.post(`${base}/api/v1/runs/${createdRunId}/end`, {
              data: {},
              headers: {
                Origin: new URL(base).origin,
                'X-CSRF-Token': csrf,
                'X-Haejwo-User': user.id,
                'Idempotency-Key': randomUUID(),
              },
            });
            return ended.ok() || (await ended.json()).error?.code;
          },
          { message: '마이크 권한 E2E가 만든 미승인 업무를 정리합니다.', timeout: 30_000 },
        )
        .toBe(true);
    }
  } catch (error) {
    cleanupError = error;
  }

  if (testError && cleanupError) {
    throw new AggregateError(
      [testError, cleanupError],
      '마이크 권한 시나리오와 정리가 모두 실패했습니다.',
    );
  }
  if (testError) throw testError;
  if (cleanupError) throw cleanupError;
});
