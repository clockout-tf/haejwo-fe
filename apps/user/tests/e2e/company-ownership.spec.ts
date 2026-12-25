import { createHash, randomUUID } from 'node:crypto';
import {
  test as base,
  expect,
  type Locator,
  type Page,
  request,
  type TestInfo,
} from '@playwright/test';
import type {
  Approval,
  BackupList,
  BackupPackage,
  CompanyMemberList,
  CompanyTeam,
  CompanyTeamList,
  CompanyWorkSummary,
  Dashboard,
  DeliverySummary,
  EditSession,
  FileRef,
  InputItem,
  InputList,
  Job,
  JobList,
  JobRef,
  OutputList,
  OwnerBackupResult,
  PcCommandList,
  Report,
  ReviewSummary,
  Revision,
  Run,
  Schedule,
  StartResult,
  Upload,
  User,
  Workflow,
} from '@/shared/api/generated/types';
import { type Actor, isolatedActor, until } from './support/actor';
import { approvedFileBytes } from './support/approved-file';
import { companyDocxTemplate, createCompany } from './support/company-fixture';
import {
  comparePcOutputs,
  registerCompanyFlow,
  registerPcOutput,
} from './support/company-pc-fixture';
import { verifyIsolatedServer } from './support/isolation';

type OwnershipFixture = {
  owner: Actor;
  peer: Actor;
  peerEmail: string;
  ownerPage: Page;
  peerPage: Page;
  operator: string;
  operatorState: string;
};

type OpsTeam = { id: string };

const test = base.extend<{ ownership: OwnershipFixture }>({
  async ownership({ browser }, use) {
    const {
      E2E_BASE_URL,
      E2E_OPERATOR_BASE_URL,
      E2E_OPS_STATE,
      E2E_COMPANY_OWNERSHIP,
      E2E_COMPANY_VACANCY_OWNER_STATE,
      E2E_COMPANY_VACANCY_OWNER_EMAIL,
      E2E_COMPANY_VACANCY_READER_STATE,
      E2E_COMPANY_VACANCY_READER_EMAIL,
      HAEJWO_E2E_RUN_ID,
    } = process.env;
    if (
      E2E_COMPANY_OWNERSHIP !== '1' ||
      !E2E_BASE_URL ||
      !E2E_OPERATOR_BASE_URL ||
      !E2E_OPS_STATE ||
      !E2E_COMPANY_VACANCY_OWNER_STATE ||
      !E2E_COMPANY_VACANCY_OWNER_EMAIL ||
      !E2E_COMPANY_VACANCY_READER_STATE ||
      !E2E_COMPANY_VACANCY_READER_EMAIL
    )
      throw new Error('회사 소유권 시험은 격리 운영 러너가 필요합니다.');
    const [baseURL, operator] = await Promise.all([
      verifyIsolatedServer(E2E_BASE_URL, HAEJWO_E2E_RUN_ID),
      verifyIsolatedServer(E2E_OPERATOR_BASE_URL, HAEJWO_E2E_RUN_ID),
    ]);
    expect(operator).not.toBe(baseURL);
    const owner = await isolatedActor(
      E2E_COMPANY_VACANCY_OWNER_STATE,
      E2E_COMPANY_VACANCY_OWNER_EMAIL,
    );
    const peer = await isolatedActor(
      E2E_COMPANY_VACANCY_READER_STATE,
      E2E_COMPANY_VACANCY_READER_EMAIL,
    );
    expect(owner.id).not.toBe(peer.id);
    const timezoneId = 'Asia/Seoul';
    const ownerPage = await browser.newPage({
      baseURL,
      timezoneId,
      storageState: E2E_COMPANY_VACANCY_OWNER_STATE,
    });
    const peerPage = await browser.newPage({
      baseURL,
      timezoneId,
      storageState: E2E_COMPANY_VACANCY_READER_STATE,
    });
    ownerPage.setDefaultTimeout(15_000);
    peerPage.setDefaultTimeout(15_000);
    try {
      await use({
        owner,
        peer,
        peerEmail: E2E_COMPANY_VACANCY_READER_EMAIL,
        ownerPage,
        peerPage,
        operator,
        operatorState: E2E_OPS_STATE,
      });
    } finally {
      await Promise.allSettled([
        ownerPage.close(),
        peerPage.close(),
        owner.dispose(),
        peer.dispose(),
      ]);
    }
  },
});

function observe(page: Page, method: string, path: string, timeout = 15_000) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname === `/api/v1${path}`,
    { timeout },
  );
}

function observeTimed(page: Page, method: string, path: string, timeout = 90_000) {
  const startedAt = Date.now();
  return observe(page, method, path, timeout)
    .then((response) => ({ status: response.status(), durationMs: Date.now() - startedAt }))
    .catch(() => ({ status: null, durationMs: Date.now() - startedAt }));
}

function validationSummary(value: unknown) {
  const codes = new Set<string>();
  const fields = new Set<string>();
  const types = new Set<string>();
  const safeIdentifier = /^[A-Za-z][A-Za-z0-9_.-]*$/;
  const visit = (current: unknown) => {
    if (Array.isArray(current)) {
      current.forEach(visit);
      return;
    }
    if (typeof current !== 'object' || current === null) return;
    const record = current as Record<string, unknown>;
    if (typeof record.code === 'string' && /^[A-Z][A-Z0-9_]*$/.test(record.code))
      codes.add(record.code);
    if (typeof record.type === 'string' && safeIdentifier.test(record.type)) types.add(record.type);
    if (typeof record.field === 'string' && safeIdentifier.test(record.field))
      fields.add(record.field);
    if (Array.isArray(record.loc)) {
      const location = record.loc.filter(
        (part): part is string => typeof part === 'string' && safeIdentifier.test(part),
      );
      if (location.length > 0) fields.add(location.join('.'));
    }
    for (const [key, nested] of Object.entries(record)) {
      if (!['ctx', 'headers', 'input', 'message', 'msg', 'request', 'value'].includes(key))
        visit(nested);
    }
  };
  visit(value);
  return { codes: [...codes], fields: [...fields], types: [...types] };
}

async function observeCompanyTeamMemberLookup(page: Page, companyId: string, teamId: string) {
  const [companyMember, teamMember, dashboard] = await Promise.all([
    observeTimed(page, 'POST', `/admin/companies/${companyId}/members/lookup`),
    observeTimed(page, 'POST', `/admin/organizations/${teamId}/members/lookup`),
    observeTimed(page, 'GET', '/dashboard'),
  ]);
  return { companyMember, teamMember, dashboard };
}

async function endCreatedRuns(runs: Array<{ actor: Actor; runId: string }>) {
  const results = await Promise.allSettled(
    runs.map(async ({ actor: owner, runId }) => {
      const current = await owner.call<Dashboard>('GET', '/dashboard');
      if (current.active_run?.id !== runId) return;
      await owner.call('POST', `/runs/${runId}/end`, {});
      const after = await owner.call<Dashboard>('GET', '/dashboard');
      if (after.active_run?.id === runId)
        throw new Error(`시험 업무 슬롯을 정리하지 못했습니다: ${runId}`);
    }),
  );
  const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));
  if (errors.length)
    throw new AggregateError(errors, '시험에서 생성한 업무를 정리하지 못했습니다.');
}

async function captureInputRefresh(page: Page) {
  const startedAt = Date.now();
  const events: Array<Record<string, string | number | boolean | null | undefined>> = [];
  const pendingResponses: Promise<void>[] = [];
  const inputPath = /^\/api\/v1\/runs\/[^/]+\/inputs$/;
  const trackedPath = (path: string) =>
    path === '/api/v1/dashboard' ||
    path === '/api/v1/templates/mine' ||
    path === '/api/v1/events' ||
    path === '/api/v1/sync' ||
    inputPath.test(path);
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (trackedPath(path))
      events.push({
        type: 'request',
        path,
        method: request.method(),
        atMs: Date.now() - startedAt,
      });
  });
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (!trackedPath(path)) return;
    const method = response.request().method();
    const event: Record<string, string | number | boolean | null | undefined> = {
      type: 'response',
      path,
      method,
      status: response.status(),
      atMs: Date.now() - startedAt,
    };
    if (method === 'GET' && (path === '/api/v1/sync' || inputPath.test(path))) {
      pendingResponses.push(
        response
          .json()
          .then((body: { state_version?: unknown; data?: { items?: InputItem[] } }) => {
            event.stateVersion = typeof body.state_version === 'number' ? body.state_version : null;
            if (inputPath.test(path))
              event.inputStates = JSON.stringify(
                (body.data?.items || []).map(({ status, upload_id }) => ({
                  status,
                  hasUpload: Boolean(upload_id),
                })),
              );
          })
          .catch(() => {
            event.bodyParsed = false;
          }),
      );
    }
    events.push(event);
  });
  page.on('requestfailed', (request) => {
    const path = new URL(request.url()).pathname;
    if (trackedPath(path))
      events.push({
        type: 'failed',
        path,
        method: request.method(),
        atMs: Date.now() - startedAt,
        failure: request.failure()?.errorText || 'unknown',
      });
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  const eventSourceRequestIds = new Set<string>();
  cdp.on('Network.requestWillBeSent', (event) => {
    if (new URL(event.request.url).pathname === '/api/v1/events')
      eventSourceRequestIds.add(event.requestId);
  });
  cdp.on('Network.eventSourceMessageReceived', (event) => {
    if (!eventSourceRequestIds.has(event.requestId)) return;
    let stateVersion: number | null = null;
    try {
      const data: unknown = JSON.parse(event.data);
      if (
        typeof data === 'object' &&
        data !== null &&
        'state_version' in data &&
        typeof data.state_version === 'number'
      )
        stateVersion = data.state_version;
    } catch {
      /* Only state version metadata is retained. */
    }
    events.push({
      type: 'sse',
      name: event.eventName,
      stateVersion,
      atMs: Date.now() - startedAt,
    });
  });
  return async () => {
    await Promise.allSettled(pendingResponses);
    await cdp.detach();
    return events;
  };
}

const companyDashboardResponseTimeout = 30_000;

async function openCompanyScopedPage(
  page: Page,
  path: string,
  userId: string,
  companyId: string,
  isAdmin: boolean,
  testInfo?: TestInfo,
  captureNetwork = false,
  dashboardTimeout = companyDashboardResponseTimeout,
) {
  const observedPaths = new Set([
    '/api/v1/me',
    '/api/v1/dashboard',
    '/api/v1/templates/mine',
    '/api/v1/sync',
    '/api/v1/events',
  ]);
  const networkEvents: Array<{
    index: number;
    method: string;
    path: string;
    startMs: number;
    initiator: string;
    status?: number;
    responseMs?: number;
    endMs?: number;
    durationMs?: number;
    failed?: boolean;
    canceled?: boolean;
    pendingAtClose?: boolean;
  }> = [];
  const requestTracks = new Map<string, (typeof networkEvents)[number]>();
  const syncStateVersions: number[] = [];
  const syncReads: Promise<void>[] = [];
  let networkStart: number | undefined;
  let meStateVersion: number | undefined;
  let cdp: Awaited<ReturnType<ReturnType<Page['context']>['newCDPSession']>> | undefined;
  if (captureNetwork) {
    page.on('response', (response) => {
      if (new URL(response.url()).pathname !== '/api/v1/sync') return;
      syncReads.push(
        response
          .json()
          .then((body: { data?: { state_version?: unknown } }) => {
            if (typeof body.data?.state_version === 'number')
              syncStateVersions.push(body.data.state_version);
          })
          .catch(() => undefined),
      );
    });
    cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    cdp.on('Network.requestWillBeSent', (event) => {
      const url = new URL(event.request.url);
      if (!observedPaths.has(url.pathname)) return;
      networkStart ??= event.timestamp;
      const track = {
        index: networkEvents.length + 1,
        method: event.request.method,
        path: url.pathname,
        startMs: Math.round((event.timestamp - networkStart) * 1000),
        initiator: event.initiator.type,
      };
      networkEvents.push(track);
      requestTracks.set(event.requestId, track);
    });
    cdp.on('Network.responseReceived', (event) => {
      const track = requestTracks.get(event.requestId);
      if (!track) return;
      track.status = event.response.status;
      track.responseMs = Math.round((event.timestamp - (networkStart ?? event.timestamp)) * 1000);
    });
    cdp.on('Network.loadingFinished', (event) => {
      const track = requestTracks.get(event.requestId);
      if (!track) return;
      track.endMs = Math.round((event.timestamp - (networkStart ?? event.timestamp)) * 1000);
      track.durationMs = track.endMs - track.startMs;
      requestTracks.delete(event.requestId);
    });
    cdp.on('Network.loadingFailed', (event) => {
      const track = requestTracks.get(event.requestId);
      if (!track) return;
      track.endMs = Math.round((event.timestamp - (networkStart ?? event.timestamp)) * 1000);
      track.durationMs = track.endMs - track.startMs;
      track.failed = true;
      track.canceled = event.canceled;
      requestTracks.delete(event.requestId);
    });
  }
  const userResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' && new URL(response.url()).pathname === '/api/v1/me',
    { timeout: companyDashboardResponseTimeout },
  );
  const dashboardResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/api/v1/dashboard',
    { timeout: dashboardTimeout },
  );
  try {
    await page.goto(path === '/admin' ? '/admin?view=company' : path);

    const [userResult, dashboardResult] = await Promise.all([userResponse, dashboardResponse]);
    expect(userResult.status()).toBe(200);
    const user = (await userResult.json()) as { data: { id: string; state_version?: number } };
    expect(user.data.id).toBe(userId);
    meStateVersion = user.data.state_version;
    expect(dashboardResult.status()).toBe(200);
    const dashboard = ((await dashboardResult.json()) as { data: Dashboard }).data;
    const company = dashboard.company_contexts?.find((scope) => scope.company.id === companyId);
    if (!company) throw new Error('대시보드에서 활성 회사 범위를 확인할 수 없습니다.');
    expect(company).toMatchObject({
      company: { id: companyId, status: 'active' },
      membership: { active: true, is_admin: isAdmin },
    });

    if (path === '/admin') {
      const picker = page.getByRole('combobox', { name: '관리할 회사' });
      const name = page.locator('.admin-company-name');
      await expect(picker.or(name)).toBeVisible({ timeout: 30000 });
      if (await picker.isVisible()) await picker.selectOption(companyId);
      else await expect(name).toHaveText(company.company.name);
    } else
      await expect(page.getByText('회사 일정 등록', { exact: true })).toBeVisible({
        timeout: 30_000,
      });
    return company.company.revision;
  } finally {
    if (cdp) {
      for (const track of requestTracks.values()) track.pendingAtClose = true;
      await cdp.detach();
    }
    if (testInfo && captureNetwork) {
      await Promise.allSettled(syncReads);
      await testInfo.attach('company-dashboard-network', {
        body: JSON.stringify({ meStateVersion, syncStateVersions, requests: networkEvents }),
        contentType: 'application/json',
      });
    }
  }
}

async function prepareAuthor(actor: Actor, nickname: string) {
  await actor.call('PUT', '/me/nickname', { nickname });
  await actor.call('PUT', '/settings/guide-progress', { step: 1, completed: false, skipped: true });
}

async function produceReport(
  page: Page,
  actor: Actor,
  nonce: string,
  {
    companyId,
    templateId,
    onRunCreated,
  }: {
    companyId?: string;
    templateId?: string;
    onRunCreated?: (runId: string) => void;
  } = {},
) {
  const dashboardTimeout = 90_000;
  const dashboardResponse = observe(page, 'GET', '/dashboard', dashboardTimeout);
  await page.goto('/');
  const response = await dashboardResponse;
  expect(response.status()).toBe(200);
  const renderedDashboard = ((await response.json()) as { data: Dashboard }).data;
  expect(renderedDashboard.active_run).toBeNull();
  const template = templateId
    ? renderedDashboard.templates.find((item) => item.id === templateId)
    : await companyDocxTemplate(actor, renderedDashboard);
  if (!template) throw new Error('선택한 실제 DOCX 양식이 활성 목록에 없습니다.');
  if (companyId) {
    expect(
      renderedDashboard.company_contexts?.some(({ company }) => company.id === companyId),
    ).toBe(true);
    const scope = page.getByRole('combobox', { name: '업무 소유 범위', exact: true });
    await expect(scope.locator(`option[value="${companyId}"]`)).toHaveCount(1);
    await scope.selectOption(companyId);
  }
  const templateSelect = page.getByRole('combobox', { name: '보고 양식', exact: true });
  await expect(templateSelect.locator(`option[value="${template.id}"]`)).toHaveCount(1, {
    timeout: dashboardTimeout,
  });
  await templateSelect.selectOption(template.id);
  await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
  const creating = observe(page, 'POST', '/workflows');
  await page.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
  const created = await creating;
  expect(created.status()).toBe(201);
  const { run, workflow } = ((await created.json()) as { data: StartResult }).data;
  onRunCreated?.(run.id);
  const filename = `ownership-${nonce}.txt`;
  const bytes = Buffer.from('회사와 개인 소유를 구분하는 주간 보고서 합성 자료입니다.');
  await page
    .getByLabel(/직접 자료 입력/)
    .setInputFiles({ name: filename, mimeType: 'text/plain', buffer: bytes });
  await page
    .getByRole('group', { name: '자료 기밀 등급', exact: true })
    .getByText('일반', { exact: true })
    .click();
  await page.getByRole('checkbox', { name: /보고서 생성·검수용 파일 전송 동의/ }).check();
  if (companyId)
    await expect(
      page.getByText('이 업무에 올린 파일은 회사 소유 자료로 저장됩니다.'),
    ).toBeVisible();
  const selecting = observe(page, 'POST', `/runs/${run.id}/inputs`);
  const reserving = observe(page, 'POST', '/uploads');
  await page.getByRole('button', { name: '선택 파일 전송 (1)', exact: true }).click();
  const selected = await selecting;
  expect(selected.status()).toBe(201);
  expect(selected.request().postDataJSON()).toEqual({
    source_kind: 'direct',
    client_filename: filename,
  });
  const input = ((await selected.json()) as { data: InputItem }).data;
  const reserved = await reserving;
  expect(reserved.status()).toBe(201);
  const reservation = reserved.request().postDataJSON();
  expect(reservation).toMatchObject({
    run_id: run.id,
    input_id: input.id,
    purpose: 'input',
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  if (companyId) expect(reservation.owner).toEqual({ kind: 'company', company_id: companyId });
  else expect(reservation).not.toHaveProperty('owner');
  const upload = ((await reserved.json()) as { data: Upload }).data;
  const validInput = await until(
    async () => {
      const inputs = await actor.call<InputList>('GET', `/runs/${run.id}/inputs?limit=100`);
      return inputs.items.find((item) => item.id === input.id && item.status === 'valid');
    },
    `실제 입력 유효 상태 (${filename})`,
    40_000,
  );
  expect(validInput).toMatchObject({
    client_filename: filename,
    status: 'valid',
    upload_id: upload.id,
  });
  await expect(
    page.getByRole('checkbox', { name: `${filename} 보고서에 포함`, exact: true }),
  ).toBeChecked();
  await page.getByRole('button', { name: '자료 선택 완료', exact: true }).click();
  const reportId = await until(
    async () => {
      const state = await actor.call<Run>('GET', `/runs/${run.id}`);
      if (state.status === 'blocked') throw new Error(`보고서 생성 중단: ${state.error_code}`);
      if (state.status !== 'editing') return;
      return (
        (await actor.call<Workflow>('GET', `/workflows/${workflow.id}`)).latest_report_id ??
        undefined
      );
    },
    '업로드 파일 기반 실제 보고서 생성',
    40_000,
  );
  const report = await actor.call<Report>('GET', `/reports/${reportId}`);
  const revision = report.current_revision;
  if (!revision) throw new Error('실제 보고서 버전이 없습니다.');
  return { runId: run.id, reportId, revision, uploadId: upload.id };
}

async function downloadedFile(actor: Actor, file: FileRef) {
  const response = await actor.api.get(`/api/v1/files/${file.id}`);
  expect(response.status()).toBe(200);
  const buffer = await response.body();
  expect(createHash('sha256').update(buffer).digest('hex')).toBe(file.sha256);
  return { name: file.filename, mimeType: file.media_type, buffer };
}

async function waitForBackup(
  actor: Actor,
  revisionId: string,
  job: JobRef,
): Promise<BackupPackage> {
  return until(
    async () => {
      const latest = await actor.call<Job>('GET', `/jobs/${job.job_id}`);
      if (['blocked', 'failed', 'unknown', 'cancelled', 'paused'].includes(latest.status))
        throw new Error(`서명 백업 작업 ${latest.status}: ${latest.error_code ?? 'unknown'}`);
      if (latest.status !== 'succeeded') return;
      const { items } = await actor.call<BackupList>(
        'GET',
        `/report-revisions/${revisionId}/backups`,
      );
      return items.find((item) => item.json_file && item.manifest);
    },
    '실제 서명 백업 파일',
    30_000,
  );
}

async function restoreForm(
  page: Page,
  form: Locator,
  actor: Actor,
  ready: BackupPackage,
  mode: 'keep_existing' | 'use_imported',
  company: boolean,
) {
  if (!ready.json_file || !ready.manifest || (company && !ready.pdf))
    throw new Error('백업 구성 파일이 없습니다.');
  if (!company) expect(ready.pdf).toBeNull();
  // 이름표 안에 '파일 선택' 글자도 있어 전체 일치로 찾지 않는다.
  await form
    .getByLabel(company ? '구조화 JSON (필수)' : '보고서 내용 (JSON) (필수)')
    .setInputFiles(await downloadedFile(actor, ready.json_file));
  await form
    .getByLabel(company ? '서명 목록 (필수)' : '서명 파일 (Manifest) (필수)')
    .setInputFiles(await downloadedFile(actor, ready.manifest));
  if (ready.pdf)
    await form.getByLabel('PDF (필수)').setInputFiles({
      name: ready.pdf.filename,
      mimeType: ready.pdf.media_type,
      // 회원 내려받기 PDF에는 워터마크가 들어가 서명과 맞지 않으므로 저장된 원본을 쓴다.
      buffer: approvedFileBytes(ready.pdf.id),
    });
  await form.getByLabel('복원 동작').selectOption(mode);
  const restoring = observe(page, 'POST', '/backups/import-v2');
  await form
    .getByRole('button', {
      name: company
        ? mode === 'keep_existing'
          ? '서명 백업 검증'
          : '서명 백업 복원'
        : mode === 'keep_existing'
          ? '검증만 하기'
          : '보고서 복원',
      exact: true,
    })
    .click();
  const restored = await restoring;
  expect(restored.ok()).toBe(true);
  const result = ((await restored.json()) as { data: OwnerBackupResult }).data;
  expect(result.restored).toBe(mode === 'use_imported');
  await expect(form.getByRole('link', { name: /보고서 열기/ })).toBeVisible();
  return result;
}

function previousCalendarWeek(reportDate: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(reportDate);
  if (!match) throw new Error('개인 백업 보고 기준일 형식을 확인합니다.');
  const [, year, month, day] = match;
  const reportDay = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (reportDay.toISOString().slice(0, 10) !== reportDate)
    throw new Error('개인 백업 보고 기준일이 유효하지 않습니다.');
  const weekday = (reportDay.getUTCDay() + 6) % 7;
  const monday = new Date(reportDay.getTime() - weekday * 24 * 60 * 60 * 1000);
  const previousMonday = new Date(monday.getTime() - 7 * 24 * 60 * 60 * 1000);
  const asLocalMidnight = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00`;
  return { start: asLocalMidnight(previousMonday), end: asLocalMidnight(monday) };
}

function personalBackupFixture() {
  const fixture = {
    template: process.env.E2E_REPORT_FLOW_TEMPLATE_ID,
    input: process.env.E2E_REPORT_FLOW_INPUT,
    role: process.env.E2E_REPORT_FLOW_INPUT_ROLE,
    date: process.env.E2E_REPORT_FLOW_REPORT_DATE,
  };
  if (!fixture.template || !fixture.input || !fixture.role || !fixture.date)
    throw new Error(
      'PDF 없는 개인 백업에는 E2E_REPORT_FLOW_* 활성 공개 계산 양식과 실제 자료가 필요합니다.',
    );
  const period = previousCalendarWeek(fixture.date);
  return {
    template: fixture.template,
    input: fixture.input,
    role: fixture.role,
    date: fixture.date,
    ...period,
  };
}

async function finalizePersonalBackupReport(
  page: Page,
  actor: Actor,
  fixture: ReturnType<typeof personalBackupFixture>,
) {
  const dashboardResponse = observe(page, 'GET', '/dashboard', 90_000);
  await page.goto('/');
  const renderedDashboardResponse = await dashboardResponse;
  expect(renderedDashboardResponse.status()).toBe(200);
  const renderedDashboard = ((await renderedDashboardResponse.json()) as { data: Dashboard }).data;
  expect(renderedDashboard.active_run).toBeNull();
  const template = renderedDashboard.templates.find((item) => item.id === fixture.template);
  expect(template, '개인 백업 양식은 현재 대시보드에서 선택 가능해야 합니다.').toBeDefined();
  expect(template?.definition_format).toBe('flow_v2');
  await page
    .getByRole('combobox', { name: '보고 양식', exact: true })
    .selectOption(fixture.template);
  await page.getByRole('button', { name: '자료로 시작', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '입력 방식 선택' });
  await dialog.getByLabel('보고 기준일').fill(fixture.date);
  await dialog.getByText('보고 기간 및 마감 설정', { exact: true }).click();
  await dialog.getByLabel('보고 시작', { exact: true }).fill(fixture.start);
  await dialog.getByLabel('보고 종료', { exact: true }).fill(fixture.end);
  await dialog.getByRole('checkbox', { name: '개인 보고서로 완료', exact: true }).check();
  const starting = observe(page, 'POST', '/workflows');
  await dialog.getByRole('button', { name: '선택한 업무 시작', exact: true }).click();
  const started = await starting;
  if (started.status() !== 201) {
    const responseBody = await started.json().catch(() => null);
    const summary = validationSummary(responseBody);
    const requestBody = started.request().postDataJSON() as {
      completion_policy?: string;
      input_modes?: string[];
      source_ids?: string[];
      scope_values?: Record<string, unknown>;
      template_id?: string;
      work_context?: { kind?: string };
    };
    const scopeSchema = template?.editor_definition?.scope_schema as
      | { properties?: Record<string, unknown>; required?: unknown[] }
      | undefined;
    expect(
      started.status(),
      `개인 완료 업무 시작 거절: ${JSON.stringify({
        error: summary,
        template: template && {
          id: template.id,
          template_key: template.template_key,
          version: template.version,
          definition_format: template.definition_format,
          owner_kind: template.owner?.kind ?? null,
          scope_fields: Object.keys(scopeSchema?.properties ?? {}).sort(),
          required_scope_fields: (scopeSchema?.required ?? []).filter(
            (field): field is string => typeof field === 'string',
          ),
        },
        request: {
          template_id_matches: requestBody.template_id === fixture.template,
          completion_policy: requestBody.completion_policy ?? null,
          work_context_kind: requestBody.work_context?.kind ?? null,
          input_modes: requestBody.input_modes ?? [],
          source_id_count: requestBody.source_ids?.length ?? 0,
          scope_fields: Object.keys(requestBody.scope_values ?? {}).sort(),
        },
      })}`,
    ).toBe(201);
  }
  expect(started.status()).toBe(201);
  const { run, workflow } = ((await started.json()) as { data: StartResult }).data;
  await page
    .getByRole('combobox', { name: '계산 자료 역할', exact: true })
    .selectOption(fixture.role);
  await page.getByLabel(/직접 자료 입력/).setInputFiles(fixture.input);
  await page
    .getByRole('group', { name: '자료 기밀 등급', exact: true })
    .getByText('일반', { exact: true })
    .click();
  await page.getByRole('checkbox', { name: /보고서 생성·검수용 파일 전송 동의/ }).check();
  await page.getByRole('button', { name: '선택 파일 전송 (1)', exact: true }).click();
  await expect(
    page.getByText('파일 전송을 접수했습니다. 본문 추출 상태를 확인하시기 바랍니다.'),
  ).toBeVisible();
  await page.getByRole('button', { name: '자료 선택 완료', exact: true }).click();
  const reportId = await until(
    async () => {
      const status = await actor.call<Run>('GET', `/runs/${run.id}`);
      if (status.status === 'blocked') {
        // 본문 추출을 기다리는 동안에도 잠시 blocked이므로 실제로 실패한 작업이 있을 때만 멈춘다.
        const { items } = await actor.call<JobList>('GET', `/runs/${run.id}/jobs`);
        const failed = items.find((job) => job.status === 'failed' || job.status === 'blocked');
        if (failed)
          throw new Error(
            `개인 완료용 문서 생성이 중단됐습니다: ${failed.kind} ${failed.error_code}`,
          );
      }
      if (status.status !== 'editing') return;
      return (
        (await actor.call<Workflow>('GET', `/workflows/${workflow.id}`)).latest_report_id ??
        undefined
      );
    },
    '실제 개인 계산 보고서',
    45_000,
  );
  const report = await actor.call<Report>('GET', `/reports/${reportId}`);
  const revision = report.current_revision;
  if (!revision) throw new Error('개인 완료에 사용할 보고서 버전이 없습니다.');
  await page.goto(`/?panel=report&id=${reportId}&stage=review-request`);
  const completing = observe(page, 'POST', `/reports/${reportId}/finalize`);
  await page.getByRole('button', { name: '개인 보고서 확정', exact: true }).click();
  expect((await completing).status()).toBe(201);
  await expect(page.getByText('개인 보고서가 완료되었습니다.', { exact: true })).toBeVisible();
  return revision;
}

test('AT-C06/16 회사 직접 자료와 개인 직접 자료는 분리되고 서명 백업은 원래 범위에서 복원된다', async ({
  ownership: { owner, peer, ownerPage, peerPage, operator, operatorState },
}, testInfo) => {
  test.setTimeout(300_000);
  const personalFlow = personalBackupFixture();
  const nonce = randomUUID().slice(0, 8);
  const company = await createCompany(operator, operatorState, `직접 자료 회사 ${nonce}`, owner.id);
  await prepareAuthor(owner, `회사작성-${nonce}`);
  await prepareAuthor(peer, `개인작성-${nonce}`);
  const createdRuns: Array<{ actor: Actor; runId: string }> = [];
  const [ownerRefreshTrace, peerRefreshTrace] = await Promise.all([
    captureInputRefresh(ownerPage),
    captureInputRefresh(peerPage),
  ]);
  const setupResults = await Promise.allSettled([
    produceReport(ownerPage, owner, nonce, {
      companyId: company.id,
      onRunCreated: (runId) => createdRuns.push({ actor: owner, runId }),
    }),
    produceReport(peerPage, peer, nonce, {
      onRunCreated: (runId) => createdRuns.push({ actor: peer, runId }),
    }),
  ]);
  const [ownerRefreshEvents, peerRefreshEvents] = await Promise.all([
    ownerRefreshTrace(),
    peerRefreshTrace(),
  ]);
  await testInfo.attach('company-input-refresh-trace', {
    body: JSON.stringify({ company: ownerRefreshEvents, personal: peerRefreshEvents }),
    contentType: 'application/json',
  });
  const setupFailure = setupResults.find(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  if (setupFailure) {
    await endCreatedRuns(createdRuns);
    throw setupFailure.reason;
  }
  try {
    const [workResult, personalResult] = setupResults;
    if (workResult.status !== 'fulfilled' || personalResult.status !== 'fulfilled')
      throw new Error('보고서 setup 결과 상태를 확인할 수 없습니다.');
    const [work, personal] = [workResult.value, personalResult.value];
    expect((await peer.api.get(`/api/v1/reports/${work.reportId}`)).status()).toBe(404);
    expect((await owner.api.get(`/api/v1/reports/${personal.reportId}`)).status()).toBe(404);
    await openCompanyScopedPage(
      ownerPage,
      '/admin',
      owner.id,
      company.id,
      true,
      undefined,
      false,
      90_000,
    );
    await ownerPage.getByRole('button', { name: '업무와 일정' }).click();
    await expect(ownerPage.getByRole('table', { name: '회사 업무 목록' })).toContainText('작성 중');
    const summary = await owner.call<CompanyWorkSummary>(
      'GET',
      `/admin/companies/${company.id}/work-summary?start_at=2020-01-01T00:00:00Z&end_at=2100-01-01T00:00:00Z`,
    );
    expect(summary.counts_by_status).toEqual({ editing: 1 });
    await ownerPage.getByRole('button', { name: '자료와 양식' }).click();
    await ownerPage
      .locator('.company-asset')
      .filter({ has: ownerPage.getByText('보고서', { exact: true }) })
      .first()
      .getByRole('button', { name: '관리', exact: true })
      .click();
    const assetDialog = ownerPage.getByRole('dialog', { name: '보고서 관리' });
    await assetDialog.getByText('보고서 서명 백업', { exact: true }).click();
    const preparing = observe(ownerPage, 'POST', `/report-revisions/${work.revision.id}/backups`);
    await ownerPage.getByRole('button', { name: '복구용 백업 준비', exact: true }).click();
    const requested = await preparing;
    expect(requested.status()).toBe(202);
    const job = ((await requested.json()) as { data: JobRef }).data;
    await assetDialog.getByRole('button', { name: '보고서 관리 닫기' }).click();
    await ownerPage.getByRole('button', { name: '회사 백업 복원', exact: true }).click();
    const companyForm = ownerPage.getByRole('dialog', { name: '회사 백업 복원' }).locator('form');
    const verified = await restoreForm(
      ownerPage,
      companyForm,
      owner,
      await waitForBackup(owner, work.revision.id, job),
      'keep_existing',
      true,
    );
    expect(verified.revision_id).toBe(work.revision.id);
    await ownerPage.screenshot({
      path: testInfo.outputPath('company-signed-backup.png'),
      fullPage: true,
    });

    await peer.call('POST', `/runs/${personal.runId}/end`, {});
    const personalRevision = await finalizePersonalBackupReport(peerPage, peer, personalFlow);
    const personalJob = await peer.call<JobRef>(
      'POST',
      `/report-revisions/${personalRevision.id}/backups`,
      {},
      202,
    );
    await peerPage.goto('/mypage?section=retention');
    const personalSummary = peerPage.getByText('내 보고서 복원', { exact: true });
    await personalSummary.click();
    const personalForm = peerPage
      .locator('details')
      .filter({ has: personalSummary })
      .locator('form');
    const restored = await restoreForm(
      peerPage,
      personalForm,
      peer,
      await waitForBackup(peer, personalRevision.id, personalJob),
      'use_imported',
      false,
    );
    expect(restored.revision_id).not.toBe(personalRevision.id);
    await peerPage.screenshot({
      path: testInfo.outputPath('personal-pdf-less-backup.png'),
      fullPage: true,
    });
  } finally {
    await endCreatedRuns(createdRuns);
  }
});

test('AT-C17 회사 관리자 화면에서 팀을 등록하고 편입·권한 변경·종료한다', async ({
  ownership: { owner, peer, ownerPage, peerEmail, operator, operatorState },
}, testInfo) => {
  test.setTimeout(480_000);
  const nonce = randomUUID().slice(0, 8);
  const company = await createCompany(operator, operatorState, `팀 관리 회사 ${nonce}`, owner.id);
  const teamPath = `/admin/companies/${company.id}/teams`;
  await owner.call('PUT', `/admin/companies/${company.id}/members/${peer.id}`, {
    expected_company_revision: company.revision,
    expected_member_revision: null,
    active: true,
    is_admin: false,
  });
  const service = await request.newContext({ baseURL: operator, storageState: operatorState });
  const independentName = `독립 팀 ${nonce}`;
  let independent: OpsTeam;
  try {
    const me = await service.get('/api/v1/me');
    expect(me.ok()).toBe(true);
    const csrf = me.headers()['x-csrf-token'];
    expect(csrf).toBeTruthy();
    const created = await service.post('/api/v1/ops/teams', {
      headers: { Origin: operator, 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
      data: { name: independentName, initial_admin_user_id: owner.id },
      maxRedirects: 0,
    });
    expect(created.status()).toBe(201);
    independent = ((await created.json()) as { data: OpsTeam }).data;
  } finally {
    await service.dispose();
  }
  const initialCompanyRevision = await openCompanyScopedPage(
    ownerPage,
    '/admin',
    owner.id,
    company.id,
    true,
    testInfo,
    true,
    90_000,
  );
  const teamAdminLink = ownerPage
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('link', { name: /^팀 관리자/ });
  await expect(teamAdminLink).toBeVisible();
  await expect(ownerPage.getByRole('heading', { name: '단어집', exact: true })).toHaveCount(0);
  await ownerPage.getByRole('button', { name: '팀 등록', exact: true }).click();
  const registration = ownerPage.getByRole('dialog', { name: '팀 등록' });
  const teamName = `회사 신규 팀 ${nonce}`;
  await registration.getByLabel('팀 이름', { exact: true }).fill(teamName);
  await registration.getByLabel('첫 팀 관리자').selectOption(owner.id);
  const creating = observe(ownerPage, 'POST', teamPath);
  await ownerPage.getByRole('button', { name: '회사 팀 등록', exact: true }).click();
  const created = await creating;
  expect(created.status()).toBe(201);
  const team = ((await created.json()) as { data: CompanyTeam }).data;

  await ownerPage.getByRole('button', { name: '독립 팀 편입', exact: true }).click();
  const attachDialog = ownerPage.getByRole('dialog', { name: '독립 팀 편입' });
  await attachDialog.getByLabel('편입할 독립 팀').selectOption(independent.id);
  const attaching = observe(ownerPage, 'POST', `${teamPath}/attach`, 45_000);
  await ownerPage.getByRole('button', { name: '선택 팀 편입', exact: true }).click();
  const attached = await attaching;
  expect(attached.ok()).toBe(true);
  expect(attached.request().postDataJSON().org_id).toBe(independent.id);
  let currentDashboard: Dashboard | undefined;
  await ownerPage.waitForResponse(
    async (response) => {
      if (
        response.request().method() !== 'GET' ||
        new URL(response.url()).pathname !== '/api/v1/dashboard' ||
        response.status() !== 200
      )
        return false;
      const { data } = (await response.json()) as { data: Dashboard };
      const attachedInCompany =
        data.company_contexts?.some(
          ({ company: current, teams }) =>
            current.id === company.id &&
            current.revision > initialCompanyRevision &&
            teams.some(({ id }) => id === independent.id),
        ) ?? false;
      if (attachedInCompany) currentDashboard = data;
      return attachedInCompany;
    },
    { timeout: 45_000 },
  );
  await expect(
    ownerPage.locator('summary.company-team-line').filter({ hasText: independentName }),
  ).toContainText('활성');
  if (!currentDashboard) throw new Error('편입 후 회사 범위를 확인하지 못했습니다.');
  const ownerUser = await owner.call<User>('GET', '/me');
  const companyTeamIds = new Set(
    currentDashboard.company_contexts?.flatMap(({ teams }) => teams.map(({ id }) => id)) ?? [],
  );
  const remainingIndependentTeamIds = ownerUser.admin_org_ids.filter(
    (teamId) => !companyTeamIds.has(teamId),
  );
  expect(remainingIndependentTeamIds).not.toContain(independent.id);
  await expect(teamAdminLink).toHaveCount(remainingIndependentTeamIds.length ? 1 : 0);

  const teamSummary = ownerPage.locator('summary.company-team-line').filter({ hasText: teamName });
  await teamSummary.click();
  const details = ownerPage.locator('details').filter({ has: teamSummary });
  await details.getByLabel('팀 구성원 이메일').fill(peerEmail);
  const initialMemberLookup = observeCompanyTeamMemberLookup(ownerPage, company.id, team.id);
  await details.getByRole('button', { name: '현재 팀 소속 확인', exact: true }).click();
  const initialLookup = await initialMemberLookup;
  expect([
    initialLookup.companyMember.status,
    initialLookup.teamMember.status,
    initialLookup.dashboard.status,
  ]).toEqual([200, 200, 200]);
  await testInfo.attach('company-team-member-lookup-before-assignment', {
    body: JSON.stringify({
      statuses: [
        initialLookup.companyMember.status,
        initialLookup.teamMember.status,
        initialLookup.dashboard.status,
      ],
      durationsMs: [
        initialLookup.companyMember.durationMs,
        initialLookup.teamMember.durationMs,
        initialLookup.dashboard.durationMs,
      ],
    }),
    contentType: 'application/json',
  });
  await expect(details.getByText('현재 소속 미소속', { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  const companyBeforeMembership = currentDashboard.company_contexts?.find(
    ({ company: current }) => current.id === company.id,
  );
  const teamBeforeMembership = companyBeforeMembership?.teams.find(({ id }) => id === team.id);
  if (!companyBeforeMembership || !teamBeforeMembership)
    throw new Error('편입 후 회사/팀 버전을 확인하지 못했습니다.');
  const expectedTeamRevision = teamBeforeMembership.revision + 1;
  let dashboardAfterMembership: Dashboard | undefined;
  const refreshedMembershipDashboard = ownerPage.waitForResponse(
    async (response) => {
      if (
        response.request().method() !== 'GET' ||
        new URL(response.url()).pathname !== '/api/v1/dashboard' ||
        response.status() !== 200
      )
        return false;
      const { data } = (await response.json()) as { data: Dashboard };
      const currentCompany = data.company_contexts?.find(
        ({ company: current }) => current.id === company.id,
      );
      const currentTeam = currentCompany?.teams.find(({ id }) => id === team.id);
      if (
        !currentCompany ||
        currentCompany.company.revision < companyBeforeMembership.company.revision ||
        currentTeam?.revision !== expectedTeamRevision
      )
        return false;
      dashboardAfterMembership = data;
      return true;
    },
    { timeout: 90_000 },
  );
  const changing = observe(ownerPage, 'PUT', `${teamPath}/${team.id}/members/${peer.id}`);
  await details.getByRole('button', { name: '팀원으로 지정', exact: true }).click();
  const changed = await changing;
  expect(changed.ok()).toBe(true);
  expect(changed.request().postDataJSON()).toMatchObject({
    active: true,
    expected_active: false,
    is_admin: false,
  });
  const changedTeam = ((await changed.json()) as { data: CompanyTeam }).data;
  expect(changedTeam.revision).toBe(expectedTeamRevision);
  const refreshedMembership = await refreshedMembershipDashboard;
  expect(refreshedMembership.status()).toBe(200);
  expect(
    dashboardAfterMembership?.company_contexts
      ?.find(({ company: current }) => current.id === company.id)
      ?.teams.find(({ id }) => id === team.id)?.revision,
  ).toBe(expectedTeamRevision);
  const memberEmail = details.getByLabel('팀 구성원 이메일');
  const emailRetained = (await memberEmail.inputValue()) === peerEmail;
  if (!emailRetained) await memberEmail.fill(peerEmail);
  await testInfo.attach('company-team-revision-after-membership-change', {
    body: JSON.stringify({
      responseStatus: refreshedMembership.status(),
      companyRevision: dashboardAfterMembership?.company_contexts?.find(
        ({ company: current }) => current.id === company.id,
      )?.company.revision,
      teamRevision: changedTeam.revision,
      emailRetained,
    }),
    contentType: 'application/json',
  });
  const assignedMemberLookup = observeCompanyTeamMemberLookup(ownerPage, company.id, team.id);
  await details.getByRole('button', { name: '현재 팀 소속 확인', exact: true }).click();
  const assignedLookup = await assignedMemberLookup;
  expect([
    assignedLookup.companyMember.status,
    assignedLookup.teamMember.status,
    assignedLookup.dashboard.status,
  ]).toEqual([200, 200, 200]);
  await testInfo.attach('company-team-member-lookup-after-assignment', {
    body: JSON.stringify({
      statuses: [
        assignedLookup.companyMember.status,
        assignedLookup.teamMember.status,
        assignedLookup.dashboard.status,
      ],
      durationsMs: [
        assignedLookup.companyMember.durationMs,
        assignedLookup.teamMember.durationMs,
        assignedLookup.dashboard.durationMs,
      ],
    }),
    contentType: 'application/json',
  });
  await expect(details.getByText('현재 소속 팀원', { exact: true })).toBeVisible({
    timeout: 15_000,
  });

  const teamListAfterRetireStartedAt = Date.now();
  let retiredTeamList: CompanyTeamList | undefined;
  const retiredTeamListResponse = ownerPage.waitForResponse(
    async (response) => {
      if (
        response.request().method() !== 'GET' ||
        new URL(response.url()).pathname !== `/api/v1/admin/companies/${company.id}/teams` ||
        response.status() !== 200
      )
        return false;
      const { data } = (await response.json()) as { data: CompanyTeamList };
      const retiredTeam = data.items.find(({ id }) => id === team.id);
      if (retiredTeam?.status !== 'retired') return false;
      retiredTeamList = data;
      return true;
    },
    { timeout: 90_000 },
  );
  ownerPage.once('dialog', (dialog) => void dialog.accept());
  const retiring = observe(ownerPage, 'POST', `${teamPath}/${team.id}/retire`);
  await details.getByRole('button', { name: '이 팀 종료', exact: true }).click();
  const retired = await retiring;
  expect(retired.ok()).toBe(true);
  const refreshedTeams = await retiredTeamListResponse;
  expect(refreshedTeams.status()).toBe(200);
  expect(retiredTeamList?.items.find(({ id }) => id === team.id)?.status).toBe('retired');
  await testInfo.attach('company-team-retirement-refresh', {
    body: JSON.stringify({
      mutationStatus: retired.status(),
      teamListStatus: refreshedTeams.status(),
      teamListElapsedMs: Date.now() - teamListAfterRetireStartedAt,
      retiredTeamVisibleInTeamList: true,
    }),
    contentType: 'application/json',
  });
  await expect(
    ownerPage.locator('.company-team-line.muted').filter({ hasText: teamName }),
  ).toContainText('종료', {
    timeout: 15_000,
  });
  await testInfo.attach('company-team-evidence', {
    body: JSON.stringify({
      companyId: company.id,
      attachedTeamId: independent.id,
      retiredTeamId: team.id,
    }),
    contentType: 'application/json',
  });
});

test('AT-C07 회사 일정은 소속 해제로 중지되고 재배정 후 담당자가 직접 재개한다', async ({
  ownership: { owner, peer, ownerPage, peerPage, operator, operatorState },
}, testInfo) => {
  test.setTimeout(100_000);
  const nonce = randomUUID().slice(0, 8);
  const company = await createCompany(operator, operatorState, `회사 일정 ${nonce}`, owner.id);
  const peerName = `일정담당-${nonce}`;
  await prepareAuthor(peer, peerName);
  const memberRoute = `/admin/companies/${company.id}/members/${peer.id}`;
  await owner.call('PUT', memberRoute, {
    expected_company_revision: company.revision,
    expected_member_revision: null,
    active: true,
    is_admin: false,
  });
  const template = await companyDocxTemplate(peer);
  await openCompanyScopedPage(
    peerPage,
    '/mypage?section=report',
    peer.id,
    company.id,
    false,
    testInfo,
    true,
  );
  await expect(peerPage.getByText('회사 일정 등록', { exact: true })).toBeVisible();
  await peerPage.getByText('회사 일정 등록', { exact: true }).click();
  await peerPage.getByLabel('일정 소유 회사').selectOption(company.id);
  await peerPage.getByLabel('일정 공용 양식').selectOption(template.id);
  await peerPage.getByLabel('일정 빈도').selectOption('daily');
  const making = observe(peerPage, 'POST', '/schedules');
  await peerPage.getByRole('button', { name: '회사 정기 일정 저장', exact: true }).click();
  const made = await making;
  expect(made.status()).toBe(201);
  const { id: scheduleId } = ((await made.json()) as { data: Schedule }).data;
  expect(made.request().postDataJSON().defaults).toEqual({
    work_context: { kind: 'company', company_id: company.id, org_id: null },
    template_id: template.id,
    input_modes: ['direct'],
    input_source_ids: [],
    output_source_ids: [],
    recipients: [],
  });

  const initialCompanyRevision = await openCompanyScopedPage(
    ownerPage,
    '/admin',
    owner.id,
    company.id,
    true,
    testInfo,
    true,
  );
  const people = ownerPage.locator('section.panel').filter({
    has: ownerPage.getByRole('heading', { name: '구성원 목록', exact: true }),
  });
  const roster = await owner.call<CompanyMemberList>(
    'GET',
    `/admin/companies/${company.id}/members`,
  );
  const assignedMember = roster.items.find((item) => item.user_id === peer.id);
  if (!assignedMember?.active) throw new Error('회사의 활성 시험 담당자가 없습니다.');
  const member = people.locator('.item').filter({
    has: ownerPage.getByText(assignedMember.display_name, { exact: true }),
  });
  ownerPage.once('dialog', (dialog) => void dialog.accept());
  const refreshedCompanyDashboard = ownerPage.waitForResponse(
    async (response) => {
      if (
        response.request().method() !== 'GET' ||
        new URL(response.url()).pathname !== '/api/v1/dashboard' ||
        response.status() !== 200
      )
        return false;
      const { data } = (await response.json()) as { data: Dashboard };
      return (
        data.company_contexts?.some(
          ({ company: current }) =>
            current.id === company.id && current.revision > initialCompanyRevision,
        ) ?? false
      );
    },
    { timeout: 30_000 },
  );
  const withdrawing = observe(ownerPage, 'PUT', memberRoute);
  await member.getByRole('button', { name: '권한 변경', exact: true }).click();
  await ownerPage
    .getByRole('dialog', { name: '권한 변경' })
    .getByRole('button', { name: '소속 해제', exact: true })
    .click();
  expect((await withdrawing).ok()).toBe(true);
  const refreshedDashboardResponse = await refreshedCompanyDashboard;
  const refreshedDashboard = (await refreshedDashboardResponse.json()) as { data: Dashboard };
  const refreshedCompany = refreshedDashboard.data.company_contexts?.find(
    ({ company: current }) => current.id === company.id,
  );
  if (!refreshedCompany) throw new Error('소속 변경 후 회사 범위를 다시 확인할 수 없습니다.');
  const refreshedCompanyRevision = refreshedCompany.company.revision;
  expect(refreshedCompanyRevision).toBeGreaterThan(initialCompanyRevision);
  expect((await peer.api.get(`/api/v1/schedules/${scheduleId}/occurrences`)).status()).toBe(404);
  await ownerPage.getByRole('button', { name: '업무와 일정' }).click();
  const schedules = ownerPage.locator('section.panel').filter({
    has: ownerPage.getByRole('heading', { name: '회사 정기 일정', exact: true }),
  });
  await schedules
    .locator('.company-schedule')
    .filter({ hasText: '중지' })
    .getByRole('button', { name: '담당자 재배정', exact: true, disabled: false })
    .click();
  await schedules.getByLabel('새 일정 담당자').selectOption(owner.id);
  const assigning = observe(
    ownerPage,
    'POST',
    `/admin/companies/${company.id}/schedules/${scheduleId}/reassign`,
    30_000,
  );
  await schedules.getByRole('button', { name: '일정 담당자 재배정', exact: true }).click();
  const assigned = await assigning;
  const reassignment = assigned.request().postDataJSON() as {
    expected_company_revision: number;
    expected_schedule_version: number;
    assignee_user_id: string;
  };
  expect(reassignment).toMatchObject({
    expected_company_revision: refreshedCompanyRevision,
    expected_schedule_version: expect.any(Number),
    assignee_user_id: owner.id,
  });
  expect(assigned.status()).toBe(200);
  expect((await assigned.json()).data).toMatchObject({
    schedule_id: scheduleId,
    assignee_user_id: owner.id,
    enabled: false,
  });

  await ownerPage.goto('/mypage?section=report');
  const schedule = ownerPage.locator('.item').filter({
    has: ownerPage.getByText(`${company.name} 일정`, { exact: true }),
  });
  await schedule.getByRole('button', { name: '회사 일정 회차', exact: true }).click();
  const resuming = observe(ownerPage, 'PATCH', `/schedules/${scheduleId}`);
  await schedule.getByRole('button', { name: '회사 일정 재개', exact: true }).click();
  const resumed = await resuming;
  expect(resumed.ok()).toBe(true);
  expect(((await resumed.json()) as { data: Schedule }).data.config.enabled).toBe(true);
  await ownerPage.screenshot({
    path: testInfo.outputPath('company-schedule-resumed.png'),
    fullPage: true,
  });
});

if (process.env.E2E_COMPANY_PC_OUTPUT === '1') {
  test('AT-C13 회사 작성자가 선택한 PC 폴더로 내부 승인본과 증빙을 저장한다', async ({
    ownership: { owner, peer, ownerPage, peerPage, operator, operatorState },
  }, testInfo) => {
    test.setTimeout(200_000);
    const fixture = process.env.E2E_COMPANY_TEMPLATE_DOCX;
    if (!fixture) throw new Error('E2E_COMPANY_TEMPLATE_DOCX의 실제 DOCX가 필요합니다.');
    const nonce = randomUUID().slice(0, 8);
    const company = await createCompany(operator, operatorState, `PC 저장 회사 ${nonce}`, owner.id);
    const unrelated = await createCompany(operator, operatorState, `다른 회사 ${nonce}`, owner.id);
    await owner.call('PUT', `/admin/companies/${company.id}/members/${peer.id}`, {
      expected_company_revision: company.revision,
      expected_member_revision: null,
      active: true,
      is_admin: false,
    });
    const reviewerName = `PC검토-${nonce}`;
    await prepareAuthor(owner, `PC작성-${nonce}`);
    await prepareAuthor(peer, reviewerName);
    const template = await registerCompanyFlow(owner, company.id, `회사 PC 양식 ${nonce}`, fixture);
    expect(template.owner).toEqual({ kind: 'company', company_id: company.id });
    const directoryName = `company-output-${nonce}`;
    const { deviceId, sourceId } = await registerPcOutput(ownerPage, owner, directoryName);

    await ownerPage.goto('/');
    await ownerPage
      .getByRole('combobox', { name: '업무 소유 범위', exact: true })
      .selectOption(unrelated.id);
    await expect(
      ownerPage
        .getByRole('combobox', { name: '보고 양식', exact: true })
        .locator(`option[value="${template.id}"]`),
    ).toHaveCount(0);
    const work = await produceReport(ownerPage, owner, nonce, {
      companyId: company.id,
      templateId: template.id,
    });
    await ownerPage.goto(`/?panel=report&id=${work.reportId}&stage=draft`);
    const starting = observe(ownerPage, 'POST', `/reports/${work.reportId}/edits`);
    await ownerPage.getByRole('button', { name: '보고서 수정', exact: true }).click();
    const started = await starting;
    expect(started.status()).toBe(201);
    const edit = ((await started.json()) as { data: EditSession }).data;
    const picker = ownerPage.getByRole('group', { name: '회사 보고서 PC 저장 위치' });
    const savingDraft = observe(ownerPage, 'PUT', `/edits/${edit.id}/draft`);
    await picker.getByRole('checkbox', { name: /^현재 기기 · PC 출력 폴더/ }).check();
    const draftResponse = await savingDraft;
    expect(draftResponse.request().postDataJSON()).toMatchObject({
      draft: { delivery_config: { output_source_ids: [sourceId], recipients: [] } },
    });
    expect(draftResponse.status()).toBe(200);
    const savedDraft = ((await draftResponse.json()) as { data: EditSession }).data;
    expect(savedDraft.draft?.delivery_config.output_source_ids).toEqual([sourceId]);
    await ownerPage.screenshot({
      path: testInfo.outputPath('company-pc-output-selection.png'),
      fullPage: true,
    });
    const committing = observe(ownerPage, 'POST', `/edits/${edit.id}/commit`);
    await ownerPage.getByRole('button', { name: '정식 버전 확정', exact: true }).click();
    const committed = await committing;
    expect(committed.status()).toBe(201);
    const revision = ((await committed.json()) as { data: Revision }).data;
    expect(revision.delivery_config.output_source_ids).toEqual([sourceId]);
    expect(revision.delivery_config.recipients).toEqual([]);

    await ownerPage.goto(`/?panel=report&id=${work.reportId}&stage=review-request`);
    await ownerPage.getByLabel('검토자 닉네임').fill(reviewerName);
    await ownerPage.getByRole('button', { name: '검토자 검색' }).click();
    await ownerPage.getByRole('button', { name: '이 검토자 선택' }).click();
    const assigning = observe(ownerPage, 'PUT', `/reports/${work.reportId}/reviewer`);
    const preparing = observe(ownerPage, 'POST', `/report-revisions/${revision.id}/outputs`);
    await ownerPage.getByRole('button', { name: '검토자로 지정' }).click();
    expect((await assigning).status()).toBe(200);
    expect((await preparing).status()).toBe(202);
    const output = await until(
      async () => {
        const { items } = await owner.call<OutputList>(
          'GET',
          `/report-revisions/${revision.id}/outputs`,
        );
        return items.find((item) => item.audience_key === 'full' && item.file);
      },
      '회사 PC 보관 승인용 PDF 생성',
      30_000,
    );
    await ownerPage.reload();
    const requesting = observe(ownerPage, 'POST', `/reports/${work.reportId}/review-requests`);
    await ownerPage.getByRole('button', { name: '검토 요청 보내기' }).click();
    const requested = await requesting;
    expect(requested.status()).toBe(201);
    const review = ((await requested.json()) as { data: ReviewSummary }).data;
    expect(review.output_ids).toEqual([output.id]);
    await ownerPage.goto('/admin?view=company');

    await peerPage.goto('/review');
    await peerPage.getByRole('link', { name: review.title, exact: true }).click();
    await expect(peerPage.getByRole('group', { name: '회사 보고서 PC 저장 위치' })).toHaveCount(0);
    peerPage.once('dialog', (dialog) => void dialog.accept());
    const approving = observe(peerPage, 'POST', `/review-requests/${review.id}/approve`);
    await expect(peerPage.getByText('승인본 PC 저장 위치 1개', { exact: true })).toBeVisible();
    await peerPage.getByRole('button', { name: '승인 및 PC 저장', exact: true }).click();
    const approved = await approving;
    expect(approved.status()).toBe(201);
    const approval = ((await approved.json()) as { data: Approval }).data;
    expect(approval.delivery_message_ids).toEqual([]);
    expect(approval.storage_task_ids).toHaveLength(1);
    expect((await peer.api.get(`/api/v1/devices/${deviceId}/commands`)).status()).toBe(404);

    const commands = await until(
      async () => {
        const { items } = await owner.call<PcCommandList>('GET', `/devices/${deviceId}/commands`);
        const pending = items.filter(
          (item) => item.source_id === sourceId && item.action === 'write',
        );
        return pending.length === 3 ? pending : undefined;
      },
      '회사 PDF·JSON·manifest PC 저장 명령',
      35_000,
    );
    const saving = commands.map((command) =>
      observe(ownerPage, 'POST', `/pc-commands/${command.id}/result`),
    );
    await ownerPage.bringToFront();
    await ownerPage.goto('/');
    const results = await Promise.all(saving);
    for (const result of results) {
      expect(result.ok()).toBe(true);
      expect(result.request().postDataJSON()).toMatchObject({
        outcome: 'succeeded',
        device_id: deviceId,
      });
    }
    const storage = await until(
      async () => {
        const detail = await owner.call<DeliverySummary>(
          'GET',
          `/approvals/${approval.id}/delivery`,
        );
        return detail.storage.find(
          (task) => task.destination_id === sourceId && task.status === 'succeeded',
        );
      },
      '승인과 PC 실제 저장 상태 일치',
      25_000,
    );
    expect(storage.items.map((item) => item.role).sort()).toEqual(['json', 'manifest', 'pdf']);
    expect(storage.items.every((item) => item.status === 'succeeded')).toBe(true);
    const files = await comparePcOutputs(ownerPage, owner, directoryName, commands);
    expect(files.map((file) => file.sha256).sort()).toEqual(
      storage.items.map((item) => item.sha256).sort(),
    );
    await testInfo.attach('company-pc-output-evidence', {
      body: JSON.stringify({
        company: company.id,
        revision: revision.id,
        approval: approval.id,
        files,
      }),
      contentType: 'application/json',
    });
  });
}
