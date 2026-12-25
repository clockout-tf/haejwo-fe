import { readFileSync } from 'node:fs';
import {
  expect,
  type Locator,
  type Page,
  type Request,
  type Response,
  test,
} from '@playwright/test';
import type {
  Authored,
  BoundBlock,
  BoundCell,
  Dashboard,
  EditSession,
  EditTarget,
  FactRowSet,
  Facts,
  Report,
  Revision,
  TemplateDataV2,
} from '@/shared/api/generated/types';
import { isolatedActor } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

type CaseKey = string;
type Fixture = {
  reportId: string;
  revisionId: string;
  state: string;
  email: string;
};
type FixtureFile = {
  runId: string;
  freshReports: true;
  reports: Record<string, Fixture>;
};
type AddedColumnTitleChange = {
  tableId: string;
  columnId: string;
  value: string;
};
type ReloadApiEvent = {
  event: 'request' | 'response' | 'finished' | 'failed';
  endpoint: 'dashboard' | 'report';
  elapsed_ms: number;
  request_duration_ms?: number;
  status?: number;
  content_length?: string;
  error?: string;
};
type ReloadApiDiagnostics = {
  started_at: string;
  events: ReloadApiEvent[];
  page_errors: Array<{ elapsed_ms: number; name: string }>;
  body_visible_ms?: number;
  status_text?: string[];
};
type RepeatChildTableSnapshot = {
  repeatId: string;
  parentItemId: string;
  parentItemIndex: number;
  repeatItemCount: number;
  tableId: string;
  sourceBlockId: string;
  repeatBlockId: string;
  rowIds: string[];
  columnIds: string[];
  cells: Array<
    Pick<BoundCell, 'row_id' | 'column_id' | 'text' | 'role' | 'editable' | 'edit_target'> & {
      evidence_ids: string[];
    }
  >;
};

const fieldCases: Partial<Record<CaseKey, { blockIds: string[]; values: string[] }>> = {
  'D08-01': {
    blockIds: ['memory_concentration_title', 'memory_concentration_text'],
    values: [
      '특이값 집중 7건 검토 의견',
      '검토 대상 12건과 전체 39건을 비교하고 원자료를 확인합니다.',
    ],
  },
  'D06-02': {
    blockIds: ['b_relative_position_title', 'b_relative_position_text'],
    values: [
      '상대 포지션 7건 검토',
      '유입 12건과 체류 39분의 근거를 비교하고 현장 조건을 확인합니다.',
    ],
  },
  'D10-03': {
    blockIds: ['b_followup_recommendation'],
    values: ['중요 접근 12건의 원자료를 확인하고 반복 실패 7건을 담당자와 검토합니다.'],
  },
  'D07-01': {
    blockIds: ['suggestion', 'priority_explanation'],
    values: [
      '우선 대응 7건을 확인하고 다음 근무조에 공유합니다.',
      '관측된 이상 유형 12건과 39초 지연을 확인한 뒤 담당자가 원자료를 대조하고, 다음 근무조에서 조치 결과와 검증 기준을 기록합니다.',
    ],
  },
  'D11-02': {
    blockIds: ['judgment_title', 'judgment', 'source_p02_t0018', 'closure'],
    values: [
      '판정 및 해석 7건',
      '관측 대상 12건과 기준 기간 39일을 비교하고 근거를 검토합니다.',
      '조사 및 종료 기준 12건',
      '조사 대상 7건과 기준 기간 39일을 기록하고 종료 근거를 확인합니다.',
    ],
  },
};
const configuredCases = process.env.E2E_RESTORED_CASES?.split(',').filter(Boolean);
const caseKeys: CaseKey[] = configuredCases?.length
  ? configuredCases
  : ['D08-01', 'D06-02', 'D10-03', 'D04-02', 'D09-01', 'D01-02'];

function authoredValue(authored: Authored, target: EditTarget) {
  const value = authored[target.field_id];
  if (target.kind !== 'row_cell') return value;
  return value && typeof value === 'object'
    ? value.rows[target.row_id]?.[target.cell_field_id]
    : undefined;
}

function editMarker(currentValue: unknown, marker: string, testId: string): string {
  const current = typeof currentValue === 'string' ? currentValue : '';
  const confirmed = `${marker} 재확인`;
  const unique = `${marker} ${testId}`;
  if (current === marker) return confirmed;
  if (current === confirmed) return unique;
  if (current === unique) return `${unique} 재확인`;
  return marker;
}

function setExpectedValue(authored: Authored, target: EditTarget, value: string) {
  if (target.kind !== 'row_cell') {
    authored[target.field_id] = value;
    return;
  }
  let rowSet = authored[target.field_id];
  if (rowSet === undefined || rowSet === null) {
    rowSet = { order: [], rows: {} };
    authored[target.field_id] = rowSet;
  }
  if (typeof rowSet !== 'object') throw new Error('대상 작성 행 집합이 필요합니다.');
  rowSet.rows[target.row_id] = {
    ...rowSet.rows[target.row_id],
    [target.cell_field_id]: value,
  };
  if (!rowSet.order.includes(target.row_id)) rowSet.order.push(target.row_id);
}

function editableTables(blocks: BoundBlock[]): BoundBlock[] {
  return blocks.flatMap((block) => {
    if (block.kind === 'table') return [block];
    const children =
      block.kind === 'repeat'
        ? (block.repeat_items ?? []).flatMap((item) => item.blocks)
        : block.children;
    return editableTables(children);
  });
}

function flowBody(revision: Revision): TemplateDataV2 {
  if (!revision.body || !('body_format' in revision.body))
    throw new Error('flow_v2 본문이 필요합니다.');
  return revision.body;
}

async function rejectFactMutation(
  actor: Awaited<ReturnType<typeof isolatedActor>>,
  session: EditSession,
  previous: Revision,
) {
  const draft = session.draft;
  if (!draft || !('body' in draft) || !('body_format' in draft.body))
    throw new Error('fact 변조 시험에 flow_v2 편집본이 필요합니다.');

  const forgedFacts: Facts = structuredClone(flowBody(previous).data.facts);
  const numericFact = Object.entries(forgedFacts).find(
    ([, fact]) => 'value' in fact && typeof fact.value === 'number',
  );
  if (!numericFact) throw new Error('fact 변조 시험에 수정할 원본 수치가 필요합니다.');
  const [factId, fact] = numericFact;
  if (!('value' in fact) || typeof fact.value !== 'number')
    throw new Error('fact 변조 시험의 수치 구조가 올바르지 않습니다.');
  forgedFacts[factId] = { ...fact, value: fact.value + 1 };

  const maliciousDraft = structuredClone(draft);
  Object.assign(maliciousDraft.body, {
    data: {
      facts: forgedFacts,
      provenance: structuredClone(flowBody(previous).data.provenance),
    },
  });
  await actor.call(
    'PUT',
    `/edits/${session.id}/draft`,
    {
      expected_revision_id: session.base_revision_id,
      expected_draft_version: session.draft_version,
      draft: maliciousDraft,
    },
    422,
  );

  const unchanged = await actor.call<EditSession>('GET', `/edits/${session.id}`);
  expect(unchanged.draft_version).toBe(session.draft_version);
  expect(unchanged.draft).toEqual(session.draft);
}

function allBlocks(blocks: BoundBlock[]): BoundBlock[] {
  return blocks.flatMap((block) => [
    block,
    ...allBlocks(block.children),
    ...(block.repeat_items ?? []).flatMap((item) => allBlocks(item.blocks)),
  ]);
}

function repeatChildTableSnapshots(blocks: BoundBlock[]): RepeatChildTableSnapshot[] {
  return allBlocks(blocks).flatMap((repeat) => {
    if (repeat.kind !== 'repeat') return [];
    return (repeat.repeat_items ?? []).flatMap((item, parentItemIndex) =>
      allBlocks(item.blocks)
        .filter(
          (child) =>
            child.kind === 'table' &&
            child.repeat_block_id === repeat.id &&
            typeof child.source_block_id === 'string',
        )
        .map((table) => {
          if (table.kind !== 'table' || !table.source_block_id || !table.repeat_block_id)
            throw new Error('반복 하위 표의 원본 ID가 필요합니다.');
          return {
            repeatId: repeat.id,
            parentItemId: item.id,
            parentItemIndex,
            repeatItemCount: repeat.repeat_items?.length ?? 0,
            tableId: table.id,
            sourceBlockId: table.source_block_id,
            repeatBlockId: table.repeat_block_id,
            rowIds: [...table.row_ids],
            columnIds: table.columns.map((column) => column.id),
            cells: table.cells.map((cell) => ({
              row_id: cell.row_id,
              column_id: cell.column_id,
              text: cell.text,
              role: cell.role,
              editable: cell.editable,
              edit_target: cell.edit_target,
              evidence_ids: [...cell.evidence_ids],
            })),
          };
        }),
    );
  });
}

function expectParentScopedChildTables(tables: RepeatChildTableSnapshot[], facts: Facts) {
  expect(tables.length).toBeGreaterThan(0);
  expect(new Set(tables.map((table) => table.tableId)).size).toBe(tables.length);

  for (const table of tables) {
    expect(table.repeatBlockId).toBe(table.repeatId);
    expect(new Set(table.rowIds).size).toBe(table.rowIds.length);
    expect(table.cells.length).toBeGreaterThan(0);
    expect(
      table.cells.every(
        (cell) => cell.role === 'fact' && !cell.editable && cell.edit_target === null,
      ),
    ).toBe(true);
    expect(table.cells.every((cell) => table.rowIds.includes(cell.row_id))).toBe(true);

    const source = facts[table.sourceBlockId];
    if (!source || !('order' in source))
      throw new Error(`${table.sourceBlockId}: 반복 하위 표의 원본 행 집합이 필요합니다.`);
    const rowSet = source as FactRowSet;
    const expectedRowIds = rowSet.order.filter(
      (rowId) => rowSet.rows[rowId]?.parent_row_id?.value === table.parentItemId,
    );
    expect(table.rowIds).toEqual(expectedRowIds);
  }
}

async function expectRepeatChildTablesInView(
  page: Page,
  tables: RepeatChildTableSnapshot[],
  editing: boolean,
  verifyLockedValues = false,
) {
  for (const table of tables) {
    const repeat = page.locator(`[data-block-id="${table.repeatId}"]`);
    const parentItems = repeat.locator('.flow-repeat-item');
    await expect(parentItems).toHaveCount(table.repeatItemCount);
    const parent = parentItems.nth(table.parentItemIndex);
    const tableBlock = parent.locator(`[data-block-id="${table.tableId}"]`);
    await expect(tableBlock).toHaveCount(1);
    await expect(tableBlock.getByRole('table')).toHaveCount(1);
    await expect(tableBlock.locator('tbody > tr')).toHaveCount(table.rowIds.length);
    for (const siblingIndex of Array.from({ length: table.repeatItemCount }, (_, index) => index)) {
      if (siblingIndex === table.parentItemIndex) continue;
      await expect(
        parentItems.nth(siblingIndex).locator(`[data-block-id="${table.tableId}"]`),
      ).toHaveCount(0);
    }
    if (editing) {
      await expect(
        tableBlock.locator(
          '[data-edit-role="authored"] input, [data-edit-role="authored"] textarea',
        ),
      ).toHaveCount(0);
      await expect(tableBlock.locator('[data-edit-role="locked"]')).toHaveCount(table.cells.length);
    }
    if (verifyLockedValues) {
      const displayedCells = table.cells.filter((cell) => cell.text.length > 0);
      await expect(tableBlock.locator('.flow-locked-button')).toHaveCount(displayedCells.length);
      for (const cell of displayedCells)
        await expect(tableBlock.getByText(cell.text, { exact: true }).first()).toBeVisible();
    }
  }
}

function loadFixture(key: CaseKey): Fixture {
  const path = process.env.E2E_RESTORED_EDIT_FIXTURES;
  if (!path) throw new Error('E2E_RESTORED_EDIT_FIXTURES 파일이 필요합니다.');
  const data = JSON.parse(readFileSync(path, 'utf8')) as FixtureFile;
  if (data.freshReports !== true || data.runId !== process.env.HAEJWO_E2E_RUN_ID)
    throw new Error('현재 격리 실행의 신규 보고서 fixture가 필요합니다.');
  const fixture = data.reports[key];
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  if (
    !fixture ||
    !uuid.test(fixture.reportId) ||
    !uuid.test(fixture.revisionId) ||
    !fixture.state ||
    !fixture.email?.endsWith('@example.test')
  )
    throw new Error(`${key} 신규 보고서·기준 리비전·가상 작성자 fixture가 필요합니다.`);
  return fixture;
}

function observeReloadApi(page: Page, reportId: string) {
  const startedAt = Date.now();
  const requests = new Map<Request, { endpoint: 'dashboard' | 'report'; startedAt: number }>();
  const diagnostics: ReloadApiDiagnostics = {
    started_at: new Date(startedAt).toISOString(),
    events: [],
    page_errors: [],
  };
  const endpointFor = (request: Request): 'dashboard' | 'report' | null => {
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/v1/dashboard') return 'dashboard';
    if (pathname === `/api/v1/reports/${reportId}`) return 'report';
    return null;
  };
  const onRequest = (request: Request) => {
    if (request.method() !== 'GET') return;
    const endpoint = endpointFor(request);
    if (!endpoint) return;
    const requestStartedAt = Date.now();
    requests.set(request, { endpoint, startedAt: requestStartedAt });
    diagnostics.events.push({
      event: 'request',
      endpoint,
      elapsed_ms: requestStartedAt - startedAt,
    });
  };
  const onResponse = (response: Response) => {
    const request = requests.get(response.request());
    if (!request) return;
    const responseAt = Date.now();
    const contentLength = response.headers()['content-length'];
    diagnostics.events.push({
      event: 'response',
      endpoint: request.endpoint,
      elapsed_ms: responseAt - startedAt,
      request_duration_ms: responseAt - request.startedAt,
      status: response.status(),
      ...(contentLength ? { content_length: contentLength } : {}),
    });
  };
  const onRequestFinished = (request: Request) => {
    const tracked = requests.get(request);
    if (!tracked) return;
    const finishedAt = Date.now();
    diagnostics.events.push({
      event: 'finished',
      endpoint: tracked.endpoint,
      elapsed_ms: finishedAt - startedAt,
      request_duration_ms: finishedAt - tracked.startedAt,
    });
  };
  const onRequestFailed = (request: Request) => {
    const tracked = requests.get(request);
    if (!tracked) return;
    const failedAt = Date.now();
    const error = request.failure()?.errorText;
    diagnostics.events.push({
      event: 'failed',
      endpoint: tracked.endpoint,
      elapsed_ms: failedAt - startedAt,
      request_duration_ms: failedAt - tracked.startedAt,
      ...(error ? { error } : {}),
    });
  };
  const onPageError = (error: Error) => {
    diagnostics.page_errors.push({
      elapsed_ms: Date.now() - startedAt,
      name: error.name,
    });
  };
  page.on('request', onRequest);
  page.on('response', onResponse);
  page.on('requestfinished', onRequestFinished);
  page.on('requestfailed', onRequestFailed);
  page.on('pageerror', onPageError);
  return {
    diagnostics,
    stop: () => {
      page.off('request', onRequest);
      page.off('response', onResponse);
      page.off('requestfinished', onRequestFinished);
      page.off('requestfailed', onRequestFailed);
      page.off('pageerror', onPageError);
    },
  };
}

test.describe('복원 작성 필드 정식 저장과 재조회', () => {
  test.skip(
    process.env.E2E_RESTORED_EDITS !== '1',
    '격리 신규 보고서에서만 명시적으로 실행합니다.',
  );
  test.describe.configure({ timeout: 90_000 });

  for (const key of caseKeys) {
    test(`${key} 작성 항목을 편집하고 사실과 근거를 보존한다`, async ({ browser }, testInfo) => {
      if (key === 'D11-01' || key === 'D11-02') test.setTimeout(150_000);
      if (key === 'D11-02' && process.env.E2E_RESTORED_EDIT_MODE === 'persisted-reload')
        test.setTimeout(210_000);

      const stageTimings: Array<{ stage: string; elapsed_ms: number }> = [];
      let currentStage = 'fixture, isolation, and context setup';
      let stageStartedAt = Date.now();
      const enterStage = (stage: string) => {
        stageTimings.push({ stage: currentStage, elapsed_ms: Date.now() - stageStartedAt });
        currentStage = stage;
        stageStartedAt = Date.now();
      };
      const fixture = loadFixture(key);
      const base = process.env.E2E_BASE_URL;
      if (!base || new URL(base).port === '3116')
        throw new Error('3116이 아닌 격리 시험 서버가 필요합니다.');
      const baseURL = await verifyIsolatedServer(base, process.env.HAEJWO_E2E_RUN_ID);
      const actor = await isolatedActor(fixture.state, fixture.email);
      const context = await browser.newContext({
        baseURL,
        storageState: fixture.state,
        viewport: { width: 1366, height: 900 },
      });
      let editId: string | undefined;
      let committed = false;
      let releaseDraftSave = () => {};
      let releasePendingCommit = () => {};
      let draftSaveStarted: Promise<void> | undefined;
      let pendingCommitStarted: Promise<void> | undefined;
      let reloadDiagnostics: ReloadApiDiagnostics | undefined;
      let initialLoadDiagnostics: ReloadApiDiagnostics | undefined;
      let stopReloadDiagnostics: (() => void) | undefined;
      let stopInitialLoadDiagnostics: (() => void) | undefined;
      try {
        if (process.env.E2E_RESTORED_EDIT_MODE === 'persisted-reload') {
          if (key !== 'D11-02') throw new Error('읽기 전용 재조회 모드는 D11-02만 지원합니다.');
          enterStage('verify committed report snapshot');
          const report = await actor.call<Report>('GET', `/reports/${fixture.reportId}`);
          const current = report.current_revision;
          const expectedCurrentRevisionId = process.env.E2E_RESTORED_EXPECTED_CURRENT_REVISION_ID;
          if (!expectedCurrentRevisionId)
            throw new Error('BE 저장 응답과 대조할 현재 정식 리비전 식별자가 필요합니다.');
          expect(report.id).toBe(fixture.reportId);
          expect(current?.id).toBe(expectedCurrentRevisionId);
          expect(current?.parent_revision_id).toBe(fixture.revisionId);
          if (!current?.document)
            throw new Error('커밋된 D11-02 리비전에 반복 하위 표가 필요합니다.');
          const parent = await actor.call<Revision>(
            'GET',
            `/report-revisions/${fixture.revisionId}`,
          );
          expect(parent.id).toBe(fixture.revisionId);
          if (!parent.document) throw new Error('기준 리비전에 반복 하위 표가 필요합니다.');
          expect(flowBody(current).data.facts).toEqual(flowBody(parent).data.facts);
          expect(flowBody(current).data.provenance).toEqual(flowBody(parent).data.provenance);
          const repeatChildTables = repeatChildTableSnapshots(current.document.blocks);
          expect(repeatChildTables).toEqual(repeatChildTableSnapshots(parent.document.blocks));
          expectParentScopedChildTables(repeatChildTables, flowBody(current).data.facts);
          const authoredFields = fieldCases[key];
          if (!authoredFields) throw new Error('D11-02 작성 필드 기준이 필요합니다.');
          const authoredValues = authoredFields.blockIds.map((blockId) => {
            const block = allBlocks(current.document?.blocks ?? []).find(
              (candidate) => candidate.id === blockId,
            );
            if (
              block?.kind !== 'field' ||
              block.content_role !== 'authored' ||
              !block.editable ||
              !block.edit_target
            )
              throw new Error(`${key} ${blockId}: 커밋된 작성 필드를 찾을 수 없습니다.`);
            const value = authoredValue(flowBody(current).data.authored, block.edit_target);
            if (typeof value !== 'string' || value !== block.text)
              throw new Error(`${key} ${blockId}: 커밋된 작성값과 문서 표시값이 다릅니다.`);
            return value;
          });
          const page = await context.newPage();
          const reportUrl = `/?panel=report&id=${fixture.reportId}&stage=draft`;
          const initialObserver = observeReloadApi(page, fixture.reportId);
          initialLoadDiagnostics = initialObserver.diagnostics;
          stopInitialLoadDiagnostics = initialObserver.stop;
          enterStage('load persisted report in browser');
          await page.goto(reportUrl);
          try {
            await expect(page.getByRole('region', { name: '보고서 본문' })).toBeVisible({
              timeout: 60_000,
            });
            initialLoadDiagnostics.body_visible_ms =
              Date.now() - Date.parse(initialLoadDiagnostics.started_at);
          } catch (error) {
            initialLoadDiagnostics.status_text = await page
              .getByRole('status')
              .allTextContents()
              .catch(() => []);
            throw error;
          }
          for (const value of authoredValues)
            await expect(page.getByText(value, { exact: true })).toBeVisible();
          await expectRepeatChildTablesInView(page, repeatChildTables, false, true);
          stopInitialLoadDiagnostics();
          stopInitialLoadDiagnostics = undefined;

          const reloadObserver = observeReloadApi(page, fixture.reportId);
          reloadDiagnostics = reloadObserver.diagnostics;
          stopReloadDiagnostics = reloadObserver.stop;
          enterStage('reload and verify persisted report');
          await page.reload();
          try {
            await expect(page.getByRole('region', { name: '보고서 본문' })).toBeVisible({
              timeout: 60_000,
            });
            reloadDiagnostics.body_visible_ms =
              Date.now() - Date.parse(reloadDiagnostics.started_at);
          } catch (error) {
            reloadDiagnostics.status_text = await page
              .getByRole('status')
              .allTextContents()
              .catch(() => []);
            throw error;
          }
          for (const value of authoredValues)
            await expect(page.getByText(value, { exact: true })).toBeVisible();
          await expectRepeatChildTablesInView(page, repeatChildTables, false, true);
          await page.screenshot({
            path: testInfo.outputPath('D11-02-persisted-reload.png'),
            fullPage: true,
          });
          return;
        }
        enterStage('load report revision and template');
        const previous = (await actor.call<Report>('GET', `/reports/${fixture.reportId}`))
          .current_revision;
        if (!previous?.document || previous.id !== fixture.revisionId)
          throw new Error('신규 보고서의 기준 리비전이 일치하지 않습니다.');
        const template = (await actor.call<Dashboard>('GET', '/dashboard')).templates.find(
          (item) => item.id === previous.template_id,
        );
        expect(template?.template_key).toBe(key);
        const page = await context.newPage();
        enterStage('open report and create edit session');
        await page.goto(`/?panel=report&id=${fixture.reportId}&stage=draft`);
        const opening = page.waitForResponse(
          (response) =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === `/api/v1/reports/${fixture.reportId}/edits`,
        );
        await page.getByRole('button', { name: '보고서 수정', exact: true }).click();
        const opened = await opening;
        expect(opened.status()).toBe(201);
        const session = ((await opened.json()) as { data: EditSession }).data;
        editId = session.id;
        if (key === 'D08-01') {
          let signalDraftSaveStarted = () => {};
          draftSaveStarted = new Promise((resolve) => {
            signalDraftSaveStarted = resolve;
          });
          let releaseDraftGate = () => {};
          const draftGate = new Promise<void>((resolve) => {
            releaseDraftGate = resolve;
          });
          releaseDraftSave = releaseDraftGate;

          let signalPendingCommit = () => {};
          pendingCommitStarted = new Promise((resolve) => {
            signalPendingCommit = resolve;
          });
          let releaseCommitGate = () => {};
          const commitGate = new Promise<void>((resolve) => {
            releaseCommitGate = resolve;
          });
          releasePendingCommit = releaseCommitGate;

          await page.route(`**/api/v1/edits/${editId}/draft`, async (route) => {
            signalDraftSaveStarted();
            await draftGate;
            await route.continue();
          });
          await page.route(`**/api/v1/edits/${editId}/commit`, async (route) => {
            signalPendingCommit();
            await commitGate;
            await route.continue();
          });
        }
        if (!session.document) throw new Error('편집 문서가 필요합니다.');
        const changes: Array<{
          target: EditTarget;
          value: string;
          control: Locator;
        }> = [];
        const repeatChildTablesBefore =
          key === 'D11-02' ? repeatChildTableSnapshots(session.document.blocks) : [];
        if (key === 'D11-02') {
          if (!previous.document)
            throw new Error('D11-02의 기준 리비전에 반복 하위 표가 필요합니다.');
          expect(repeatChildTablesBefore).toEqual(
            repeatChildTableSnapshots(previous.document.blocks),
          );
          expectParentScopedChildTables(repeatChildTablesBefore, flowBody(previous).data.facts);
          enterStage('check repeat child tables and locked cells');
          await expectRepeatChildTablesInView(page, repeatChildTablesBefore, true);
        }
        let factPrefixToPreserve: string | undefined;
        const addedColumnTitleChanges: AddedColumnTitleChange[] = [];
        let addedColumnTitleControl:
          | {
              table: Locator;
              tableId: string;
              columnId: string;
              previousTitle: string;
              value: string;
            }
          | undefined;
        const fieldCase = fieldCases[key];
        enterStage('select and edit authored fields');
        if (fieldCase) {
          const blocks = allBlocks(session.document.blocks);
          for (const [index, id] of fieldCase.blockIds.entries()) {
            const item = blocks.find((block) => block.id === id);
            if (
              item?.kind !== 'field' ||
              item.content_role !== 'authored' ||
              !item.editable ||
              item.edit_target?.kind !== 'field'
            )
              throw new Error(`${key} ${id}: 편집 가능한 작성 필드가 아닙니다.`);
            const controls = page.locator('section[data-edit-role="authored"] textarea');
            await expect(controls.first()).toBeVisible();
            const matches = await controls.evaluateAll(
              (fields, value) =>
                fields.flatMap((field, i) =>
                  field instanceof HTMLTextAreaElement && field.value === value ? [i] : [],
                ),
              item.text,
            );
            expect(matches, `${key} ${id} 작성값과 일치하는 입력란`).toHaveLength(1);
            changes.push({
              target: item.edit_target,
              value: editMarker(
                authoredValue(flowBody(previous).data.authored, item.edit_target),
                fieldCase.values[index],
                testInfo.testId,
              ),
              control: controls.nth(matches[0]),
            });
          }
        } else {
          const tables = editableTables(session.document.blocks);
          const storyboards = allBlocks(session.document.blocks).find(
            (item) => item.id === 'storyboards' && item.kind === 'repeat',
          );
          const draftBody = session.draft?.body;
          if (!draftBody || !('body_format' in draftBody))
            throw new Error('작성 임시본이 필요합니다.');
          const editableValues = (table: BoundBlock) =>
            table.cells.filter((cell) => {
              if (cell.role !== 'authored' || !cell.editable || !cell.edit_target) return false;
              const value = authoredValue(draftBody.authored, cell.edit_target);
              return value === null || value === undefined || typeof value === 'string';
            });
          const candidates =
            key === 'D05-04'
              ? tables.filter((table) => table.id === 'risk_criteria')
              : key === 'D01-02'
                ? (storyboards?.repeat_items ?? []).flatMap((item) =>
                    editableTables(item.blocks)
                      .filter(
                        (table) => table.repeat_block_id === 'storyboards' && table.source_block_id,
                      )
                      .slice(0, 1),
                  )
                : key === 'D04-02'
                  ? tables.filter((table) => table.id === 'b_documents')
                  : key === 'D09-01'
                    ? tables.filter(
                        (table) => table.id === 'programming_rows' || table.id === 'next_plan',
                      )
                    : tables.filter((table) => editableValues(table).length > 0).slice(0, 1);
          if (!candidates.length && !['D01-02', 'D04-02', 'D05-04', 'D09-01'].includes(key)) {
            const controls = page.locator(
              '[data-edit-role="authored"] textarea, [data-edit-role="authored"] input',
            );
            const fields = allBlocks(session.document.blocks).filter(
              (item) =>
                item.kind === 'field' &&
                item.content_role === 'authored' &&
                item.editable &&
                item.edit_target?.kind === 'field',
            );
            for (const [index, item] of fields.entries()) {
              if (item.edit_target?.kind !== 'field') continue;
              const matches = await controls.evaluateAll(
                (inputs, value) =>
                  inputs.flatMap((input, controlIndex) =>
                    input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement
                      ? input.value === value
                        ? [controlIndex]
                        : []
                      : [],
                  ),
                item.text,
              );
              if (matches.length !== 1) continue;
              changes.push({
                target: item.edit_target,
                value: editMarker(
                  authoredValue(flowBody(previous).data.authored, item.edit_target),
                  `검증${index + 1}`,
                  testInfo.testId,
                ),
                control: controls.nth(matches[0]),
              });
              break;
            }
            if (!changes.length)
              throw new Error(`${key}: 편집할 수 있는 작성 필드 또는 표 셀이 없습니다.`);
          } else {
            if (candidates.length < (key === 'D01-02' ? 2 : 1))
              throw new Error(`${key}: 시험에 필요한 작성 표가 부족합니다.`);
            const titleTable = candidates.find((table) => {
              const patch = draftBody.layout_patch.tables.find(
                (item) => item.table_id === table.id,
              );
              return patch?.added_columns.length;
            });
            if (titleTable) {
              const patch = draftBody.layout_patch.tables.find(
                (item) => item.table_id === titleTable.id,
              );
              const addedColumn = patch?.added_columns[0];
              if (addedColumn) {
                const titleIndex = tables
                  .slice(0, tables.indexOf(titleTable))
                  .filter(
                    (item) => (item.title || '보고서 표') === (titleTable.title || '보고서 표'),
                  ).length;
                addedColumnTitleControl = {
                  table: page
                    .getByRole('button', {
                      name: `${titleTable.title || '보고서 표'} 표 편집`,
                      exact: true,
                    })
                    .nth(titleIndex),
                  tableId: titleTable.id,
                  columnId: addedColumn.id,
                  previousTitle: addedColumn.title,
                  value: editMarker(addedColumn.title, '편집확인 열 제목', testInfo.testId),
                };
              }
            }
            const selectedTargets = new Set<string>();
            for (const [tableIndex, table] of candidates.entries()) {
              if (key === 'D01-02' && tableIndex >= 2) break;
              const editable = table.cells.filter((cell) => {
                if (cell.role !== 'authored' || !cell.editable || !cell.edit_target) return false;
                const value = authoredValue(draftBody.authored, cell.edit_target);
                const identity = JSON.stringify(cell.edit_target);
                if (selectedTargets.has(identity) || (value != null && typeof value !== 'string'))
                  return false;
                selectedTargets.add(identity);
                return true;
              });
              if (!editable.length) throw new Error(`${key} ${table.id}: 작성 셀이 없습니다.`);
              const indices = [
                ...new Set([
                  0,
                  Math.floor(editable.length / 2),
                  editable.length - 1,
                  ...(key === 'D05-04'
                    ? [
                        editable.findIndex(
                          (cell) =>
                            cell.role === 'authored' &&
                            cell.editable &&
                            Boolean(cell.fact_prefix?.text),
                        ),
                      ].filter((index) => index >= 0)
                    : []),
                ]),
              ];
              const tableName = table.title || '보고서 표';
              const sameTitleIndex = tables
                .slice(0, tables.indexOf(table))
                .filter((item) => (item.title || '보고서 표') === tableName).length;
              const tableLocator = page
                .getByRole('table', { name: tableName, exact: true })
                .nth(sameTitleIndex);
              if (key === 'D05-04' && table.id === 'risk_criteria') {
                const sourceCell = editable.find(
                  (cell) =>
                    cell.role === 'authored' && cell.editable && Boolean(cell.fact_prefix?.text),
                );
                if (!sourceCell?.fact_prefix?.text)
                  throw new Error('D05-04 잠금 기준 접두부가 필요합니다.');
                factPrefixToPreserve = sourceCell.fact_prefix.text;
                const prefixRow = table.row_ids.indexOf(sourceCell.row_id);
                const prefixColumn = table.columns.find(
                  (column) => column.id === sourceCell.column_id,
                );
                if (prefixRow < 0 || !prefixColumn)
                  throw new Error('D05-04 잠금 접두부 셀 위치가 필요합니다.');
                const prefixedCell = tableLocator
                  .locator('[data-has-fact-prefix="true"][data-edit-role="authored"]')
                  .first();
                await expect(prefixedCell).toBeVisible();
                await expect(
                  prefixedCell.getByRole('textbox', {
                    name: `${prefixRow + 1}행 ${prefixColumn.title}`,
                    exact: true,
                  }),
                ).toBeVisible();
                const lockedPrefix = prefixedCell.locator('.flow-locked-button');
                expect(await lockedPrefix.textContent()).toBe(factPrefixToPreserve);
                await expect(lockedPrefix.locator('textarea')).toHaveCount(0);
                await lockedPrefix.click();
                await expect(prefixedCell.getByRole('status')).toHaveText(
                  '고칠 수 없는 항목입니다',
                );
                await rejectFactMutation(actor, session, previous);
              }
              for (const [index, cellIndex] of indices.entries()) {
                const cell = editable[cellIndex];
                const row = table.row_ids.indexOf(cell.row_id);
                const column = table.columns.find((item) => item.id === cell.column_id);
                if (row < 0 || !column || !cell.edit_target)
                  throw new Error(`${key}: 셀 바인딩을 확인할 수 없습니다.`);
                changes.push({
                  target: cell.edit_target,
                  value: editMarker(
                    authoredValue(draftBody.authored, cell.edit_target),
                    `편집확인${index + 1}`,
                    testInfo.testId,
                  ),
                  control: tableLocator.getByRole('textbox', {
                    name: `${row + 1}행 ${column.title}`,
                    exact: true,
                  }),
                });
              }
            }
          }
        }
        for (const change of changes) {
          await expect(change.control).toHaveCount(1);
          await change.control.fill(change.value);
        }
        if (addedColumnTitleControl) {
          await addedColumnTitleControl.table.click();
          const tableEditor = page.getByRole('dialog', {
            name: '표 서식 설정',
            exact: true,
          });
          await expect(tableEditor).toBeVisible({ timeout: 30_000 });
          const columnSelector = tableEditor.getByRole('combobox', {
            name: '편집할 열',
            exact: true,
          });
          await expect(columnSelector).toBeVisible({ timeout: 30_000 });
          await columnSelector.selectOption(addedColumnTitleControl.columnId);
          const titleInput = tableEditor.getByRole('textbox', {
            name: '추가 열 제목',
            exact: true,
          });
          await expect(titleInput).toHaveValue(addedColumnTitleControl.previousTitle);
          await titleInput.fill(addedColumnTitleControl.value);
          await page.getByRole('button', { name: '적용', exact: true }).click();
          addedColumnTitleChanges.push({
            tableId: addedColumnTitleControl.tableId,
            columnId: addedColumnTitleControl.columnId,
            value: addedColumnTitleControl.value,
          });
        }
        enterStage('save and verify draft');
        const draftContainsChanges = async () => {
          const saved = await actor.call<EditSession>('GET', `/edits/${editId}`);
          const body = saved.draft?.body;
          if (!body || !('body_format' in body)) return false;
          const authoredSaved = changes.every(
            (change) => authoredValue(body.authored, change.target) === change.value,
          );
          const titlesSaved = addedColumnTitleChanges.every((change) =>
            body.layout_patch.tables
              .find((table) => table.table_id === change.tableId)
              ?.added_columns.some(
                (column) => column.id === change.columnId && column.title === change.value,
              ),
          );
          return authoredSaved && titlesSaved;
        };
        let saving: Promise<Response> | undefined;
        if (key === 'D08-01') {
          if (!draftSaveStarted || !pendingCommitStarted)
            throw new Error('저장 경쟁 조건의 동기화 신호가 필요합니다.');
          await draftSaveStarted;
          saving = page.waitForResponse(
            (response) =>
              response.request().method() === 'POST' &&
              new URL(response.url()).pathname === `/api/v1/edits/${editId}/commit`,
          );
          await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();
          const commitStartedBeforeSave = await Promise.race([
            pendingCommitStarted.then(() => true),
            new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 300)),
          ]);
          expect(commitStartedBeforeSave).toBe(false);
          releaseDraftSave();
          await expect.poll(draftContainsChanges, { timeout: 30_000 }).toBe(true);
          await pendingCommitStarted;
          releasePendingCommit();
        } else {
          await page.getByRole('button', { name: '작성 중', exact: true }).hover();
          await expect(page.getByText(/마지막 저장/)).toBeVisible({ timeout: 30_000 });
          await expect.poll(draftContainsChanges, { timeout: 30_000 }).toBe(true);
        }
        expect(
          await page
            .locator('[data-edit-role="locked"] textarea, [data-edit-role="locked"] input')
            .count(),
        ).toBe(0);
        expect(await page.locator('.flow-locked-button').count()).toBeGreaterThan(0);
        enterStage('commit and requery revision');
        if (key !== 'D08-01') {
          saving = page.waitForResponse(
            (response) =>
              response.request().method() === 'POST' &&
              new URL(response.url()).pathname === `/api/v1/edits/${editId}/commit`,
          );
          await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();
        }
        if (!saving) throw new Error('정식 저장 응답을 기다리지 못했습니다.');
        const response = await saving;
        expect(response.status()).toBe(201);
        const revision = ((await response.json()) as { data: Revision }).data;
        committed = true;
        expect(revision.parent_revision_id).toBe(previous.id);
        const reopened = (await actor.call<Report>('GET', `/reports/${fixture.reportId}`))
          .current_revision;
        expect(reopened?.id).toBe(revision.id);
        if (!reopened) throw new Error('정식 리비전을 재조회하지 못했습니다.');
        expect(flowBody(reopened).data.facts).toEqual(flowBody(previous).data.facts);
        expect(flowBody(reopened).data.provenance).toEqual(flowBody(previous).data.provenance);
        if (key === 'D11-02') {
          if (!reopened.document)
            throw new Error('D11-02의 저장 후 리비전에 반복 하위 표가 필요합니다.');
          const repeatChildTablesAfter = repeatChildTableSnapshots(reopened.document.blocks);
          expect(repeatChildTablesAfter).toEqual(repeatChildTablesBefore);
          expectParentScopedChildTables(repeatChildTablesAfter, flowBody(reopened).data.facts);
        }
        const expectedAuthored = structuredClone(flowBody(previous).data.authored);
        for (const change of changes)
          setExpectedValue(expectedAuthored, change.target, change.value);
        expect(flowBody(reopened).data.authored).toEqual(expectedAuthored);
        const expectedLayout = structuredClone(flowBody(previous).layout_patch);
        for (const change of addedColumnTitleChanges) {
          const table = expectedLayout.tables.find((item) => item.table_id === change.tableId);
          const column = table?.added_columns.find((item) => item.id === change.columnId);
          if (!column) throw new Error(`${key}: 추가 열 제목 저장 대상을 찾을 수 없습니다.`);
          column.title = change.value;
        }
        expect(flowBody(reopened).layout_patch).toEqual(expectedLayout);
        enterStage('reload and verify rendered revision');
        if (key === 'D11-02') {
          const observer = observeReloadApi(page, fixture.reportId);
          reloadDiagnostics = observer.diagnostics;
          stopReloadDiagnostics = observer.stop;
        }
        await page.reload();
        try {
          await expect(page.getByRole('region', { name: '보고서 본문' })).toBeVisible({
            timeout: 30_000,
          });
          if (reloadDiagnostics)
            reloadDiagnostics.body_visible_ms =
              Date.now() - Date.parse(reloadDiagnostics.started_at);
        } catch (error) {
          if (reloadDiagnostics)
            reloadDiagnostics.status_text = await page
              .getByRole('status')
              .allTextContents()
              .catch(() => []);
          throw error;
        }
        if (key === 'D11-02')
          await expectRepeatChildTablesInView(page, repeatChildTablesBefore, false);
        for (const change of changes)
          await expect(page.getByText(change.value, { exact: true })).toBeVisible({
            timeout: 30_000,
          });
        for (const change of addedColumnTitleChanges)
          await expect(page.getByText(change.value, { exact: true })).toBeVisible({
            timeout: 30_000,
          });
        if (factPrefixToPreserve) {
          const savedPrefixes = await page
            .locator('[data-has-fact-prefix="true"] .flow-locked-button')
            .evaluateAll((buttons) => buttons.map((button) => button.textContent ?? ''));
          expect(savedPrefixes).toContain(factPrefixToPreserve);
        }
        await page.screenshot({
          path: testInfo.outputPath(`${key}-restored-edit.png`),
          fullPage: true,
        });
      } finally {
        releaseDraftSave();
        releasePendingCommit();
        stageTimings.push({ stage: currentStage, elapsed_ms: Date.now() - stageStartedAt });
        stopInitialLoadDiagnostics?.();
        stopReloadDiagnostics?.();
        await testInfo
          .attach('restored-edit-stage-timings.json', {
            body: JSON.stringify(stageTimings, null, 2),
            contentType: 'application/json',
          })
          .catch(() => undefined);
        if (initialLoadDiagnostics)
          await testInfo
            .attach('restored-edit-initial-load-api-diagnostics.json', {
              body: JSON.stringify(initialLoadDiagnostics, null, 2),
              contentType: 'application/json',
            })
            .catch(() => undefined);
        if (reloadDiagnostics)
          await testInfo
            .attach('restored-edit-reload-api-diagnostics.json', {
              body: JSON.stringify(reloadDiagnostics, null, 2),
              contentType: 'application/json',
            })
            .catch(() => undefined);
        try {
          if (editId && !committed) {
            const session = await actor.call<EditSession>('GET', `/edits/${editId}`);
            await actor.call('POST', `/edits/${editId}/cancel`, {
              expected_revision_id: session.base_revision_id,
              expected_draft_version: session.draft_version,
            });
          }
        } finally {
          await Promise.allSettled([context.close(), actor.dispose()]);
        }
      }
    });
  }
});
