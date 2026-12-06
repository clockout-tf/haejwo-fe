import { expect, test } from '@playwright/test';
import type { EvidenceTask, ReceivedList, User } from '@/shared/api/generated/types';
import { verifyIsolatedServer } from './support/isolation';

const approval = process.env.E2E_APPROVAL_ID;
const recipient = process.env.E2E_RECIPIENT_STATE;
const assignee = process.env.E2E_ASSIGNEE_STATE;
const privateAttachmentId = process.env.E2E_PRIVATE_ATTACHMENT_ID;

async function verifyTestServer() {
  return verifyIsolatedServer(
    process.env.E2E_BASE_URL || 'http://localhost:3000',
    process.env.HAEJWO_E2E_RUN_ID,
  );
}

async function getVirtualUser(page: import('@playwright/test').Page, email: string) {
  const response = await page.request.get('/api/v1/me');
  expect(response.ok()).toBe(true);
  const user = (await response.json()).data as User;
  expect(user.email).toBe(email);
  return user;
}

async function getEvidenceTask(page: import('@playwright/test').Page, description: string) {
  const response = await page.request.get('/api/v1/evidence-tasks?limit=100');
  expect(response.ok()).toBe(true);
  const tasks = (await response.json()).data.items as EvidenceTask[];
  const task = tasks.find((item) => item.conditions.description === description);
  if (!task) throw new Error(`서버 증빙 업무 '${description}'가 없습니다.`);
  return task;
}

test.describe('승인한 업무의 전달과 증빙', () => {
  test.beforeEach(() => {
    test.skip(!approval || process.env.E2E_ALLOW_MUTATIONS !== '1', '새 격리 승인 건 필요');
  });

  test('참조자는 공개된 승인본만 확인하고 전체 보고서 접근은 차단된다', async ({ browser }) => {
    test.skip(
      !recipient || !assignee || !privateAttachmentId || !process.env.E2E_REPORT_ID,
      '참조자 승인본과 비공개 첨부 fixture 필요',
    );
    const base = await verifyTestServer();
    const context = await browser.newContext({ storageState: recipient });
    try {
      const page = await context.newPage();
      const currentUser = await getVirtualUser(page, 'recipient@example.test');

      const receivedResponse = await page.request.get(`${base}/api/v1/received-reports?limit=100`);
      expect(receivedResponse.ok()).toBe(true);
      const received = (await receivedResponse.json()).data as ReceivedList;
      const report = received.items.find((item) => item.approval_id === approval);
      expect(report, '참조자에게 승인된 전달본이 있어야 합니다.').toBeTruthy();
      expect(report?.permitted_attachments).toEqual([]);

      const privateFileResponse = await page.request.get(
        `${base}/api/v1/files/${privateAttachmentId}`,
      );
      expect([403, 404]).toContain(privateFileResponse.status());

      const fullReportResponse = await page.request.get(
        `${base}/api/v1/reports/${process.env.E2E_REPORT_ID}`,
      );
      expect([403, 404]).toContain(fullReportResponse.status());

      const assigneeContext = await browser.newContext({ storageState: assignee });
      try {
        const assigneePage = await assigneeContext.newPage();
        const assigneeUser = await getVirtualUser(assigneePage, 'assignee@example.test');
        expect(assigneeUser.id).not.toBe(currentUser.id);
        const assigneeReportsResponse = await assigneePage.request.get(
          `${base}/api/v1/received-reports?limit=100`,
        );
        expect(assigneeReportsResponse.ok()).toBe(true);
        const assigneeReports = (await assigneeReportsResponse.json()).data as ReceivedList;
        const assigneeReport = assigneeReports.items.find((item) => item.approval_id === approval);
        expect(assigneeReport?.permitted_attachments.map((file) => file.id)).toEqual([
          privateAttachmentId,
        ]);
        const permittedFile = await assigneePage.request.get(
          `${base}/api/v1/files/${privateAttachmentId}`,
        );
        expect(permittedFile.ok()).toBe(true);
        expect((await permittedFile.body()).toString()).toBe('격리 인수 시험: 주간 업무 보고서');
      } finally {
        await assigneeContext.close();
      }

      await page.goto('/');
      await page.getByRole('link', { name: '받은 보고서·증빙' }).click();
      const panel = page
        .getByRole('heading', { name: '수신 보고서', exact: true })
        .locator('..')
        .locator('..');
      await panel.getByRole('button').first().click();
      const confirm = panel.getByRole('button', { name: '확인했습니다' });
      const response = page.waitForResponse(
        (r) => r.request().method() === 'POST' && r.url().endsWith('/confirm'),
      );
      await confirm.click();
      expect((await response).ok()).toBe(true);
      await expect(confirm).toBeDisabled();
      await expect(panel.getByText('수신 확인 완료', { exact: false }).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('담당자가 결과를 제출하면 서버 판정이 증빙 목록에 반영된다', async ({ browser }) => {
    test.skip(!assignee, '증빙 담당자 테스트 세션 필요');
    const base = await verifyTestServer();
    const context = await browser.newContext({ storageState: assignee });
    try {
      const page = await context.newPage();
      await getVirtualUser(page, 'assignee@example.test');
      const taskBefore = await getEvidenceTask(page, '결과 설명으로 증빙');
      expect(taskBefore.status).toBe('waiting');
      await page.goto('/');
      await page.getByRole('link', { name: '받은 보고서·증빙' }).click();
      const panel = page
        .getByRole('heading', { name: '후속 업무 증빙' })
        .locator('..')
        .locator('..');
      await panel.getByRole('button', { name: '결과 설명으로 증빙' }).click();
      await panel.getByLabel('설명', { exact: true }).fill('승인된 업무의 결과를 전달했습니다.');
      const response = page.waitForResponse(
        (r) => r.request().method() === 'POST' && r.url().endsWith('/submissions'),
      );
      await panel.getByRole('button', { name: '증빙 제출' }).click();
      expect((await response).ok()).toBe(true);
      const taskResponse = await page.request.get(`${base}/api/v1/evidence-tasks/${taskBefore.id}`);
      expect(taskResponse.ok()).toBe(true);
      expect((await taskResponse.json()).data.status).toBe('satisfied');
      const satisfiedTaskRow = panel
        .locator('.item')
        .filter({ hasText: '결과 설명으로 증빙' })
        .first();
      await expect(satisfiedTaskRow.getByText('충족', { exact: true })).toBeVisible();
      await expect(panel.getByText('승인된 업무의 결과를 전달했습니다.')).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('담당자 제출을 별도 판정자가 확인하고 최종 상태를 확정한다', async ({ browser }) => {
    const judgeState = process.env.E2E_JUDGE_STATE;
    test.skip(!assignee || !judgeState, '담당자와 독립 판정자 세션 필요');
    const base = await verifyTestServer();
    const assigneeContext = await browser.newContext({ storageState: assignee });
    const judgeContext = await browser.newContext({ storageState: judgeState });
    try {
      const submitter = await assigneeContext.newPage();
      const assigneeUser = await getVirtualUser(submitter, 'assignee@example.test');
      const taskBefore = await getEvidenceTask(submitter, '격리 E2E 독립 증빙 판정');
      expect(taskBefore.assignee_id).toBe(assigneeUser.id);
      expect(taskBefore.status).toBe('waiting');
      await submitter.goto('/');
      await submitter.getByRole('link', { name: '받은 보고서·증빙' }).click();
      const submitPanel = submitter
        .getByRole('heading', { name: '후속 업무 증빙' })
        .locator('..')
        .locator('..');
      await submitPanel.getByRole('button', { name: '격리 E2E 독립 증빙 판정' }).click();
      await submitPanel
        .getByLabel('설명', { exact: true })
        .fill('격리 업무의 증빙 자료를 제출했습니다.');
      const submissionResponse = submitter.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          /\/evidence-tasks\/[^/]+\/submissions$/.test(response.url()),
      );
      await submitPanel.getByRole('button', { name: '증빙 제출' }).click();
      expect((await submissionResponse).ok()).toBe(true);
      const submittedTaskResponse = await submitter.request.get(
        `${base}/api/v1/evidence-tasks/${taskBefore.id}`,
      );
      expect(submittedTaskResponse.ok()).toBe(true);
      expect((await submittedTaskResponse.json()).data.status).toBe('in_review');

      const judge = await judgeContext.newPage();
      const judgeUser = await getVirtualUser(judge, 'judge@example.test');
      expect(judgeUser.id).not.toBe(assigneeUser.id);
      const taskUrl = `${base}/api/v1/evidence-tasks/${taskBefore.id}`;
      const judgeTaskResponse = await judge.request.get(taskUrl);
      expect(judgeTaskResponse.ok()).toBe(true);
      const judgeTask = (await judgeTaskResponse.json()).data;
      expect(judgeTask.judge_id).toBe(judgeUser.id);
      expect(judgeTask.assignee_id).toBe(assigneeUser.id);
      await judge.goto('/');
      await judge.getByRole('link', { name: '받은 보고서·증빙' }).click();
      const judgePanel = judge
        .getByRole('heading', { name: '후속 업무 증빙' })
        .locator('..')
        .locator('..');
      await judgePanel.getByRole('button', { name: '격리 E2E 독립 증빙 판정' }).click();
      const submission = judgePanel
        .locator('.item')
        .filter({ hasText: '격리 업무의 증빙 자료를 제출했습니다.' })
        .last();
      await expect(
        submission.getByText('격리 업무의 증빙 자료를 제출했습니다.').first(),
      ).toBeVisible();
      await submission.getByLabel(/처리 결과/).selectOption('satisfied');
      await submission.getByLabel('사유').fill('제출 내용을 확인했습니다.');
      const decisionResponse = judge.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          /\/evidence-tasks\/[^/]+\/decisions$/.test(response.url()),
      );
      judge.once('dialog', (dialog) => dialog.accept());
      await submission.getByRole('button', { name: '독립 증빙 판정' }).click();
      expect((await decisionResponse).ok()).toBe(true);
      const decidedTaskResponse = await judge.request.get(taskUrl);
      expect(decidedTaskResponse.ok()).toBe(true);
      expect((await decidedTaskResponse.json()).data.status).toBe('satisfied');
      await judge.reload();
      await judge.getByRole('link', { name: '받은 보고서·증빙' }).click();
      const refreshedPanel = judge
        .getByRole('heading', { name: '후속 업무 증빙' })
        .locator('..')
        .locator('..');
      await refreshedPanel.getByRole('button', { name: '격리 E2E 독립 증빙 판정' }).click();
      const decidedTaskRow = refreshedPanel
        .locator('.item')
        .filter({ hasText: '격리 E2E 독립 증빙 판정' })
        .first();
      await expect(decidedTaskRow.getByText('충족', { exact: true })).toBeVisible();
    } finally {
      await assigneeContext.close();
      await judgeContext.close();
    }
  });
});
