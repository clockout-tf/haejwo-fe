import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import type {
  Dashboard,
  Report,
  Revision,
  Run,
  StartResult,
  TemplateDataV2,
  Workflow,
} from '@/shared/api/generated/types';
import { actor, isolatedActor, until } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

const base = process.env.E2E_BASE_URL;
const isolatedWriter = process.env.E2E_REPORT_EDITOR_EMAIL;
const author = process.env.E2E_REPORT_EDITOR_STATE || process.env.E2E_AUTHOR_STATE;

test.setTimeout(180_000);

function requiredEnvironment() {
  if (!base || !author) throw new Error('격리 제품 서버와 시험 작성자 세션을 지정합니다.');
  return { base, author };
}

function flowBody(revision: Revision): TemplateDataV2 {
  const { body } = revision;
  if (!body || !('body_format' in body) || body.body_format !== 'template_data_v2')
    throw new Error('업무에서 실제 flow_v2 본문을 생성해야 합니다.');
  return body;
}

function responseFor(page: Page, method: string, predicate: (pathname: string) => boolean) {
  return page.waitForResponse(
    (reply) => reply.request().method() === method && predicate(new URL(reply.url()).pathname),
  );
}

async function checkTablePositions(table: Locator, axis: '행' | '열') {
  const select = table.getByRole('combobox', { name: `편집할 ${axis}`, exact: true });
  const addBefore = table.getByRole('button', { name: `선택 ${axis} 앞에 추가`, exact: true });
  const addAfter = table.getByRole('button', { name: `선택 ${axis} 뒤에 추가`, exact: true });
  const remove = table.getByRole('button', { name: `선택 ${axis} 삭제`, exact: true });
  const values = () =>
    select
      .locator('option')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('value') ?? '').filter(Boolean),
      );
  const addDimension = async (button: Locator) => {
    await button.click();
    const confirm = table.getByRole('button', { name: '계속 추가', exact: true });
    if (await confirm.count()) await confirm.click();
  };

  for (let existing = (await values()).length; existing < 3; existing += 1) {
    if (existing) await select.selectOption({ index: existing - 1 });
    await addDimension(addAfter);
  }
  for (const position of ['first', 'middle', 'last'] as const) {
    const order = await values();
    const selectedIndex = position === 'first' ? 0 : position === 'middle' ? 1 : order.length - 1;
    await select.selectOption(order[selectedIndex]);
    await addDimension(position === 'last' ? addAfter : addBefore);
    const added = await values();
    const insertedAt = position === 'last' ? selectedIndex + 1 : selectedIndex;
    expect(added).toHaveLength(order.length + 1);
    expect(added.filter((_, index) => index !== insertedAt)).toEqual(order);
    await select.selectOption(added[insertedAt]);
    await remove.click();
    expect(await values()).toEqual(order);
  }
}

test('AT-04/06/P08 사용자 생성 본문을 편집하고 실제 사실값·버전 비교·복원을 확인한다', async ({
  browser,
}, testInfo) => {
  const env = requiredEnvironment();
  const templateId = process.env.E2E_REPORT_FLOW_TEMPLATE_ID;
  const inputPath = process.env.E2E_REPORT_FLOW_INPUT;
  if (!templateId || !inputPath) {
    throw new Error(
      '계산·작성 표를 같이 가진 활성 양식 ID와 실제 입력 파일을 E2E_REPORT_FLOW_TEMPLATE_ID/E2E_REPORT_FLOW_INPUT으로 지정합니다.',
    );
  }
  const baseURL = await verifyIsolatedServer(env.base, process.env.HAEJWO_E2E_RUN_ID);
  const authorActor = isolatedWriter
    ? await isolatedActor(env.author, isolatedWriter)
    : await actor(env.author, 'author');
  const context = await browser.newContext({
    baseURL,
    storageState: env.author,
    viewport: { width: 1366, height: 900 },
    timezoneId: process.env.E2E_REPORT_FLOW_TIMEZONE || 'Asia/Seoul',
  });
  let workflowId: string | undefined;
  try {
    const initial = await authorActor.call<Dashboard>('GET', '/dashboard');
    expect(initial.active_run, '시험 작성자 활성 슬롯이 비어 있어야 합니다.').toBeNull();
    expect(
      initial.templates.some(
        (item) => item.id === templateId && item.definition_format === 'flow_v2',
      ),
    ).toBe(true);
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('combobox', { name: '보고 양식', exact: true }).selectOption(templateId);
    await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '입력 방식 선택' });
    const month = process.env.E2E_REPORT_FLOW_MONTH;
    const reportDate = process.env.E2E_REPORT_FLOW_REPORT_DATE;
    const zone = process.env.E2E_REPORT_FLOW_ZONE;
    if (month) await dialog.getByLabel(/보고 기준월/).fill(month);
    if (reportDate) await dialog.getByLabel(/보고 기준일/).fill(reportDate);
    if (zone) await dialog.getByLabel(/권역 ID/).fill(zone);
    const periodStart = process.env.E2E_REPORT_FLOW_PERIOD_START;
    const periodEnd = process.env.E2E_REPORT_FLOW_PERIOD_END;
    if (periodStart && periodEnd) {
      await dialog.getByText('보고 기간 및 마감 설정', { exact: true }).click();
      await dialog.getByLabel('보고 시작', { exact: true }).fill(periodStart);
      await dialog.getByLabel('보고 종료', { exact: true }).fill(periodEnd);
    }
    await dialog.getByRole('checkbox', { name: '개인 보고서로 완료', exact: true }).check();
    const starting = responseFor(page, 'POST', (pathname) => pathname === '/api/v1/workflows');
    await dialog.getByRole('button', { name: '선택한 업무 시작' }).click();
    const started = await starting;
    expect(started.status()).toBe(201);
    const start = ((await started.json()) as { data: StartResult }).data;
    workflowId = start.workflow.id;
    const inputRole = process.env.E2E_REPORT_FLOW_INPUT_ROLE;
    if (inputRole) {
      await page
        .getByRole('combobox', { name: '계산 자료 역할', exact: true })
        .selectOption(inputRole);
    }
    await page.getByLabel(/직접 자료 입력/).setInputFiles(path.resolve(inputPath));
    await page
      .getByRole('group', { name: '자료 기밀 등급', exact: true })
      .getByText('일반', { exact: true })
      .click();
    await page.getByRole('checkbox', { name: /보고서 생성·검수용 파일 전송 동의/ }).check();
    const selectingInput = responseFor(
      page,
      'POST',
      (pathname) => pathname === `/api/v1/runs/${start.run.id}/inputs`,
    );
    await page.getByRole('button', { name: '선택 파일 전송 (1)' }).click();
    const selectedInput = await selectingInput;
    expect(selectedInput.status()).toBe(201);
    if (inputRole) {
      expect(selectedInput.request().postDataJSON()).toMatchObject({ role_id: inputRole });
    }
    await expect(page.getByText('파일 전송을 접수했습니다.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: '자료 선택 완료', exact: true }).click();

    const reportId = await until(async () => {
      const workflow = await authorActor.call<Workflow>('GET', `/workflows/${start.workflow.id}`);
      return workflow.latest_report_id || undefined;
    }, '실제 Worker가 생성한 보고서');
    const report = await authorActor.call<Report>('GET', `/reports/${reportId}`);
    const original = report.current_revision;
    if (!original) throw new Error('제품에서 첫 보고서 버전을 생성해야 합니다.');
    const originalBody = flowBody(original);
    expect(Object.keys(originalBody.data.facts).length).toBeGreaterThan(0);

    await page.goto(`/?panel=report&id=${reportId}`);
    await page.getByRole('button', { name: '보고서 수정', exact: true }).click();
    const paper = page.getByRole('article', { name: '보고서 문서', exact: true });
    const profiled = Boolean(original.document?.print_layout);
    const paragraph = profiled
      ? paper.getByRole('textbox', { name: '주간 요약', exact: true })
      : page.locator('.flow-block > textarea').first();
    await expect(paragraph).toBeVisible();
    const height = await paragraph.evaluate((element) => element.getBoundingClientRect().height);
    await paragraph.fill(
      Array.from({ length: 40 }, (_, index) => `작성 줄 ${index + 1}`).join('\n'),
    );
    await expect
      .poll(() => paragraph.evaluate((element) => element.getBoundingClientRect().height))
      .toBeGreaterThan(height);
    const sentence = '작성자가 이번 달 참고 수치를 18에서 21로 조정했습니다.';
    await paragraph.fill(sentence);
    const table = page
      .locator('.flow-block')
      .filter({ has: page.getByRole('table') })
      .last();
    await expect(table.getByRole('table')).toBeVisible();
    const dataRows = table.locator('tbody tr');
    const originalRowCount = await dataRows.count();
    const protectedRowIndex = await dataRows.evaluateAll((rows) =>
      rows.findIndex(
        (row) =>
          row.querySelector('[data-edit-role="locked"]') &&
          row.querySelector('[data-edit-role="authored"]'),
      ),
    );
    expect(
      protectedRowIndex,
      '잠금 사실과 작성 셀이 포함된 행이 있어야 합니다.',
    ).toBeGreaterThanOrEqual(0);
    const protectedRow = dataRows.nth(protectedRowIndex);
    const locked = protectedRow.locator('[data-edit-role="locked"]').first();
    const authored = protectedRow.locator('[data-edit-role="authored"]').first();
    await expect(locked.getByRole('button')).toBeVisible();
    await expect(locked.locator('textarea,input,[contenteditable=true]')).toHaveCount(0);
    await expect(authored.getByRole('textbox')).toBeVisible();
    const previousText = (await locked.textContent()) ?? '';
    await locked.getByRole('button').click();
    const notice = page.getByText('고칠 수 없는 항목입니다', { exact: true });
    await expect(notice).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(notice).toHaveCount(0);
    await expect(locked).toHaveText(previousText);

    const tableEditor = page.getByRole('dialog', { name: '표 서식 설정', exact: true });
    const tableTools = tableEditor.getByRole('complementary', {
      name: '표 행과 열 선택',
      exact: true,
    });
    const openTableEditor = async () => {
      await table.getByRole('button', { name: /표 편집$/ }).click();
      await expect(tableEditor).toBeVisible();
    };
    const applyTableEditor = async () => {
      await tableEditor.getByRole('button', { name: '적용', exact: true }).click();
      await expect(tableEditor).toBeHidden();
    };

    await openTableEditor();
    await checkTablePositions(tableTools, '행');
    await checkTablePositions(tableTools, '열');

    const rowSelect = tableTools.getByRole('combobox', { name: '편집할 행', exact: true });
    await rowSelect.selectOption({ index: 0 });
    await tableTools.getByRole('button', { name: '선택 행 뒤에 추가', exact: true }).click();
    await applyTableEditor();
    await expect(dataRows).toHaveCount(originalRowCount + 1);
    const addedRow = dataRows.nth(1);
    await expect(addedRow.locator('[data-edit-role="locked"]')).not.toHaveCount(0);
    await expect(
      addedRow.locator('[data-edit-role="locked"] textarea,input,[contenteditable=true]'),
    ).toHaveCount(0);
    await expect(
      addedRow.locator('[data-edit-role="authored"]').getByRole('textbox').first(),
    ).toBeVisible();
    await addedRow.screenshot({ path: testInfo.outputPath('added-row-roles.png') });

    await openTableEditor();
    await tableTools
      .getByRole('combobox', { name: '편집할 행', exact: true })
      .selectOption({ index: 1 });
    await tableTools.getByRole('button', { name: '선택 행 삭제', exact: true }).click();
    await applyTableEditor();
    await expect(dataRows).toHaveCount(originalRowCount);

    const factCell = table.locator('[data-edit-role="locked"]').first();
    await expect(factCell).toBeVisible();
    await expect(factCell.locator('textarea,input,[contenteditable=true]')).toHaveCount(0);
    await openTableEditor();
    await tableEditor.getByRole('tab', { name: '맞춤', exact: true }).click();
    const alignmentControls = tableEditor.getByRole('tabpanel');
    await alignmentControls
      .getByRole('combobox', { name: '가로 정렬', exact: true })
      .selectOption('center');
    await alignmentControls
      .getByRole('combobox', { name: '세로 정렬', exact: true })
      .selectOption('bottom');
    await applyTableEditor();

    await page.getByRole('button', { name: '작성 중', exact: true }).hover();
    await expect(page.getByText(/마지막 저장/)).toBeVisible({ timeout: 12_000 });
    await page.screenshot({
      path: testInfo.outputPath('edited-layout-desktop.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(factCell).toBeVisible();
    if (profiled) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        391,
      );
      const wrapper = table.getByRole('region', { name: /스크롤$/ });
      await expect(wrapper).toHaveAttribute('tabindex', '0');
      expect(
        await wrapper.evaluate((element) => element.scrollWidth > element.clientWidth),
      ).toBeTruthy();
      await openTableEditor();
      await page.emulateMedia({ media: 'print' });
      await expect(tableEditor).toBeHidden();
      await page.emulateMedia({ media: 'screen' });
      await expect(tableEditor).toBeVisible();
      await tableEditor.getByRole('button', { name: '서식 창 닫기', exact: true }).click();
      await expect(tableEditor).toBeHidden();
    }
    await page.screenshot({
      path: testInfo.outputPath('edited-layout-mobile.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1366, height: 900 });
    const committing = responseFor(page, 'POST', (pathname) =>
      /^\/api\/v1\/edits\/[^/]+\/commit$/.test(pathname),
    );
    await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();
    const committed = await committing;
    expect(committed.ok()).toBe(true);
    const edited = ((await committed.json()) as { data: Revision }).data;
    const editedBody = flowBody(edited);
    expect(Object.values(editedBody.data.authored)).toContain(sentence);
    expect(editedBody.data.facts).toEqual(originalBody.data.facts);
    expect(editedBody.data.provenance).toEqual(originalBody.data.provenance);
    expect(
      editedBody.layout_patch.styles.some(
        ({ style }) => style.text_align === 'center' && style.vertical_align === 'bottom',
      ),
    ).toBe(true);

    const timeline = page.getByRole('region', { name: '버전 이력' });
    await timeline
      .getByRole('combobox', { name: '이전 버전', exact: true })
      .selectOption(original.id);
    await timeline
      .getByRole('combobox', { name: '이후 버전', exact: true })
      .selectOption(edited.id);
    const comparison = responseFor(
      page,
      'GET',
      (pathname) => pathname === `/api/v1/reports/${reportId}/diff`,
    );
    await timeline.getByRole('button', { name: '버전 비교' }).click();
    expect((await comparison).ok()).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('edited-comparison-desktop.png') });

    const oldEntry = timeline.locator('.report-version-entry').filter({
      has: page.getByText(original.display_label || `v${original.version_no}`, { exact: true }),
    });
    page.once('dialog', (dialog) => void dialog.accept());
    const restoration = responseFor(
      page,
      'POST',
      (pathname) => pathname === `/api/v1/reports/${reportId}/restore`,
    );
    await oldEntry.getByRole('button', { name: '명시 복원' }).click();
    const restoredResponse = await restoration;
    expect(restoredResponse.ok()).toBe(true);
    const restored = ((await restoredResponse.json()) as { data: Revision }).data;
    expect(restored.id).not.toBe(original.id);
    expect(restored.id).not.toBe(edited.id);
    expect(flowBody(restored)).toEqual(originalBody);
    const unchangedEdited = await authorActor.call<Revision>(
      'GET',
      `/report-revisions/${edited.id}`,
    );
    expect(flowBody(unchangedEdited)).toEqual(editedBody);
  } finally {
    if (workflowId) {
      const workflow = await authorActor.call<Workflow>('GET', `/workflows/${workflowId}`);
      if (workflow.active_run_id)
        await authorActor.call<Run>('POST', `/runs/${workflow.active_run_id}/end`, {});
    }
    await context.close();
    await authorActor.dispose();
  }
});
