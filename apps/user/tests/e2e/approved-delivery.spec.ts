import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { EvidenceTask, ReceivedList, Report, User } from '@/shared/api/generated/types';
import { assertIsolatedApiContainer, type DockerApiContainer } from './support/docker-isolation';
import { verifyIsolatedServer } from './support/isolation';

const approval = process.env.E2E_APPROVAL_ID;
const author = process.env.E2E_AUTHOR_STATE;
const recipient = process.env.E2E_RECIPIENT_STATE;
const assignee = process.env.E2E_ASSIGNEE_STATE;
const privateAttachmentId = process.env.E2E_PRIVATE_ATTACHMENT_ID;

function isolatedApiContainerId(): string {
  const runId = process.env.HAEJWO_E2E_RUN_ID;
  const project = process.env.HAEJWO_BACKEND_PROJECT;
  const backendDir = process.env.HAEJWO_BACKEND_DIR;
  if (!runId || !project || !backendDir || project !== `${runId}-api`)
    throw new Error('PDF 검증에 격리 실행 ID와 백엔드 Compose 설정이 필요합니다.');
  const composeFile = join(backendDir, 'compose.yaml');

  const containerId = execFileSync(
    'docker',
    [
      'compose',
      '--project-name',
      project,
      '--env-file',
      '/dev/null',
      '-f',
      composeFile,
      'ps',
      '-q',
      'api',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  if (!/^[a-f0-9]{12,64}$/i.test(containerId))
    throw new Error('격리 API 컨테이너를 하나로 특정하지 못했습니다.');

  const container = JSON.parse(
    execFileSync('docker', ['inspect', containerId, '--format', '{{json .}}'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  ) as DockerApiContainer;
  assertIsolatedApiContainer(container, containerId, project, runId);
  return containerId;
}

function extractPdfText(pdf: Buffer, containerId: string): string {
  const script =
    "from io import BytesIO; import sys; from pypdf import PdfReader; document = PdfReader(BytesIO(sys.stdin.buffer.read())); print('\\n'.join(page.extract_text() or '' for page in document.pages))";
  return execFileSync('docker', ['exec', '-i', containerId, 'python', '-c', script], {
    encoding: 'utf8',
    input: pdf,
  });
}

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
      // 같은 제목의 수신 보고서가 여러 개일 수 있으므로 상세의 승인 버전 식별자로 이 시험의 승인본을 고른다.
      const target = report as NonNullable<typeof report>;
      const rows = panel.locator('.item').filter({
        has: page.getByRole('button', { name: target.title, exact: true }),
      });
      const detail = panel.locator('.subtle').filter({
        has: page.getByRole('heading', { name: target.title, level: 3 }),
      });
      const revision = detail.locator('details.diagnostic-details code');
      // 목록을 불러오기 전에 세면 0개가 되므로 첫 항목이 보일 때까지 기다린다.
      await expect(rows.first()).toBeVisible();
      const rowCount = await rows.count();
      let row = -1;
      for (let index = 0; index < rowCount && row < 0; index += 1) {
        await rows.nth(index).getByRole('button', { name: target.title, exact: true }).click();
        await expect(revision).toHaveCount(1);
        if ((await revision.textContent())?.trim() === target.revision_id) row = index;
      }
      expect(row, '화면 수신 목록에 이 시험의 승인본이 있어야 합니다.').toBeGreaterThanOrEqual(0);

      const confirm = detail.getByRole('button', { name: '확인했습니다' });
      if (target.confirmed_at) {
        // 같은 스택에서 다시 실행하면 이미 확인된 상태다. 재확인 없이 확인 상태 표시만 검증한다.
        await expect(confirm).toBeDisabled();
      } else {
        await expect(confirm).toBeEnabled();
        const response = page.waitForResponse(
          (r) =>
            r.request().method() === 'POST' &&
            r.url().endsWith(`/received-reports/${target.recipient_id}/confirm`),
        );
        await confirm.click();
        expect((await response).ok()).toBe(true);
        await expect(confirm).toBeDisabled();
      }
      await expect(rows.nth(row)).toContainText('수신 확인 완료');
      await expect(detail.locator('.receipt-record')).not.toContainText('미확인');
    } finally {
      await context.close();
    }
  });

  test('참조자 PDF에는 공개 요약만 포함하고 비공개 참고는 제외한다', async ({ browser }) => {
    test.skip(
      !author || !recipient || !process.env.E2E_REPORT_ID,
      '작성자·참조자와 승인 보고서 fixture 필요',
    );
    const base = await verifyTestServer();
    const apiContainerId = isolatedApiContainerId();
    const recipientContext = await browser.newContext({ storageState: recipient });
    const authorContext = await browser.newContext({ storageState: author });
    try {
      const recipientPage = await recipientContext.newPage();
      const recipientUser = await getVirtualUser(recipientPage, 'recipient@example.test');
      const authorPage = await authorContext.newPage();
      const authorUser = await getVirtualUser(authorPage, 'author@example.test');
      expect(authorUser.id).not.toBe(recipientUser.id);

      const reportResponse = await authorPage.request.get(
        `${base}/api/v1/reports/${process.env.E2E_REPORT_ID}`,
      );
      expect(reportResponse.ok()).toBe(true);
      const revision = ((await reportResponse.json()).data as Report).current_revision;
      if (!revision?.body || !('sections' in revision.body)) {
        throw new Error('기존 승인 파일 검증에는 레거시 보고서 본문이 필요합니다.');
      }
      const summaryText = revision.body.sections.find((section) => section.id === 'summary')?.text;
      const privateText = revision.body.sections.find(
        (section) => section.id === 'private-details',
      )?.text;
      if (!summaryText || !privateText)
        throw new Error('PDF 검증 fixture에 공개 요약과 비공개 참고가 모두 필요합니다.');

      const receivedResponse = await recipientPage.request.get(
        `${base}/api/v1/received-reports?limit=100`,
      );
      expect(receivedResponse.ok()).toBe(true);
      const received = (await receivedResponse.json()).data as ReceivedList;
      const deliveredReport = received.items.find((item) => item.approval_id === approval);
      expect(deliveredReport, '참조자에게 승인된 전달본이 있어야 합니다.').toBeTruthy();
      expect(deliveredReport?.revision_id).toBe(revision?.id);

      const pdfResponse = await recipientPage.request.get(
        `${base}/api/v1/files/${deliveredReport?.pdf.id}`,
      );
      expect(pdfResponse.ok()).toBe(true);
      const pdf = await pdfResponse.body();
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      const pdfText = extractPdfText(pdf, apiContainerId).replace(/\s+/g, ' ');
      expect(pdfText).toContain(summaryText.replace(/\s+/g, ' '));
      expect(pdfText).not.toContain(privateText.replace(/\s+/g, ' '));
    } finally {
      await recipientContext.close();
      await authorContext.close();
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
      // 입력란(textarea)에 남은 같은 문구와 구분해 제출 결과 문단만 확인한다.
      await expect(
        panel.locator('p').filter({ hasText: '승인된 업무의 결과를 전달했습니다.' }),
      ).toBeVisible();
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
