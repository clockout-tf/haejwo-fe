import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import type {
  DeliverySummary,
  PcCommand,
  PcCommandList,
  SourceList,
} from '@/shared/api/generated/types';
import { assertVirtualActor } from './report-isolation';
import { type Actor, actor } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const workflowId = process.env.E2E_PC_WORKFLOW_ID;
const approvalId = process.env.E2E_APPROVAL_ID;
const deviceId = process.env.E2E_PC_DEVICE_ID;
const commandFixturePath = process.env.E2E_PC_MANUAL_FIXTURE || process.env.E2E_PC_COMMANDS_FIXTURE;
const automaticFixturePath = process.env.E2E_PC_AUTOMATIC_FIXTURE;

test.use({ storageState: authorState || { cookies: [], origins: [] } });
test.setTimeout(300000);

type PcFixture = {
  run_id: string;
  workflowId: string;
  reportId: string;
  approvalId: string;
  deviceId: string;
  sourceId: string;
  commands: PcCommand[];
};

const PC_FOLDER_SETUP_PATH = '/__e2e_pc_folder_setup__';

async function seedPcFolder(
  page: Page,
  input: {
    userId: string;
    deviceId: string;
    locator: string;
    directoryName: string;
    relativePath: string;
    approvedBytes: Buffer;
  },
) {
  await page.route('**' + PC_FOLDER_SETUP_PATH, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>test setup</title>' }),
  );
  await page.goto(PC_FOLDER_SETUP_PATH);
  return page.evaluate(
    async ({ userId, deviceId, locator, directoryName, relativePath, encodedBytes }) => {
      localStorage.setItem('haejwo-device-' + userId, deviceId);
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
          key: userId + ':folder:' + locator,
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
      userId: input.userId,
      deviceId: input.deviceId,
      locator: input.locator,
      directoryName: input.directoryName,
      relativePath: input.relativePath,
      encodedBytes: input.approvedBytes.toString('base64'),
    },
  );
}

async function readPcFiles(
  page: Page,
  directoryName: string,
  targets: Array<{ relativePath: string }>,
) {
  return page.evaluate(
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
    { directoryName, targets },
  );
}

async function removePcFolder(page: Page, directoryName: string) {
  await page
    .evaluate(async (name) => {
      const root = await navigator.storage.getDirectory();
      await root.removeEntry(name, { recursive: true }).catch(() => undefined);
    }, directoryName)
    .catch(() => undefined);
}

test('불명확 PC 저장을 실제 파일로 대조하고 서버 저장 결과와 해시를 확인한다', async ({
  page,
  baseURL,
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
  try {
    const seededFile = await seedPcFolder(page, {
      userId,
      deviceId: expectedDeviceId,
      locator: source.locator,
      directoryName,
      relativePath,
      approvedBytes,
    });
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
    test.info().annotations.push({
      type: 'pc-reconciliation-path',
      description: autoQueued ? '자동 대조 명령이 먼저 대기 중' : '수동 요청으로 대조 명령 생성',
    });
    if (!autoQueued) {
      // 수동 경로: 화면의 읽기 대조 요청이 대조 명령을 만든다.
      const requested = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          response.url().includes(`/api/v1/jobs/${storageTask.job_id}/reconcile`),
      );
      await storage.getByRole('button', { name: '읽기 대조 요청' }).click();
      const response = await requested;
      if (response.status() === 409) {
        const body = (await response.json()) as { error?: { code?: string } };
        expect(body.error?.code).toBe('INVALID_STATE');
      } else {
        expect(response.status()).toBe(202);
        await expect(
          page.getByText('대조 요청을 접수했습니다. 성공 확정이 아닙니다.'),
        ).toBeVisible();
      }
    }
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

    const actualFiles = await readPcFiles(
      page,
      directoryName,
      initialCommands.map((command) => ({
        relativePath: String(command.target.relative_locator),
      })),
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
    await removePcFolder(page, directoryName);
  }
});

test('자동 대조가 먼저 완료된 뒤 보류한 브라우저 요청은 실제 409를 반환한다', async ({
  page,
  baseURL,
}) => {
  test.skip(
    !authorState || !runId || !commandFixturePath || !automaticFixturePath,
    '격리 수동·자동 PC 저장 fixture가 필요합니다.',
  );

  const expectedRunId = runId || '';
  const manualFixture = JSON.parse(
    readFileSync(resolve(commandFixturePath || ''), 'utf8'),
  ) as PcFixture;
  const automaticFixture = JSON.parse(
    readFileSync(resolve(automaticFixturePath || ''), 'utf8'),
  ) as PcFixture;
  expect(manualFixture.run_id).toBe(expectedRunId);
  expect(automaticFixture.run_id).toBe(expectedRunId);
  expect(automaticFixture.deviceId).not.toBe(manualFixture.deviceId);
  expect(automaticFixture.sourceId).not.toBe(manualFixture.sourceId);
  expect(automaticFixture.approvalId).not.toBe(manualFixture.approvalId);
  expect(automaticFixture.workflowId).not.toBe(manualFixture.workflowId);
  expect(automaticFixture.reportId).not.toBe(manualFixture.reportId);

  const base = await verifyIsolatedServer(baseURL || '', expectedRunId);
  const identityResponse = await page.request.get(base + '/api/v1/me');
  expect(identityResponse.status()).toBe(200);
  const userId = assertVirtualActor('author', (await identityResponse.json()).data);
  const writeCommands = automaticFixture.commands.filter((command) => command.action === 'write');
  expect(writeCommands).toHaveLength(3);
  const firstWrite = writeCommands[0];
  expect(firstWrite).toBeDefined();
  if (!firstWrite) throw new Error('자동 대조 fixture에 write 명령이 없습니다.');
  const jobId = firstWrite.job_id;
  const relativePath = firstWrite.target.relative_locator;
  const fileRefId = firstWrite.target.file_ref_id;
  const expectedSha256 = firstWrite.target.sha256;
  const expectedSize = firstWrite.target.size_bytes;
  if (
    typeof relativePath !== 'string' ||
    typeof fileRefId !== 'string' ||
    typeof expectedSha256 !== 'string' ||
    typeof expectedSize !== 'number'
  ) {
    throw new Error('자동 대조 fixture의 저장 대상 계약이 유효하지 않습니다.');
  }

  const sourcesResponse = await page.request.get(base + '/api/v1/sources?limit=100');
  expect(sourcesResponse.status()).toBe(200);
  const sources = (await sourcesResponse.json()).data as SourceList;
  const source = sources.items.find((item) => item.id === automaticFixture.sourceId);
  const manualSource = sources.items.find((item) => item.id === manualFixture.sourceId);
  expect(source?.purpose).toBe('output');
  expect(source?.device_id).toBe(automaticFixture.deviceId);
  if (!source) throw new Error('자동 대조 출력 폴더를 확인할 수 없습니다.');
  expect(manualSource?.purpose).toBe('output');
  expect(manualSource?.device_id).toBe(manualFixture.deviceId);
  if (!manualSource) throw new Error('수동 대조 출력 폴더를 확인할 수 없습니다.');
  expect(source.locator).not.toBe(manualSource.locator);

  const deliveryResponse = await page.request.get(
    base + '/api/v1/approvals/' + automaticFixture.approvalId + '/delivery',
  );
  expect(deliveryResponse.status()).toBe(200);
  const initialDelivery = (await deliveryResponse.json()).data as DeliverySummary;
  expect(initialDelivery.storage.some((task) => task.job_id === jobId)).toBe(true);

  const fileResponse = await page.request.get(base + '/api/v1/files/' + fileRefId);
  expect(fileResponse.status()).toBe(200);
  const approvedBytes = await fileResponse.body();
  expect(createHash('sha256').update(approvedBytes).digest('hex')).toBe(expectedSha256);
  expect(approvedBytes.byteLength).toBe(expectedSize);

  const directoryName = 'pc-auto-reconciliation-' + randomUUID();
  const claimRoute = '**/api/v1/pc-commands/*/claim';
  const writeCommandIds = new Set(writeCommands.map((command) => command.id));
  let allowWriteClaims = false;
  let checkClaimStarted = false;
  let reconcileRequestEntered = false;
  let resumeCheckClaim: () => void = () => {};
  const checkClaimReleased = new Promise<void>((resolve) => {
    resumeCheckClaim = resolve;
  });
  let resumeReconcileRequest: () => void = () => {};
  const reconcileRequestReleased = new Promise<void>((resolve) => {
    resumeReconcileRequest = resolve;
  });
  let owner: Actor | undefined;

  try {
    const seededFile = await seedPcFolder(page, {
      userId,
      deviceId: automaticFixture.deviceId,
      locator: source.locator,
      directoryName,
      relativePath,
      approvedBytes,
    });
    expect(seededFile).toEqual({ sha256: expectedSha256, size: expectedSize });

    const claimedCommandIds: string[] = [];
    page.on('response', (response) => {
      const match = new URL(response.url()).pathname.match(/\/pc-commands\/([^/]+)\/claim$/);
      if (response.request().method() === 'POST' && match && response.ok())
        claimedCommandIds.push(match[1]);
    });
    await page.route('**/api/v1/events', (route) => route.abort());
    await page.route(claimRoute, async (route) => {
      const commandId = new URL(route.request().url()).pathname.split('/').at(-2);
      if (commandId && writeCommandIds.has(commandId) && !allowWriteClaims) {
        await route.abort();
        return;
      }
      if (commandId && !writeCommandIds.has(commandId)) {
        checkClaimStarted = true;
        await checkClaimReleased;
      }
      await route.continue();
    });
    const reconcilePath = '**/api/v1/jobs/' + jobId + '/reconcile';
    await page.route(reconcilePath, async (route) => {
      reconcileRequestEntered = true;
      await reconcileRequestReleased;
      await route.continue();
    });

    await page.goto('/');
    const skip = page.getByRole('button', { name: '건너뛰기' });
    if (await skip.isVisible()) await skip.click();

    const workflow = page.locator('.item').filter({
      hasText: automaticFixture.workflowId.slice(0, 8),
    });
    await page
      .getByRole('navigation', { name: '업무 메뉴' })
      .getByRole('link', { name: '업무 이력' })
      .click();
    await workflow.getByRole('button', { name: '보고서', exact: true }).click();
    const storage = page.getByTestId('storage-task');
    await expect(storage).toHaveCount(1);

    owner = await actor(authorState || '', 'author');
    const claimed = await owner.call<{ claim_token: string }>(
      'POST',
      '/pc-commands/' + firstWrite.id + '/claim',
      { device_id: automaticFixture.deviceId },
    );
    await owner.call('POST', '/pc-commands/' + firstWrite.id + '/result', {
      device_id: automaticFixture.deviceId,
      claim_token: claimed.claim_token,
      outcome: 'unknown',
      files: [],
      error_code: 'RESULT_UNKNOWN',
    });
    allowWriteClaims = true;
    await page.reload();

    await expect(storage.locator('.status').first()).toHaveAttribute('data-state', 'unknown');
    await expect(storage.getByRole('button', { name: '읽기 대조 요청' })).toBeEnabled();

    // Hold a real browser request without the API client's 60-second Axios timeout.
    const reconcileResponsePromise = page.evaluate(async (targetJobId) => {
      const session = await fetch('/api/v1/me', { credentials: 'same-origin' });
      const csrf = session.headers.get('x-csrf-token');
      const user = (await session.json()).data as { id?: string };
      if (!session.ok || !csrf || !user.id)
        throw new Error('세션 또는 CSRF 토큰을 확인할 수 없습니다.');

      const response = await fetch(
        '/api/v1/jobs/' + encodeURIComponent(targetJobId) + '/reconcile',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrf,
            'X-Haejwo-User': user.id,
            'Idempotency-Key': crypto.randomUUID(),
          },
          body: JSON.stringify({
            resolution: 'request_reconciliation',
            reason: 'E2E 자동·수동 대조 경합',
          }),
        },
      );

      return {
        status: response.status,
        body: await response.json(),
      };
    }, jobId);
    await expect.poll(() => reconcileRequestEntered, { timeout: 10000 }).toBe(true);
    await expect(storage.locator('.status').first()).toHaveAttribute('data-state', 'unknown');

    await expect
      .poll(() => checkClaimStarted, { timeout: 90000, intervals: [1000, 3000, 5000] })
      .toBe(true);
    const pendingCommandsResponse = await page.request.get(
      base + '/api/v1/devices/' + automaticFixture.deviceId + '/commands',
    );
    expect(pendingCommandsResponse.status()).toBe(200);
    const pendingCommands = (await pendingCommandsResponse.json()).data as PcCommandList;
    const pendingChecks = pendingCommands.items.filter(
      (command) => command.job_id === jobId && command.action === 'check',
    );
    expect(pendingChecks).toHaveLength(1);
    expect(pendingChecks[0]?.status).toBe('pending');
    resumeCheckClaim();

    await expect
      .poll(
        async () => {
          const response = await page.request.get(
            base + '/api/v1/approvals/' + automaticFixture.approvalId + '/delivery',
          );
          if (!response.ok()) return false;
          const delivery = (await response.json()).data as DeliverySummary;
          const task = delivery.storage.find((item) => item.job_id === jobId);
          return (
            task?.status === 'succeeded' &&
            task.items.length === writeCommands.length &&
            task.items.every((item) => item.status === 'succeeded')
          );
        },
        { timeout: 90000, intervals: [1000, 3000, 5000] },
      )
      .toBe(true);

    const checkClaims = claimedCommandIds.filter((id) => !writeCommandIds.has(id));
    expect(checkClaims).toEqual([pendingChecks[0]?.id]);
    expect(claimedCommandIds.filter((id) => writeCommandIds.has(id))).toHaveLength(2);
    expect(new Set(claimedCommandIds).size).toBe(claimedCommandIds.length);

    resumeReconcileRequest();
    const reconcileResponse = await reconcileResponsePromise;
    expect(reconcileResponse.status).toBe(409);
    expect((reconcileResponse.body as { error?: { code?: string } }).error?.code).toBe(
      'INVALID_STATE',
    );
    const latestDeliveryResponse = await page.request.get(
      base + '/api/v1/approvals/' + automaticFixture.approvalId + '/delivery',
    );
    expect(latestDeliveryResponse.status()).toBe(200);
    const latestDelivery = (await latestDeliveryResponse.json()).data as DeliverySummary;
    const completedTask = latestDelivery.storage.find((item) => item.job_id === jobId);
    expect(completedTask?.status).toBe('succeeded');
    expect(completedTask?.items).toHaveLength(writeCommands.length);
    expect(completedTask?.items.every((item) => item.status === 'succeeded')).toBe(true);

    const actualFiles = await readPcFiles(
      page,
      directoryName,
      writeCommands.map((command) => ({
        relativePath: String(command.target.relative_locator),
      })),
    );
    expect(actualFiles).toHaveLength(writeCommands.length);
    for (const command of writeCommands) {
      const file = actualFiles.find(
        (item) => item.relativePath === command.target.relative_locator,
      );
      expect(file?.sha256).toBe(command.target.sha256);
      expect(file?.size).toBe(command.target.size_bytes);
    }
    expect(new Set(claimedCommandIds).size).toBe(claimedCommandIds.length);
  } finally {
    resumeReconcileRequest();
    resumeCheckClaim();
    await removePcFolder(page, directoryName);
    await page.unroute(claimRoute).catch(() => undefined);
    await owner?.dispose();
  }
});
