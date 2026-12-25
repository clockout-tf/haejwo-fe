import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import type { Dashboard, ReviewDetail, StartResult, Workflow } from '@/shared/api/generated/types';
import { assertDistinctActors } from './report-isolation';
import {
  type Actor,
  actor,
  createPendingReview,
  expectFreeSlot,
  resubmitForReview,
} from './support/actor';
import { companyDocxTemplate } from './support/company-fixture';

// #63 · AT-35 역할 겸임: 자기 작성 업무가 진행 중인 사용자가 타인의 배정 보고서를 검토한다.
// 겸임자는 검토자 계정, 요청자는 담당자 계정, 무권한 사용자는 수신자 계정이다.
// 두 계정의 활성 슬롯은 시작 전에 비어 있어야 하고, 시험이 만든 업무는 끝나면 정리한다.
const dualState = process.env.E2E_REVIEWER_STATE;
const requesterState = process.env.E2E_ASSIGNEE_STATE;
const outsiderState = process.env.E2E_RECIPIENT_STATE;
const stamp = Date.now();
const firstTitle = `겸임 검토 시나리오 ${stamp}`;
const secondTitle = `겸임 검토 재요청 ${stamp}`;

// 미완료 요청 리마인드는 언제든 뜰 수 있다. 시나리오와 무관하므로 이번 알림만 닫는다.
async function dismissReminders(page: Page) {
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: '업무 리마인드' }),
    async (dialog) => {
      await dialog.getByRole('button', { name: '이번 알림 닫기' }).click();
    },
  );
}

async function rawStatus(owner: Actor, method: string, path: string, body?: unknown) {
  const me = await owner.api.get('/api/v1/me');
  const response = await owner.api.fetch(`/api/v1${path}`, {
    method,
    headers: {
      'X-CSRF-Token': me.headers()['x-csrf-token'] || '',
      'Idempotency-Key': randomUUID(),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    data: body === undefined ? undefined : JSON.stringify(body),
    maxRedirects: 0,
  });
  let code = 'unknown';
  try {
    code = (await response.json()).error?.code || code;
  } catch {
    /* 본문이 없으면 상태 코드만 본다 */
  }
  return { status: response.status(), code };
}

/** 현재 활성 업무가 시험이 만든 run과 같을 때만 정리한다. */
async function endCreatedRun(owner: Actor, runId: string) {
  const { active_run: activeRun } = await owner.call<Dashboard>('GET', '/dashboard');
  if (activeRun?.id !== runId) return;
  await owner.call('POST', `/runs/${runId}/end`, {});
}

/** 정리 실패는 모아서 알린다. 한 계정 정리가 실패해도 다른 계정은 정리한다. */
async function releaseScenario(runs: Array<{ owner: Actor; runId: string }>) {
  const failures: unknown[] = [];
  for (const { owner, runId } of runs) {
    try {
      await endCreatedRun(owner, runId);
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length) throw new AggregateError(failures, '겸임 검토 시나리오 업무 정리 실패');
}

// 시간 초과로 본문이 중단돼도 정리는 반드시 실행되도록 afterEach에서 처리한다.
const cleanup: {
  runs: Array<{ owner: Actor; runId: string }>;
  actors: Actor[];
} = { runs: [], actors: [] };

test.afterEach(async () => {
  const { runs, actors } = cleanup;
  cleanup.runs = [];
  cleanup.actors = [];
  try {
    await releaseScenario(runs);
  } finally {
    await Promise.all(actors.map((owner) => owner.dispose()));
  }
});

test('진행 중인 자기 업무가 있어도 배정된 타인 보고서를 반려·재검토·승인하고 권한 밖 접근은 막힌다', async ({
  browser,
}) => {
  test.skip(
    !dualState || !requesterState || !outsiderState || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리 검토자·담당자·수신자 세션과 변경 허용이 필요합니다.',
  );
  test.setTimeout(360_000);
  if (!dualState || !requesterState || !outsiderState) return;

  await expectFreeSlot(dualState, 'reviewer');
  await expectFreeSlot(requesterState, 'assignee');
  const dual = await actor(dualState, 'reviewer');
  const requester = await actor(requesterState, 'assignee');
  const outsider = await actor(outsiderState, 'recipient');
  cleanup.actors.push(dual, requester, outsider);
  const context = await browser.newContext({ storageState: dualState });

  try {
    assertDistinctActors([dual.id, requester.id, outsider.id]);

    // Given: 겸임자의 자기 작성 업무가 진행 중이다.
    const template = await companyDocxTemplate(dual);
    const own = await dual.call<StartResult>(
      'POST',
      '/workflows',
      { template_id: template.id, source_ids: [], input_modes: ['direct'] },
      201,
    );
    cleanup.runs.push({ owner: dual, runId: own.run.id });
    const ownBefore = (await dual.call<Dashboard>('GET', '/dashboard')).active_run;
    expect(ownBefore?.id, '겸임자 활성 업무').toBe(own.run.id);

    // And: 다른 사용자가 겸임자를 검토자로 지정해 검토를 요청했다.
    const first = await createPendingReview(requester, dual.id, firstTitle, (runId) =>
      cleanup.runs.push({ owner: requester, runId }),
    );

    const page = await context.newPage();
    await dismissReminders(page);
    // 로컬 시험 빌드는 승인 뒤 수신자 실습 계정으로 전환하며 공유 검토자 세션을 폐기한다.
    // 뒤따르는 시나리오가 같은 세션을 쓰므로 계정 전환 요청만 막는다.
    await page.route('**/test/session**', (route) => route.fulfill({ status: 200, json: {} }));

    await test.step('통합 메인에 세 영역과 배정된 검토 대기가 함께 보인다', async () => {
      await page.goto('/');
      const skip = page.getByRole('button', { name: '건너뛰기' });
      if (await skip.isVisible()) await skip.click();
      for (const card of ['work', 'reviews', 'checklist'])
        await expect(page.locator(`[data-card="${card}"]`), `${card} 영역`).toBeVisible();
      // 검토 대기는 '할 일' 칸 맨 위에 '검토하기'와 함께 보인다.
      const firstTodo = page.locator('[data-card="reviews"] .hz-row').first();
      await expect(firstTodo).toContainText(firstTitle);
      await expect(firstTodo.getByRole('button', { name: `${firstTitle} 검토하기` })).toBeVisible();
    });

    await test.step('겸임자는 배정된 보고서를 반려하고 목록에서 제외된다', async () => {
      await page.goto('/review');
      const assigned = page.getByRole('link', { name: firstTitle });
      await expect(assigned).toBeVisible();
      await assigned.click();
      await expect(page.getByRole('heading', { name: firstTitle, level: 1 })).toBeVisible();
      await page.getByRole('button', { name: '반려', exact: true }).click();
      const form = page.locator('section.panel', {
        has: page.getByRole('heading', { name: '반려 내용 작성', level: 2 }),
      });
      await expect(form).toBeVisible();
      await form.getByRole('checkbox').first().check();
      await form.getByLabel('반려 사유').fill('겸임 검토 시나리오: 요약 보완 필요');
      await expect(form.getByRole('button', { name: '반려 확정' })).toBeEnabled();
      const rejected = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          response.url().endsWith(`/review-requests/${first.reviewId}/reject`),
      );
      await form.getByRole('button', { name: '반려 확정' }).click();
      expect((await rejected).status()).toBe(200);
      await expect(page).toHaveURL(/\/review$/);
      await expect(page.getByRole('link', { name: firstTitle })).toHaveCount(0);

      const decided = await dual.call<ReviewDetail>('GET', `/review-requests/${first.reviewId}`);
      expect(decided.review).toMatchObject({ status: 'rejected', decided_by: dual.id });
      expect((await dual.call<Dashboard>('GET', '/dashboard')).active_run?.id).toBe(own.run.id);
    });

    // When: 요청자가 반려 내용을 고쳐 다시 요청한다.
    const second = await resubmitForReview(requester, first.reportId, secondTitle);
    expect(second.reviewId).not.toBe(first.reviewId);

    await test.step('배정되지 않은 사용자와 작성자 본인은 검토를 열거나 승인할 수 없다', async () => {
      const selfDetail = await requester.call<ReviewDetail>(
        'GET',
        `/review-requests/${second.reviewId}`,
      );
      const approveBody = {
        expected_revision_id: second.revisionId,
        expected_config_digest: selfDetail.review.config_digest,
      };
      const outsiderView = await rawStatus(outsider, 'GET', `/review-requests/${second.reviewId}`);
      expect([403, 404], `무권한 조회: ${outsiderView.code}`).toContain(outsiderView.status);
      const outsiderApprove = await rawStatus(
        outsider,
        'POST',
        `/review-requests/${second.reviewId}/approve`,
        approveBody,
      );
      expect([403, 404], `무권한 승인: ${outsiderApprove.code}`).toContain(outsiderApprove.status);

      const selfApprove = await rawStatus(
        requester,
        'POST',
        `/review-requests/${second.reviewId}/approve`,
        approveBody,
      );
      expect([403, 404], `자기 승인: ${selfApprove.code}`).toContain(selfApprove.status);

      const outsiderPage = await browser.newPage({ storageState: outsiderState });
      try {
        await dismissReminders(outsiderPage);
        await outsiderPage.goto('/review');
        await expect(outsiderPage.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await expect(outsiderPage.getByRole('link', { name: secondTitle })).toHaveCount(0);
      } finally {
        await outsiderPage.close();
      }
    });

    await test.step('재요청은 겸임자 목록에 다시 표시되고 승인 후 제외된다', async () => {
      await page.goto('/review');
      const assigned = page.getByRole('link', { name: secondTitle });
      await expect(assigned).toBeVisible();
      await assigned.click();
      await expect(page.getByRole('heading', { name: secondTitle, level: 1 })).toBeVisible();
      const approve = page.getByRole('button', { name: '승인 및 전달' });
      await expect(approve).toBeEnabled();
      page.once('dialog', (dialog) => dialog.accept());
      const approved = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          response.url().endsWith(`/review-requests/${second.reviewId}/approve`),
      );
      await approve.click();
      expect((await approved).status()).toBe(201);
      await expect(page).toHaveURL(/\/(review|\?view=library)$/);
      await page.goto('/review');
      await expect(page.getByRole('heading', { name: '검토 대기함', level: 1 })).toBeVisible();
      await expect(page.getByRole('link', { name: secondTitle })).toHaveCount(0);
    });

    await test.step('승인 뒤에도 겸임자의 자기 업무와 요청자의 소유·이력이 유지된다', async () => {
      const ownAfter = (await dual.call<Dashboard>('GET', '/dashboard')).active_run;
      expect(ownAfter?.id, '겸임자 활성 업무 유지').toBe(own.run.id);
      expect(ownAfter?.status).toBe(ownBefore?.status);
      expect((await dual.call<Workflow>('GET', `/workflows/${own.workflow.id}`)).owner_id).toBe(
        dual.id,
      );

      expect(
        (await requester.call<Workflow>('GET', `/workflows/${first.workflowId}`)).owner_id,
        '타인 승인 후에도 보고서 소유자는 요청자',
      ).toBe(requester.id);
      const approvedReview = await dual.call<ReviewDetail>(
        'GET',
        `/review-requests/${second.reviewId}`,
      );
      expect(approvedReview.review).toMatchObject({ status: 'approved', decided_by: dual.id });
      const firstAfter = await requester.call<ReviewDetail>(
        'GET',
        `/review-requests/${first.reviewId}`,
      );
      expect(['rejected', 'superseded'], '반려 이력 유지').toContain(firstAfter.review.status);
      expect(firstAfter.review.decision_reason).toBe('겸임 검토 시나리오: 요약 보완 필요');
    });
  } finally {
    await context.close().catch(() => undefined);
  }
});
