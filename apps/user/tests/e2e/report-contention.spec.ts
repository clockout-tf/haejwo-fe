import { randomUUID } from 'node:crypto';
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import type {
  CheckInput,
  CheckList,
  Dashboard,
  OutputList,
  Report,
  Revision,
} from '@/shared/api/generated/types';
import { type Actor, actor, createPendingReview, releaseActiveRun } from './support/actor';

// #17 보고서 임시 저장·재검수·승인 경합. 작성자는 기존 fixture와 슬롯이 겹치지 않는 팀 관리자 계정이다.
const authorState = process.env.E2E_ADMIN_STATE;
const reviewerState = process.env.E2E_REVIEWER_STATE;
const title = `경합 시나리오 ${randomUUID()}`;
let reportId: string;
let revisionId: string;
let createdRunId: string;

async function openOwnReport(page: Page) {
  const reportResponsePromise = page.waitForResponse(
    (response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' && url.pathname === `/api/v1/reports/${reportId}`
      );
    },
    { timeout: 60_000 },
  );
  await page.goto(`/?panel=report&id=${encodeURIComponent(reportId)}&stage=draft`);
  const reportResponse = await reportResponsePromise;
  expect(reportResponse.status()).toBe(200);
  await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible({
    timeout: 30_000,
  });
}

// 미완료 요청 리마인드는 언제든 뜰 수 있다. 시나리오와 무관하므로 이번 알림만 닫는다.
async function dismissReminders(page: Page) {
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: '업무 리마인드' }),
    async (dialog) => {
      await dialog.getByRole('button', { name: '이번 알림 닫기' }).click();
    },
  );
}

function editor(page: Page) {
  return page.getByRole('region', { name: '보고서 수정' });
}

async function startEditing(page: Page) {
  const previous = page.getByRole('button', { name: '← 이전: 보고서 작성', exact: true });
  const edit = page.getByRole('button', { name: '보고서 수정', exact: true });
  await expect(previous.or(edit).first()).toBeVisible({ timeout: 30_000 });
  if (await previous.isVisible()) await previous.click();
  await expect(edit).toBeVisible({ timeout: 30_000 });
  await edit.click();
  await expect(editor(page).getByRole('textbox').nth(1)).toBeEditable();
  return editor(page).getByRole('textbox').nth(1);
}

async function openReview(browser: Browser) {
  const context = await browser.newContext({ storageState: reviewerState });
  const page = await context.newPage();
  await dismissReminders(page);
  const dashboardResponsePromise = page.waitForResponse(
    (response) => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/dashboard');
    },
    { timeout: 60_000 },
  );
  await page.goto('/review');
  return { context, page, dashboardResponse: await dashboardResponsePromise };
}

test.describe
  .serial('보고서 임시 저장·재검수·승인 경합', () => {
    test.describe.configure({ timeout: 90_000 });
    let author: Actor;
    let reviewer: Actor;
    let authorContext: BrowserContext;
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      test.skip(
        !authorState || !reviewerState || process.env.E2E_ALLOW_MUTATIONS !== '1',
        '격리 작성자(팀 관리자)·검토자 세션 필요',
      );
      test.setTimeout(180_000);
      if (!authorState || !reviewerState) return;
      author = await actor(authorState, 'admin');
      reviewer = await actor(reviewerState, 'reviewer');
      const fixture = await createPendingReview(
        author,
        reviewer.id,
        title,
        (runId) => {
          createdRunId = runId;
        },
        'weekly_report',
      );
      reportId = fixture.reportId;
      revisionId = fixture.revisionId;
      authorContext = await browser.newContext({ storageState: authorState });
      page = await authorContext.newPage();
      await dismissReminders(page);
    });

    test.afterAll(async () => {
      const cleanupErrors: unknown[] = [];
      try {
        await authorContext?.close();
      } catch (error) {
        cleanupErrors.push(error);
      }
      if (authorState && createdRunId) {
        try {
          await releaseActiveRun(authorState, 'admin', createdRunId);
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
      try {
        await author?.dispose();
      } catch (error) {
        cleanupErrors.push(error);
      }
      try {
        await reviewer?.dispose();
      } catch (error) {
        cleanupErrors.push(error);
      }
      if (cleanupErrors.length > 0) {
        throw new AggregateError(cleanupErrors, '보고서 경합 시나리오 정리에 실패했습니다.');
      }
    });

    test('작성자가 수정한 내용은 임시 저장되고 다시 열어도 유지된다', async () => {
      await openOwnReport(page);
      const text = await startEditing(page);
      await text.fill('첫 번째 수정 내용');
      await editor(page).getByRole('button', { name: '작성 중', exact: true }).hover();
      await expect(editor(page).getByText(/마지막 저장/)).toBeVisible({ timeout: 15_000 });
      await openOwnReport(page);
      await page.getByRole('button', { name: '보고서 수정', exact: true }).click();
      await expect(editor(page).getByRole('textbox').nth(1)).toHaveValue('첫 번째 수정 내용');
    });

    test('미확정 수정이 있으면 검토자는 수정 중 안내를 보고 승인할 수 없다', async ({
      browser,
    }) => {
      const { context, page: review } = await openReview(browser);
      try {
        await review.getByRole('link', { name: title }).click();
        await expect(
          review.getByText('작성자가 수정 중입니다. 미확정 변경은 승인할 수 없습니다.'),
        ).toBeVisible();
        await expect(review.getByText(/승인 제한: .*UNCOMMITTED_CHANGES/)).toBeVisible();
        await expect(review.getByRole('button', { name: '승인 및 전달' })).toBeDisabled();
        await expect(review.getByRole('button', { name: '반려', exact: true })).toBeDisabled();
      } finally {
        await context.close();
      }
    });

    test('두 탭에서 같은 초안을 저장하면 늦은 탭은 충돌을 알리고 입력을 유지한다', async () => {
      const other = await authorContext.newPage();
      // 두 번째 탭의 heartbeat보다 먼저 자동 저장 PUT 충돌을 재현한다.
      await other.clock.install();
      await dismissReminders(other);
      try {
        await openOwnReport(other);
        const initialEditRead = other.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'GET' && /^\/api\/v1\/edits\/[^/]+$/.test(url.pathname)
          );
        });
        await other.getByRole('button', { name: '보고서 수정', exact: true }).click();
        const initialEditResponse = await initialEditRead;
        expect(initialEditResponse.status()).toBe(200);
        const late = editor(other).getByRole('textbox').nth(1);
        await expect(late).toHaveValue('첫 번째 수정 내용');
        const editId = new URL(initialEditResponse.url()).pathname.split('/').at(-1);
        expect(editId).toBeTruthy();
        if (!editId) throw new Error('두 번째 탭에서 편집 세션을 읽지 못했습니다.');

        let allowEditRefresh = false;
        let releaseEditRefresh!: () => void;
        const editRefreshGate = new Promise<void>((resolve) => {
          releaseEditRefresh = resolve;
        });
        await other.route('**/api/v1/edits/**', async (route) => {
          const request = route.request();
          const url = new URL(request.url());
          if (
            !allowEditRefresh &&
            request.method() === 'GET' &&
            url.pathname === `/api/v1/edits/${editId}`
          ) {
            await editRefreshGate;
          }
          await route.continue();
        });

        const firstSaveResponsePromise = page.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'PUT' &&
            /^\/api\/v1\/edits\/[^/]+\/draft$/.test(url.pathname)
          );
        });
        await editor(page).getByRole('textbox').nth(1).fill('먼저 저장한 탭의 내용');
        const firstSaveResponse = await firstSaveResponsePromise;
        expect(firstSaveResponse.status()).toBe(200);
        const firstSave = (await firstSaveResponse.json()) as {
          data?: { draft?: unknown; draft_version?: number };
        };
        expect(firstSave.data?.draft_version).toBe(2);
        expect(JSON.stringify(firstSave.data?.draft)).toContain('먼저 저장한 탭의 내용');

        const lateSaveResponsePromise = other.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'PUT' &&
            /^\/api\/v1\/edits\/[^/]+\/draft$/.test(url.pathname)
          );
        });
        const conflictRefreshResponsePromise = other.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'GET' && /^\/api\/v1\/edits\/[^/]+$/.test(url.pathname)
          );
        });
        await late.fill('늦게 저장한 탭의 내용');
        await other.clock.runFor(5_000);
        const lateSaveResponse = await lateSaveResponsePromise;
        allowEditRefresh = true;
        releaseEditRefresh();
        expect(lateSaveResponse.status()).toBe(409);
        const conflictRefreshResponse = await conflictRefreshResponsePromise;
        expect(conflictRefreshResponse.status()).toBe(200);
        const conflictRefresh = (await conflictRefreshResponse.json()) as {
          data?: { draft?: unknown; draft_version?: number };
        };
        expect(conflictRefresh.data?.draft_version).toBe(2);
        expect(JSON.stringify(conflictRefresh.data?.draft)).toContain('먼저 저장한 탭의 내용');
        await expect(
          other.getByText('서버 임시본과 충돌했습니다. 현재 입력은 유지됩니다.'),
        ).toBeVisible({
          timeout: 20_000,
        });
        await expect(late).toHaveValue('늦게 저장한 탭의 내용');

        let loadConfirmationSeen = false;
        other.once('dialog', async (dialog) => {
          loadConfirmationSeen = dialog.type() === 'confirm';
          await dialog.accept();
        });
        const serverDraftResponsePromise = other.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'GET' && /^\/api\/v1\/edits\/[^/]+$/.test(url.pathname)
          );
        });
        await other.getByRole('button', { name: '서버 임시본 불러오기' }).click();
        const serverDraftResponse = await serverDraftResponsePromise;
        expect(serverDraftResponse.status()).toBe(200);
        const serverDraft = (await serverDraftResponse.json()) as {
          data?: { draft?: unknown; draft_version?: number };
        };
        expect(serverDraft.data?.draft_version).toBe(2);
        expect(JSON.stringify(serverDraft.data?.draft)).toContain('먼저 저장한 탭의 내용');
        expect(loadConfirmationSeen).toBe(true);
        const lateStructure = await late.evaluate((element) => {
          const ancestors: Array<{ tag: string; role: string | null; className: string | null }> =
            [];
          for (
            let parent = element.parentElement;
            parent && ancestors.length < 8;
            parent = parent.parentElement
          ) {
            ancestors.push({
              tag: parent.tagName.toLowerCase(),
              role: parent.getAttribute('role'),
              className: parent.className || null,
            });
          }
          const classes = ancestors.map((ancestor) => ancestor.className ?? '').join(' ');
          return {
            tag: element.tagName.toLowerCase(),
            type: element.getAttribute('type'),
            ariaLabel: element.getAttribute('aria-label'),
            className: element.className || null,
            editorKind: classes.includes('flow-table-editor')
              ? 'flow-table-editor'
              : classes.includes('legacy')
                ? 'legacy-section'
                : 'other-editor',
            ancestors,
          };
        });
        await test.info().attach('late-input-structure.json', {
          body: Buffer.from(JSON.stringify(lateStructure, null, 2)),
          contentType: 'application/json',
        });
        await expect(late).toHaveValue('먼저 저장한 탭의 내용');
        await expect(other.getByText('서버 임시본과 충돌했습니다.', { exact: false })).toHaveCount(
          0,
        );
      } finally {
        await other.close();
      }
    });

    test('저장된 임시본만 재검수하고 결과를 그 임시본 기준으로 보여준다', async () => {
      const box = editor(page);
      const recheckRequestPromise = page.waitForRequest((request) => {
        return (
          request.method() === 'POST' &&
          new URL(request.url()).pathname.endsWith(`/api/v1/reports/${reportId}/rechecks`)
        );
      });
      const recheckResponsePromise = page.waitForResponse((response) => {
        return (
          response.request().method() === 'POST' &&
          new URL(response.url()).pathname.endsWith(`/api/v1/reports/${reportId}/rechecks`)
        );
      });
      const candidateListResponsePromise = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          response.request().method() === 'GET' &&
          url.pathname.endsWith(`/api/v1/report-revisions/${revisionId}/checks`) &&
          url.searchParams.has('draft_version')
        );
      });
      await box.getByRole('button', { name: '임시본 재검수' }).click();
      const recheckResponse = await recheckResponsePromise;
      expect(recheckResponse.status()).toBe(202);
      await expect(box.getByText('저장된 임시본 재검수 요청을 접수했습니다.')).toBeVisible();
      const recheckRequest = await recheckRequestPromise;
      const { edit_session_id: editSessionId, expected_draft_version: draftVersion } =
        recheckRequest.postDataJSON() as CheckInput;
      expect(editSessionId).toBeTruthy();
      expect(Number.isInteger(draftVersion)).toBe(true);
      test.setTimeout(90_000);
      await expect(
        box.getByRole('heading', {
          name: `임시 저장본 ${draftVersion} 검수 후보`,
          exact: true,
        }),
      ).toBeVisible({ timeout: 60_000 });
      const candidateListResponse = await candidateListResponsePromise;
      expect(candidateListResponse.ok()).toBe(true);
      const candidateListUrl = new URL(candidateListResponse.url());
      expect(candidateListUrl.searchParams.get('edit_session_id')).toBe(editSessionId);
      expect(candidateListUrl.searchParams.get('draft_version')).toBe(String(draftVersion));
      const candidateList = (await candidateListResponse.json()) as { data: CheckList };
      expect(Array.isArray(candidateList.data.items)).toBe(true);
    });

    test('새 정식 버전을 확정하면 이전 버전 검토 요청은 검토 대기에서 사라진다', async ({
      browser,
    }) => {
      let requestSequence = 0;
      let commitResponseSequence = 0;
      const reportRequestSequences = new WeakMap<object, number>();
      const reportReads: Array<{
        requestSequence: number;
        status: number;
        revisionId: string | null;
        containsSavedText: boolean;
      }> = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (request.method() === 'GET' && url.pathname === `/api/v1/reports/${reportId}`) {
          reportRequestSequences.set(request, ++requestSequence);
        }
      });
      page.on('response', (response) => {
        const url = new URL(response.url());
        if (
          response.request().method() === 'POST' &&
          /^\/api\/v1\/edits\/[^/]+\/commit$/.test(url.pathname)
        ) {
          commitResponseSequence = ++requestSequence;
          return;
        }
        if (
          response.request().method() === 'GET' &&
          url.pathname === `/api/v1/reports/${reportId}`
        ) {
          const reportRequestSequence = reportRequestSequences.get(response.request());
          if (reportRequestSequence === undefined) return;
          void response
            .json()
            .then((payload: { data?: Report }) => {
              reportReads.push({
                requestSequence: reportRequestSequence,
                status: response.status(),
                revisionId: payload.data?.current_revision?.id ?? null,
                containsSavedText: JSON.stringify(payload.data?.current_revision?.body).includes(
                  '먼저 저장한 탭의 내용',
                ),
              });
            })
            .catch(() => {
              reportReads.push({
                requestSequence: reportRequestSequence,
                status: response.status(),
                revisionId: null,
                containsSavedText: false,
              });
            });
        }
      });
      const commitResponsePromise = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          response.request().method() === 'POST' &&
          /^\/api\/v1\/edits\/[^/]+\/commit$/.test(url.pathname)
        );
      });
      const reportRefreshResponsePromise = page.waitForResponse(
        (response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'GET' && url.pathname === `/api/v1/reports/${reportId}`
          );
        },
        { timeout: 60_000 },
      );
      await editor(page).getByRole('button', { name: '정식 버전 확정' }).click();
      const commitResponse = await commitResponsePromise;
      expect(commitResponse.status()).toBe(201);
      const committedRevision = ((await commitResponse.json()) as { data?: Revision }).data;
      const committedRevisionId = committedRevision?.id;
      expect(committedRevisionId).toBeTruthy();
      if (!committedRevisionId) throw new Error('정식 버전 응답에 revision ID가 없습니다.');
      expect(JSON.stringify(committedRevision?.body)).toContain('먼저 저장한 탭의 내용');
      const reportRefreshResponse = await reportRefreshResponsePromise;
      expect(reportRefreshResponse.status()).toBe(200);
      await expect
        .poll(
          () =>
            reportReads.find(
              (read) =>
                read.requestSequence > commitResponseSequence &&
                read.status === 200 &&
                read.revisionId === committedRevisionId,
            )?.revisionId ?? null,
          {
            timeout: 60_000,
            intervals: [100, 300, 500, 1_000],
            message: `No post-commit report GET matched revision ${committedRevisionId}`,
          },
        )
        .toBe(committedRevisionId);
      const committedReport = reportReads.find(
        (read) =>
          read.requestSequence > commitResponseSequence &&
          read.status === 200 &&
          read.revisionId === committedRevisionId,
      );
      expect(committedReport).toBeDefined();
      expect(committedReport?.containsSavedText).toBe(true);
      revisionId = committedRevisionId;
      await expect(page.getByRole('heading', { name: '보고서 직접 편집' })).toHaveCount(0);
      await expect(page.getByText('먼저 저장한 탭의 내용').first()).toBeVisible();

      const { context, page: review, dashboardResponse } = await openReview(browser);
      try {
        expect(dashboardResponse.ok()).toBe(true);
        const dashboard = (await dashboardResponse.json()) as { data?: Dashboard };
        expect(Array.isArray(dashboard.data?.review_pending)).toBe(true);
        expect(dashboard.data?.review_pending.map((item) => item.title)).not.toContain(title);
        await expect(review.getByRole('tab', { name: /보고서 검토/ })).toBeVisible();
        await expect(review.getByRole('status')).toHaveCount(0);
        await expect(review.getByRole('link', { name: title, exact: true })).toHaveCount(0);
      } finally {
        await context.close();
      }
    });

    test('새 정식 버전으로 PDF를 다시 준비해 독립 검토를 다시 요청한다', async ({ browser }) => {
      test.setTimeout(150_000);
      const outputResponsePromise = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          response.request().method() === 'POST' &&
          url.pathname === `/api/v1/report-revisions/${revisionId}/outputs`
        );
      });
      await page.getByRole('button', { name: '다음: 검토자 지정 →', exact: true }).click();
      const outputResponse = await outputResponsePromise;
      expect(outputResponse.status()).toBe(202);
      const request = page.getByRole('button', { name: '검토 요청 보내기', exact: true });
      const baseUrl = process.env.E2E_BASE_URL || 'http://localhost:3000';
      await expect
        .poll(
          async () => {
            const response = await page.request.get(
              new URL(`/api/v1/report-revisions/${revisionId}/outputs`, baseUrl).toString(),
            );
            if (!response.ok()) return false;
            const outputs = ((await response.json()) as { data?: OutputList }).data;
            return Boolean(outputs?.items.length && outputs.items.every((output) => output.file));
          },
          { timeout: 60_000, intervals: [1_000, 2_000, 3_000] },
        )
        .toBe(true);
      const reportResponsePromise = page.waitForResponse(
        (response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'GET' && url.pathname === `/api/v1/reports/${reportId}`
          );
        },
        { timeout: 60_000 },
      );
      const dashboardResponsePromise = page.waitForResponse(
        (response) => {
          const url = new URL(response.url());
          return response.request().method() === 'GET' && url.pathname === '/api/v1/dashboard';
        },
        { timeout: 60_000 },
      );
      const outputsResponsePromise = page.waitForResponse(
        (response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === 'GET' &&
            url.pathname === `/api/v1/report-revisions/${revisionId}/outputs`
          );
        },
        { timeout: 60_000 },
      );
      await page.goto(`/?panel=report&id=${encodeURIComponent(reportId)}&stage=review-request`);
      const [reportResponse, dashboardResponse, outputsResponse] = await Promise.all([
        reportResponsePromise,
        dashboardResponsePromise,
        outputsResponsePromise,
      ]);
      expect(reportResponse.status()).toBe(200);
      expect(dashboardResponse.status()).toBe(200);
      expect(outputsResponse.status()).toBe(200);
      const latestReport = ((await reportResponse.json()) as { data?: Report }).data;
      expect(latestReport?.current_revision?.id).toBe(revisionId);
      expect(latestReport?.reviewer_assignment?.reviewer_id).toBe(reviewer.id);
      // 이동 전 화면의 응답 본문은 읽을 수 없으므로 같은 자료를 직접 다시 조회한다.
      const latestOutputs = await page.request.get(
        new URL(`/api/v1/report-revisions/${revisionId}/outputs`, baseUrl).toString(),
      );
      const refreshedOutputs = ((await latestOutputs.json()) as { data?: OutputList }).data;
      expect(refreshedOutputs?.items.length).toBeGreaterThan(0);
      expect(refreshedOutputs?.items.every((output) => output.file)).toBe(true);
      await expect(request).toBeEnabled({ timeout: 30_000 });
      const reviewRequestResponsePromise = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          response.request().method() === 'POST' &&
          url.pathname === `/api/v1/reports/${reportId}/review-requests`
        );
      });
      await request.click();
      const reviewRequestResponse = await reviewRequestResponsePromise;
      expect(reviewRequestResponse.status()).toBe(201);
      // 요청이 접수되면 화면이 전달·확인 단계로 넘어간다.
      await expect(page).toHaveURL(/[?&]stage=delivery(&|$)/);

      const { context, page: review } = await openReview(browser);
      try {
        await review.getByRole('link', { name: title }).click();
        await expect(review.getByText('먼저 저장한 탭의 내용').first()).toBeVisible();
        await expect(review.getByRole('button', { name: '승인 및 전달' })).toBeEnabled();
      } finally {
        await context.close();
      }
    });

    test('수정 중 검토자가 먼저 승인하면 작성자는 계속 작성 또는 중단을 고른다', async ({
      browser,
    }) => {
      // 앞 시나리오가 전달·확인 단계에서 끝나므로 작성 단계로 다시 연다.
      await openOwnReport(page);
      await startEditing(page);
      const { context, page: review } = await openReview(browser);
      try {
        // 로컬 시험 빌드는 승인 뒤 수신자 실습 계정으로 전환하며 공유 검토자 세션을 폐기한다.
        // 뒤따르는 시나리오가 같은 세션을 쓰므로 계정 전환 요청만 막는다.
        await review.route('**/test/session**', (route) =>
          route.fulfill({ status: 200, json: {} }),
        );
        await review.getByRole('link', { name: title }).click();
        const approve = review.getByRole('button', { name: '승인 및 전달' });
        await expect(approve).toBeEnabled();
        review.once('dialog', (dialog) => dialog.accept());
        const decision = review.waitForResponse(
          (r) => r.request().method() === 'POST' && r.url().endsWith('/approve'),
        );
        await approve.click();
        expect((await decision).status()).toBe(201);
      } finally {
        await context.close();
      }
      await expect(
        page.getByText('이전 버전의 승인이 먼저 확정됐습니다. 기존 승인본의 발송은 유지됩니다.'),
      ).toBeVisible({ timeout: 40_000 });
      await expect(page.getByRole('button', { name: '다음 버전 계속 작성' })).toBeVisible();
      await page.getByRole('button', { name: '작성 중단' }).click();
      await expect(page.getByRole('heading', { name: '보고서 직접 편집' })).toHaveCount(0);
    });
  });
