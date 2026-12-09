import { expect, test } from '@playwright/test';
import type { Integration, IntegrationList } from '@/shared/api/generated/types';

const authorState = process.env.E2E_AUTHOR_STATE;
const readScopes = ['drive_read', 'https://www.googleapis.com/auth/drive.readonly'];
const writeScopes = ['drive_write', 'https://www.googleapis.com/auth/drive.file'];
const driveScopes = new Set([...readScopes, ...writeScopes]);

type IntegrationPageFixture = {
  requestCursor: string | null;
  page: IntegrationList;
};

function eligibleIntegrations(integrations: Integration[], scopes: string[]) {
  return integrations.filter(
    (integration) =>
      integration.provider === 'google' &&
      integration.status === 'active' &&
      integration.granted_scopes.some((scope) => scopes.includes(scope)),
  );
}

test('Drive 등록 payload와 연동 권한 상실 시 요청 차단을 검증한다', async ({
  browser,
  baseURL,
}) => {
  test.skip(!authorState || !baseURL, '격리된 작성자 세션과 통합 환경이 필요합니다.');
  const context = await browser.newContext({ storageState: authorState });
  try {
    const fixturePages: IntegrationPageFixture[] = [];
    const allIntegrations: Integration[] = [];
    const seenCursors = new Set<string>();
    let requestCursor: string | null = null;
    do {
      const url = new URL('/api/v1/integrations', baseURL);
      if (requestCursor) url.searchParams.set('cursor', requestCursor);
      const response = await context.request.get(url.toString());
      expect(response.ok(), '격리 통합 API에서 Google 연동 목록을 조회합니다.').toBe(true);
      const page = ((await response.json()) as { data: IntegrationList }).data;
      fixturePages.push({ requestCursor, page });
      allIntegrations.push(...page.items);
      requestCursor = page.next_cursor;
      if (requestCursor) {
        expect(
          seenCursors.has(requestCursor),
          '연동 목록 페이지 커서가 반복되지 않아야 합니다.',
        ).toBe(false);
        seenCursors.add(requestCursor);
      }
    } while (requestCursor);

    const inputEligible = eligibleIntegrations(allIntegrations, readScopes);
    const outputEligible = eligibleIntegrations(allIntegrations, writeScopes);
    let fixtureMode: 'actual' | 'disconnected' | 'permission_lost' = 'actual';
    let registrationRequests = 0;
    const registrationBodies: unknown[] = [];
    const page = await context.newPage();
    await page.route('**/api/v1/integrations*', async (route) => {
      const cursor = new URL(route.request().url()).searchParams.get('cursor');
      const fixture = fixturePages.find((candidate) => candidate.requestCursor === cursor);
      if (!fixture) throw new Error('프런트엔드가 조회한 페이지는 API fixture에 있어야 합니다.');
      const changedPage = {
        ...fixture.page,
        items: fixture.page.items.map((integration) => {
          if (fixtureMode === 'disconnected' && integration.provider === 'google')
            return { ...integration, status: 'disconnected' as const };
          if (fixtureMode === 'permission_lost' && integration.provider === 'google')
            return {
              ...integration,
              granted_scopes: integration.granted_scopes.filter((scope) => !driveScopes.has(scope)),
            };
          return integration;
        }),
      };
      await route.fulfill({ json: { data: changedPage } });
    });
    await page.route('**/api/v1/sources', async (route) => {
      registrationRequests += 1;
      registrationBodies.push(route.request().postDataJSON());
      // 이 route는 브라우저 경계에서 요청 body를 확인할 뿐, 서버 저장이나 Drive 접근을 검증하지 않는다.
      await route.fulfill({ status: 403, json: { error: { code: 'TEST_ADAPTER_CAPTURED' } } });
    });

    await page.goto('/mypage?section=sources');
    const registration = page.getByRole('region', { name: 'Google Drive 폴더 등록' });
    const purpose = registration.getByLabel('사용 목적');
    const locator = registration.getByLabel('Drive 폴더 주소 또는 ID');
    const submit = registration.getByRole('button', { name: 'Drive 폴더 등록' });
    await expect(registration).toBeVisible();
    await expect(registration.getByText('Google 연동 목록 전체를 확인 중.')).toHaveCount(0);
    await expect(purpose).toHaveValue('input');
    await expect(registration.getByLabel(/integration_id|device_id|kind/i)).toHaveCount(0);
    await expect(registration).not.toContainText(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i,
    );

    await locator.fill('drive-test-folder');
    let expectedRequestCount = 0;
    if (inputEligible.length === 1) {
      await expect(submit).toBeEnabled();
      const responsePromise = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/v1/sources') && response.request().method() === 'POST',
      );
      await submit.click();
      await responsePromise;
      expectedRequestCount += 1;
      expect(registrationBodies[0]).toEqual({
        kind: 'drive',
        purpose: 'input',
        integration_id: inputEligible[0].id,
        locator: 'drive-test-folder',
      });
      expect(registrationRequests).toBe(expectedRequestCount);
    } else {
      await expect(submit).toBeDisabled();
      expect(registrationRequests).toBe(0);
    }

    await purpose.selectOption('output');
    if (outputEligible.length === 1) {
      await expect(submit).toBeEnabled();
      const responsePromise = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/v1/sources') && response.request().method() === 'POST',
      );
      await submit.click();
      await responsePromise;
      expectedRequestCount += 1;
      expect(registrationBodies[expectedRequestCount - 1]).toEqual({
        kind: 'drive',
        purpose: 'output',
        integration_id: outputEligible[0].id,
        locator: 'drive-test-folder',
      });
      expect(registrationRequests).toBe(expectedRequestCount);
    } else {
      await expect(submit).toBeDisabled();
      expect(registrationRequests).toBe(expectedRequestCount);
    }

    fixtureMode = 'disconnected';
    await page.reload();
    await expect(registration).toBeVisible();
    await expect(locator).toBeVisible();
    await locator.fill('drive-test-folder');
    await expect(submit).toBeDisabled();
    await submit.click({ force: true });
    expect(registrationRequests).toBe(expectedRequestCount);

    fixtureMode = 'permission_lost';
    await page.reload();
    await expect(registration).toBeVisible();
    await locator.fill('drive-test-folder');
    await expect(submit).toBeDisabled();
    await submit.click({ force: true });
    expect(registrationRequests).toBe(expectedRequestCount);
    // Browser route capture is test-adapter evidence only; it does not verify persisted sources or external Drive access.
  } finally {
    await context.close();
  }
});
