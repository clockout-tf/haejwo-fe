import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { expect, type Locator, test } from '@playwright/test';
import { calculatedRatioAnswer } from '@/features/settings/registration-ratio';
import type { Registration, TemplateVersionSummary } from '@/shared/api/generated/types';
import { blankWeeklyAnswer } from './support/blank-weekly-answer';
import { verifyIsolatedServer } from './support/isolation';

const base = process.env.E2E_BASE_URL;
const author = process.env.E2E_AUTHOR_STATE;

test.setTimeout(120_000);

async function confirmRequiredQuestions(details: Locator, candidate: Registration) {
  const required = candidate.questions.filter(
    (question) => question.required && !candidate.answers[question.id],
  );
  for (const question of required) {
    const input = details.getByRole('combobox', { name: `${question.prompt} (필수)`, exact: true });
    const answer = blankWeeklyAnswer(question, candidate.candidate);
    if (!answer) throw new Error(`시험 양식에서 사전 확정하지 않은 필수 질문: ${question.id}`);
    await test.step(`필수 항목 확인: ${question.id}`, () => input.selectOption({ label: answer }));
  }
  if (required.length) await details.getByRole('button', { name: '답변 저장' }).click();
}

test('개인 보고서 완료율의 분자·분모와 CSV를 검증한 뒤 양식을 등록한다', async ({
  browser,
}, testInfo) => {
  if (!base || !author) throw new Error('격리 서버 주소와 작성자 세션을 지정합니다.');
  const baseURL = await verifyIsolatedServer(base, process.env.HAEJWO_E2E_RUN_ID);
  const context = await browser.newContext({
    baseURL,
    storageState: author,
    viewport: { width: 1366, height: 900 },
  });
  context.setDefaultTimeout(10_000);
  try {
    const page = await context.newPage();
    const title = `격리 CSV 완료율 ${randomUUID().slice(0, 8)}`;
    await page.goto('/mypage?section=report&focus=templates');
    await page.getByRole('button', { name: '개인 양식 등록', exact: true }).click();
    await page.getByRole('button', { name: '파일 자동 분석' }).click();
    await page
      .getByLabel('PDF·DOCX 파일 한 개')
      .setInputFiles(path.resolve('tests/fixtures/blank-weekly.docx'));
    await page.getByLabel('양식 이름', { exact: true }).fill(title);
    const created = page.waitForResponse(
      (reply) =>
        reply.request().method() === 'POST' &&
        new URL(reply.url()).pathname === '/api/v1/template-registrations',
    );
    await page.getByRole('button', { name: '파일 해석 요청', exact: true }).click();
    const initial = await created;
    expect(initial.status()).toBe(201);
    const registration = ((await initial.json()) as { data: Registration }).data;
    const pathname = `/api/v1/template-registrations/${registration.id}`;
    const details = page.getByRole('region', { name: '양식 해석 결과' });
    await expect(details.getByText('항목 확인 필요', { exact: true })).toBeVisible({
      timeout: 30_000,
    });
    const candidate = ((await (await page.request.get(pathname)).json()) as { data: Registration })
      .data;
    const validate = details.getByRole('button', { name: '양식 검증', exact: true });
    const questions = candidate.questions.filter((question) => question.required);
    expect(questions.some((question) => question.options.includes(calculatedRatioAnswer))).toBe(
      true,
    );
    for (const question of questions) {
      const equivalent = blankWeeklyAnswer(question, candidate.candidate);
      if (!equivalent) throw new Error(`정의하지 않은 시험 질문 ${question.id}`);
      const answer = question.options.includes(calculatedRatioAnswer)
        ? calculatedRatioAnswer
        : equivalent;
      await details
        .getByRole('combobox', { name: `${question.prompt} (필수)`, exact: true })
        .selectOption({ label: answer });
    }
    await expect(validate).toBeDisabled();
    await expect(details.getByRole('button', { name: '답변 저장', exact: true })).toBeDisabled();
    const fields = {
      '행 식별자 열': 'task_id',
      '기록 일시 열': 'date',
      '상태 열': 'state',
      '분자에 포함할 상태': 'completed',
      '분모에 포함할 상태 (쉼표로 구분)': 'planned,completed',
      '검증 기간 시작 (UTC 오프셋 포함)': '2025-01-01T00:00:00+09:00',
      '검증 기간 종료 (UTC 오프셋 포함)': '2025-02-01T00:00:00+09:00',
      '검증 CSV의 기대 비율 (%)': '80',
      '검증용 CSV (머리글 및 예시 데이터)': `task_id,date,state\n${Array.from(
        { length: 10 },
        (_, index) =>
          `task-${index},2025-01-03T12:00:00+09:00,${index < 8 ? 'completed' : 'planned'}`,
      ).join('\n')}`,
    };
    for (const [label, value] of Object.entries(fields))
      await details.getByLabel(label, { exact: true }).fill(value);
    await details.getByRole('button', { name: '계산 규칙을 후보에 적용', exact: true }).click();
    const updating = page.waitForResponse(
      (reply) => reply.request().method() === 'PATCH' && new URL(reply.url()).pathname === pathname,
    );
    await details.getByRole('button', { name: '수정 내용 저장', exact: true }).click();
    const updated = await updating;
    expect(updated.status()).toBe(200);
    const saved = ((await updated.json()) as { data: Registration }).data;
    expect(saved.candidate?.calculation_plan.mode).toBe('declarative');
    expect(
      saved.questions.some((question) => question.options.includes(calculatedRatioAnswer)),
    ).toBe(false);
    const validation = page.waitForResponse(
      (reply) =>
        reply.request().method() === 'POST' &&
        new URL(reply.url()).pathname === `${pathname}/validate`,
    );
    await validate.click();
    expect((await validation).status()).toBe(202);
    const activate = details.getByRole('button', { name: '검증한 양식 등록', exact: true });
    await expect(activate).toBeEnabled({ timeout: 30_000 });
    await page.screenshot({
      path: testInfo.outputPath('ratio-candidate-desktop.png'),
      fullPage: true,
    });
    const activating = page.waitForResponse(
      (reply) =>
        reply.request().method() === 'POST' &&
        new URL(reply.url()).pathname === `${pathname}/activate`,
    );
    await activate.click();
    expect((await activating).status()).toBe(201);
    await expect(details.getByText('사용 가능', { exact: true })).toBeVisible();
  } finally {
    await context.close().catch(() => undefined);
  }
});

for (const [at, kind] of [
  ['DOCX', 'docx'],
  ['PDF', 'pdf'],
] as const) {
  test(`개인 ${at} 후보 확인·검증·양식 버전 등록`, async ({ browser }, testInfo) => {
    if (!base || !author) throw new Error('격리 서버 주소와 작성자 세션을 지정합니다.');
    const baseURL = await verifyIsolatedServer(base, process.env.HAEJWO_E2E_RUN_ID);
    const desktop = await browser.newContext({
      baseURL,
      storageState: author,
      viewport: { width: 1366, height: 900 },
    });
    const mobile = await browser.newContext({
      baseURL,
      storageState: author,
      viewport: { width: 390, height: 844 },
    });
    const title = `격리 ${kind.toUpperCase()} 양식 ${randomUUID().slice(0, 8)}`;
    try {
      const page = await desktop.newPage();
      page.setDefaultTimeout(10_000);
      page.setDefaultNavigationTimeout(15_000);
      await page.goto('/mypage?section=report&focus=templates');
      await page.getByRole('button', { name: '개인 양식 등록', exact: true }).click();
      await page.getByRole('button', { name: '파일 자동 분석' }).click();
      await expect(page.getByRole('heading', { name: 'PDF·DOCX로 새 양식 등록' })).toBeVisible();
      await page
        .getByLabel('PDF·DOCX 파일 한 개')
        .setInputFiles(path.resolve('tests/fixtures', `blank-weekly.${kind}`));
      await page.getByLabel('양식 이름', { exact: true }).fill(title);
      const creation = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/v1/template-registrations' &&
          response.request().method() === 'POST',
      );
      await page.getByRole('button', { name: '파일 해석 요청' }).click();
      const created = await creation;
      expect(created.status()).toBe(201);
      const initial = ((await created.json()) as { data: Registration }).data;
      const details = page.getByRole('region', { name: '양식 해석 결과' });
      await expect(details.getByText('항목 확인 필요', { exact: true })).toBeVisible({
        timeout: 30_000,
      });
      await expect(details.getByRole('heading', { name: title })).toBeVisible();
      const candidateResponse = await test.step('실제 후보 GET 응답 확인', () =>
        page.request.get(`/api/v1/template-registrations/${initial.id}`, { timeout: 10_000 }));
      expect(candidateResponse.status()).toBe(200);
      const candidate = ((await candidateResponse.json()) as { data: Registration }).data;
      expect(candidate.candidate?.definition_format).toBe('flow_v2');
      expect(candidate.candidate?.document_spec.blocks.length).toBeGreaterThan(0);
      const table = candidate.candidate?.document_spec.blocks.find(
        (block) => block.kind === 'table',
      );
      expect(table?.title).toBe('처리 현황');
      expect(table?.columns.map((column) => column.title)).toEqual(['항목', '값']);
      await expect(details.getByLabel('표 1 제목', { exact: true })).toHaveValue('처리 현황');
      await expect(details.getByLabel('열 1 제목', { exact: true })).toHaveValue('항목');
      await expect(details.getByLabel('열 2 제목', { exact: true })).toHaveValue('값');
      for (const issue of candidate.issues) {
        await expect(details.getByText(issue.message, { exact: true })).toBeVisible();
      }
      expect(candidate.issues.some((issue) => issue.blocking)).toBe(false);
      expect(candidate.candidate_digest).toMatch(/^[0-9a-f]{64}$/);

      await confirmRequiredQuestions(details, candidate);
      const validateButton = details.getByRole('button', { name: '양식 검증' });
      await expect(validateButton).toBeEnabled();
      if (kind === 'docx') {
        await details.getByLabel('표 1 제목', { exact: true }).fill('처리 현황 확인');
        await expect(validateButton).toBeDisabled();
        const updating = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === `/api/v1/template-registrations/${initial.id}` &&
            response.request().method() === 'PATCH',
        );
        await details.getByRole('button', { name: '수정 내용 저장', exact: true }).click();
        const updated = await updating;
        expect(updated.status()).toBe(200);
        const data = ((await updated.json()) as { data: Registration }).data;
        expect(
          data.candidate?.document_spec.blocks.find((block) => block.kind === 'table')?.title,
        ).toBe('처리 현황 확인');
        await expect(validateButton).toBeEnabled();
      }
      const validation = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/v1/template-registrations/${initial.id}/validate` &&
          response.request().method() === 'POST',
      );
      await validateButton.click();
      expect((await validation).status()).toBe(202);
      const activate = details.getByRole('button', { name: '검증한 양식 등록' });
      await expect(activate).toBeEnabled({ timeout: 30_000 });
      await page.screenshot({ path: testInfo.outputPath(`${kind}-candidate-desktop.png`) });

      const activation = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/v1/template-registrations/${initial.id}/activate` &&
          response.request().method() === 'POST',
      );
      await activate.click();
      const activated = await activation;
      expect(activated.status()).toBe(201);
      const version = ((await activated.json()) as { data: TemplateVersionSummary }).data;
      expect(version.title).toBe(title);
      expect(version.version).toBeGreaterThanOrEqual(1);
      expect(version.enabled).toBe(true);
      expect(version.definition_format).toBe('flow_v2');
      expect(version.definition_digest).toMatch(/^[0-9a-f]{64}$/);
      await expect(details.getByText('사용 가능', { exact: true })).toBeVisible();

      const small = await mobile.newPage();
      small.setDefaultTimeout(10_000);
      small.setDefaultNavigationTimeout(15_000);
      await small.goto('/mypage?section=report&focus=templates');
      await small.getByRole('button', { name: '개인 양식 등록', exact: true }).click();
      await small.getByRole('button', { name: '파일 자동 분석' }).click();
      await small.getByRole('button', { name: `${title} · 사용 가능`, exact: true }).click();
      await expect(
        small
          .getByRole('region', { name: '양식 해석 결과' })
          .getByText('사용 가능', { exact: true }),
      ).toBeVisible();
      await small.screenshot({ path: testInfo.outputPath(`${kind}-version-mobile.png`) });
    } finally {
      await Promise.allSettled([desktop.close(), mobile.close()]);
    }
  });
}
