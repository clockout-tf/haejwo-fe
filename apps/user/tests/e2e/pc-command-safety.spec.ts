import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type {
  Dashboard,
  Device,
  PcClaimResult,
  PcCommand,
  PcCommandList,
  Source,
  StartResult,
} from '@/shared/api/generated/types';
import { actor, until } from './support/actor';
import { companyDocxTemplate } from './support/company-fixture';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;

test.use({ storageState: authorState || { cookies: [], origins: [] } });
test.setTimeout(300000);

test('잘못된 기기와 만료된 PC 실행권은 명령 결과를 바꾸지 않는다', async ({ baseURL }) => {
  if (!authorState || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1') {
    test.skip();
    return;
  }

  await verifyIsolatedServer(baseURL || '', runId);
  const author = await actor(authorState, 'author');
  let runIdForCleanup: string | undefined;
  let sourceIdForCleanup: string | undefined;
  let deviceId: string | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let scenarioError: unknown;
  let scenarioFailed = false;
  const cleanupErrors: unknown[] = [];

  async function attemptCleanup(cleanup: () => Promise<unknown>) {
    try {
      await cleanup();
    } catch (error) {
      cleanupErrors.push(error);
    }
  }

  const refreshDevice = async () => {
    if (!deviceId) return;
    await author.call<Device>('POST', '/devices/heartbeat', { device_id: deviceId });
  };

  try {
    const dashboard = await author.call<Dashboard>('GET', '/dashboard');
    expect(dashboard.active_run).toBeNull();
    const template = await companyDocxTemplate(author, dashboard);

    deviceId = randomUUID();
    await refreshDevice();
    const source = await author.call<Source>(
      'POST',
      '/sources',
      { kind: 'pc', purpose: 'input', device_id: deviceId, locator: randomUUID() },
      201,
    );
    sourceIdForCleanup = source.id;

    const started = await author.call<StartResult>(
      'POST',
      '/workflows',
      { template_id: template.id, source_ids: [source.id], input_modes: ['automatic'] },
      201,
    );
    runIdForCleanup = started.run.id;
    heartbeat = setInterval(() => void refreshDevice().catch(() => {}), 15000);

    const command = await until<PcCommand>(
      async () => {
        await refreshDevice();
        const commands = await author.call<PcCommandList>(
          'GET',
          `/devices/${deviceId}/commands?limit=100`,
        );
        return commands.items.find((item) => item.status === 'pending');
      },
      'PC 수집 명령 생성',
      90000,
    );

    const wrongDeviceId = randomUUID();
    await author.call<Device>('POST', '/devices/heartbeat', { device_id: wrongDeviceId });
    const csrf = (await author.api.get('/api/v1/me')).headers()['x-csrf-token'];
    expect(csrf).toBeTruthy();

    const wrongClaim = await author.api.post(`/api/v1/pc-commands/${command.id}/claim`, {
      data: { device_id: wrongDeviceId },
      headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
    });
    expect(wrongClaim.status()).toBe(409);
    expect((await wrongClaim.json()).error.code).toBe('PC_COMMAND_CONFLICT');

    await refreshDevice();
    const commands = await author.call<PcCommandList>(
      'GET',
      `/devices/${deviceId}/commands?limit=100`,
    );
    expect(commands.items.find((item) => item.id === command.id)?.status).toBe('pending');

    const firstClaim = await author.call<PcClaimResult>(
      'POST',
      `/pc-commands/${command.id}/claim`,
      { device_id: deviceId },
    );
    expect(firstClaim.command.status).toBe('claimed');
    expect(firstClaim.command.claim_until).toBeTruthy();

    const claimUntil = firstClaim.command.claim_until;
    expect(claimUntil).toBeTruthy();
    if (!claimUntil) throw new Error('PC claim expiry missing');
    const remainingLease = Date.parse(claimUntil) - Date.now();
    if (remainingLease > 0)
      await new Promise((resolve) => setTimeout(resolve, remainingLease + 250));

    const staleResult = await author.api.post(`/api/v1/pc-commands/${command.id}/result`, {
      data: {
        device_id: deviceId,
        claim_token: firstClaim.claim_token,
        outcome: 'succeeded',
        files: [],
      },
      headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
    });
    expect(staleResult.status()).toBe(409);
    expect((await staleResult.json()).error.code).toBe('PC_COMMAND_CONFLICT');

    const freshClaim = await until<PcClaimResult>(
      async () => {
        await refreshDevice();
        const response = await author.api.post(`/api/v1/pc-commands/${command.id}/claim`, {
          data: { device_id: deviceId },
          headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
        });
        if (response.status() === 200) return (await response.json()).data;
        const body = await response.json();
        if (response.status() === 409 && body.error?.code === 'PC_COMMAND_CONFLICT') return false;
        throw new Error(`새 PC 실행권 응답 오류: ${response.status()}`);
      },
      '만료 후 PC 명령 재실행권 복구',
      30000,
    );
    expect(freshClaim.command.status).toBe('claimed');
    expect(freshClaim.claim_token).not.toBe(firstClaim.claim_token);

    const previousEpochResult = await author.api.post(`/api/v1/pc-commands/${command.id}/result`, {
      data: {
        device_id: deviceId,
        claim_token: firstClaim.claim_token,
        outcome: 'succeeded',
        files: [],
      },
      headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
    });
    expect(previousEpochResult.status()).toBe(409);
    expect((await previousEpochResult.json()).error.code).toBe('PC_COMMAND_CONFLICT');

    const finishFixtureCommand = await author.api.post(`/api/v1/pc-commands/${command.id}/result`, {
      data: {
        device_id: deviceId,
        claim_token: freshClaim.claim_token,
        outcome: 'failed',
        error_code: 'PC_OFFLINE',
        files: [],
      },
      headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
    });
    expect(finishFixtureCommand.status()).toBe(200);
  } catch (error) {
    scenarioError = error;
    scenarioFailed = true;
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    if (runIdForCleanup) {
      await attemptCleanup(() => author.call('POST', `/runs/${runIdForCleanup}/end`, {}));
    }
    if (sourceIdForCleanup) {
      await attemptCleanup(() =>
        author.call(
          'POST',
          `/sources/${sourceIdForCleanup}/disconnect`,
          { delete_collected_data: false },
          202,
        ),
      );
    }
    await attemptCleanup(() => author.api.dispose());
  }
  if (cleanupErrors.length) {
    throw new AggregateError(
      scenarioFailed ? [scenarioError, ...cleanupErrors] : cleanupErrors,
      'PC 실행권 테스트 fixture 정리에 실패했습니다.',
    );
  }
  if (scenarioFailed) throw scenarioError;
});
