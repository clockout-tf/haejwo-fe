import { expect, type Page, test } from '@playwright/test';
import type { ClassificationSummary } from '@/shared/api/generated/types';

const requestId = '11111111-1111-4111-8111-111111111111';
const documentId = '22222222-2222-4222-8222-222222222222';
const reportId = '33333333-3333-4333-8333-333333333333';
const workflowId = '44444444-4444-4444-8444-444444444444';
const revisionId = '55555555-5555-4555-8555-555555555555';
const runId = '66666666-6666-4666-8666-666666666666';
const fileId = '77777777-7777-4777-8777-777777777777';
const transcriptId = '88888888-8888-4888-8888-888888888888';
const l1Confirmed = {
  current_classification: 'L1',
  effective_classification: 'L1',
  confirmation_state: 'confirmed',
  owner_only_read: false,
  sole_viewer_user_id: null,
  policy_version: 1,
} as const;

function envelope(data: unknown, status = 200) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ data, request_id: requestId, server_time: '2026-12-17T00:00:00Z' }),
  };
}

async function mockL3ClassificationApi(
  page: Page,
  personal = false,
  evidence = false,
  reviewer = false,
  reportUnconfirmed = false,
  reportL2Confirmed = false,
) {
  const l3Classification = {
    current_classification: 'L3',
    effective_classification: 'L3',
    confirmation_state: 'confirmed',
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 2,
  } as const;
  const unconfirmedClassification = {
    ...l3Classification,
    current_classification: 'L2',
    effective_classification: 'L2',
    confirmation_state: 'unconfirmed',
  } as const;
  const l2ConfirmedClassification = {
    ...unconfirmedClassification,
    confirmation_state: 'confirmed',
  } as const;
  const classification = reportUnconfirmed
    ? unconfirmedClassification
    : reportL2Confirmed
      ? l2ConfirmedClassification
      : l3Classification;
  let documentListState: 'available' | 'removed' | 'revoked' = 'available';
  let documentClassification: ClassificationSummary = classification;
  let holdVersionsResponse = false;
  let releaseVersionsResponse: (() => void) | undefined;
  let versionsRequestCount = 0;
  const sourceRefs = evidence
    ? [
        { kind: 'document' as const, version_id: fileId, locator: '페이지 1' },
        ...(reviewer
          ? [{ kind: 'transcript' as const, version_id: transcriptId, locator: '00:01' }]
          : []),
      ]
    : [];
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
              source_refs: sourceRefs,
            },
          ]
        : [],
      followups: [],
    },
    delivery_config: {
      recipients: reviewer
        ? [
            {
              email: 'recipient@example.test',
              address_kind: 'to',
              visible_section_ids: ['88888888-8888-4888-8888-888888888888'],
              attachment_ref_ids: [],
              recipient_role: 'recipient',
            },
          ]
        : [],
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
    if (pathname === '/api/v1/documents' && documentListState === 'revoked')
      return route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          error: { code: 'CLASSIFICATION_DENIED', message: '자료에 접근할 수 없습니다.' },
          request_id: requestId,
          server_time: '2026-12-17T00:00:00Z',
        }),
      });
    if (pathname === '/api/v1/documents')
      return route.fulfill(
        envelope({
          items:
            documentListState === 'removed'
              ? []
              : [
                  {
                    id: documentId,
                    title: '기밀 원본 자료',
                    latest_version_id: fileId,
                    tracked: false,
                    tracking_reason: null,
                    last_successful_check_at: null,
                    source_id: null,
                    change_impacts: [],
                    classification: documentClassification,
                  },
                ],
          next_cursor: null,
        }),
      );
    if (pathname === `/api/v1/documents/${documentId}/versions`) {
      versionsRequestCount += 1;
      if (holdVersionsResponse) {
        await new Promise<void>((resolve) => {
          releaseVersionsResponse = resolve;
        });
        holdVersionsResponse = false;
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'CLASSIFICATION_DENIED', message: '자료에 접근할 수 없습니다.' },
            request_id: requestId,
            server_time: '2026-12-17T00:00:00Z',
          }),
        });
      }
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
    }
    if (pathname === `/api/v1/transcripts/${transcriptId}`)
      return route.fulfill(
        envelope({
          id: transcriptId,
          classification: unconfirmedClassification,
          status: 'ready',
          raw_text: '합성 전사 원문',
          corrected_text: '합성 보정 전사',
          segments: [],
          dictionary_version_id: null,
        }),
      );
    if (pathname === `/api/v1/review-requests/${requestId}`)
      return route.fulfill(
        envelope({
          review: {
            id: requestId,
            workflow_id: workflowId,
            report_id: reportId,
            revision_id: revisionId,
            title: '기밀 보고서',
            reviewer_id: requestId,
            editing: false,
            requested_at: '2026-12-17T00:00:00Z',
            status: 'pending',
            config_digest: 'c'.repeat(64),
            output_ids: [fileId],
            decision_reason: null,
            rejected_section_ids: [],
            decided_by: null,
            decided_at: null,
          },
          revision,
          findings: [],
          permitted_attachments: [],
          outputs: [
            {
              id: fileId,
              revision_id: revisionId,
              audience_key: 'recipient',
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
              purpose: 'review',
            },
          ],
          can_approve: false,
          can_reject: false,
          blocking_codes: ['CLASSIFICATION_UNCONFIRMED'],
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

  return {
    getVersionsRequestCount: () => versionsRequestCount,
    holdVersions: () => {
      holdVersionsResponse = true;
    },
    releaseVersions: () => releaseVersionsResponse?.(),
    setDocumentState: (
      state: typeof documentListState,
      nextClassification: ClassificationSummary = documentClassification,
    ) => {
      documentListState = state;
      documentClassification = nextClassification;
    },
  };
}

test('L3 문서 목록은 등급을 표시하고 기존 버전 다운로드를 숨긴다', async ({ page }) => {
  await mockL3ClassificationApi(page);
  await page.goto('/?view=library');

  await expect(page.getByRole('status', { name: /자료 기밀 등급 L3/ })).toBeVisible();
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByText('L3 기밀 문서의 버전 파일 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
});

test('L1 자료 접근이 철회되면 선택된 상세와 기존 버전 캐시를 비운다', async ({ page }) => {
  const mock = await mockL3ClassificationApi(page, false, false, false, false, true);
  mock.setDocumentState('available', l1Confirmed);
  await page.goto('/?view=library');
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toBeVisible();

  mock.setDocumentState('revoked');
  await page.getByLabel('제목 검색').fill('철회 후 조회');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);

  mock.setDocumentState('available');
  mock.holdVersions();
  await page.getByLabel('제목 검색').fill('다시 허용된 목록');
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect.poll(mock.getVersionsRequestCount).toBe(2);
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
  mock.releaseVersions();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('L3 단일 열람 제한으로 목록에서 제외되면 기존 상세를 숨긴다', async ({ page }) => {
  const mock = await mockL3ClassificationApi(page, false, false, false, false, true);
  mock.setDocumentState('available', l1Confirmed);
  await page.goto('/?view=library');
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toBeVisible();

  mock.setDocumentState('removed', {
    current_classification: 'L3',
    effective_classification: 'L3',
    confirmation_state: 'confirmed',
    owner_only_read: true,
    sole_viewer_user_id: 'other-user-id',
    policy_version: 3,
  });
  await page.getByLabel('제목 검색').fill('단일 열람으로 변경');
  await expect(page.getByRole('button', { name: '기밀 원본 자료' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
});

test('서버가 읽기를 허용한 미확정 자료는 상세를 유지하고 파일 다운로드만 막는다', async ({
  page,
}) => {
  const mock = await mockL3ClassificationApi(page, false, false, false, false, true);
  mock.setDocumentState('available', l1Confirmed);
  await page.goto('/?view=library');
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toBeVisible();

  mock.setDocumentState('available', {
    current_classification: 'L2',
    effective_classification: 'L2',
    confirmation_state: 'unconfirmed',
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 3,
  });
  await page.getByLabel('제목 검색').fill('등급 확인 중');
  await expect(page.getByRole('status', { name: /자료 기밀 등급 L2.*미확정/ })).toBeVisible();
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toBeVisible();
  await expect(
    page.getByText('등급 확인이 끝날 때까지 원본 파일 다운로드가 제한됩니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
  expect(mock.getVersionsRequestCount()).toBe(2);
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
  await expect(page.getByText('L3 기밀 보고서의 개인 PDF 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('미확정 L2 개인 완료는 완료 상태를 유지하고 기존 개인 PDF 준비와 다운로드를 막는다', async ({
  page,
}) => {
  await mockL3ClassificationApi(page, true, false, false, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

  await expect(page.getByText('개인 보고서가 완료되었습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '개인 PDF 만들기' })).toBeDisabled();
  await expect(page.getByText('등급 확인이 끝날 때까지 개인 PDF 출력이 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('확인된 L2 개인 완료는 PDF 준비를 허용하고 기존 개인 PDF 다운로드는 막는다', async ({
  page,
}) => {
  await mockL3ClassificationApi(page, true, false, false, false, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

  await expect(page.getByText('개인 보고서가 완료되었습니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '개인 PDF 만들기' })).toBeEnabled();
  await expect(page.getByText('L2 내부용 보고서의 개인 PDF 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('미확정 L2 보고서는 검토 PDF 준비와 기존 PDF 다운로드를 막는다', async ({ page }) => {
  await mockL3ClassificationApi(page, false, false, false, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

  await expect(
    page.getByText('등급 확인이 끝날 때까지 PDF 준비, 검토 요청과 기존 PDF 다운로드가 제한됩니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '전달용 PDF 준비' })).toBeDisabled();
  await expect(
    page.getByRole('button', { name: /독립 검토 요청|검토 요청 보내기/ }),
  ).toBeDisabled();
  await expect(
    page.getByText('등급 확인이 끝날 때까지 기존 PDF 다운로드가 제한됩니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('확인된 L2 보고서는 내부 PDF 준비를 허용하고 기존 PDF 다운로드는 막는다', async ({ page }) => {
  await mockL3ClassificationApi(page, false, false, false, false, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);

  await expect(page.getByRole('button', { name: '전달용 PDF 준비' })).toBeEnabled();
  await expect(page.getByText('L2 내부용 보고서의 기존 PDF 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 보고서.pdf' })).toHaveCount(0);
});

test('미확정 L2 문서의 기존 버전 다운로드를 숨긴다', async ({ page }) => {
  await mockL3ClassificationApi(page, false, false, false, true);
  await page.goto('/?view=library');

  await expect(page.getByRole('status', { name: /자료 기밀 등급 L2.*미확정/ })).toBeVisible();
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(
    page.getByText('등급 확인이 끝날 때까지 원본 파일 다운로드가 제한됩니다.'),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: '문서 기밀 등급' })).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
});

test('확인된 L2 문서의 기존 버전 다운로드를 숨긴다', async ({ page }) => {
  await mockL3ClassificationApi(page, false, false, false, false, true);
  await page.goto('/?view=library');

  await expect(page.getByRole('status', { name: /자료 기밀 등급 L2/ })).toBeVisible();
  await page.getByRole('button', { name: '기밀 원본 자료' }).click();
  await expect(page.getByText('L2 내부용 문서의 파일 다운로드는 제한됩니다.')).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
});

test('미확정 L2 보고서 원문 근거의 기존 파일 다운로드를 숨긴다', async ({ page }) => {
  await mockL3ClassificationApi(page, false, true, false, true);
  await page.goto(`/?panel=report&id=${reportId}&stage=draft`);

  await page.getByText(/원문 근거 1개|1개 원본 자료 보기/).click();
  await page.getByRole('button', { name: '허용 원본 열기' }).click();
  await expect(
    page.getByText('등급 확인이 끝날 때까지 원문 근거 파일 다운로드가 제한됩니다.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '다운로드 · 기밀 원본.pdf' })).toHaveCount(0);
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

test('외부 전달 검토자는 승인 전에 문서·전사 근거의 서버 분류와 확인 상태를 본다', async ({
  page,
}) => {
  await mockL3ClassificationApi(page, false, true, true);
  await page.goto(`/review?id=${requestId}`);

  await expect(page.getByRole('heading', { name: '기밀 보고서' })).toBeVisible();
  await expect(page.getByRole('button', { name: '승인 및 전달' })).toBeDisabled();
  await page.getByText('원문 근거 2개').last().click();
  await page.getByRole('button', { name: '허용 원본 열기' }).first().click();
  await expect(page.getByRole('status', { name: /자료 기밀 등급 L3/ })).toBeVisible();

  await page.getByText('읽기 전용 전사 근거').last().click();
  await expect(page.getByRole('status', { name: /자료 기밀 등급 L2.*미확정/ })).toBeVisible();
});
