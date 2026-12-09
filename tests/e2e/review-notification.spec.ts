import {
  type Browser,
  type BrowserContext,
  expect,
  type Page,
  type Response,
  test,
} from '@playwright/test';
import type {
  AbsenceList,
  Dashboard,
  Request,
  ReviewDetail,
  SyncState,
} from '@/shared/api/generated/types';
import { type Actor, actor, createPendingReview, releaseActiveRun } from './support/actor';

const authorState = process.env.E2E_AUTHOR_STATE || process.env.E2E_ADMIN_STATE;
const authorRole: 'author' | 'admin' = process.env.E2E_AUTHOR_STATE ? 'author' : 'admin';
const reviewerState = process.env.E2E_REVIEWER_STATE;
const mutationAllowed = process.env.E2E_ALLOW_MUTATIONS === '1';
const REVIEW_DIALOG = '업무 리마인드';
const REVIEW_HEADING = '보고서 검토 · 확인 필요';

let author: Actor;
let reviewer: Actor;
let reviewerContext: BrowserContext;
let reviewerPage: Page;
let secondTab: Page;
let activeRunId: string | undefined;
let reviewRequest: Request;
let reviewSyncResponse: Promise<Response>;
let reviewId: string;
let revisionId: string;
let reviewTitle: string;

async function suppressScheduledReminders(page: Page) {
  await page.route('**/api/v1/sync', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data: SyncState };
    body.data.requests = body.data.requests.map((request) => ({
      ...request,
      next_notify_at: null,
    }));
    await route.fulfill({ response, body: JSON.stringify(body) });
  });
}

async function openReviewerPage(browser: Browser) {
  const context = await browser.newContext({ storageState: reviewerState });
  const page = await context.newPage();
  await suppressScheduledReminders(page);
  return { context, page };
}

function reviewDialog(page: Page) {
  return page.getByRole('alertdialog', { name: REVIEW_DIALOG });
}

async function waitForMemberState(page: Page) {
  const operations = new Set(['/api/v1/sync', '/api/v1/settings', '/api/v1/settings/absences']);
  const responses = [...operations].map((path) =>
    page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' && new URL(response.url()).pathname === path,
    ),
  );
  await Promise.all(responses);
}

async function readNoticeClaim(page: Page, userId: string, requestId: string) {
  return page.evaluate(
    async ({ userId, requestId }) => {
      const device = localStorage.getItem(`haejwo-device-${userId}`);
      if (!device) return null;
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('haejwo-browser-v1', 1);
        opening.onsuccess = () => resolve(opening.result);
        opening.onerror = () => reject(opening.error);
      });
      return new Promise<{ kind: string; expiresAt?: number } | null>((resolve, reject) => {
        const transaction = database.transaction('records', 'readonly');
        const request = transaction
          .objectStore('records')
          .get(`review-notice:${userId}:${device}:${requestId}`);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => database.close();
      });
    },
    { userId, requestId },
  );
}

async function expireNoticeClaim(page: Page, userId: string, requestId: string) {
  return page.evaluate(
    async ({ userId, requestId }) => {
      const device = localStorage.getItem(`haejwo-device-${userId}`);
      if (!device) return false;
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('haejwo-browser-v1', 1);
        opening.onsuccess = () => resolve(opening.result);
        opening.onerror = () => reject(opening.error);
      });
      return new Promise<boolean>((resolve, reject) => {
        const transaction = database.transaction('records', 'readwrite');
        const store = transaction.objectStore('records');
        const key = `review-notice:${userId}:${device}:${requestId}`;
        const request = store.get(key);
        let found = false;
        request.onsuccess = () => {
          if (!request.result) return;
          found = true;
          store.put({ ...request.result, expiresAt: Date.now() - 1 });
        };
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => {
          database.close();
          resolve(found);
        };
        transaction.onerror = () => reject(transaction.error);
      });
    },
    { userId, requestId },
  );
}

async function waitForReviewNotice(page: Page) {
  const dialog = reviewDialog(page);
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog.getByRole('heading', { name: REVIEW_HEADING })).toBeVisible();
  await expect(dialog.getByRole('button', { name: '업무 열기' })).toBeVisible();
  return dialog;
}

test.describe
  .serial('회원 화면 검토 요청 알림', () => {
    test.beforeAll(async ({ browser }) => {
      test.skip(
        !authorState || !reviewerState || !mutationAllowed,
        '격리 작성자·검토자 세션과 E2E_ALLOW_MUTATIONS=1이 필요합니다.',
      );
      test.setTimeout(240_000);
      if (!authorState || !reviewerState) return;

      author = await actor(authorState, authorRole);
      reviewer = await actor(reviewerState, 'reviewer');
      const [settings, absences] = await Promise.all([
        reviewer.call<{ all_alerts_excluded: boolean }>('GET', '/settings'),
        reviewer.call<AbsenceList>('GET', '/settings/absences'),
      ]);
      const now = Date.now();
      test.skip(
        settings.all_alerts_excluded ||
          absences.items.some(
            (absence) => Date.parse(absence.start_at) <= now && now < Date.parse(absence.end_at),
          ),
        '테스트 검토자는 알림 제외 또는 부재 상태면 안 됩니다.',
      );

      reviewerContext = await browser.newContext({ storageState: reviewerState });
      reviewerPage = await reviewerContext.newPage();
      secondTab = await reviewerContext.newPage();
      await suppressScheduledReminders(reviewerPage);
      await suppressScheduledReminders(secondTab);
      const eventStream = reviewerPage.waitForRequest((request) =>
        new URL(request.url()).pathname.endsWith('/api/v1/events'),
      );
      await reviewerPage.goto('/mypage');
      await eventStream;
      await expect(reviewDialog(reviewerPage)).toHaveCount(0);
      const baseline = await reviewer.call<SyncState>('GET', '/sync');
      test.skip(
        baseline.review_pending.length > 0,
        '격리 검토자에게 기존 대기 검토가 없어야 합니다.',
      );

      await secondTab.goto('/review');
      await expect(secondTab.getByRole('heading', { name: '검토 대기 업무' })).toBeVisible();
      const title = `알림 검증 ${Date.now().toString(36)}`;
      reviewSyncResponse = reviewerPage.waitForResponse(
        async (response) => {
          if (
            response.request().method() !== 'GET' ||
            !new URL(response.url()).pathname.endsWith('/api/v1/sync')
          )
            return false;
          const body = (await response.json()) as { data: SyncState };
          return body.data.review_pending.length > 0;
        },
        { timeout: 240_000 },
      );
      let created: Awaited<ReturnType<typeof createPendingReview>>;
      try {
        created = await createPendingReview(author, reviewer.id, title);
      } catch (error) {
        activeRunId = (await author.call<Dashboard>('GET', '/dashboard')).active_run?.id;
        throw error;
      }
      reviewId = created.reviewId;
      revisionId = created.revisionId;
      reviewTitle = title;
      const authorDashboard = await author.call<Dashboard>('GET', '/dashboard');
      activeRunId = authorDashboard.active_run?.id;
      if (!activeRunId) throw new Error('E2E 정리용 활성 업무 ID를 확인하지 못했습니다.');
      const state = await reviewer.call<SyncState>('GET', '/sync');
      const request = state.requests.find(
        (item) =>
          item.kind === 'review' && item.status === 'open' && item.subject_id === created.reviewId,
      );
      if (!request) throw new Error('검토 요청의 열린 알림 항목을 확인하지 못했습니다.');
      reviewRequest = request;
    });

    test.afterAll(async () => {
      await reviewerContext?.close();
      await author?.dispose();
      await reviewer?.dispose();
      if (authorState && activeRunId) await releaseActiveRun(authorState, authorRole, activeRunId);
    });

    test('열린 검토 페이지가 SSE 재조회로 첫 알림을 띄우고 업무로 이동한다', async () => {
      test.skip(!reviewId, '격리 검토 요청을 만들지 못했습니다.');

      const [response] = await Promise.all([
        reviewSyncResponse,
        expect
          .poll(async () => {
            return (
              (await reviewDialog(reviewerPage).count()) + (await reviewDialog(secondTab).count())
            );
          })
          .toBe(1),
      ]);
      expect(response.ok()).toBe(true);

      const detailPage = (await reviewDialog(reviewerPage).count()) ? reviewerPage : secondTab;
      const dialog = reviewDialog(detailPage);
      await expect(dialog.getByRole('heading', { name: REVIEW_HEADING })).toBeVisible();
      await expect(dialog.getByRole('button', { name: '업무 열기' })).toBeVisible();
      await dialog.getByRole('button', { name: '업무 열기' }).click();
      await expect(detailPage).toHaveURL(new RegExp(`[?&]panel=review(?:&|$).*id=${reviewId}`));
      await expect(detailPage.getByRole('heading', { name: reviewTitle })).toBeVisible({
        timeout: 20_000,
      });
      await expect(reviewDialog(reviewerPage)).toHaveCount(0);
      await expect(reviewDialog(secondTab)).toHaveCount(0);
    });

    test('작성 업무 화면이 열려 있어도 첫 검토 알림과 효과를 표시한다', async ({
      browser,
    }, testInfo) => {
      test.skip(!reviewId || !activeRunId || !reviewerState, '격리 검토와 작성 업무가 필요합니다.');
      const { context, page } = await openReviewerPage(browser);
      try {
        await page.addInitScript(() => {
          document.addEventListener('haejwo:due-reminder', () => {
            document.documentElement.dataset.reviewReminderEffect = 'shown';
          });
        });
        await page.goto(`/?panel=run&id=${activeRunId}&modes=direct`);
        await expect(page.locator('.workspace-heading')).toBeHidden();
        const dialog = await waitForReviewNotice(page);
        await expect(page.locator('html')).toHaveAttribute('data-review-reminder-effect', 'shown');
        await page.screenshot({
          path: `/private/tmp/haejwo-60-review-notification-${testInfo.workerIndex}.png`,
        });
        await expect(dialog.getByRole('button', { name: '업무 열기' })).toBeVisible();
      } finally {
        await context.close();
      }
    });

    test('표시 전 페이지가 닫히면 임시 claim 만료 후 알림을 다시 시도한다', async ({ browser }) => {
      test.skip(!reviewId || !reviewerState, '격리 검토 요청이 필요합니다.');
      // Reconnect drives Sync's real onopen requery. Browser teardown between the visible frame and
      // IndexedDB commit is not deterministic, so this verifies retryability without claiming delivery.
      const { context, page } = await openReviewerPage(browser);
      let includeReview = false;
      let allowEventStream = false;
      let eventConnected = false;
      let holdReviewCheck = false;
      let unblockReviewCheck = () => {};
      let markReviewCheckBlocked = () => {};
      const reviewCheckBlocked = new Promise<void>((resolve) => {
        markReviewCheckBlocked = resolve;
      });
      const heldReviewCheck = new Promise<void>((resolve) => {
        unblockReviewCheck = resolve;
      });
      await page.route('**/api/v1/sync', async (route) => {
        const response = await route.fetch();
        const body = (await response.json()) as { data: SyncState };
        body.data.requests = body.data.requests.map((request) => ({
          ...request,
          next_notify_at: null,
        }));
        if (!includeReview || !eventConnected) {
          body.data.requests = body.data.requests.filter(
            (request) => request.id !== reviewRequest.id,
          );
          body.data.review_pending = body.data.review_pending.filter(
            (review) => review.id !== reviewId,
          );
        }
        await route.fulfill({ response, body: JSON.stringify(body) });
      });
      await page.route('**/api/v1/me', async (route) => {
        if (holdReviewCheck) {
          markReviewCheckBlocked();
          await heldReviewCheck;
          await route.abort().catch(() => undefined);
          return;
        }
        await route.continue();
      });
      await page.route('**/api/v1/events', async (route) => {
        if (!allowEventStream) {
          await route.abort();
          return;
        }
        eventConnected = true;
        await route.continue();
      });

      try {
        const failedStream = page.waitForRequest((request) =>
          new URL(request.url()).pathname.endsWith('/api/v1/events'),
        );
        const initialState = waitForMemberState(page);
        await page.goto('/mypage');
        await Promise.all([initialState, failedStream]);
        holdReviewCheck = true;
        includeReview = true;
        const reconnectedStream = page.waitForRequest(
          (request) => new URL(request.url()).pathname.endsWith('/api/v1/events'),
          { timeout: 20_000 },
        );
        const syncAfterReconnect = page.waitForResponse(async (response) => {
          if (
            response.request().method() !== 'GET' ||
            !new URL(response.url()).pathname.endsWith('/api/v1/sync')
          )
            return false;
          const body = (await response.json()) as { data: SyncState };
          return body.data.review_pending.some((review) => review.id === reviewId);
        });
        allowEventStream = true;
        await Promise.all([reconnectedStream, syncAfterReconnect]);
        await reviewCheckBlocked;
        const temporaryClaim = await readNoticeClaim(page, reviewer.id, reviewRequest.id);
        expect(temporaryClaim?.kind).toBe('review-notice');
        expect(temporaryClaim?.expiresAt).toBeGreaterThan(Date.now());
        expect(temporaryClaim?.expiresAt).toBeLessThan(Date.now() + 30_000);
        await expect(reviewDialog(page)).toHaveCount(0);

        await page.close();
        unblockReviewCheck();
        const retryPage = await context.newPage();
        await suppressScheduledReminders(retryPage);
        await expireNoticeClaim(retryPage, reviewer.id, reviewRequest.id);
        await retryPage.goto('/mypage');
        await waitForReviewNotice(retryPage);
      } finally {
        unblockReviewCheck();
        await context.close();
      }
    });

    test('닫기는 업무를 바꾸지 않고 새로고침과 다른 탭에서 중복 표시를 막는다', async ({
      browser,
    }) => {
      test.skip(!reviewId || !reviewerState, '격리 검토 요청이 필요합니다.');
      const { context, page } = await openReviewerPage(browser);
      try {
        await page.goto('/mypage');
        const dialog = await waitForReviewNotice(page);
        expect(
          await page.evaluate(
            (id) => sessionStorage.getItem(`haejwo.reminder.sound:${id}`),
            reviewer.id,
          ),
        ).not.toBe('enabled');
        await dialog.getByRole('button', { name: '이번 알림 닫기' }).click();
        await expect(reviewDialog(page)).toHaveCount(0);
        const state = await reviewer.call<SyncState>('GET', '/sync');
        expect(state.review_pending.some((review) => review.id === reviewId)).toBe(true);

        await page.reload();
        await expect(reviewDialog(page)).toHaveCount(0);
        const otherTab = await context.newPage();
        await suppressScheduledReminders(otherTab);
        await otherTab.goto('/review');
        await expect(reviewDialog(otherTab)).toHaveCount(0);
      } finally {
        await context.close();
      }
    });

    test('알림 제외와 부재 중에는 요청을 소비하지 않고 해제 후 표시한다', async ({ browser }) => {
      test.skip(!reviewId || !reviewerState, '격리 검토 요청이 필요합니다.');
      for (const mode of ['excluded', 'absence'] as const) {
        const { context, page } = await openReviewerPage(browser);
        const blockedPath =
          mode === 'excluded' ? '**/api/v1/settings' : '**/api/v1/settings/absences';
        await page.route(blockedPath, async (route) => {
          const response = await route.fetch();
          const body = (await response.json()) as
            | { data: { all_alerts_excluded: boolean } }
            | { data: AbsenceList };
          if (mode === 'excluded') {
            (body as { data: { all_alerts_excluded: boolean } }).data.all_alerts_excluded = true;
          } else {
            (body as { data: AbsenceList }).data.items = [
              {
                id: 'e2e-current-absence',
                start_at: new Date(Date.now() - 60_000).toISOString(),
                end_at: new Date(Date.now() + 60 * 60_000).toISOString(),
                timezone: 'Asia/Seoul',
                absence_type: 'unspecified',
              },
            ];
          }
          await route.fulfill({ response, body: JSON.stringify(body) });
        });
        try {
          const memberState = waitForMemberState(page);
          await page.goto('/mypage');
          await memberState;
          await expect(reviewDialog(page)).toHaveCount(0);
          await page.unroute(blockedPath);
          await page.reload();
          await waitForReviewNotice(page);
        } finally {
          await context.close();
        }
      }
    });

    test('재연결 뒤 현재 상태를 다시 조회하고 종료된 검토 요청은 알리지 않는다', async ({
      browser,
    }) => {
      test.skip(!reviewId || !reviewerState, '격리 검토 요청이 필요합니다.');
      const { context, page } = await openReviewerPage(browser);
      let reconnect = false;
      let hideReview = true;
      await page.unroute('**/api/v1/sync');
      await page.route('**/api/v1/events', async (route) => {
        if (reconnect) await route.continue();
        else await route.abort();
      });
      await page.route('**/api/v1/sync', async (route) => {
        const response = await route.fetch();
        const body = (await response.json()) as { data: SyncState };
        if (hideReview) {
          body.data.requests = body.data.requests.filter(
            (request) => request.id !== reviewRequest.id,
          );
          body.data.review_pending = body.data.review_pending.filter(
            (review) => review.id !== reviewId,
          );
        }
        await route.fulfill({ response, body: JSON.stringify(body) });
      });
      try {
        const failedStream = page.waitForRequest((request) =>
          new URL(request.url()).pathname.endsWith('/api/v1/events'),
        );
        await page.goto('/mypage');
        await failedStream;
        const initialSync = page.waitForResponse(async (response) => {
          if (
            response.request().method() !== 'GET' ||
            !new URL(response.url()).pathname.endsWith('/api/v1/sync')
          )
            return false;
          const body = (await response.json()) as { data: SyncState };
          return !body.data.review_pending.some((review) => review.id === reviewId);
        });
        await initialSync;
        await expect(reviewDialog(page)).toHaveCount(0);

        const reconnectedStream = page.waitForRequest(
          (request) => new URL(request.url()).pathname.endsWith('/api/v1/events'),
          { timeout: 20_000 },
        );
        reconnect = true;
        hideReview = false;
        await reconnectedStream;
        await waitForReviewNotice(page);

        const detail = await reviewer.call<ReviewDetail>('GET', `/review-requests/${reviewId}`);
        const rejectedSection = detail.revision.body.sections[0]?.id;
        if (!rejectedSection) throw new Error('검토 반려용 보고서 항목이 없습니다.');
        await reviewer.call(
          'POST',
          `/review-requests/${reviewId}/reject`,
          {
            expected_revision_id: revisionId,
            reason: '격리 알림 종료 상태 검증',
            section_ids: [rejectedSection],
          },
          201,
        );

        const closed = await openReviewerPage(browser);
        try {
          const memberState = waitForMemberState(closed.page);
          await closed.page.goto('/mypage');
          await memberState;
          await expect(reviewDialog(closed.page)).toHaveCount(0);
        } finally {
          await closed.context.close();
        }
      } finally {
        await context.close();
      }
    });
  });
