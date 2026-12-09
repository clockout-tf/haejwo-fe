import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type {
  Integration,
  IntegrationList,
  Source,
  SourceInput,
  SourceList,
} from '@/shared/api/generated/types';
import { actor } from './support/actor';

const authorState = process.env.E2E_AUTHOR_STATE;
const reviewerState = process.env.E2E_REVIEWER_STATE;
const readScopes = ['drive_read', 'https://www.googleapis.com/auth/drive.readonly'];
const writeScopes = ['drive_write', 'https://www.googleapis.com/auth/drive.file'];
const driveScopes = new Set([...readScopes, ...writeScopes]);
const fixtureIntegrationIds = {
  read: '00000000-0000-4000-8000-000000000001',
  write: '00000000-0000-4000-8000-000000000002',
  revoked: '00000000-0000-4000-8000-000000000003',
  slack: '00000000-0000-4000-8000-000000000004',
  secondGoogle: '00000000-0000-4000-8000-000000000005',
} as const;

type FixtureMode = 'single' | 'multiple' | 'disconnected' | 'permission_lost';
type RegistrationResponse = 'created' | 'permission_denied';

function integration(
  id: string,
  scopes: string[],
  status: Integration['status'] = 'active',
  provider = 'google',
): Integration {
  return {
    id,
    provider,
    status,
    granted_scopes: scopes,
  };
}

function integrationPage(mode: FixtureMode): IntegrationList {
  const items = [
    integration(fixtureIntegrationIds.read, ['drive_read']),
    integration(fixtureIntegrationIds.write, ['drive_write']),
    integration(fixtureIntegrationIds.revoked, ['drive_read', 'drive_write'], 'revoked'),
    integration(fixtureIntegrationIds.slack, ['drive_read', 'drive_write'], 'active', 'slack'),
  ];

  if (mode === 'multiple')
    items.push(integration(fixtureIntegrationIds.secondGoogle, ['drive_read', 'drive_write']));
  if (mode === 'disconnected') {
    return {
      items: items.map((row) =>
        row.provider === 'google' ? { ...row, status: 'disconnected' } : row,
      ),
      next_cursor: null,
    };
  }
  if (mode === 'permission_lost') {
    return {
      items: items.map((row) =>
        row.provider === 'google'
          ? {
              ...row,
              granted_scopes: row.granted_scopes.filter((scope) => !driveScopes.has(scope)),
            }
          : row,
      ),
      next_cursor: null,
    };
  }
  return { items, next_cursor: null };
}

function apiEnvelope<T>(data: T) {
  return {
    data,
    request_id: randomUUID(),
    server_time: new Date().toISOString(),
  };
}

function apiError(code: string, message: string) {
  return {
    error: {
      code,
      message,
      request_id: randomUUID(),
      retryable: false,
      origin: 'backend',
      resolution_owner: 'user',
      stage: 'settings',
      external_result: 'not_applicable',
    },
  };
}

function eligibleIntegrations(integrations: Integration[], scopes: string[]) {
  return integrations.filter(
    (row) =>
      row.provider === 'google' &&
      row.status === 'active' &&
      row.granted_scopes.some((scope) => scopes.includes(scope)),
  );
}

test('테스트 대역은 Drive 입력·출력 payload와 다중 연결·권한 오류 안내를 확인한다', async ({
  browser,
  baseURL,
}) => {
  test.skip(!authorState || !baseURL, '격리 작성자 세션과 통합 환경이 필요합니다.');
  const context = await browser.newContext({ storageState: authorState, baseURL });
  try {
    const page = await context.newPage();
    let fixtureMode: FixtureMode = 'single';
    let registrationResponse: RegistrationResponse = 'created';
    const registrationBodies: SourceInput[] = [];
    let registrationRequests = 0;

    await page.route('**/api/v1/integrations**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== 'GET' || url.pathname !== '/api/v1/integrations') {
        await route.continue();
        return;
      }
      await route.fulfill({ json: apiEnvelope(integrationPage(fixtureMode)) });
    });

    await page.route('**/api/v1/sources**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== 'POST' || url.pathname !== '/api/v1/sources') {
        await route.continue();
        return;
      }

      registrationRequests += 1;
      const body = request.postDataJSON() as SourceInput;
      registrationBodies.push(body);
      if (registrationResponse === 'permission_denied') {
        await route.fulfill({
          status: 403,
          json: apiError('OAUTH_SCOPE_REQUIRED', '필요한 권한을 다시 승인하세요.'),
        });
        return;
      }

      const source: Source = {
        id: randomUUID(),
        kind: 'drive',
        purpose: body.purpose,
        integration_id: body.integration_id,
        locator: body.locator,
        status: 'active',
      };
      await route.fulfill({ status: 201, json: apiEnvelope(source) });
    });

    const integrationsResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/integrations',
    );
    await page.goto('/mypage?section=sources');
    const integrationsResponse = await integrationsResponsePromise;
    expect(integrationsResponse.status()).toBe(200);
    const integrationsEnvelope = (await integrationsResponse.json()) as {
      data: IntegrationList;
    };
    expect(integrationsEnvelope.data).toEqual(integrationPage('single'));
    const registration = page.getByRole('region', { name: 'Google Drive 폴더 등록' });
    const purpose = registration.getByLabel('사용 목적');
    const locator = registration.getByLabel('Drive 폴더 주소 또는 ID');
    const submit = registration.getByRole('button', { name: 'Drive 폴더 등록' });
    await expect(registration).toBeVisible();
    await expect(registration.getByLabel(/integration_id|device_id|kind/i)).toHaveCount(0);
    const loadingMessage = registration.getByText('Google 연동 목록 전체를 확인 중입니다.');
    const loadErrorMessage = registration.getByText('Google 연동 목록을 확인하지 못했습니다.');
    const readConsentButton = registration.getByRole('button', { name: 'Drive 읽기 동의' });
    const multipleConnectionsMessage = registration.getByText(
      '조건에 맞는 Google 연결을 하나로 특정할 수 없습니다. 사용할 연결이 명확해질 때까지 Drive 폴더를 등록할 수 없습니다.',
    );
    await expect
      .poll(
        async () => {
          if (await loadingMessage.count()) return 'loading';
          if (await loadErrorMessage.count()) return 'load-error';
          if (await readConsentButton.count()) return 'no-eligible-connection';
          if (await multipleConnectionsMessage.count()) return 'multiple-eligible-connections';
          return 'one-eligible-connection';
        },
        { timeout: 15_000 },
      )
      .toBe('one-eligible-connection');

    await locator.fill('adapter-input-folder');
    await expect(submit).toBeEnabled({ timeout: 15_000 });
    const inputResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/sources',
    );
    await submit.click();
    expect((await inputResponsePromise).status()).toBe(201);
    expect(registrationBodies[0]).toEqual({
      kind: 'drive',
      purpose: 'input',
      integration_id: fixtureIntegrationIds.read,
      locator: 'adapter-input-folder',
    });

    await purpose.selectOption('output');
    await locator.fill('adapter-output-folder');
    await expect(submit).toBeEnabled({ timeout: 15_000 });
    const outputResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/sources',
    );
    await submit.click();
    expect((await outputResponsePromise).status()).toBe(201);
    expect(registrationBodies[1]).toEqual({
      kind: 'drive',
      purpose: 'output',
      integration_id: fixtureIntegrationIds.write,
      locator: 'adapter-output-folder',
    });

    registrationResponse = 'permission_denied';
    await purpose.selectOption('input');
    await locator.fill('adapter-denied-folder');
    const deniedResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/sources',
    );
    await submit.click();
    expect((await deniedResponsePromise).status()).toBe(403);
    await expect(registration.getByText('필요한 권한을 다시 승인하세요.')).toBeVisible();
    expect(registrationBodies[2]).toMatchObject({ kind: 'drive', purpose: 'input' });
    await expect(
      registration.getByText('서버 응답을 받았습니다. 최신 상태를 확인하세요.'),
    ).toHaveCount(0);

    const completedRequests = registrationRequests;
    fixtureMode = 'multiple';
    await page.reload();
    await locator.fill('adapter-multiple-folder');
    await expect(
      registration.getByText(
        '조건에 맞는 Google 연결을 하나로 특정할 수 없습니다. 사용할 연결이 명확해질 때까지 Drive 폴더를 등록할 수 없습니다.',
      ),
    ).toBeVisible();
    await expect(submit).toBeDisabled();
    await expect(registration).not.toContainText(/연결을 해제|계정 해제/);
    await submit.click({ force: true });
    expect(registrationRequests).toBe(completedRequests);

    fixtureMode = 'disconnected';
    await page.reload();
    await locator.fill('adapter-disconnected-folder');
    await expect(submit).toBeDisabled();
    await submit.click({ force: true });
    expect(registrationRequests).toBe(completedRequests);

    fixtureMode = 'permission_lost';
    await page.reload();
    await locator.fill('adapter-permission-lost-folder');
    await expect(submit).toBeDisabled();
    await submit.click({ force: true });
    expect(registrationRequests).toBe(completedRequests);
  } finally {
    await context.close();
  }
});

test('추가 Google 연동 목록 실패 후에는 자동 재요청하지 않고 사용자가 재시도할 수 있다', async ({
  browser,
  baseURL,
}) => {
  test.skip(!authorState || !baseURL, '격리 작성자 세션과 통합 환경이 필요합니다.');
  const context = await browser.newContext({ storageState: authorState, baseURL });
  try {
    const page = await context.newPage();
    let additionalPageRequests = 0;
    let retryRequested = false;

    await page.route('**/api/v1/integrations**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== 'GET' || url.pathname !== '/api/v1/integrations') {
        await route.continue();
        return;
      }

      if (!url.searchParams.has('cursor')) {
        await route.fulfill({
          json: apiEnvelope({
            items: integrationPage('single').items,
            next_cursor: 'fixture-next-page',
          }),
        });
        return;
      }

      additionalPageRequests += 1;
      if (!retryRequested) {
        await route.fulfill({
          status: 503,
          json: apiError('INTERNAL_ERROR', '연동 목록을 불러오지 못했습니다.'),
        });
        return;
      }

      await route.fulfill({ json: apiEnvelope({ items: [], next_cursor: null }) });
    });

    await page.goto('/mypage?section=sources');
    const registration = page.getByRole('region', { name: 'Google Drive 폴더 등록' });
    const retry = registration.getByRole('button', { name: '추가 연동 목록 다시 불러오기' });
    await expect(retry).toBeVisible();
    await expect(
      registration.getByText('추가 Google 연동 목록을 불러오지 못했습니다.'),
    ).toBeVisible();
    expect(additionalPageRequests).toBe(1);
    await page.waitForTimeout(500);
    expect(additionalPageRequests).toBe(1);

    retryRequested = true;
    await retry.click();
    await expect(retry).toHaveCount(0);
    await expect(
      registration.getByText('추가 Google 연동 목록을 불러오지 못했습니다.'),
    ).toHaveCount(0);
    expect(additionalPageRequests).toBe(2);
    const submit = registration.getByRole('button', { name: 'Drive 폴더 등록' });
    await registration.getByLabel('Drive 폴더 주소 또는 ID').fill('retry-folder');
    await expect(submit).toBeEnabled();
  } finally {
    await context.close();
  }
});

test('격리 백엔드에서 실제 Drive 입력·출력 등록과 다른 계정 연결 거부를 확인한다', async ({
  browser,
  baseURL,
}) => {
  const fixtureSourceId = process.env.E2E_INPUT_SOURCE_ID;
  test.skip(
    !authorState ||
      !reviewerState ||
      !baseURL ||
      !process.env.HAEJWO_E2E_RUN_ID ||
      process.env.E2E_ALLOW_MUTATIONS !== '1' ||
      !fixtureSourceId,
    '격리 작성자·검토자와 prepare-e2e Google fixture가 필요합니다.',
  );
  if (!authorState || !reviewerState || !baseURL || !fixtureSourceId) return;

  test.setTimeout(120_000);
  const context = await browser.newContext({ storageState: authorState, baseURL });
  const author = await actor(authorState, 'author');
  try {
    const reviewer = await actor(reviewerState, 'reviewer');
    try {
      const authorIntegrations = await author.call<IntegrationList>('GET', '/integrations');
      const reviewerIntegrations = await reviewer.call<IntegrationList>('GET', '/integrations');
      const inputConnections = eligibleIntegrations(authorIntegrations.items, readScopes);
      const outputConnections = eligibleIntegrations(authorIntegrations.items, writeScopes);
      const reviewerConnection = reviewerIntegrations.items.find(
        (row) => row.provider === 'google' && row.status === 'active',
      );
      expect(inputConnections).toHaveLength(1);
      expect(outputConnections).toHaveLength(1);
      expect(reviewerConnection).toBeTruthy();
      if (!reviewerConnection) throw new Error('격리 검토자 Google 연결 누락');

      const existingSources = await author.call<SourceList>('GET', '/sources');
      expect(existingSources.items.some((source) => source.id === fixtureSourceId)).toBe(true);

      const page = await context.newPage();
      await page.goto('/mypage?section=sources');
      const registration = page.getByRole('region', { name: 'Google Drive 폴더 등록' });
      const purpose = registration.getByLabel('사용 목적');
      const locator = registration.getByLabel('Drive 폴더 주소 또는 ID');
      const submit = registration.getByRole('button', { name: 'Drive 폴더 등록' });
      async function registerThroughUi(kind: 'input' | 'output'): Promise<Source> {
        const expectedIntegration = kind === 'input' ? inputConnections[0] : outputConnections[0];
        // The isolated backend's virtual Drive adapter recognizes this fixture folder.
        const folderId = 'test-folder';
        await purpose.selectOption(kind);
        await locator.fill(folderId);
        await expect(submit).toBeEnabled();
        const responsePromise = page.waitForResponse(
          (response) =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === '/api/v1/sources',
        );
        await submit.click();
        const response = await responsePromise;
        expect(response.status(), `${kind} registerSource status`).toBe(201);
        const source = ((await response.json()) as { data: Source }).data;
        expect(source).toMatchObject({
          kind: 'drive',
          purpose: kind,
          integration_id: expectedIntegration.id,
          locator: folderId,
        });
        const refreshedSources = await author.call<SourceList>('GET', '/sources');
        expect(refreshedSources.items.some((item) => item.id === source.id)).toBe(true);
        return source;
      }

      await expect(registration).toBeVisible();
      await registerThroughUi('input');
      await registerThroughUi('output');
      await expect(
        registration.getByText('서버 응답을 받았습니다. 최신 상태를 확인하세요.'),
      ).toBeVisible();
      await page.setViewportSize({ width: 1440, height: 1000 });
      const screenshotPath = '/private/tmp/haejwo-pr81-drive-source.png';
      await page.screenshot({ path: screenshotPath, fullPage: true });
      console.info(`격리 BE Drive 등록 데스크톱 캡처: ${screenshotPath}`);

      // 실제 BE는 요청 사용자 소유가 아닌 연결 ID를 404로 감춘다.
      const me = await author.api.get('/api/v1/me');
      const csrf = me.headers()['x-csrf-token'];
      expect(csrf).toBeTruthy();
      const denied = await author.api.post('/api/v1/sources', {
        headers: {
          'X-CSRF-Token': csrf || '',
          'Idempotency-Key': randomUUID(),
        },
        data: {
          kind: 'drive',
          purpose: 'input',
          integration_id: reviewerConnection.id,
          locator: 'test-folder',
        },
      });
      expect(denied.status()).toBe(404);
      expect((await denied.json()).error.code).toBe('RESOURCE_NOT_FOUND');
    } finally {
      await reviewer.dispose();
    }
  } finally {
    await context.close();
    await author.dispose();
  }
});
