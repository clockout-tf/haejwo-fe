import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, type Page, test } from '@playwright/test';
import { assertVirtualActor, validateReportTestTarget } from './report-isolation';
import { localChromiumOnly, remoteBrowser } from './support/browser-conditions';
import { assertIsolatedApiComposeTarget } from './support/docker-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID || '';
const backendProject = process.env.HAEJWO_BACKEND_PROJECT || '';
const backendComposeFile = process.env.E2E_BACKEND_COMPOSE_FILE || '';

async function localAudioKeys(page: Page, userId: string, recordingId: string) {
  return page.evaluate(
    async ({ expectedUserId, expectedRecordingId }) => {
      const request = indexedDB.open('haejwo-browser-v1', 1);
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const rows = await new Promise<Array<{ key: string; userId: string; kind: string }>>(
        (resolve, reject) => {
          const transaction = database.transaction('records', 'readonly');
          const query = transaction.objectStore('records').getAll();
          query.onsuccess = () => resolve(query.result);
          query.onerror = () => reject(query.error);
        },
      );
      database.close();
      return rows
        .filter(
          (row) =>
            row.userId === expectedUserId &&
            row.kind === 'audio' &&
            row.key.startsWith(`${expectedUserId}:audio:${expectedRecordingId}:`),
        )
        .map((row) => row.key);
    },
    { expectedUserId: userId, expectedRecordingId: recordingId },
  );
}

function chromiumProcessForProfile(profileDir: string): number {
  const processes = execFileSync('ps', ['-axo', 'pid=,command='], {
    encoding: 'utf8',
  });
  const processLine = processes
    .split('\n')
    .find((line) => line.includes(profileDir) && !line.includes('--type='));
  const processId = Number(processLine?.trim().split(/\s+/, 1)[0]);
  if (!Number.isSafeInteger(processId) || processId <= 0) {
    throw new Error('테스트 프로필을 소유한 Chromium 프로세스를 확인하지 못했습니다.');
  }
  return processId;
}

function isProcessRunning(processId: number): boolean {
  try {
    process.kill(processId, 0);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false;
    throw error;
  }
}

test('브라우저를 닫았다 다시 열어도 저장된 녹음 조각을 복구한다', async ({ baseURL }) => {
  test.skip(remoteBrowser, localChromiumOnly);
  test.setTimeout(120_000);
  if (process.env.E2E_ALLOW_MUTATIONS !== '1' || !authorState) {
    throw new Error('격리 실행과 가상 작성자 세션이 필요합니다.');
  }

  const base = validateReportTestTarget(baseURL || '', runId, backendProject);
  assertIsolatedApiComposeTarget(backendProject, runId, backendComposeFile);
  await verifyIsolatedServer(base.toString(), runId);

  const profileDir = mkdtempSync(join(tmpdir(), 'haejwo-recording-recovery-'));
  const state = JSON.parse(readFileSync(authorState, 'utf8')) as {
    cookies: Array<{
      name: string;
      value: string;
      domain: string;
      path: string;
      expires: number;
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'Lax' | 'Strict' | 'None';
    }>;
  };
  let context = await chromium.launchPersistentContext(profileDir, {
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  await context.addCookies(state.cookies);
  let page = context.pages()[0] || (await context.newPage());
  let userId: string | undefined;
  let createdRunId: string | undefined;
  let recordingId: string | undefined;
  let testError: unknown;
  let cleanupError: unknown;
  const blockedUploads: string[] = [];

  try {
    const identity = await page.request.get(new URL('/api/v1/me', base).toString(), {
      maxRedirects: 0,
    });
    expect(identity.status()).toBe(200);
    const authorId = assertVirtualActor('author', (await identity.json()).data);
    userId = authorId;
    const dashboard = await page.request.get(new URL('/api/v1/dashboard', base).toString(), {
      maxRedirects: 0,
    });
    expect(dashboard.status()).toBe(200);
    expect((await dashboard.json()).data.active_run).toBeNull();

    await context.grantPermissions(['microphone'], { origin: base.origin });
    await page.route('**/api/v1/recordings/*/chunks/*', async (route) => {
      blockedUploads.push(route.request().url());
      await route.abort();
    });
    await page.goto(base.toString());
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
    const started = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/runs/${createdRunId}/recordings`,
    );
    await page.getByRole('button', { name: '녹음 시작' }).click();
    const recordingResponse = await started;
    expect(recordingResponse.status()).toBe(201);
    const startedRecordingId = ((await recordingResponse.json()).data as { id: string }).id;
    recordingId = startedRecordingId;

    await expect
      .poll(() => localAudioKeys(page, authorId, startedRecordingId), { timeout: 15_000 })
      .not.toHaveLength(0);
    await expect.poll(() => blockedUploads.length, { timeout: 15_000 }).toBeGreaterThan(0);
    const storedSequences = (await localAudioKeys(page, authorId, startedRecordingId))
      .map((key) => Number(key.split(':').at(-1)))
      .sort((left, right) => left - right);
    expect(storedSequences).toContain(0);

    const chromiumProcessId = chromiumProcessForProfile(profileDir);
    process.kill(chromiumProcessId, 'SIGKILL');
    await expect.poll(() => isProcessRunning(chromiumProcessId)).toBe(false);
    await context.close().catch(() => undefined);
    context = await chromium.launchPersistentContext(profileDir, {
      headless: true,
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    });
    page = context.pages()[0] || (await context.newPage());
    await context.grantPermissions(['microphone'], { origin: base.origin });
    // 복원된 프로필에 공유 작성자 쿠키가 남아 있으면 /test/session이 그 세션을 폐기한다.
    // 다른 시나리오가 쓰는 fixture 세션을 지키기 위해 쿠키를 비운 뒤 새 세션만 발급받는다.
    await context.clearCookies();
    const loginResponse = await context.request.post(new URL('/test/session', base).toString(), {
      params: { email: 'author@example.test' },
      headers: { 'X-Test-Key': 'local-test-only' },
    });
    expect(loginResponse.status()).toBe(200);
    await page.goto(base.toString());
    const restoredIdentity = await page.request.get(new URL('/api/v1/me', base).toString());
    expect(restoredIdentity.status()).toBe(200);
    expect(assertVirtualActor('author', (await restoredIdentity.json()).data)).toBe(authorId);
    await page.getByRole('link', { name: '진행 중인 업무 전체 보기' }).click();
    await expect(page).toHaveURL(/view=active/);
    await page
      .getByRole('region', { name: '진행 중인 업무 목록' })
      .getByRole('button', { name: '업무 열기', exact: true })
      .click();
    await page.getByRole('checkbox', { name: '녹음', exact: true }).check();
    const recoveryButton = page.getByRole('button', { name: '저장 구간 복구' });
    await expect(recoveryButton).toBeVisible();
    expect(await localAudioKeys(page, userId, startedRecordingId)).toEqual(
      storedSequences.map((sequence) => `${authorId}:audio:${startedRecordingId}:${sequence}`),
    );

    const serverBeforeRecovery = await page.request.get(
      new URL(`/api/v1/recordings/${startedRecordingId}`, base).toString(),
      { maxRedirects: 0 },
    );
    expect(serverBeforeRecovery.ok()).toBe(true);
    expect((await serverBeforeRecovery.json()).data.received_sequences).toEqual([]);

    const recoveredChunk = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname.startsWith(
          `/api/v1/recordings/${startedRecordingId}/chunks/`,
        ),
    );
    await recoveryButton.click();
    expect((await recoveredChunk).ok()).toBe(true);
    await expect(
      page.getByText('저장된 녹음 전송 및 전사 등록 요청 완료. 전사 상태를 확인합니다.'),
    ).toBeVisible();
    const recordingState = await page.request.get(
      new URL(`/api/v1/recordings/${startedRecordingId}`, base).toString(),
      { maxRedirects: 0 },
    );
    const recording = (await recordingState.json()).data;
    expect(recording.status).toBe('ready');
    expect(recording.received_sequences).toEqual(storedSequences);
    expect(recording.missing_ranges).toEqual([]);
    expect(await localAudioKeys(page, authorId, startedRecordingId)).toEqual([]);
  } catch (error) {
    testError = error;
  }

  try {
    if (!context.pages().length) page = await context.newPage();
    if (createdRunId) {
      const identity = await page.request.get(new URL('/api/v1/me', base).toString());
      if (!identity.ok()) throw new Error('복구 E2E 정리에 사용할 세션이 없습니다.');
      const csrf = identity.headers()['x-csrf-token'];
      const user = (await identity.json()).data as { id: string };
      if (user.id !== userId || !csrf) {
        throw new Error('복구 E2E 정리용 작성자 세션을 검증하지 못했습니다.');
      }
      const dashboard = await page.request.get(new URL('/api/v1/dashboard', base).toString());
      if (!dashboard.ok()) throw new Error('작성자 슬롯을 확인하지 못해 정리를 중단했습니다.');
      const activeRun = (await dashboard.json()).data.active_run as { id?: string } | null;
      if (activeRun && activeRun.id !== createdRunId) {
        throw new Error('작성자 슬롯이 테스트 생성 업무와 달라 정리를 중단했습니다.');
      }
      if (activeRun?.id) {
        const headers = {
          Origin: base.origin,
          'X-CSRF-Token': csrf,
          'X-Haejwo-User': user.id,
          'Idempotency-Key': randomUUID(),
        };
        if (recordingId) {
          const response = await page.request.get(
            new URL(`/api/v1/recordings/${recordingId}`, base).toString(),
          );
          if (!response.ok()) throw new Error('테스트 녹음 상태를 확인하지 못했습니다.');
          const current = (await response.json()).data as { status?: string };
          if (current.status === 'recording' || current.status === 'uploading') {
            const interrupted = await page.request.post(
              new URL(`/api/v1/recordings/${recordingId}/interrupt`, base).toString(),
              { data: {}, headers },
            );
            if (!interrupted.ok()) throw new Error('테스트 녹음을 정리하지 못했습니다.');
          }
        }
        // 방금 끝난 녹음을 서버가 전사하는 동안에는 업무를 끝낼 수 없어 잠시 다시 시도한다.
        const cleanupPage = page;
        await expect
          .poll(
            async () =>
              (
                await cleanupPage.request.post(
                  new URL(`/api/v1/runs/${createdRunId}/end`, base).toString(),
                  { data: {}, headers: { ...headers, 'Idempotency-Key': randomUUID() } },
                )
              ).ok(),
            { message: '복구 E2E가 만든 업무를 정리하지 못했습니다.', timeout: 30_000 },
          )
          .toBe(true);
      }
    }
  } catch (error) {
    cleanupError = error;
  }

  await context.close();
  rmSync(profileDir, { recursive: true, force: true });
  if (testError && cleanupError)
    throw new AggregateError(
      [testError, cleanupError],
      '브라우저 복구 시나리오와 정리가 실패했습니다.',
    );
  if (testError) throw testError;
  if (cleanupError) throw cleanupError;
});
