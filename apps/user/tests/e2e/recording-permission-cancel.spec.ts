import { expect, test } from '@playwright/test';
import { releaseRecordingRun } from './support/actor';
import { localChromiumOnly, remoteBrowser } from './support/browser-conditions';
import { assertIsolatedApiComposeTarget } from './support/docker-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const backendProject = process.env.HAEJWO_BACKEND_PROJECT;
const backendComposeFile = process.env.E2E_BACKEND_COMPOSE_FILE;
type MicrophoneProbe = {
  pending: Array<(stream: MediaStream) => void>;
  trackStops: number[];
  recorderStarts: number;
  requestCount: number;
};
declare global {
  interface Window {
    microphoneProbe: MicrophoneProbe;
    resolveMicrophoneRequest: (index: number) => void;
  }
}

test.use({
  storageState: authorState || { cookies: [], origins: [] },
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

test('마이크 권한 대기 중 입력 해제와 홈으로 돌아가기는 늦은 스트림을 정리하고 재시작할 수 있다', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000);
  test.skip(remoteBrowser, localChromiumOnly);
  test.skip(
    !authorState || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리 실행과 가상 작성자 세션이 필요합니다.',
  );

  const base = await verifyIsolatedServer(baseURL || '', runId);
  assertIsolatedApiComposeTarget(backendProject || '', runId || '', backendComposeFile || '');
  await page.context().grantPermissions(['microphone'], { origin: new URL(base).origin });
  await page.addInitScript(() => {
    const probe: MicrophoneProbe = {
      pending: [],
      trackStops: [],
      recorderStarts: 0,
      requestCount: 0,
    };
    window.microphoneProbe = probe;
    window.resolveMicrophoneRequest = (index) => {
      const track = { stop: () => (probe.trackStops[index] += 1) };
      probe.pending[index]?.({ getTracks: () => [track] } as unknown as MediaStream);
    };
    const originalGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const trackRequestIndexes = new WeakMap<MediaStreamTrack, number>();
    const originalTrackStop = MediaStreamTrack.prototype.stop;
    MediaStreamTrack.prototype.stop = function () {
      const index = trackRequestIndexes.get(this);
      if (index !== undefined) probe.trackStops[index] += 1;
      return originalTrackStop.call(this);
    };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: (constraints: MediaStreamConstraints) => {
        const index = probe.requestCount++;
        probe.trackStops[index] = 0;
        if (index < 3)
          return new Promise<MediaStream>((resolve) => {
            probe.pending.push(resolve);
          });
        return originalGetUserMedia(constraints).then((media) => {
          media.getTracks().forEach((track) => {
            trackRequestIndexes.set(track, index);
          });
          return media;
        });
      },
    });
    const originalRecorderStart = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (timeslice?: number) {
      probe.recorderStarts += 1;
      if (timeslice === undefined) return originalRecorderStart.call(this);
      return originalRecorderStart.call(this, timeslice);
    };
  });

  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  expect((await identity.json()).data.email).toBe('author@example.test');
  const initialDashboard = await page.request.get(`${base}/api/v1/dashboard`, {
    maxRedirects: 0,
  });
  expect(initialDashboard.status()).toBe(200);
  expect((await initialDashboard.json()).data.active_run).toBeNull();

  let createdRunId: string | undefined;
  let createdRecordingId: string | undefined;
  let testError: unknown;
  let cleanupError: unknown;
  let releasePendingStart = () => {};
  try {
    const recordingRequests: string[] = [];
    let holdNextStart = false;
    let notifyStartRequest: () => void = () => {};
    let releaseStartRequest: () => void = () => {};
    const startRequestSeen = new Promise<void>((resolve) => {
      notifyStartRequest = resolve;
    });
    const startRequestGate = new Promise<void>((resolve) => {
      releaseStartRequest = resolve;
      releasePendingStart = resolve;
    });
    await page.route('**/api/v1/runs/*/recordings', async (route) => {
      if (holdNextStart) {
        holdNextStart = false;
        notifyStartRequest();
        await startRequestGate;
      }
      await route.continue();
    });
    page.on('request', (request) => {
      const pathname = new URL(request.url()).pathname;
      if (request.method() === 'POST' && /\/api\/v1\/runs\/[^/]+\/recordings$/.test(pathname))
        recordingRequests.push(pathname);
    });

    await page.goto('/');
    const skipGuide = page.getByRole('button', { name: '건너뛰기' });
    if (await skipGuide.isVisible()) await skipGuide.click();
    await page.getByLabel('보고 양식').selectOption({ label: '주간 업무 보고서 · v1' });
    await page.getByRole('button', { name: '녹음으로 시작' }).click();
    await page
      .getByRole('dialog')
      .getByRole('checkbox', { name: /직접 파일 입력/ })
      .check();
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
    const consent = page.getByRole('checkbox', {
      name: '녹음·서버 전송 및 음성 처리에 동의',
    });
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급' })
      .getByText('일반', { exact: true })
      .click();
    await consent.check();
    const permissionWait = page.getByRole('status').filter({ hasText: '녹음 시작 대기 중' });
    await page.getByRole('button', { name: '녹음 시작' }).click();
    await expect(permissionWait).toBeVisible();
    await expect(recordingMode).toBeEnabled();
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.pending.length)).toBe(1);

    await page.getByRole('checkbox', { name: '직접 파일 입력', exact: true }).uncheck();
    await expect(permissionWait).toHaveCount(0);
    await page.evaluate(() => window.resolveMicrophoneRequest(0));
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.trackStops[0])).toBe(1);
    await page.waitForTimeout(500);
    expect(recordingRequests).toEqual([]);
    expect(await page.evaluate(() => window.microphoneProbe.recorderStarts)).toBe(0);

    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급' })
      .getByText('일반', { exact: true })
      .click();
    await consent.check();
    await page.getByRole('button', { name: '녹음 시작' }).click();
    await expect(permissionWait).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.pending.length)).toBe(2);
    await recordingMode.uncheck();
    await expect(permissionWait).toHaveCount(0);
    await page.evaluate(() => window.resolveMicrophoneRequest(1));
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.trackStops[1])).toBe(1);
    await page.waitForTimeout(500);
    expect(recordingRequests).toEqual([]);
    expect(await page.evaluate(() => window.microphoneProbe.recorderStarts)).toBe(0);

    await recordingMode.check();
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급' })
      .getByText('일반', { exact: true })
      .click();
    await consent.check();
    await page.getByRole('button', { name: '녹음 시작' }).click();
    await expect(permissionWait).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.pending.length)).toBe(3);
    await page.getByRole('button', { name: '홈으로 돌아가기' }).click();
    await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).toHaveCount(0);
    await page.evaluate(() => window.resolveMicrophoneRequest(2));
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.trackStops[2])).toBe(1);
    await page.waitForTimeout(500);
    expect(recordingRequests).toEqual([]);
    expect(await page.evaluate(() => window.microphoneProbe.recorderStarts)).toBe(0);

    const reopenRun = page.getByRole('link', { name: '진행 중인 업무 전체 보기' });
    await expect(reopenRun).toBeVisible();
    await reopenRun.click();
    await expect(page).toHaveURL(/view=active/);
    await page
      .getByRole('region', { name: '진행 중인 업무 목록' })
      .getByRole('button', { name: '업무 열기', exact: true })
      .click();
    const restartedMode = page.getByRole('checkbox', { name: '녹음', exact: true });
    if (!(await restartedMode.isChecked())) await restartedMode.check();
    const restartedConsent = page.getByRole('checkbox', {
      name: '녹음·서버 전송 및 음성 처리에 동의',
    });
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급' })
      .getByText('일반', { exact: true })
      .click();
    await restartedConsent.check();

    holdNextStart = true;
    const recordingStarted = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/runs/${createdRunId}/recordings`,
    );
    await page.getByRole('button', { name: '녹음 시작' }).click();
    await startRequestSeen;
    await expect(restartedMode).toBeEnabled();
    await restartedMode.uncheck();
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.trackStops[3])).toBe(1);
    const interrupted = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/v1\/recordings\/[^/]+\/interrupt$/.test(new URL(response.url()).pathname),
    );
    releaseStartRequest();
    const recordingResponse = await recordingStarted;
    expect(recordingResponse.status()).toBe(201);
    createdRecordingId = ((await recordingResponse.json()).data as { id: string }).id;
    expect((await interrupted).ok()).toBe(true);
    const interruptedRecording = await page.request.get(
      `${base}/api/v1/recordings/${createdRecordingId}`,
    );
    expect((await interruptedRecording.json()).data.status).toBe('interrupted');
    expect(await page.evaluate(() => window.microphoneProbe.recorderStarts)).toBe(0);

    await restartedMode.check();
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급' })
      .getByText('일반', { exact: true })
      .click();
    await restartedConsent.check();
    const recordingStartedAgain = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/runs/${createdRunId}/recordings`,
    );
    await page.getByRole('button', { name: '녹음 시작' }).click();
    const recordingResponseAgain = await recordingStartedAgain;
    expect(recordingResponseAgain.status()).toBe(201);
    createdRecordingId = ((await recordingResponseAgain.json()).data as { id: string }).id;
    await expect.poll(() => page.evaluate(() => window.microphoneProbe.recorderStarts)).toBe(1);
    await expect(restartedMode).toBeDisabled();

    const chunkReceived = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname.startsWith(
          `/api/v1/recordings/${createdRecordingId}/chunks/`,
        ),
    );
    await chunkReceived;
    const finished = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/recordings/${createdRecordingId}/finish`,
    );
    await page.getByRole('button', { name: '녹음 종료' }).click();
    await page.getByRole('button', { name: '종료하고 저장' }).click();
    expect((await finished).ok()).toBe(true);
    const finalRecording = await page.request.get(
      `${base}/api/v1/recordings/${createdRecordingId}`,
    );
    expect(finalRecording.ok()).toBe(true);
    expect((await finalRecording.json()).data.status).toBe('ready');
    expect(recordingRequests).toEqual([
      `/api/v1/runs/${createdRunId}/recordings`,
      `/api/v1/runs/${createdRunId}/recordings`,
    ]);
  } catch (error) {
    testError = error;
  }

  try {
    releasePendingStart();
    await releaseRecordingRun(authorState || '', 'author', createdRunId, createdRecordingId);
  } catch (error) {
    cleanupError = error;
  }

  if (testError && cleanupError)
    throw new AggregateError(
      [testError, cleanupError],
      '녹음 취소 시나리오와 정리가 모두 실패했습니다.',
    );
  if (testError) throw testError;
  if (cleanupError) throw cleanupError;
});
