import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type BrowserContext, expect, test } from '@playwright/test';
import type {
  DeliverySummary,
  PcCommand,
  PcCommandList,
  SourceList,
} from '@/shared/api/generated/types';
import { assertVirtualActor } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const workflowId = process.env.E2E_PC_WORKFLOW_ID;
const approvalId = process.env.E2E_APPROVAL_ID;
const deviceId = process.env.E2E_PC_DEVICE_ID;
const commandFixturePath = process.env.E2E_PC_COMMANDS_FIXTURE;

test.use({ storageState: authorState || { cookies: [], origins: [] } });
test.setTimeout(300000);

test('불명확 PC 저장을 실제 파일로 대조하고, 오래된 화면의 대조 요청은 최신 결과로 안내한다', async ({
  page,
  baseURL,
  browser,
}) => {
  test.skip(
    !authorState || !runId || !workflowId || !approvalId || !deviceId || !commandFixturePath,
    '격리 작성자와 불명확 PC 저장 승인본 fixture가 필요합니다.',
  );

  const expectedRunId = runId || '';
  const expectedWorkflowId = workflowId || '';
  const expectedApprovalId = approvalId || '';
  const expectedDeviceId = deviceId || '';
  const expectedFixturePath = commandFixturePath || '';
  const base = await verifyIsolatedServer(baseURL || '', expectedRunId);
  const commandFixture = JSON.parse(readFileSync(resolve(expectedFixturePath), 'utf8')) as {
    run_id: string;
    commands: PcCommand[];
  };
  expect(commandFixture.run_id).toBe(expectedRunId);
  const identityResponse = await page.request.get(`${base}/api/v1/me`);
  expect(identityResponse.status()).toBe(200);
  const userId = assertVirtualActor('author', (await identityResponse.json()).data);
  const initialDeliveryResponse = await page.request.get(
    `${base}/api/v1/approvals/${expectedApprovalId}/delivery`,
  );
  expect(initialDeliveryResponse.status()).toBe(200);
  const initialDelivery = (await initialDeliveryResponse.json()).data as DeliverySummary;
  const storageTask = initialDelivery.storage.find((task) => task.status === 'unknown');
  expect(storageTask).toBeDefined();
  if (!storageTask?.job_id) throw new Error('불명확 저장 작업과 job ID가 필요합니다.');

  const initialCommands = commandFixture.commands.filter(
    (command) => command.job_id === storageTask.job_id && command.action === 'write',
  );
  expect(initialCommands).toHaveLength(3);
  const uncertainWrite = initialCommands.find((command) => command.status === 'unknown');
  expect(uncertainWrite).toBeDefined();
  if (!uncertainWrite) throw new Error('불명확 write 명령이 필요합니다.');

  const relativePath = uncertainWrite.target.relative_locator;
  const fileRefId = uncertainWrite.target.file_ref_id;
  const expectedSha256 = uncertainWrite.target.sha256;
  const expectedSize = uncertainWrite.target.size_bytes;
  expect(storageTask.items).toHaveLength(initialCommands.length);
  if (
    typeof relativePath !== 'string' ||
    typeof fileRefId !== 'string' ||
    typeof expectedSha256 !== 'string' ||
    typeof expectedSize !== 'number' ||
    relativePath.includes('/')
  ) {
    throw new Error('승인 파일의 저장 대상 계약이 유효하지 않습니다.');
  }

  const sourceResponse = await page.request.get(`${base}/api/v1/sources?limit=100`);
  expect(sourceResponse.status()).toBe(200);
  const sources = (await sourceResponse.json()).data as SourceList;
  const source = sources.items.find((item) => item.id === uncertainWrite.source_id);
  expect(source?.purpose).toBe('output');
  expect(source?.device_id).toBe(expectedDeviceId);
  if (!source) throw new Error('승인된 출력 폴더를 확인할 수 없습니다.');

  const fileResponse = await page.request.get(`${base}/api/v1/files/${fileRefId}`);
  expect(fileResponse.status()).toBe(200);
  const approvedBytes = await fileResponse.body();
  const approvedSha256 = createHash('sha256').update(approvedBytes).digest('hex');
  expect(approvedSha256).toBe(expectedSha256);
  expect(approvedBytes.byteLength).toBe(expectedSize);

  const directoryName = `pc-reconciliation-${randomUUID()}`;
  const setupPath = '/__e2e_pc_folder_setup__';
  await page.route(`**${setupPath}`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>test setup</title>' }),
  );

  let staleContext: BrowserContext | undefined;
  try {
    await page.goto(setupPath);
    const seededFile = await page.evaluate(
      async ({ userId, deviceId, locator, directoryName, relativePath, encodedBytes }) => {
        localStorage.setItem(`haejwo-device-${userId}`, deviceId);
        const root = await navigator.storage.getDirectory();
        const directory = await root.getDirectoryHandle(directoryName, { create: true });
        const fileName = relativePath.split('/').at(-1);
        if (!fileName) throw new Error('임시 파일명을 확인할 수 없습니다.');
        const fileHandle = await directory.getFileHandle(fileName, { create: true });
        const bytes = Uint8Array.from(atob(encodedBytes), (character) => character.charCodeAt(0));
        const writable = await fileHandle.createWritable();
        await writable.write(bytes);
        await writable.close();
        const file = await fileHandle.getFile();
        const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        const sha256 = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('haejwo-browser-v1', 1);
          request.onupgradeneeded = () =>
            request.result.createObjectStore('records', { keyPath: 'key' });
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction('records', 'readwrite');
          transaction.objectStore('records').put({
            key: `${userId}:folder:${locator}`,
            userId,
            kind: 'folder',
            value: directory,
            expiresAt: Date.now() + 86400000,
          });
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
        });
        database.close();
        return { sha256, size: file.size };
      },
      {
        userId,
        deviceId: expectedDeviceId,
        locator: source.locator,
        directoryName,
        relativePath,
        encodedBytes: approvedBytes.toString('base64'),
      },
    );
    expect(seededFile).toEqual({ sha256: expectedSha256, size: expectedSize });

    // 성공한 수령만 센다. 보류 중 중단된 수령 시도는 명령 결과를 바꾸지 않는다.
    const claimedCommandIds: string[] = [];
    page.on('response', (response) => {
      const match = new URL(response.url()).pathname.match(/\/pc-commands\/([^/]+)\/claim$/);
      if (response.request().method() === 'POST' && match && response.ok())
        claimedCommandIds.push(match[1]);
    });
    // 백엔드 자동 대조(불명확 후 30초)가 대조 명령을 먼저 만들 수 있다. 브라우저 PC 에이전트가
    // 화면 확인 전에 그 명령을 끝내면 수동 요청 버튼이 사라지므로, 수동 경로를 확인할 때까지 수령을 보류한다.
    const claimRoute = '**/api/v1/pc-commands/*/claim';
    await page.route(claimRoute, (route) => route.abort());
    const pendingChecks = async () => {
      const response = await page.request.get(
        `${base}/api/v1/devices/${expectedDeviceId}/commands`,
      );
      expect(response.status()).toBe(200);
      return ((await response.json()).data as PcCommandList).items.filter(
        (command) =>
          command.job_id === storageTask.job_id &&
          command.action === 'check' &&
          ['pending', 'claimed'].includes(command.status),
      );
    };
    await page.goto('/');
    const skip = page.getByRole('button', { name: '건너뛰기' });
    if (await skip.isVisible()) await skip.click();

    const workflow = page.locator('.item').filter({ hasText: expectedWorkflowId.slice(0, 8) });
    await page
      .getByRole('navigation', { name: '업무 메뉴' })
      .getByRole('link', { name: '업무 이력' })
      .click();
    await workflow.getByRole('button', { name: '보고서', exact: true }).click();
    const storage = page.getByTestId('storage-task').filter({
      has: page.getByRole('button', { name: '읽기 대조 요청' }),
    });
    await expect(storage).toHaveCount(1);
    await expect(storage.getByRole('button', { name: '실패 단계 복구' })).toHaveCount(0);

    const autoQueued = (await pendingChecks()).length;
    expect(autoQueued, '자동 대조 명령은 하나만 대기해야 합니다.').toBeLessThanOrEqual(1);
    let path = autoQueued ? '자동 대조 명령이 먼저 대기 중' : '수동 요청으로 대조 명령 생성';
    if (!autoQueued) {
      // 수동 경로: 화면의 읽기 대조 요청이 대조 명령을 만든다.
      const requested = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          response.url().includes(`/api/v1/jobs/${storageTask.job_id}/reconcile`),
      );
      await storage.getByRole('button', { name: '읽기 대조 요청' }).click();
      const status = (await requested).status();
      expect([202, 409], `수동 대조 요청 응답 ${status}`).toContain(status);
      if (status === 202) {
        await expect(
          page.getByText('대조 요청을 접수했습니다. 성공 확정이 아닙니다.'),
        ).toBeVisible();
      } else {
        // 확인 직후 자동 대조가 먼저 시작된 경합: 같은 작업의 자동 대조 명령이 있어야 한다.
        path = '수동 요청 직전 자동 대조 시작(409)';
        await expect
          .poll(async () => (await pendingChecks()).length, {
            message: '409를 받았다면 같은 작업의 자동 대조 명령이 있어야 합니다.',
          })
          .toBe(1);
      }
    }
    test.info().annotations.push({ type: 'pc-reconciliation-path', description: path });
    // #57: 대조 명령이 대기 중이면 화면이 진행 상태를 보여 주고 중복 요청을 막는다.
    await expect(storage.locator('[data-reconciliation="queued"]')).toContainText(
      '읽기 대조가 대기 중입니다.',
    );
    await expect(storage.getByRole('button', { name: '읽기 대조 요청' })).toBeDisabled();

    // #57: 대조 명령이 생기기 전 상태로 멈춘 다른 화면을 만든다. 동기화·실시간 이벤트를 막아
    // 스스로 갱신하지 못하게 하고, PC 명령·기기 요청도 막아 이 화면은 PC 처리에 끼어들지 않는다.
    staleContext = await browser.newContext({ storageState: authorState, baseURL });
    const stale = await staleContext.newPage();
    for (const blocked of [
      '**/api/v1/sync',
      '**/api/v1/events',
      '**/api/v1/devices/**',
      '**/api/v1/pc-commands/**',
    ])
      await stale.route(blocked, (route) => route.abort());
    await stale.goto('/');
    const staleSkip = stale.getByRole('button', { name: '건너뛰기' });
    if (await staleSkip.isVisible()) await staleSkip.click();
    await stale
      .getByRole('navigation', { name: '업무 메뉴' })
      .getByRole('link', { name: '업무 이력' })
      .click();
    await stale
      .locator('.item')
      .filter({ hasText: expectedWorkflowId.slice(0, 8) })
      .getByRole('button', { name: '보고서', exact: true })
      .click();
    const staleStorage = stale.getByTestId('storage-task').filter({
      has: stale.getByRole('button', { name: '읽기 대조 요청' }),
    });
    await expect(staleStorage.locator('[data-reconciliation="unknown"]')).toBeVisible();
    await expect(staleStorage.getByRole('button', { name: '읽기 대조 요청' })).toBeEnabled();
    // 자동 경로든 수동 경로든 대조 명령은 하나만 대기한다.
    await expect.poll(async () => (await pendingChecks()).length).toBe(1);

    // 수령 보류를 풀고 다시 열어 PC 에이전트가 즉시 남은 명령을 처리하게 한다.
    await page.unroute(claimRoute);
    await page.reload();

    await expect
      .poll(
        async () => {
          const response = await page.request.get(
            `${base}/api/v1/approvals/${expectedApprovalId}/delivery`,
          );
          if (!response.ok()) return false;
          const delivery = (await response.json()).data as DeliverySummary;
          const currentTask = delivery.storage.find((task) => task.id === storageTask.id);
          return (
            currentTask?.status === 'succeeded' &&
            currentTask.items.length === initialCommands.length &&
            currentTask.items.every((item) => item.status === 'succeeded')
          );
        },
        { timeout: 90000, intervals: [1000, 3000, 5000] },
      )
      .toBe(true);

    // #57: 자동 대조가 끝난 뒤 오래된 화면에서 요청하면 서버는 409로 거절하고,
    // 화면은 오류 대신 다시 조회한 최신 결과를 보여 준다. 새 대조 명령은 생기지 않는다.
    const staleRequest = stale.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(`/api/v1/jobs/${storageTask.job_id}/reconcile`),
    );
    await staleStorage.getByRole('button', { name: '읽기 대조 요청' }).click();
    expect((await staleRequest).status()).toBe(409);
    const staleResult = stale.locator('[data-reconciliation="confirmed"]');
    await expect(staleResult).toContainText('자동 대조가 먼저 처리되었습니다.');
    await expect(staleResult.getByRole('alert')).toHaveCount(0);
    await expect(stale.getByRole('button', { name: '읽기 대조 요청' })).toHaveCount(0);
    expect(await pendingChecks()).toHaveLength(0);

    const finalDeliveryResponse = await page.request.get(
      `${base}/api/v1/approvals/${expectedApprovalId}/delivery`,
    );
    expect(finalDeliveryResponse.status()).toBe(200);
    const finalDelivery = (await finalDeliveryResponse.json()).data as DeliverySummary;
    const finalTask = finalDelivery.storage.find((task) => task.id === storageTask.id);
    if (!finalTask) throw new Error('최종 저장 작업을 조회할 수 없습니다.');
    expect(finalTask?.status).toBe('succeeded');
    expect(finalTask?.items).toHaveLength(initialCommands.length);
    expect(finalTask?.items.every((item) => item.status === 'succeeded')).toBe(true);

    const finalTasks = finalDelivery.storage.filter((task) => task.job_id === storageTask.job_id);
    expect(finalTasks).toHaveLength(1);
    expect(new Set(finalTask.items.map((item) => item.role)).size).toBe(initialCommands.length);
    const writeCommandIds = initialCommands.map((command) => command.id);
    for (const command of initialCommands) {
      const expectedClaims = command.id === uncertainWrite.id ? 0 : 1;
      expect(claimedCommandIds.filter((id) => id === command.id)).toHaveLength(expectedClaims);
    }
    const reconciliationClaims = claimedCommandIds.filter((id) => !writeCommandIds.includes(id));
    expect(reconciliationClaims).toHaveLength(1);
    expect(new Set(claimedCommandIds).size).toBe(claimedCommandIds.length);

    const actualFiles = await page.evaluate(
      async ({ directoryName, targets }) => {
        const root = await navigator.storage.getDirectory();
        const directory = await root.getDirectoryHandle(directoryName);
        return Promise.all(
          targets.map(async ({ relativePath }) => {
            const fileName = relativePath.split('/').at(-1);
            if (!fileName) throw new Error('검증 파일명을 확인할 수 없습니다.');
            const file = await (await directory.getFileHandle(fileName)).getFile();
            const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
            const sha256 = Array.from(new Uint8Array(digest), (byte) =>
              byte.toString(16).padStart(2, '0'),
            ).join('');
            return { relativePath, sha256, size: file.size };
          }),
        );
      },
      {
        directoryName,
        targets: initialCommands.map((command) => ({
          relativePath: String(command.target.relative_locator),
        })),
      },
    );
    expect(actualFiles).toHaveLength(initialCommands.length);
    for (const command of initialCommands) {
      const target = actualFiles.find(
        (file) => file.relativePath === command.target.relative_locator,
      );
      expect(target?.sha256).toBe(command.target.sha256);
      expect(target?.size).toBe(command.target.size_bytes);
    }
  } finally {
    await staleContext?.close().catch(() => undefined);
    await page
      .evaluate(async (directoryName) => {
        const root = await navigator.storage.getDirectory();
        await root.removeEntry(directoryName, { recursive: true }).catch(() => undefined);
      }, directoryName)
      .catch(() => undefined);
  }
});
