import { expect, type Page, type Route, test } from '@playwright/test';
import dashboard from '../../mock/fixtures/getDashboard.json';
import me from '../../mock/fixtures/getMe.json';
import settings from '../../mock/fixtures/getSettings.json';
import sync from '../../mock/fixtures/getSync.json';
import sources from '../../mock/fixtures/listSources.json';

const documentId = '00000000-0000-4000-8000-000000000101';
const revisionId = '00000000-0000-4000-8000-000000000401';
const versionIds = {
  two: '00000000-0000-4000-8000-000000000102',
  three: '00000000-0000-4000-8000-000000000103',
  four: '00000000-0000-4000-8000-000000000104',
};

type DiffResponse = (route: Route, requestUrl: URL) => Promise<void>;

const commonResponses: Record<string, unknown> = {
  '/api/v1/me': me,
  '/api/v1/dashboard': dashboard,
  '/api/v1/settings': settings,
  '/api/v1/sources': sources,
  '/api/v1/sync': sync,
};

function mockEnvelope(data: unknown) {
  return { data, request_id: 'mock-request', server_time: '2026-12-06T00:00:00Z' };
}

async function installDocumentApi(page: Page, diffResponse: DiffResponse) {
  await page.route('**/api/v1/**', async (route) => {
    const requestUrl = new URL(route.request().url());
    const { pathname } = requestUrl;
    let data = commonResponses[pathname];

    if (pathname === '/api/v1/documents') {
      data = {
        items: [
          {
            id: documentId,
            title: '주간 영업 현황 원본',
            classification: {
              current_classification: 'L1',
              effective_classification: 'L1',
              confirmation_state: 'confirmed',
              owner_only_read: false,
              sole_viewer_user_id: null,
              policy_version: 1,
            },
            latest_version_id: versionIds.four,
            tracked: true,
            tracking_reason: null,
            last_successful_check_at: '2026-12-06T00:00:00Z',
            source_id: null,
            change_impacts: [
              {
                report_id: '00000000-0000-4000-8000-000000000301',
                revision_id: revisionId,
                section_ids: ['sales-summary'],
                followup_keys: [],
                used_version_ids: [versionIds.two, versionIds.three],
                latest_version_id: versionIds.four,
              },
            ],
          },
        ],
        next_cursor: null,
      };
    } else if (pathname === `/api/v1/documents/${documentId}/versions`) {
      data = {
        items: [
          {
            id: versionIds.four,
            document_id: documentId,
            version_no: 4,
            file: null,
            parent_version_id: versionIds.three,
            expires_at: '2027-03-06T00:00:00Z',
          },
          {
            id: versionIds.three,
            document_id: documentId,
            version_no: 3,
            file: null,
            parent_version_id: versionIds.two,
            expires_at: '2027-03-05T00:00:00Z',
          },
          {
            id: versionIds.two,
            document_id: documentId,
            version_no: 2,
            file: null,
            parent_version_id: null,
            expires_at: '2027-03-04T00:00:00Z',
          },
        ],
        next_cursor: null,
      };
    } else if (pathname === `/api/v1/report-revisions/${revisionId}`) {
      data = {
        id: revisionId,
        report_id: '00000000-0000-4000-8000-000000000301',
        version_no: 2,
        display_label: null,
        title: '주간 영업 보고서',
        body: {
          sections: [
            {
              id: 'sales-summary',
              order: 1,
              title: '매출 요약',
              text: '기존 요약',
              source_refs: [],
            },
          ],
          followups: [],
        },
        delivery_config: {
          recipients: [],
          attachment_ref_ids: [],
          output_format: 'pdf',
          output_source_ids: [],
        },
        parent_revision_id: null,
        expires_at: '2027-03-01T00:00:00Z',
      };
    } else if (pathname === '/api/v1/events') {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: 'retry: 60000\n\n',
      });
      return;
    } else if (pathname === `/api/v1/documents/${documentId}/diff`) {
      await diffResponse(route, requestUrl);
      return;
    } else if (!(pathname in commonResponses)) {
      await route.fulfill({
        status: 501,
        json: { error: { code: 'MOCK_NOT_IMPLEMENTED', message: '이 E2E 범위 밖의 API입니다.' } },
      });
      return;
    }

    await route.fulfill({
      status: 200,
      json: mockEnvelope(data),
    });
  });
}

function diffData(requestUrl: URL) {
  return {
    left_id: requestUrl.searchParams.get('left_id'),
    right_id: requestUrl.searchParams.get('right_id'),
    mode: 'section',
    changes: [
      { kind: 'modified', item_id: 'sales-summary', before: '비교 전 내용', after: '비교 후 내용' },
    ],
  };
}

function isDocumentDiffResponse(response: { url: () => string }) {
  return response.url().includes(`/api/v1/documents/${documentId}/diff`);
}

async function openDocument(page: Page) {
  await page.goto('/mypage?section=connections');
  await page.getByRole('button', { name: '주간 영업 현황 원본' }).click();
  await expect(page.getByRole('button', { name: 'v2와 현재 버전 비교' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'v3와 현재 버전 비교' })).toBeVisible();
}

test('여러 과거 버전 비교 결과가 요청 버전과 일치한다', async ({ page }) => {
  let requestedPair: string[] = [];
  await installDocumentApi(page, async (route, requestUrl) => {
    requestedPair = [
      requestUrl.searchParams.get('left_id') || '',
      requestUrl.searchParams.get('right_id') || '',
    ];
    await route.fulfill({ status: 200, json: mockEnvelope(diffData(requestUrl)) });
  });

  await openDocument(page);
  const responsePromise = page.waitForResponse(isDocumentDiffResponse);
  await page.getByRole('button', { name: 'v3와 현재 버전 비교' }).click();
  const response = await responsePromise;

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    data: { left_id: versionIds.three, right_id: versionIds.four },
    request_id: 'mock-request',
    server_time: '2026-12-06T00:00:00Z',
  });
  expect(requestedPair).toEqual([versionIds.three, versionIds.four]);
  await expect(page.getByText('v3 → v4')).toBeVisible();
  await expect(page.getByText('비교 전 내용')).toBeVisible();
});

test('비교 요청 중에는 다른 비교를 시작할 수 없다', async ({ page }) => {
  let callCount = 0;
  let finishResponse: () => void = () => {};
  let requestStarted: () => void = () => {};
  const responseGate = new Promise<void>((resolve) => {
    finishResponse = resolve;
  });
  const started = new Promise<void>((resolve) => {
    requestStarted = resolve;
  });
  await installDocumentApi(page, async (route, requestUrl) => {
    callCount += 1;
    requestStarted();
    await responseGate;
    await route.fulfill({ status: 200, json: mockEnvelope(diffData(requestUrl)) });
  });

  await openDocument(page);
  const v2Button = page.getByRole('button', { name: 'v2와 현재 버전 비교' });
  const v3Button = page.getByRole('button', { name: 'v3와 현재 버전 비교' });
  const responsePromise = page.waitForResponse(isDocumentDiffResponse);
  await v2Button.click();
  await started;
  await expect(v2Button).toBeDisabled();
  await expect(v3Button).toBeDisabled();
  await v3Button.evaluate((button: HTMLButtonElement) => button.click());
  expect(callCount).toBe(1);

  finishResponse();
  expect((await responsePromise).status()).toBe(200);
  await expect(page.getByText('v2 → v4')).toBeVisible();
});

test('새 비교 실패 시 이전 비교 결과를 제거한다', async ({ page }) => {
  let callCount = 0;
  let finishFailure: () => void = () => {};
  let failureStarted: () => void = () => {};
  const failureGate = new Promise<void>((resolve) => {
    finishFailure = resolve;
  });
  const started = new Promise<void>((resolve) => {
    failureStarted = resolve;
  });
  await installDocumentApi(page, async (route, requestUrl) => {
    callCount += 1;
    if (callCount === 1) {
      await route.fulfill({ status: 200, json: mockEnvelope(diffData(requestUrl)) });
      return;
    }
    failureStarted();
    await failureGate;
    await route.fulfill({
      status: 503,
      json: {
        request_id: 'mock-failure',
        server_time: '2026-12-06T00:00:00Z',
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: '비교 요청에 실패했습니다.',
          request_id: 'mock-failure',
          retryable: false,
          origin: 'backend',
          resolution_owner: 'backend',
          stage: 'other',
          external_result: 'not_applicable',
        },
      },
    });
  });

  await openDocument(page);
  const firstResponsePromise = page.waitForResponse(isDocumentDiffResponse);
  await page.getByRole('button', { name: 'v2와 현재 버전 비교' }).click();
  expect((await firstResponsePromise).status()).toBe(200);
  await expect(page.getByText('v2 → v4')).toBeVisible();
  const secondResponsePromise = page.waitForResponse(isDocumentDiffResponse);
  await page.getByRole('button', { name: 'v3와 현재 버전 비교' }).click();
  await started;
  await expect(page.getByRole('region', { name: '버전 비교 결과' })).toHaveCount(0);
  finishFailure();

  expect((await secondResponsePromise).status()).toBe(503);
  // 다른 카드의 오류 알림과 섞이지 않도록 비교 요청 실패 알림 하나만 확인한다.
  await expect(
    page.locator('.error[role="alert"]').filter({ hasText: '서비스 응답 오류 (503)' }),
  ).toBeVisible();
  await expect(page.getByText('v2 → v4')).toHaveCount(0);
  await expect(page.getByText('비교 전 내용')).toHaveCount(0);
});
