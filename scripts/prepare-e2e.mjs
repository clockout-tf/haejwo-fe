/** Isolated test-only fixture through public APIs, including a simulated lost PC acknowledgement. */
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { verifyIsolatedServer } from '../apps/user/tests/e2e/support/isolation.ts';

async function login(base, role) {
  const response = await fetch(`${base}/test/session?email=${role}%40example.test`, {
    method: 'POST',
    headers: { 'X-Test-Key': 'local-test-only' },
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`test login ${role}: ${response.status}`);
  const { user_id: id } = await response.json();
  const session = response.headers.get('set-cookie')?.match(/^haejwo_session=([^;]+)/)?.[1];
  if (!session) throw new Error('테스트 세션 쿠키 누락');
  const cookie = `haejwo_session=${session}`;
  const me = await fetch(`${base}/api/v1/me`, { headers: { Cookie: cookie } });
  const user = (await me.json()).data;
  const csrf = me.headers.get('x-csrf-token');
  if (!me.ok || user?.id !== id || user?.email !== `${role}@example.test` || !csrf)
    throw new Error(`격리 역할 검증 실패: ${role}`);
  const request = async (method, path, body, expected = 200) => {
    const headers = {
      Cookie: cookie,
      Origin: base,
      'X-CSRF-Token': csrf,
      'Idempotency-Key': randomUUID(),
    };
    if (body !== undefined)
      headers['Content-Type'] = Buffer.isBuffer(body)
        ? 'application/octet-stream'
        : 'application/json';
    const r = await fetch(`${base}/api/v1${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body),
      redirect: 'error',
    });
    if (r.status !== expected) {
      let code = 'unknown';
      try {
        code = (await r.json()).error?.code || code;
      } catch {
        /* never print response body */
      }
      throw new Error(`${method} ${path}: ${r.status}, ${code}`);
    }
    return (await r.json()).data;
  };
  const storageState = {
    cookies: [
      {
        name: 'haejwo_session',
        value: session,
        domain: new URL(base).hostname,
        path: '/',
        expires: -1,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax',
      },
    ],
    origins: [],
  };
  return { id, request, storageState };
}

async function until(fn, label, milliseconds = 120000) {
  const end = Date.now() + milliseconds;
  while (Date.now() < end) {
    const result = await fn();
    if (result) return result;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`fixture wait timeout: ${label}`);
}

async function findSourceFileRef(author, revision) {
  const sourceVersionIds = new Set(
    revision.body.sections.flatMap((section) =>
      section.source_refs
        .filter((source) => source.kind === 'document')
        .map((source) => source.version_id),
    ),
  );
  if (!sourceVersionIds.size) throw new Error('비공개 첨부에 사용할 원본 문서 근거가 없습니다.');

  const documents = (await author('GET', '/documents?limit=100')).items;
  for (const document of documents) {
    const versions = (await author('GET', `/documents/${document.id}/versions?limit=100`)).items;
    const version = versions.find((item) => sourceVersionIds.has(item.id) && item.file);
    if (version) return version.file;
  }
  throw new Error('보고서 근거 문서의 실제 파일 참조를 찾지 못했습니다.');
}

async function prepareAssignedReview(
  author,
  { templateId, reviewerId, outputSourceIds, followups },
) {
  const selectedTemplate = (await author('GET', '/dashboard')).templates.find(
    (template) => template.id === templateId,
  );
  if (!selectedTemplate) throw new Error('격리 보고서 양식을 찾을 수 없습니다.');
  const workflowInput = {
    template_id: templateId,
    source_ids: [],
    input_modes: ['direct'],
    ...(selectedTemplate.definition_format === 'flow_v2'
      ? { work_context: { kind: 'personal' }, completion_policy: 'independent_review' }
      : {}),
  };
  const started = await author('POST', '/workflows', workflowInput, 201);
  const run = started.run.id;
  const bytes = Buffer.from('격리 인수 시험: 주간 업무 보고서');
  const item = await author(
    'POST',
    `/runs/${run}/inputs`,
    { source_kind: 'direct', client_filename: 'fixture.txt' },
    201,
  );
  const upload = await author(
    'POST',
    '/uploads',
    {
      purpose: 'input',
      size_bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      filename: 'fixture.txt',
      media_type: 'text/plain',
      run_id: run,
      input_id: item.id,
    },
    201,
  );
  await author('PUT', `/uploads/${upload.id}/content`, bytes);
  await author(
    'POST',
    `/inputs/${item.id}/upload`,
    { upload_id: upload.id, initial_classification: 'L1' },
    202,
  );
  await author('POST', `/runs/${run}/input-selection/complete`, { input_modes: ['direct'] });
  const reportId = await until(async () => {
    const runState = await author('GET', `/runs/${run}`);
    if (runState.status === 'blocked') {
      const { items } = await author('GET', `/runs/${run}/jobs`);
      const failed = items.find((job) => job.status === 'failed');
      throw new Error(
        `격리 보고서 생성 중단: ${failed?.kind ?? runState.blocked_stage} (${failed?.error_code ?? 'unknown'})`,
      );
    }
    if (runState.status !== 'editing') return false;
    const workflow = await author('GET', `/workflows/${started.workflow.id}`);
    return workflow.latest_report_id;
  }, 'report generation');
  let revision = (await author('GET', `/reports/${reportId}`)).current_revision;
  const privateAttachment = await findSourceFileRef(author, revision);
  await author('PUT', `/reports/${reportId}/reviewer`, {
    reviewer_id: reviewerId,
    expected_revision_id: revision.id,
  });
  let edit = await author(
    'POST',
    `/reports/${reportId}/edits`,
    { expected_revision_id: revision.id, observed_review_id: null, observed_approval_id: null },
    201,
  );
  const draft = edit.draft;
  draft.body.followups = followups;
  const visibleSection = draft.body.sections.find((section) => section.id === 'previous_period');
  if (!visibleSection) throw new Error('주간 보고서에 수신자 공개 영역이 없습니다.');
  draft.body.sections.push({
    ...visibleSection,
    id: 'private-details',
    order: draft.body.sections.length + 1,
    title: '비공개 내부 참고',
    text: '격리 테스트 전용 비공개 항목입니다.',
  });
  draft.delivery_config.attachment_ref_ids = [privateAttachment.id];
  draft.delivery_config.recipients = [
    {
      email: 'assignee@example.test',
      address_kind: 'to',
      recipient_role: 'recipient',
      visible_section_ids: [visibleSection.id],
      attachment_ref_ids: [privateAttachment.id],
      required_recipient: true,
    },
    {
      email: 'recipient@example.test',
      address_kind: 'cc',
      recipient_role: 'reference',
      visible_section_ids: [visibleSection.id],
      attachment_ref_ids: [],
      required_recipient: true,
    },
  ];
  draft.delivery_config.output_source_ids = outputSourceIds;
  edit = await author('PUT', `/edits/${edit.id}/draft`, {
    expected_revision_id: revision.id,
    expected_draft_version: edit.draft_version,
    draft,
  });
  revision = await author(
    'POST',
    `/edits/${edit.id}/commit`,
    { expected_revision_id: revision.id, expected_draft_version: edit.draft_version },
    201,
  );
  await author(
    'POST',
    `/report-revisions/${revision.id}/outputs`,
    { expected_revision_id: revision.id },
    202,
  );
  const expectedOutputCount = draft.delivery_config.recipients.length + 1;
  const outputs = await until(async () => {
    const list = (await author('GET', `/report-revisions/${revision.id}/outputs`)).items;
    return list.length === expectedOutputCount && list;
  }, 'PDF outputs');
  const review = await author(
    'POST',
    `/reports/${reportId}/review-requests`,
    { expected_revision_id: revision.id, output_ids: outputs.map((x) => x.id) },
    201,
  );
  return { started, reportId, revision, review, privateAttachment };
}

async function preparePcStorageFixture(
  author,
  reviewer,
  { templateId, reviewerId, followups, makeUnknown = true },
) {
  const deviceId = randomUUID();
  await author('POST', '/devices/heartbeat', { device_id: deviceId });
  const source = await author(
    'POST',
    '/sources',
    { kind: 'pc', purpose: 'output', device_id: deviceId, locator: randomUUID() },
    201,
  );
  const { started, reportId, revision, review, privateAttachment } = await prepareAssignedReview(
    author,
    { templateId, reviewerId, followups, outputSourceIds: [source.id] },
  );
  const approval = await reviewer(
    'POST',
    '/review-requests/' + review.id + '/approve',
    { expected_revision_id: revision.id, expected_config_digest: review.config_digest },
    201,
  );
  const commands = await until(async () => {
    await author('POST', '/devices/heartbeat', { device_id: deviceId });
    const list = (await author('GET', '/devices/' + deviceId + '/commands')).items.filter(
      (command) => command.action === 'write',
    );
    return list.length === 3 && list;
  }, 'PC write commands');
  const firstWrite = commands[0];
  if (!firstWrite) throw new Error('PC 저장 명령이 없습니다.');
  if (makeUnknown) {
    const claimed = await author('POST', '/pc-commands/' + firstWrite.id + '/claim', {
      device_id: deviceId,
    });
    await author('POST', '/pc-commands/' + firstWrite.id + '/result', {
      device_id: deviceId,
      claim_token: claimed.claim_token,
      outcome: 'unknown',
      files: [],
      error_code: 'RESULT_UNKNOWN',
    });
  }
  const delivery = await author('GET', '/approvals/' + approval.id + '/delivery');
  const storageTask = delivery.storage.find((task) => task.job_id === firstWrite.job_id);
  if (
    !storageTask ||
    (makeUnknown && storageTask.status !== 'unknown') ||
    (await author('GET', '/dashboard')).active_run
  ) {
    throw new Error('PC 저장 작업 / 빈 활성 슬롯 확인 실패');
  }
  return {
    workflowId: started.workflow.id,
    reportId,
    approvalId: approval.id,
    deviceId,
    sourceId: source.id,
    commands,
    privateAttachment,
  };
}

export async function prepareFixture(base, runId, directory) {
  base = await verifyIsolatedServer(base, runId);
  const actors = {};
  for (const role of ['author', 'reviewer', 'recipient', 'admin', 'assignee', 'judge', 'outsider'])
    actors[role] = await login(base, role);
  const author = actors.author.request,
    reviewer = actors.reviewer.request;
  const dashboard = await author('GET', '/dashboard');
  if (dashboard.active_run || (await author('GET', '/workflows')).items.length)
    throw new Error('업무가 없는 새 격리 fixture만 허용합니다. 기존 자료를 삭제하지 않습니다.');
  const integrations = (await author('GET', '/integrations')).items;
  const google = integrations.find((x) => x.provider === 'google' && x.status === 'active');
  if (!google) throw new Error('가상 Google 연동 누락');
  const source = await author(
    'POST',
    '/sources',
    { kind: 'drive', purpose: 'input', integration_id: google.id, locator: 'test-folder' },
    201,
  );
  const followups = [
    {
      action_key: 'delivery-result',
      description: '검토 결과 등록',
      assignee_id: actors.assignee.id,
      deadline_at: new Date(Date.now() + 86_400_000).toISOString(),
      judge_id: null,
      conditions: {
        rule_key: 'delivery',
        description: '결과 설명으로 증빙',
        required_information: [],
        allow_links: false,
        rule_parameters: { require_link: false, require_description: true },
      },
    },
    {
      action_key: 'independent-evidence-review',
      description: '격리 E2E 독립 증빙 판정',
      assignee_id: actors.assignee.id,
      deadline_at: new Date(Date.now() + 86_400_000).toISOString(),
      judge_id: actors.judge.id,
      conditions: {
        rule_key: 'manual',
        description: '격리 E2E 독립 증빙 판정',
        required_information: [],
        allow_links: false,
        rule_parameters: {},
      },
    },
  ];
  // This separate pending evidence survives the submission test for the same assignee.
  followups.push({
    ...followups[0],
    action_key: 'notify-assignee',
    description: '공지 확인 기록',
    conditions: { ...followups[0].conditions, description: '공지 확인 기록 제출' },
  });
  const template = dashboard.templates.find((item) => item.template_key === 'weekly_report');
  if (!template) throw new Error('승인된 주간 보고서 양식이 격리 카탈로그에 없습니다.');
  const templateId = template.id;
  const manual = await preparePcStorageFixture(author, reviewer, {
    templateId,
    reviewerId: actors.reviewer.id,
    followups,
  });
  const pending = await prepareAssignedReview(actors.judge.request, {
    templateId,
    reviewerId: actors.reviewer.id,
    followups: [],
    outputSourceIds: [],
  });
  const automatic = await preparePcStorageFixture(author, reviewer, {
    templateId,
    reviewerId: actors.reviewer.id,
    followups: [],
    makeUnknown: false,
  });
  const failedReconciliation = await preparePcStorageFixture(author, reviewer, {
    templateId,
    reviewerId: actors.reviewer.id,
    followups: [],
  });
  if (
    manual.deviceId === automatic.deviceId ||
    manual.sourceId === automatic.sourceId ||
    manual.approvalId === automatic.approvalId ||
    failedReconciliation.deviceId === manual.deviceId ||
    failedReconciliation.deviceId === automatic.deviceId ||
    failedReconciliation.sourceId === manual.sourceId ||
    failedReconciliation.sourceId === automatic.sourceId ||
    failedReconciliation.approvalId === manual.approvalId ||
    failedReconciliation.approvalId === automatic.approvalId ||
    failedReconciliation.workflowId === manual.workflowId ||
    failedReconciliation.workflowId === automatic.workflowId ||
    failedReconciliation.reportId === manual.reportId ||
    failedReconciliation.reportId === automatic.reportId
  ) {
    throw new Error('수동·자동·실패 PC 저장 fixture가 분리되지 않았습니다.');
  }
  const manualCommandIds = new Set(manual.commands.map((command) => command.id));
  if (automatic.commands.some((command) => manualCommandIds.has(command.id)))
    throw new Error('수동·자동 PC 저장 fixture가 같은 명령을 사용합니다.');
  const existingCommandIds = new Set([
    ...manual.commands.map((command) => command.id),
    ...automatic.commands.map((command) => command.id),
  ]);
  if (failedReconciliation.commands.some((command) => existingCommandIds.has(command.id)))
    throw new Error('실패 대조 fixture가 기존 명령을 재사용합니다.');
  mkdirSync(directory, { recursive: false, mode: 0o700 });
  const manualFixturePath = resolve(directory, 'pc-manual.json');
  const automaticFixturePath = resolve(directory, 'pc-automatic.json');
  const failedReconciliationFixturePath = resolve(directory, 'pc-failed-reconciliation.json');
  const toFixture = (fixture, makeUnknown) => ({
    run_id: runId,
    workflowId: fixture.workflowId,
    reportId: fixture.reportId,
    approvalId: fixture.approvalId,
    deviceId: fixture.deviceId,
    sourceId: fixture.sourceId,
    commands: fixture.commands.map((command, index) => ({
      ...command,
      status: makeUnknown && index === 0 ? 'unknown' : command.status,
    })),
  });
  writeFileSync(manualFixturePath, JSON.stringify(toFixture(manual, true)), {
    mode: 0o600,
    flag: 'wx',
  });
  writeFileSync(automaticFixturePath, JSON.stringify(toFixture(automatic, false)), {
    mode: 0o600,
    flag: 'wx',
  });
  writeFileSync(
    failedReconciliationFixturePath,
    JSON.stringify(toFixture(failedReconciliation, true)),
    { mode: 0o600, flag: 'wx' },
  );
  const env = {
    E2E_BASE_URL: base,
    E2E_INPUT_SOURCE_ID: source.id,
    E2E_PC_WORKFLOW_ID: manual.workflowId,
    E2E_APPROVAL_ID: manual.approvalId,
    E2E_REPORT_ID: manual.reportId,
    E2E_PRIVATE_ATTACHMENT_ID: manual.privateAttachment.id,
    E2E_PENDING_REVIEW_ID: pending.review.id,
    E2E_PC_DEVICE_ID: manual.deviceId,
    E2E_PC_SOURCE_ID: manual.sourceId,
    E2E_PC_COMMANDS_FIXTURE: manualFixturePath,
    E2E_PC_MANUAL_FIXTURE: manualFixturePath,
    E2E_PC_AUTOMATIC_FIXTURE: automaticFixturePath,
    E2E_PC_FAILED_RECONCILIATION_FIXTURE: failedReconciliationFixturePath,
    E2E_LOCAL_TEST_LOGIN: '1',
    E2E_ALLOW_MUTATIONS: '1',
  };
  for (const [role, actor] of Object.entries(actors)) {
    const file = resolve(directory, `${role}.json`);
    writeFileSync(file, JSON.stringify(actor.storageState), { mode: 0o600, flag: 'wx' });
    env[`E2E_${role.toUpperCase()}_STATE`] = file;
  }
  writeFileSync(resolve(directory, 'environment.json'), JSON.stringify(env), {
    mode: 0o600,
    flag: 'wx',
  });
  return {
    env,
    heartbeat: async () => {
      await Promise.all(
        [manual.deviceId, automatic.deviceId, failedReconciliation.deviceId].map((deviceId) =>
          author('POST', '/devices/heartbeat', { device_id: deviceId }),
        ),
      );
    },
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.env.E2E_ALLOW_MUTATIONS !== '1')
    throw new Error('E2E_ALLOW_MUTATIONS=1이 필요한 격리 전용 명령입니다.');
  const fixture = await prepareFixture(
    process.env.E2E_BASE_URL,
    process.env.HAEJWO_E2E_RUN_ID,
    resolve(process.env.E2E_FIXTURE_DIR || '.e2e', process.env.HAEJWO_E2E_RUN_ID || 'invalid'),
  );
  const registrationOnly = process.argv.includes('--run-template-registration');
  const runCore = process.argv.includes('--run-core');
  if (registrationOnly && runCore) throw new Error('두 E2E 실행 범위는 함께 지정할 수 없습니다.');
  if (process.argv.includes('--run') || registrationOnly || runCore) {
    const { spawn } = await import('node:child_process');
    const interval = setInterval(() => void fixture.heartbeat().catch(() => {}), 20000);
    const specs = registrationOnly
      ? ['tests/e2e/template-registration.spec.ts']
      : runCore
        ? [
            'tests/e2e/product.spec.ts',
            'tests/e2e/role-access.spec.ts',
            'tests/e2e/session-expired-requests.spec.ts',
          ]
        : ['--grep-invert', 'ops-(admin|auth|support)[.]spec'];
    const child = spawn(
      'npm',
      [
        'run',
        'test:e2e',
        '--',
        ...specs,
      ],
      {
        env: {
          ...process.env,
          ...fixture.env,
          E2E_TEMPLATE_REGISTRATION: registrationOnly ? '1' : '0',
        },
        cwd: resolve('apps/user'),
        stdio: 'inherit',
      },
    );
    await new Promise((resolve) => {
      child.on('exit', (code) => {
        clearInterval(interval);
        process.exitCode = code ?? 1;
        resolve();
      });
      child.on('error', () => {
        clearInterval(interval);
        process.exitCode = 1;
        resolve();
      });
    });
  } else console.log('격리 fixture 준비 완료 (세션 파일은 .e2e/에만 저장).');
}
