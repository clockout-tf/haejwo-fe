import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import {
  assertExecutionRunId,
  assertVirtualActor,
  type TestActorRole,
  validateReportTestTarget,
} from './report-isolation';
import { expectFreeSlot, releaseRecordingRun } from './support/actor';
import { localChromiumOnly, remoteBrowser } from './support/browser-conditions';

const authorState = process.env.E2E_AUTHOR_STATE;
const assigneeState = process.env.E2E_ASSIGNEE_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID || '';
const backendProject = process.env.HAEJWO_BACKEND_PROJECT || '';

async function localRecordKeys(page: Page, userId: string, kind: string) {
  return page.evaluate(
    async ({ expectedUserId, expectedKind }) => {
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
        .filter((row) => row.userId === expectedUserId && row.kind === expectedKind)
        .map((row) => row.key);
    },
    { expectedUserId: userId, expectedKind: kind },
  );
}

async function verifyIsolatedActor(
  page: Page,
  base: URL,
  expectedRunId: string,
  role: TestActorRole,
) {
  const isolation = await page.request.get(new URL('/test/isolation', base).toString(), {
    headers: { 'X-Test-Key': 'local-test-only' },
    maxRedirects: 0,
  });
  expect(isolation.status()).toBe(200);
  assertExecutionRunId((await isolation.json()).run_id, expectedRunId);

  const identity = await page.request.get(new URL('/api/v1/me', base).toString(), {
    maxRedirects: 0,
  });
  expect(identity.status()).toBe(200);
  const csrfToken = identity.headers()['x-csrf-token'];
  if (!csrfToken) throw new Error('테스트 계정 CSRF 토큰이 없습니다.');
  return {
    userId: assertVirtualActor(role, (await identity.json()).data),
  };
}

test.use({
  storageState: authorState || { cookies: [], origins: [] },
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

test('업무 이력에서 작성 실행을 열면 데스크 편집 화면으로 전환한다', async ({ page, baseURL }) => {
  test.setTimeout(60_000);
  if (process.env.E2E_ALLOW_MUTATIONS !== '1' || !authorState) {
    throw new Error('격리 실행과 가상 작성자 세션이 필요합니다.');
  }

  const base = validateReportTestTarget(baseURL || '', runId, backendProject);
  await verifyIsolatedActor(page, base, runId, 'author');
  await page.context().grantPermissions(['microphone'], { origin: base.origin });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const skipGuide = page.getByRole('button', { name: '건너뛰기' });
  if (await skipGuide.isVisible()) await skipGuide.click();

  await page.getByRole('link', { name: '업무 이력' }).click();
  await expect(page.getByRole('heading', { name: '업무 이력', exact: true })).toBeVisible();
  // 보고서가 이미 있어도 '작성 실행'을 선택하면 해당 실행의 입력 화면을 유지한다.
  const withReport = page
    .locator('#workdesk-history .item')
    .filter({ has: page.getByRole('button', { name: '보고서', exact: true }) })
    .first();
  await withReport.getByRole('button').first().click();
  await page
    .getByRole('button', { name: /작성 실행/ })
    .first()
    .click();

  await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '다음: 보고서 작성 →' })).toBeEnabled();
  expect(new URL(page.url()).searchParams.get('panel')).toBe('run');
  await expect(page.locator('.run-summary')).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '업무 데스크' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.workspace-heading')).toBeAttached();
  await expect(page.locator('.workspace-heading')).toBeHidden();
  await expect(page.getByTestId('notification-runtime')).toBeAttached();
  await expect(page.getByTestId('notification-runtime')).toBeHidden();
  await expect(page.getByTestId('pc-agent-runtime')).toBeAttached();
  await expect(page.getByTestId('pc-agent-runtime')).toBeHidden();
  await page.screenshot({ path: 'test-results/member/pr71-active-workflow-desktop.png' });
});

test('녹음 전송이 끊긴 뒤 새로고침해 IndexedDB 조각을 복구한다', async ({ page, baseURL }) => {
  test.skip(remoteBrowser, localChromiumOnly);
  test.setTimeout(60_000);
  if (process.env.E2E_ALLOW_MUTATIONS !== '1' || !authorState) {
    throw new Error('격리 실행과 가상 작성자 세션이 필요합니다.');
  }

  const base = validateReportTestTarget(baseURL || '', runId, backendProject);
  const { userId } = await verifyIsolatedActor(page, base, runId, 'author');
  await page.context().grantPermissions(['microphone'], { origin: base.origin });

  // 공유 작성자 슬롯: 앞선 업무가 남아 있으면 60초 대기 대신 원인을 바로 알린다.
  await expectFreeSlot(authorState, 'author');
  let createdRunId: string | undefined;
  let createdRecordingId: string | undefined;
  try {
    let blockedChunkUploads = 0;
    await page.route('**/api/v1/recordings/*/chunks/*', (route) => {
      blockedChunkUploads += 1;
      return route.abort();
    });
    await page.goto('/');
    const skipGuide = page.getByRole('button', { name: '건너뛰기' });
    if (await skipGuide.isVisible()) await skipGuide.click();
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

    await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '업무 데스크' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '새 업무' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '할 일', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '확인할 일', exact: true })).toHaveCount(0);
    await expect(page.locator('.workspace-heading')).toBeAttached();
    await expect(page.locator('.workspace-heading')).toBeHidden();
    await expect(page.locator('.hz-desk')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '달력 열기' })).toHaveCount(0);
    await expect(page.locator('.hz-top')).toBeVisible();
    await expect(page.locator('.hz-side')).toBeVisible();
    await expect(page.getByTestId('notification-runtime')).toBeAttached();
    await expect(page.getByTestId('notification-runtime')).toBeHidden();
    await expect(page.getByTestId('pc-agent-runtime')).toBeAttached();
    await expect(page.getByTestId('pc-agent-runtime')).toBeHidden();
    const activeRunId = new URL(page.url()).searchParams.get('id');
    expect(new URL(page.url()).searchParams.get('panel')).toBe('run');
    expect(activeRunId).toBeTruthy();
    expect(activeRunId).toBe(createdRunId);

    const recordingMode = page.getByRole('checkbox', { name: '녹음', exact: true });
    if (!(await recordingMode.isChecked())) await recordingMode.check();
    await page
      .getByRole('group', { name: '녹음 자료 기밀 등급', exact: true })
      .getByText('내부용', { exact: true })
      .click();
    await page.getByRole('checkbox', { name: '녹음·서버 전송 및 음성 처리에 동의' }).check();
    const started = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/v1\/runs\/[^/]+\/recordings$/.test(response.url()),
    );
    await page.getByRole('button', { name: '녹음 시작' }).click();
    const startResponse = await started;
    expect(startResponse.status()).toBe(201);
    expect(startResponse.request().postDataJSON()).toMatchObject({ initial_classification: 'L2' });
    const recordingId = ((await startResponse.json()).data as { id: string }).id;
    createdRecordingId = recordingId;

    await expect
      .poll(
        async () => {
          const keys = await localRecordKeys(page, userId, 'audio');
          return keys.filter((key) => key.startsWith(`${userId}:audio:${recordingId}:`));
        },
        { timeout: 15_000 },
      )
      .not.toHaveLength(0);

    const audioCountBeforeNavigation = (await localRecordKeys(page, userId, 'audio')).filter(
      (key) => key.startsWith(`${userId}:audio:${recordingId}:`),
    ).length;
    await page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '내 체크리스트' })
      .click();
    await expect(page.getByRole('heading', { name: '내 체크리스트', exact: true })).toBeVisible();
    const stageNavigation = page.getByRole('navigation', { name: '업무 단계 이동' });
    await expect(stageNavigation).not.toBeVisible();
    expect(new URL(page.url()).searchParams.get('id')).toBe(activeRunId);
    await expect(page.locator('.workspace > .panel')).toBeVisible();
    await expect(page.getByRole('heading', { name: '자료 준비', exact: true })).not.toBeVisible();
    await expect(page.getByRole('button', { name: '녹음 종료' })).not.toBeVisible();
    await page.getByRole('link', { name: '업무 이력' }).click();
    await expect(page.getByRole('heading', { name: '업무 이력', exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('id')).toBe(activeRunId);
    await expect(page.locator('#workdesk-history')).toBeVisible();
    await page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '보고서 보관함' })
      .click();
    await expect(page.getByRole('heading', { name: '보고서 보관함', exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('id')).toBe(activeRunId);
    await expect(page.locator('#workdesk-library')).toBeVisible();
    await page.getByRole('button', { name: '달력 열기' }).click();
    await expect(page.getByRole('heading', { name: '캘린더', exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('id')).toBe(activeRunId);
    await expect(page.locator('.calendar-title')).toBeVisible();
    await page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '내 체크리스트' })
      .click();
    await page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '업무 데스크' })
      .click();
    await expect(page.getByRole('button', { name: '녹음 종료' })).toBeVisible();
    await expect(stageNavigation).toBeVisible();
    await expect(page.getByRole('heading', { name: '업무 데스크' })).toHaveCount(0);
    await expect
      .poll(
        async () =>
          (await localRecordKeys(page, userId, 'audio')).filter((key) =>
            key.startsWith(`${userId}:audio:${recordingId}:`),
          ).length,
        { timeout: 15_000 },
      )
      .toBeGreaterThan(audioCountBeforeNavigation);

    await page.getByRole('button', { name: '녹음 종료' }).click();
    await page.getByRole('button', { name: '종료하고 저장' }).click();
    const recoveryButton = page.getByRole('button', { name: '저장 구간 복구' });
    await expect(recoveryButton).toBeVisible();
    const localAudioKeysBeforeReload = await localRecordKeys(page, userId, 'audio');
    const expectedSequences = localAudioKeysBeforeReload
      .filter((key) => key.startsWith(`${userId}:audio:${recordingId}:`))
      .map((key) => Number(key.split(':').at(-1)))
      .sort((a, b) => a - b);
    expect(expectedSequences.length).toBeGreaterThan(0);
    await page.reload();
    await expect(page.getByRole('button', { name: '저장 구간 복구' })).toBeVisible();
    const localAudioKeysAfterReload = await localRecordKeys(page, userId, 'audio');
    const persistedSequences = localAudioKeysAfterReload
      .filter((key) => key.startsWith(`${userId}:audio:${recordingId}:`))
      .map((key) => Number(key.split(':').at(-1)))
      .sort((a, b) => a - b);
    expect(persistedSequences).toEqual(expectedSequences);
    expect(blockedChunkUploads).toBeGreaterThan(0);

    const serverBeforeRecovery = await page.request.get(
      new URL(`/api/v1/recordings/${recordingId}`, base).toString(),
      { maxRedirects: 0 },
    );
    expect(serverBeforeRecovery.ok()).toBe(true);
    expect((await serverBeforeRecovery.json()).data.received_sequences).toEqual([]);
    await page.unroute('**/api/v1/recordings/*/chunks/*');

    const recovered = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        response.url().includes(`/api/v1/recordings/${recordingId}/chunks/`),
    );
    await page.getByRole('button', { name: '저장 구간 복구' }).click();
    expect((await recovered).ok()).toBe(true);
    await expect(
      page.getByText('저장된 녹음 전송 및 전사 등록 요청 완료. 전사 상태를 확인합니다.'),
    ).toBeVisible();

    const serverState = await page.request.get(
      new URL(`/api/v1/recordings/${recordingId}`, base).toString(),
      { maxRedirects: 0 },
    );
    expect(serverState.ok()).toBe(true);
    const recording = (await serverState.json()).data;
    expect(recording.status).toBe('ready');
    expect([...recording.received_sequences].sort((a: number, b: number) => a - b)).toEqual(
      expectedSequences,
    );
    expect(recording.missing_ranges).toEqual([]);
    await expect
      .poll(async () => {
        const keys = await localRecordKeys(page, userId, 'audio');
        return keys.filter((key) => key.startsWith(`${userId}:audio:${recordingId}:`));
      })
      .toHaveLength(0);
    await expect
      .poll(async () => {
        const keys = await localRecordKeys(page, userId, 'recording');
        return keys.filter((key) => key === `${userId}:recording:${recordingId}`);
      })
      .toHaveLength(0);
  } finally {
    await releaseRecordingRun(authorState, 'author', createdRunId, createdRecordingId);
  }
});

test.describe('녹음 중 체크리스트 요청을 열어도 활성 실행을 유지한다', () => {
  test.use({
    storageState: assigneeState || { cookies: [], origins: [] },
  });

  test('다른 요청 상세를 보는 동안 녹음과 서버 실행이 계속된다', async ({
    page,
    baseURL,
  }, testInfo) => {
    test.setTimeout(60_000);
    if (process.env.E2E_ALLOW_MUTATIONS !== '1' || !assigneeState) {
      throw new Error('격리 실행과 가상 담당자 세션이 필요합니다.');
    }

    const base = validateReportTestTarget(baseURL || '', runId, backendProject);
    const { userId } = await verifyIsolatedActor(page, base, runId, 'assignee');
    await expectFreeSlot(assigneeState, 'assignee');
    page.setDefaultTimeout(10_000);

    let createdRunId: string | undefined;
    let createdRecordingId: string | undefined;
    let releaseInitialSettings: () => void = () => {};

    try {
      await page.context().grantPermissions(['microphone'], { origin: base.origin });
      let blockedChunkUploads = 0;
      await page.route('**/api/v1/recordings/*/chunks/*', (route) => {
        blockedChunkUploads += 1;
        return route.abort();
      });
      const holdInitialSettings = new Promise<void>((resolve) => {
        releaseInitialSettings = resolve;
      });
      let settingsHeld = false;
      await page.route('**/api/v1/settings', async (route) => {
        if (route.request().method() !== 'GET') return route.continue();
        settingsHeld = true;
        await holdInitialSettings;
        await route.continue();
      });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');
      await expect.poll(() => settingsHeld).toBe(true);
      await page.getByRole('button', { name: '녹음으로 시작' }).click();
      const workflowStarted = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' && /\/api\/v1\/workflows$/.test(response.url()),
      );
      await page.getByRole('button', { name: '선택한 업무 시작' }).click();
      const workflowResponse = await workflowStarted;
      expect(workflowResponse.status()).toBe(201);
      createdRunId = ((await workflowResponse.json()).data as { run: { id: string } }).run.id;
      await expect.poll(async () => new URL(page.url()).searchParams.get('id')).toBe(createdRunId);
      const activeRunId = createdRunId;

      const recordingMode = page.getByRole('checkbox', { name: '녹음', exact: true });
      if (!(await recordingMode.isChecked())) await recordingMode.check();
      await page
        .getByRole('group', { name: '녹음 자료 기밀 등급', exact: true })
        .getByText('내부용', { exact: true })
        .click();
      await page.getByRole('checkbox', { name: '녹음·서버 전송 및 음성 처리에 동의' }).check();
      const started = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          /\/api\/v1\/runs\/[^/]+\/recordings$/.test(response.url()),
      );
      await page.getByRole('button', { name: '녹음 시작' }).click();
      const startResponse = await started;
      expect(startResponse.status()).toBe(201);
      expect(startResponse.request().postDataJSON()).toMatchObject({
        initial_classification: 'L2',
      });
      const recordingId = ((await startResponse.json()).data as { id: string }).id;
      createdRecordingId = recordingId;
      await testInfo.attach('created-recording-run', {
        body: JSON.stringify({ runId: createdRunId, recordingId }),
        contentType: 'application/json',
      });
      const settingsLoaded = page.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          new URL(response.url()).pathname.startsWith('/api/v1/settings'),
        { timeout: 10_000 },
      );
      releaseInitialSettings();
      expect((await settingsLoaded).ok()).toBe(true);
      await expect(page.getByRole('dialog', { name: '작업 공간' })).toHaveCount(0);
      await expect
        .poll(
          async () =>
            (await localRecordKeys(page, userId, 'audio')).filter((key) =>
              key.startsWith(`${userId}:audio:${recordingId}:`),
            ).length,
          { timeout: 15_000 },
        )
        .toBeGreaterThan(0);

      await page
        .getByRole('navigation', { name: '주 메뉴' })
        .getByRole('link', { name: '내 체크리스트' })
        .click();
      const openRequest = page.locator('.task-checklist [data-request-id] > button').first();
      await expect(openRequest).toBeVisible();
      const requestDetail = page.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          /\/api\/v1\/requests\/[^/]+$/.test(response.url()),
        { timeout: 10_000 },
      );
      await openRequest.click();
      expect((await requestDetail).ok()).toBe(true);
      await expect(page.locator('#active-panel')).toBeVisible();
      await expect(
        page.getByRole('button', { name: '녹음 종료', includeHidden: true }),
      ).toBeAttached();
      const dashboardResponse = await page.request.get(
        new URL('/api/v1/dashboard', base).toString(),
        { maxRedirects: 0 },
      );
      expect(dashboardResponse.ok()).toBe(true);
      expect((await dashboardResponse.json()).data.active_run.id).toBe(activeRunId);
      await expect
        .poll(
          async () =>
            (await localRecordKeys(page, userId, 'audio')).filter((key) =>
              key.startsWith(`${userId}:audio:${recordingId}:`),
            ).length,
          { timeout: 15_000 },
        )
        .toBeGreaterThan(1);

      await page
        .getByRole('navigation', { name: '주 메뉴' })
        .getByRole('link', { name: '업무 데스크' })
        .click();
      await page.getByRole('button', { name: /초안 작성/ }).click();
      await expect(page.getByRole('button', { name: '녹음 종료' })).toBeVisible();
      await page.getByRole('button', { name: '녹음 종료' }).click();
      await page.getByRole('button', { name: '종료하고 저장' }).click();
      expect(blockedChunkUploads).toBeGreaterThan(0);
    } finally {
      releaseInitialSettings();
      await page.close().catch(() => undefined);
      await releaseRecordingRun(assigneeState, 'assignee', createdRunId, createdRecordingId);
    }
  });
});
