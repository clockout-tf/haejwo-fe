import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Browser, expect, type Page, test } from '@playwright/test';
import type {
  BoundBlock,
  Dashboard,
  Report,
  Revision,
  TemplateDataV2,
} from '@/shared/api/generated/types';
import { validate } from '@/shared/api/schema';
import { type Actor, isolatedActor } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

const nativeKeys = ['weekly_report', 'periodic_report', 'meeting_minutes', 'expense_approval'];
const reportKeys = ['D07-02', 'D08-01', 'D09-01', 'D11-03'] as const;
test.describe.configure({ timeout: 60_000 });

type ReportKey = (typeof reportKeys)[number];
type ReportFixture = {
  reportId?: string;
  url?: string;
  state?: string;
  email?: string;
  expectedBubbleCount?: number;
};

function requestedFile<T>(key: string): T {
  const path = process.env[key];
  if (!path) throw new Error(`${key}에 격리 시험 파일을 지정합니다.`);
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function reportFixture(key: ReportKey): ReportFixture {
  const fixture =
    requestedFile<Partial<Record<ReportKey, ReportFixture>>>('E2E_CATALOG_REPORTS')[key];
  if (!fixture || Boolean(fixture.state) !== Boolean(fixture.email))
    throw new Error(`${key} 보고서와 사용할 가상 작성자 세션을 확인합니다.`);
  return fixture;
}

function approvedTemplates(): {
  catalog: Array<{
    template_key: string;
    version: number;
    title: string;
    catalog_visibility: 'official' | 'template_only';
  }>;
  versions: Map<string, number>;
} {
  const backend = process.env.HAEJWO_BACKEND_DIR;
  if (!backend) throw new Error('격리 실행의 Backend 경로가 필요합니다.');
  const publicDirectory = resolve(backend, 'app/data/default_catalog/public');
  const manifest = JSON.parse(readFileSync(resolve(publicDirectory, 'catalog.json'), 'utf8')) as {
    templates: Array<{
      template_key: string;
      version: number;
      title: string;
      catalog_visibility: 'official' | 'template_only';
    }>;
  };
  const versions = new Map(
    manifest.templates.map((template) => [template.template_key, template.version]),
  );
  const nativeDirectory = resolve(backend, 'docs/approved_report_templates/definitions');
  for (const key of nativeKeys) {
    const definition = JSON.parse(
      readFileSync(resolve(nativeDirectory, `${key}.json`), 'utf8'),
    ) as { version: number };
    versions.set(key, definition.version);
  }
  return { catalog: manifest.templates, versions };
}

function revisionFromReport(report: Report): Revision {
  if (!report.current_revision?.document)
    throw new Error('실제 Worker가 생성한 정식 보고서와 문서 모델이 필요합니다.');
  return report.current_revision;
}

function bodyOf(revision: Revision): TemplateDataV2 {
  if (!revision.body || !('body_format' in revision.body))
    throw new Error('공용 양식의 실제 편집 본문이 필요합니다.');
  return revision.body;
}

function blockOf(revision: Revision, id: string): BoundBlock {
  const block = revision.document?.blocks.find((item) => item.id === id);
  if (!block) throw new Error(`서버가 계산 결과 블록을 제공하지 않았습니다: ${id}`);
  return block;
}

/** 그래프는 PDF와 같은 서버 이미지 한 장으로 그린다. 화면에 뜬 그 이미지의 내용을 읽는다. */
async function sharedChart(page: Page, block: BoundBlock) {
  if (!block.chart_svg) throw new Error(`서버가 그래프 이미지를 제공하지 않았습니다: ${block.id}`);
  const image = page.locator(`[data-block-id="${block.id}"] img.flow-chart-shared-svg`);
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth))
    .toBeGreaterThan(0);
  return image.evaluate((node: HTMLImageElement) => {
    const source = decodeURIComponent(node.src.slice(node.src.indexOf(',') + 1));
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml');
    const bars = [...svg.querySelectorAll('g rect')].map((rect) => ({
      x: Number(rect.getAttribute('x')),
      y: Number(rect.getAttribute('y')),
    }));
    return {
      texts: (svg.querySelector('title')?.textContent ?? '').split(' / '),
      circles: svg.querySelectorAll('circle').length,
      bars,
    };
  });
}

async function withMember(
  browser: Browser,
  fixture: ReportFixture | undefined,
  exercise: (page: Page, actor: Actor, baseURL: string) => Promise<void>,
) {
  const base = process.env.E2E_BASE_URL;
  const state =
    fixture?.state ?? process.env.E2E_REPORT_EDITOR_STATE ?? process.env.E2E_AUTHOR_STATE;
  const email = fixture?.email ?? process.env.E2E_REPORT_EDITOR_EMAIL ?? 'author@example.test';
  if (!base || !state) throw new Error('격리 회원 서버와 가상 작성자 storage state가 필요합니다.');
  const baseURL = await verifyIsolatedServer(base, process.env.HAEJWO_E2E_RUN_ID);
  const member = await isolatedActor(state, email);
  const context = await browser.newContext({
    baseURL,
    storageState: state,
    viewport: { width: 1366, height: 900 },
    timezoneId: 'Asia/Seoul',
  });
  context.setDefaultTimeout(20_000);
  try {
    await exercise(await context.newPage(), member, baseURL);
  } finally {
    await Promise.allSettled([context.close(), member.dispose()]);
  }
}

async function openReport(
  page: Page,
  actor: Actor,
  baseURL: string,
  fixture: ReportFixture,
  key: ReportKey,
) {
  const url = new URL(fixture.url ?? '/', baseURL);
  if (url.origin !== baseURL || url.username || url.password)
    throw new Error('보고서 주소는 실행 중인 격리 회원 서버여야 합니다.');
  const id = fixture.reportId ?? url.searchParams.get('id') ?? '';
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    throw new Error(`${key}의 실제 보고서 UUID가 필요합니다.`);
  const current = revisionFromReport(await actor.call<Report>('GET', `/reports/${id}`));
  const template = (await actor.call<Dashboard>('GET', '/dashboard')).templates.find(
    (candidate) => candidate.id === current.template_id,
  );
  expect(template?.template_key).toBe(key);
  await page.goto(`/?panel=report&id=${id}&stage=draft`);
  await expect(page.getByRole('region', { name: '보고서 본문', exact: true })).toBeVisible();
  return current;
}

async function startEditing(page: Page) {
  await page.getByRole('button', { name: '보고서 수정', exact: true }).click();
  // 검토 이력과 현재 버전을 확인한 뒤에 수정 화면이 열린다.
  await expect(page.getByRole('button', { name: '정식 버전 확정', exact: true })).toBeVisible({
    timeout: 30_000,
  });
}

async function saveAuthoredEdit(page: Page, previous: Revision) {
  await page.getByRole('button', { name: '작성 중', exact: true }).hover();
  await expect(page.getByText(/마지막 저장/)).toBeVisible({ timeout: 18_000 });
  const committing = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /^\/api\/v1\/edits\/[^/]+\/commit$/.test(new URL(response.url()).pathname),
  );
  await page.getByRole('button', { name: '정식 버전 확정', exact: true }).click();
  const result = await committing;
  expect(result.status()).toBe(201);
  const revised = ((await result.json()) as { data: Revision }).data;
  expect(revised.parent_revision_id).toBe(previous.id);
  const before = bodyOf(previous);
  const after = bodyOf(revised);
  expect(after.data.facts).toEqual(before.data.facts);
  expect(after.data.provenance).toEqual(before.data.provenance);
  expect(after.layout_patch).toEqual(before.layout_patch);
  return revised;
}

test('승인된 30종과 기본 4종은 선택되고 제외 정의는 노출되지 않는다', async ({
  browser,
}, testInfo) => {
  const { catalog: approvedCatalog, versions: approvedVersions } = approvedTemplates();
  await withMember(browser, undefined, async (page, member) => {
    const dashboard = await member.call<Dashboard>('GET', '/dashboard');
    expect(validate({ $ref: '#/components/schemas/Dashboard' }, dashboard)).toEqual([]);
    expect(dashboard.active_run, '목록 시험 작성자의 활성 슬롯을 비워야 합니다.').toBeNull();
    const publicTemplates = dashboard.templates.filter(
      (row) => !row.owner || row.owner.kind === 'public',
    );
    const expected = approvedCatalog.map((item) => item.template_key);
    const byKey = new Map(publicTemplates.map((row) => [row.template_key, row]));
    const isolatedSeed = byKey.has('test-weekly') ? ['test-weekly'] : [];
    const expectedKeys = [...expected, ...nativeKeys, ...isolatedSeed].sort();
    expect(publicTemplates).toHaveLength(34 + isolatedSeed.length);
    expect(byKey.size).toBe(publicTemplates.length);
    expect([...byKey.keys()].sort()).toEqual(expectedKeys);
    for (const item of approvedCatalog)
      expect(byKey.get(item.template_key)).toMatchObject({
        catalog_visibility: item.catalog_visibility,
        definition_format: 'flow_v2',
        version: item.version,
      });
    for (const key of nativeKeys) expect(byKey.get(key)?.version).toBe(approvedVersions.get(key));

    await page.goto('/');
    const select = page.getByRole('combobox', { name: '보고 양식', exact: true });
    await expect(select).toBeVisible({ timeout: 25_000 });
    await expect(select).toBeEnabled();
    const options = await select
      .locator('option')
      .evaluateAll((nodes) =>
        nodes.map((node) => ({ id: node.getAttribute('value'), label: node.textContent?.trim() })),
      );
    expect(
      options
        .filter((option) => option.id)
        .sort((left, right) => (left.label ?? '').localeCompare(right.label ?? '')),
    ).toEqual(
      publicTemplates
        .map((template) => ({
          id: template.id,
          label: `${template.title} · v${template.version}`,
        }))
        .sort((left, right) => (left.label ?? '').localeCompare(right.label ?? '')),
    );
    await page.screenshot({
      path: testInfo.outputPath('report-template-selector.png'),
      fullPage: true,
    });

    await page.goto('/mypage?section=report&focus=templates');
    const catalog = page.locator('#official-template-list');
    const cards = catalog.locator('.public-template-card');
    const gallery = publicTemplates.filter((item) => item.catalog_visibility !== 'template_only');
    expect(gallery).toHaveLength(33 + isolatedSeed.length);
    await expect(cards).toHaveCount(gallery.length, { timeout: 20_000 });
    const titles = await cards.getByRole('heading').allTextContents();
    expect(titles.sort()).toEqual(gallery.map((item) => item.title).sort());
    const selectionOnly = byKey.get('D04-03');
    expect(selectionOnly?.catalog_visibility).toBe('template_only');
    await expect(
      catalog.getByRole('heading', { name: selectionOnly?.title, exact: true }),
    ).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath('public-template-gallery.png'),
      fullPage: true,
    });
    await testInfo.attach('public-catalog-evidence', {
      body: JSON.stringify({
        selectable: expected,
        publicGallery: gallery.map((item) => item.template_key),
        excludedCount: 5,
        native: nativeKeys,
        isolatedSeed,
        renderedCards: titles.length,
      }),
      contentType: 'application/json',
    });
  });
});

test('D07-02 증설 게이트의 결정 세 칸만 편집하고 계산과 기준을 보존한다', async ({
  browser,
}, testInfo) => {
  const fixture = reportFixture('D07-02');
  await withMember(browser, fixture, async (page, member, baseURL) => {
    const original = await openReport(page, member, baseURL, fixture, 'D07-02');
    const gate = blockOf(original, 'capacity_gate');
    const decision = gate.columns.find((column) => column.title === '결정');
    if (!decision) throw new Error('실제 GPU 게이트에 결정 열이 있어야 합니다.');
    await startEditing(page);
    const table = page.locator(`[data-block-id="${gate.id}"]`).getByRole('table');
    const inputs = table.getByRole('textbox', { name: /^\d+행 결정$/ });
    await expect(inputs).toHaveCount(3);
    await expect(table.locator('tbody textarea')).toHaveCount(3);
    expect(
      gate.cells.filter((cell) => cell.role === 'authored').map((cell) => cell.column_id),
    ).toEqual([decision.id, decision.id, decision.id]);
    const value = '증설 전 GPU 장비별 집계를 추가 확인합니다.';
    await inputs.first().fill(value);
    await table.screenshot({ path: testInfo.outputPath('d07-editable-decision-cells.png') });
    const saved = await saveAuthoredEdit(page, original);
    const newGate = blockOf(saved, gate.id);
    expect(
      newGate.cells.find(
        (cell) => cell.row_id === gate.row_ids[0] && cell.column_id === decision.id,
      )?.text,
    ).toBe(value);
    expect(
      newGate.cells.filter((cell) => cell.column_id !== decision.id).map((cell) => cell.text),
    ).toEqual(gate.cells.filter((cell) => cell.column_id !== decision.id).map((cell) => cell.text));
    // 확정한 버전을 다시 불러온 뒤 읽기 화면으로 돌아온다.
    await expect(table.getByText(value, { exact: true })).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: testInfo.outputPath('d07-gpu-decision.png'), fullPage: true });
  });
});

test('D08-01 숫자가 든 제목과 본문을 편집하고 별도 메모리 집계를 보존한다', async ({
  browser,
}, testInfo) => {
  const fixture = reportFixture('D08-01');
  await withMember(browser, fixture, async (page, member, baseURL) => {
    const original = await openReport(page, member, baseURL, fixture, 'D08-01');
    await startEditing(page);
    const titleBlock = blockOf(original, 'memory_concentration_title');
    const textBlock = blockOf(original, 'memory_concentration_text');
    const title = '특이값 집중 7건 점검 의견';
    const narrative = '담당자가 12와 39를 포함해 작성한 검토 기록입니다.';
    await page.locator(`[data-block-id="${titleBlock.id}"]`).getByRole('textbox').fill(title);
    await page.locator(`[data-block-id="${textBlock.id}"]`).getByRole('textbox').fill(narrative);
    // 메모리 집계는 한 칸으로 보여 주며 고칠 수 없다. 계산값 보존은 저장할 때 함께 확인한다.
    const profile = blockOf(original, 'memory_profile');
    const region = page.locator(`[data-block-id="${profile.id}"]`);
    await expect(region).toContainText(profile.text);
    await expect(region.getByRole('textbox')).toHaveCount(0);
    for (const id of ['memory_matches', 'memory_runs', 'memory_share', 'memory_formula'])
      expect(bodyOf(original).data.facts).toHaveProperty(id);
    const saved = await saveAuthoredEdit(page, original);
    expect(bodyOf(saved).data.authored).toMatchObject({
      memory_concentration_title: title,
      memory_concentration_text: narrative,
    });
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(narrative, { exact: true })).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('d08-authored-numbers.png'),
      fullPage: true,
    });
  });
});

test('D09-01 버블은 실제 계열·X·Y·크기와 관측점 수를 보여준다', async ({ browser }, testInfo) => {
  const fixture = reportFixture('D09-01');
  await withMember(browser, fixture, async (page, member, baseURL) => {
    const revision = await openReport(page, member, baseURL, fixture, 'D09-01');
    const chart = blockOf(revision, 'chart_demand_bubbles');
    expect(chart.chart_kind).toBe('bubble');
    const observed = chart.points.flatMap((point) =>
      point.ys.flatMap((y) => (y === null ? [] : [{ point, y }])),
    );
    expect(observed.length).toBeGreaterThan(0);
    if (fixture.expectedBubbleCount !== undefined)
      expect(observed).toHaveLength(fixture.expectedBubbleCount);
    const region = page.getByRole('region', { name: chart.title, exact: true });
    const image = await sharedChart(page, chart);
    expect(image.circles).toBe(observed.length);
    const disclosure = region.locator('details');
    const disclosureSummary = disclosure.locator('summary');
    await disclosureSummary.focus();
    await expect(disclosureSummary).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(disclosure).toHaveAttribute('open', '');
    for (const { point } of observed)
      await expect(disclosure).toContainText(`${point.x} · ${point.series}`);
    await expect(region.getByRole('listitem')).toHaveCount(
      chart.points.reduce((total, point) => total + point.ys.length, 0),
    );
    await page.keyboard.press('Enter');
    await expect(disclosure).not.toHaveAttribute('open', '');
    await page.screenshot({
      path: testInfo.outputPath('d09-observed-bubbles.png'),
      fullPage: true,
    });
    await testInfo.attach('bubble-count', {
      body: JSON.stringify({ revisionId: revision.id, observedPoints: observed.length }),
      contentType: 'application/json',
    });
  });
});

test('D11-03 비용 행의 라벨·금액·막대가 같은 행에 정렬된다', async ({ browser }, testInfo) => {
  const fixture = reportFixture('D11-03');
  await withMember(browser, fixture, async (page, member, baseURL) => {
    const revision = await openReport(page, member, baseURL, fixture, 'D11-03');
    for (const id of [
      'chart_scenario_parts',
      'chart_top_resources_storage',
      'chart_top_resources_nonprod',
    ]) {
      const chart = blockOf(revision, id);
      expect(chart.chart_kind).toBe('inline_bars');
      expect(chart.points.length).toBeGreaterThan(0);
      const region = page.getByRole('region', { name: chart.title, exact: true });
      const image = await sharedChart(page, chart);
      // 라벨·금액이 원본 순서대로 있고, 행마다 막대가 같은 왼쪽 선에서 시작한다.
      const labels = chart.points.flatMap((point) => String(point.x ?? '').split('\n'));
      let cursor = -1;
      for (const label of labels) {
        cursor = image.texts.indexOf(label, cursor + 1);
        expect(cursor, `${id}: ${label}`).toBeGreaterThanOrEqual(0);
      }
      for (const point of chart.points)
        expect(image.texts).toContain(point.label ?? Number(point.ys[0]).toFixed(2));
      const starts = new Map<number, Set<number>>();
      for (const { x, y } of image.bars) starts.set(x, (starts.get(x) ?? new Set()).add(y));
      const aligned = Math.max(...[...starts.values()].map((rows) => rows.size));
      expect(aligned).toBe(chart.points.length);
      await region.getByText('그래프 수치 확인', { exact: true }).click();
      await expect(region.getByRole('listitem')).toHaveCount(
        chart.points.reduce((total, point) => total + point.ys.length, 0),
      );
      await region.screenshot({ path: testInfo.outputPath(`d11-${id}.png`) });
    }
    const waterfall = blockOf(revision, 'chart_waterfall');
    await sharedChart(page, waterfall);
    await page.screenshot({
      path: testInfo.outputPath('d11-aligned-cost-rows.png'),
      fullPage: true,
    });
  });
});
