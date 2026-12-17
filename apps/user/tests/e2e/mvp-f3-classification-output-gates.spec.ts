import { expect, type Page, test } from '@playwright/test';
import type { ClassificationSummary, Document } from '@/shared/api/generated/types';

const requestId = '11111111-1111-4111-8111-111111111111';
const documentId = '22222222-2222-4222-8222-222222222222';
const reportId = '33333333-3333-4333-8333-333333333333';
const workflowId = '44444444-4444-4444-8444-444444444444';
const revisionId = '55555555-5555-4555-8555-555555555555';
const runId = '66666666-6666-4666-8666-666666666666';
const fileId = '77777777-7777-4777-8777-777777777777';

function envelope(data: unknown, status = 200) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
  };
}

async function mockL3ClassificationApi(page: Page, personal = false, evidence = false) {
  const classification = {
    current_classification: 'L3',
    effective_classification: 'L3',
    confirmation_state: 'confirmed',
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 2,
  } as const;
  const revision = {
    id: revisionId,
    report_id: reportId,
    version_no: 1,
    display_label: 'v1',
    title: '기밀 보고서',
    body: {
      sections: evidence
        ? [
            {
              id: '88888888-8888-4888-8888-888888888888',
              order: 0,
              title: '기밀 원문 근거',
              text: '합성 문서의 근거 설명',
              source_refs: [{ kind: 'document', version_id: fileId, locator: '페이지 1' }],
            },
          ]
        : [],
      followups: [],
    },
    delivery_config: {
      recipients: [],
      attachment_ref_ids: [],
      output_format: 'pdf',
      output_source_ids: [],
    },
    parent_revision_id: null,
    expires_at: '2027-01-01T00:00:00Z',
    completion_policy: personal ? 'private_finalize' : 'independent_review',
  };

  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/v1/me')
      return route.fulfill({
        ...envelope({
          id: requestId,
          display_name: '테스트 사용자',
          email: 'classification@example.test',
          timezone: 'Asia/Seoul',
          status: 'active',
          is_org_admin: false,
          state_version: 1,
          admin_org_ids: [],
          is_service_admin: false,
        }),
        headers: { 'x-csrf-token': 'test-csrf' },
      });
    if (pathname === '/api/v1/dashboard')
      return route.fulfill(
        envelope({
          active_run: null,
          checklist: [],
          review_pending: [],
          defaults: {
            recipients: [],
            input_source_ids: [],
            output_source_ids: [],
            input_modes: ['direct'],
          },
          templates: [],
        }),
      );
    if (pathname === '/api/v1/settings')
      return route.fulfill(
        envelope({
          settings_version: 1,
          timezone: 'Asia/Seoul',
          defaults: {
            recipients: [],
            input_source_ids: [],
            output_source_ids: [],
            input_modes: ['direct'],
          },
          alarm_interval_min: 30,
          sound_enabled: false,
          all_alerts_excluded: false,
          deletion_default: 'ask',
          version_display: 'numeric',
          guide_progress: { step: 1, completed: true, skipped: false },
        }),
      );
    if (pathname === '/api/v1/me/nickname')
      return route.fulfill(envelope({ nickname: '테스트 사용자' }));
    if (pathname === '/api/v1/sync')
      return route.fulfill(
        envelope({
          state_version: 1,
          server_time: '2026-12-17T00:00:00Z',
          active_run: null,
          requests: [],
          review_pending: [],
          pending_pc_commands: [],
        }),
      );
    if (pathname === '/api/v1/events')
      return route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: 'retry: 60000\n\n',
      });
    if (pathname === '/api/v1/documents')
      return route.fulfill(
        envelope({
          items: [
            {
              id: documentId,
              title: '기밀 원본 자료',
              latest_version_id: fileId,
              tracked: false,
              tracking_reason: null,
              last_successful_check_at: null,
              source_id: null,
              change_impacts: [],
              classification,
            },
          ],
          next_cursor: null,
        }),
      );
    if (pathname === `/api/v1/documents/${documentId}/versions`)
      return route.fulfill(
        envelope({
          items: [
            {
              id: fileId,
              document_id: documentId,
              version_no: 1,
              file: {
                id: fileId,
                filename: '기밀 원본.pdf',
                size_bytes: 1024,
                sha256: 'a'.repeat(64),
                media_type: 'application/pdf',
                expires_at: '2027-01-01T00:00:00Z',
              },
              parent_version_id: null,
              expires_at: '2027-01-01T00:00:00Z',
            },
          ],
          next_cursor: null,
        }),
      );
    if (pathname === `/api/v1/reports/${reportId}`)
      return route.fulfill(
        envelope({
          id: reportId,
          workflow_id: workflowId,
          latest_revision_id: revisionId,
          current_revision: revision,
          state_version: 1,
          reviewer_assignment: null,
          classification,
        }),
      );
    if (pathname === `/api/v1/workflows/${workflowId}`)
      return route.fulfill(
        envelope({
          id: workflowId,
          owner_id: requestId,
          active_run_id: null,
          latest_report_id: reportId,
          created_at: '2026-12-01T00:00:00Z',
        }),
      );
    if (pathname === `/api/v1/workflows/${workflowId}/runs`)
      return route.fulfill(
        envelope({
          items: personal
            ? [
                {
                  id: runId,
                  workflow_id: workflowId,
                  kind: 'initial',
                  status: 'finalized',
                  input_modes: ['direct'],
                  period_start: '2026-12-01T00:00:00Z',
                  period_end: '2026-12-07T23:59:59Z',
                  deadline_at: null,
                  slot_held: false,
                  state_version: 2,
                  input_selection_closed_at: null,
                  selection_finalized_at: null,
                  input_ready: true,
                  completion_policy: 'private_finalize',
                },
              ]
            : [],
          next_cursor: null,
        }),
      );
    if (pathname === `/api/v1/report-revisions/${revisionId}/outputs`)
      return route.fulfill(
        envelope({
          items: [
            {
              id: fileId,
              revision_id: revisionId,
              audience_key: 'owner',
              config_digest: 'c'.repeat(64),
              file: {
                id: fileId,
                filename: '기밀 보고서.pdf',
                size_bytes: 1024,
                sha256: 'b'.repeat(64),
                media_type: 'application/pdf',
                expires_at: '2027-01-01T00:00:00Z',
              },
              author_name: '테스트 사용자',
              purpose: personal ? 'personal_export' : 'review',
            },
          ],
          next_cursor: null,
        }),
      );
    return route.fulfill(envelope({ items: [], next_cursor: null }));
  });
}

test('L3 문서 목록은 등급을 표시하고 기존 버전 다운로드를 숨긴다', async ({ page }) => {
  await mockL3ClassificationApi(page);
  await page.goto('/?view=library');

  await expect(page.getByRole('status', { name: /자료 기밀 등급 L3/ })).toBeVisible();
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByText('L3 기밀 문서의 버전 파일 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
});

test('L3 검토 준비는 이미 만들어진 보고서 PDF 다운로드도 막는다', async ({ page }) => {
  await mockL3ClassificationApi(page);
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

  await expect(
    page.getByText('L3 기밀 보고서는 검토용 PDF 준비와 검토 요청을 진행할 수 없습니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '전달용 PDF 준비' })).toBeDisabled();
  await expect(
    page.getByRole('button', { name: /독립 검토 요청|검토 요청 보내기/ }),
  ).toBeDisabled();
  await expect(page.getByText('L3 기밀 보고서의 기존 PDF 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('L3 개인 완료는 완료 상태를 유지하고 기존 개인 PDF 다운로드만 막는다', async ({ page }) => {
  await mockL3ClassificationApi(page, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

  await expect(page.getByText('개인 보고서가 완료되었습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '개인 PDF 만들기' })).toBeDisabled();
  await expect(page.getByText('L3 기밀 보고서는 개인 PDF로 출력할 수 없습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('L3 원문 근거는 기존 파일 다운로드를 숨긴다', async ({ page }) => {
  await mockL3ClassificationApi(page, false, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=draft`);

  await page.getByText(/원문 근거 1개|1개 원본 자료 보기/).click();
  await page.getByRole('button', { name: '허용 원본 열기' }).click();
  await expect(
    page.getByText('L3 기밀 원본의 보고서 근거 파일 다운로드는 제한됩니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
});

const libraryDocumentId = '88888888-8888-4888-8888-888888888888';
const libraryVersionId = '99999999-9999-4999-8999-999999999999';
const libraryOwnerId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

type RefreshGate = {
  started: Promise<void>;
  release: () => void;
  wait: () => Promise<void>;
};

function createRefreshGate(): RefreshGate {
  let markStarted = () => {};
  let markReleased = () => {};
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  const released = new Promise<void>((resolve) => {
    markReleased = resolve;
  });
  return {
    started,
    release: markReleased,
    wait: async () => {
      markStarted();
      await released;
    },
  };
}

function libraryClassification(
  effective: ClassificationSummary['effective_classification'] = 'L2',
  confirmation: ClassificationSummary['confirmation_state'] = 'unconfirmed',
): ClassificationSummary {
  return {
    current_classification: effective,
    effective_classification: effective,
    confirmation_state: confirmation,
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 2,
  };
}

function libraryDocument(
  classification: ClassificationSummary = libraryClassification(),
): Document {
  return {
    id: libraryDocumentId,
    title: 'SSE 검증 자료',
    latest_version_id: libraryVersionId,
    tracked: false,
    tracking_reason: null,
    last_successful_check_at: null,
    source_id: null,
    change_impacts: [],
    classification,
  };
}

function installStateChangedEvent(page: Page) {
  return page.addInitScript(() => {
    type TestWindow = Window & { __emitStateChanged?: (version: number) => void };
    const testWindow = window as TestWindow;
    class TestEventSource extends EventTarget {
      onopen: ((event: Event) => void) | null = null;

      onerror: ((event: Event) => void) | null = null;

      constructor() {
        super();
        testWindow.__emitStateChanged = (version) => {
          this.dispatchEvent(
            new MessageEvent('state_changed', { data: JSON.stringify({ state_version: version }) }),
          );
        };
        setTimeout(() => this.onopen?.(new Event('open')), 0);
      }

      close() {}
    }
    Object.defineProperty(window, 'EventSource', {
      configurable: true,
      value: TestEventSource as unknown as typeof EventSource,
    });
  });
}

async function emitStateChanged(page: Page, version: number) {
  await page.evaluate((nextVersion) => {
    const testWindow = window as Window & { __emitStateChanged?: (stateVersion: number) => void };
    testWindow.__emitStateChanged?.(nextVersion);
  }, version);
}

async function mockDocumentLibrary(page: Page) {
  let documents = [libraryDocument()];
  let listRequestCount = 0;
  let versionRequestCount = 0;
  let nextListGate: RefreshGate | undefined;
  let nextVersionGate: RefreshGate | undefined;
  let nextListError: number | undefined;
  let changeMode: 'owner_confirmation' | 'independent_review' = 'independent_review';

  await installStateChangedEvent(page);
  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/v1/me')
      return route.fulfill({
        ...envelope({
          id: libraryOwnerId,
          display_name: '문서 소유자',
          email: 'document-owner@example.test',
          timezone: 'Asia/Seoul',
          status: 'active',
          is_org_admin: false,
          state_version: 1,
          admin_org_ids: [],
          is_service_admin: false,
        }),
        headers: { 'x-csrf-token': 'test-csrf' },
      });
    if (pathname === '/api/v1/dashboard')
      return route.fulfill(
        envelope({
          active_run: null,
          checklist: [],
          review_pending: [],
          defaults: {
            recipients: [],
            input_source_ids: [],
            output_source_ids: [],
            input_modes: ['direct'],
          },
          templates: [],
        }),
      );
    if (pathname === '/api/v1/settings')
      return route.fulfill(
        envelope({
          settings_version: 1,
          timezone: 'Asia/Seoul',
          defaults: {
            recipients: [],
            input_source_ids: [],
            output_source_ids: [],
            input_modes: ['direct'],
          },
          alarm_interval_min: 30,
          sound_enabled: false,
          all_alerts_excluded: false,
          deletion_default: 'ask',
          version_display: 'numeric',
          guide_progress: { step: 1, completed: true, skipped: false },
        }),
      );
    if (pathname === '/api/v1/me/nickname')
      return route.fulfill(envelope({ nickname: '문서 소유자' }));
    if (pathname === '/api/v1/sync')
      return route.fulfill(
        envelope({
          state_version: 1,
          server_time: '2026-12-17T00:00:00Z',
          active_run: null,
          requests: [],
          review_pending: [],
          pending_pc_commands: [],
        }),
      );
    if (pathname === '/api/v1/documents' && route.request().method() === 'GET') {
      listRequestCount += 1;
      if (nextListGate) {
        const gate = nextListGate;
        nextListGate = undefined;
        await gate.wait();
      }
      if (nextListError) {
        const status = nextListError;
        nextListError = undefined;
        return route.fulfill({
          status,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'CLASSIFICATION_DENIED' } }),
        });
      }
      return route.fulfill(envelope({ items: documents, next_cursor: null }));
    }
    if (pathname === `/api/v1/documents/${libraryDocumentId}/versions`) {
      versionRequestCount += 1;
      if (nextVersionGate) {
        const gate = nextVersionGate;
        nextVersionGate = undefined;
        await gate.wait();
      }
      return route.fulfill(
        envelope({
          items: [
            {
              id: libraryVersionId,
              document_id: libraryDocumentId,
              version_no: 1,
              file: {
                id: fileId,
                filename: 'SSE 검증 자료.pdf',
                size_bytes: 1024,
                sha256: 'd'.repeat(64),
                media_type: 'application/pdf',
                expires_at: '2027-01-01T00:00:00Z',
              },
              parent_version_id: null,
              expires_at: '2027-01-01T00:00:00Z',
            },
          ],
          next_cursor: null,
        }),
      );
    }
    if (pathname === `/api/v1/documents/${libraryDocumentId}/classification/preview`)
      return route.fulfill(
        envelope({
          change_mode: changeMode,
          current_classification: 'L1',
          effective_classification: 'L1',
          owner_only_read: false,
          sole_viewer_user_id: null,
          policy_version: 2,
          affected_report_count: 0,
          access_loss_user_count: 0,
          decision_due_at: null,
        }),
      );
    if (pathname === `/api/v1/documents/${libraryDocumentId}/classification/requests`)
      return route.fulfill(
        envelope(
          {
            id: requestId,
            resource_type: 'document',
            resource_id: libraryDocumentId,
            requested_classification: 'L2',
            current_classification: 'L1',
            effective_classification: 'L1',
            status: changeMode === 'owner_confirmation' ? 'owner_confirmed' : 'pending',
            policy_version: 3,
            decision_due_at: null,
            effective_at: null,
          },
          201,
        ),
      );
    return route.fulfill(envelope({ items: [], next_cursor: null }));
  });

  return {
    setDocuments: (next: Document[]) => {
      documents = next;
    },
    setListError: (status: number) => {
      nextListError = status;
    },
    setChangeMode: (next: 'owner_confirmation' | 'independent_review') => {
      changeMode = next;
    },
    holdNextListResponse: () => {
      const gate = createRefreshGate();
      nextListGate = gate;
      return gate;
    },
    holdNextVersionResponse: () => {
      const gate = createRefreshGate();
      nextVersionGate = gate;
      return gate;
    },
    get listRequestCount() {
      return listRequestCount;
    },
    get versionRequestCount() {
      return versionRequestCount;
    },
  };
}

test('SSE 재조회 중 상세를 숨기고 서버가 허용한 미확정 자료 상세를 복원한다', async ({ page }) => {
  const api = await mockDocumentLibrary(page);
  const initialSync = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith('/api/v1/sync'),
  );
  await page.goto('/?view=library');
  await initialSync;
  await page.getByRole('button', { name: 'SSE 검증 자료' }).click();
  await expect(page.getByTestId('selected-document-detail')).toBeVisible();
  await expect(
    page
      .getByTestId('selected-document-detail')
      .getByText('등급 확인이 끝날 때까지 외부 AI 처리와 전달이 제한됩니다.'),
  ).toBeVisible();

  const refresh = api.holdNextListResponse();
  await emitStateChanged(page, 2);
  await refresh.started;
  await expect(page.getByTestId('selected-document-detail')).toBeHidden();
  refresh.release();

  await expect(page.getByTestId('selected-document-detail')).toBeVisible();
  await expect(page.getByRole('button', { name: 'SSE 검증 자료', exact: true })).toBeVisible();
  await expect(
    page
      .getByTestId('selected-document-detail')
      .getByText('등급 확인이 끝날 때까지 외부 AI 처리와 전달이 제한됩니다.'),
  ).toBeVisible();
  expect(api.listRequestCount).toBeGreaterThan(1);
});

test('접근이 철회된 문서는 선택과 버전 캐시를 제거한다', async ({ page }) => {
  const api = await mockDocumentLibrary(page);
  await page.goto('/?view=library');
  await page.getByRole('button', { name: 'SSE 검증 자료' }).click();
  await expect(page.getByRole('button', { name: '다운로드 · SSE 검증 자료.pdf' })).toBeVisible();

  api.setDocuments([]);
  await emitStateChanged(page, 2);
  await expect(page.getByRole('button', { name: 'SSE 검증 자료' })).toHaveCount(0);
  await expect(page.getByTestId('selected-document-detail')).toHaveCount(0);

  api.setDocuments([libraryDocument()]);
  await emitStateChanged(page, 3);
  await expect(page.getByRole('button', { name: 'SSE 검증 자료' })).toBeVisible();
  const versionsRefresh = api.holdNextVersionResponse();
  await page.getByRole('button', { name: 'SSE 검증 자료' }).click();
  await versionsRefresh.started;
  await expect(page.getByTestId('selected-document-detail')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · SSE 검증 자료.pdf' })).toHaveCount(0);
  versionsRefresh.release();
  await expect(page.getByRole('button', { name: '다운로드 · SSE 검증 자료.pdf' })).toBeVisible();
  expect(api.versionRequestCount).toBeGreaterThan(1);
});

test('문서 목록 재조회가 권한 오류면 선택 상세를 제거한다', async ({ page }) => {
  const api = await mockDocumentLibrary(page);
  await page.goto('/?view=library');
  await page.getByRole('button', { name: 'SSE 검증 자료' }).click();
  await expect(page.getByTestId('selected-document-detail')).toBeVisible();

  api.setListError(403);
  await emitStateChanged(page, 2);
  await expect(page.getByTestId('selected-document-detail')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '다운로드 · SSE 검증 자료.pdf' })).toHaveCount(0);
});

test('기밀 변경 요청이 목록을 재조회해도 성공 안내를 유지한다', async ({ page }) => {
  const api = await mockDocumentLibrary(page);
  api.setDocuments([libraryDocument(libraryClassification('L1', 'confirmed'))]);
  api.setChangeMode('owner_confirmation');
  await page.goto('/?view=library');
  await page.getByRole('button', { name: 'SSE 검증 자료' }).click();
  await page.getByText('기밀 등급 변경 요청', { exact: true }).click();
  await page.getByLabel('변경할 등급').selectOption('L2');
  await page.getByRole('button', { name: '영향 미리보기' }).click();
  await expect(page.getByRole('heading', { name: '본인 확인으로 등급 변경' })).toBeVisible();
  await page.getByLabel('변경 사유').fill('합성 성공 안내 유지 확인');
  await page.getByLabel(/본인 확인으로 이 자료의 기밀 등급만 변경/).check();

  const refresh = api.holdNextListResponse();
  const requestResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.endsWith(
        `/api/v1/documents/${libraryDocumentId}/classification/requests`,
      ),
  );
  await page.getByRole('button', { name: '본인 확인 후 변경' }).click();
  expect((await requestResponse).status()).toBe(201);
  await refresh.started;
  await expect(page.getByTestId('selected-document-detail')).toBeHidden();
  refresh.release();

  await expect(page.getByTestId('selected-document-detail')).toBeVisible();
  await expect(
    page.getByRole('status').filter({
      hasText: '등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인하세요.',
    }),
  ).toBeVisible();
});
