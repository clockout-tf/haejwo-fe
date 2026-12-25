/** 격리 E2E 전용: 테스트 세션 파일로 실제 API를 호출해 시나리오 자료를 만든다. */
import { createHash, randomUUID } from 'node:crypto';
import { type APIRequestContext, request } from '@playwright/test';
import type {
  Dashboard,
  EditSession,
  OutputList,
  Report,
  ReviewSummary,
  Revision,
  Run,
  StartInput,
  StartResult,
  Template,
  User,
  Workflow,
} from '@/shared/api/generated/types';
import { verifyIsolatedServer } from './isolation';

export type Actor = {
  id: string;
  api: APIRequestContext;
  call: <T>(method: string, path: string, body?: unknown, expected?: number) => Promise<T>;
  dispose: () => Promise<void>;
};

type ActorRole = 'admin' | 'reviewer' | 'author' | 'assignee' | 'recipient';

export async function actor(storageState: string, expectedRole: ActorRole): Promise<Actor> {
  return isolatedActor(storageState, `${expectedRole}@example.test`);
}

export async function isolatedActor(storageState: string, expectedEmail: string): Promise<Actor> {
  const apiBaseUrl =
    process.env.E2E_API_BASE_URL || process.env.E2E_BASE_URL || 'http://localhost:3000';
  const base = await verifyIsolatedServer(apiBaseUrl, process.env.HAEJWO_E2E_RUN_ID);
  const api = await request.newContext({
    baseURL: base,
    storageState,
    extraHTTPHeaders: {
      Origin: new URL(process.env.E2E_BASE_URL || base).origin,
    },
  });
  const me = await api.get('/api/v1/me');
  const csrf = me.headers()['x-csrf-token'];
  const user = ((await me.json()) as { data?: User }).data;
  if (
    !me.ok() ||
    !csrf ||
    !user?.id ||
    !expectedEmail.endsWith('@example.test') ||
    user.email !== expectedEmail
  ) {
    await api.dispose();
    throw new Error('격리 역할 검증 실패');
  }
  const call = async <T>(
    method: string,
    path: string,
    body?: unknown,
    expected = 200,
  ): Promise<T> => {
    const headers: Record<string, string> = {
      'X-CSRF-Token': csrf,
      'Idempotency-Key': randomUUID(),
    };
    if (body !== undefined)
      headers['Content-Type'] = Buffer.isBuffer(body)
        ? 'application/octet-stream'
        : 'application/json';
    const response = await api.fetch(`/api/v1${path}`, {
      method,
      headers,
      data: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body),
      maxRedirects: 0,
    });
    if (response.status() !== expected) {
      let code = 'unknown';
      try {
        code = (await response.json()).error?.code || code;
      } catch {
        /* 응답 본문은 출력하지 않는다 */
      }
      throw new Error(`${method} ${path}: ${response.status()}, ${code}`);
    }
    return ((await response.json()) as { data: T }).data;
  };
  return { id: user.id, api, call, dispose: () => api.dispose() };
}

export async function until<T>(
  fn: () => Promise<T | false | undefined>,
  label: string,
  ms = 120000,
) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const result = await fn();
    if (result) return result;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`시나리오 자료 대기 시간 초과: ${label}`);
}

/** 작성자의 빈 활성 슬롯에서 보고서를 만들고 검토자에게 독립 검토를 요청한다. */
export async function createPendingReview(
  author: Actor,
  reviewerId: string,
  title: string,
  onRunCreated?: (runId: string) => void,
  preferredTemplateKey?: string,
) {
  const dashboard = await author.call<Dashboard>('GET', '/dashboard');
  if (dashboard.active_run) throw new Error('작성자 활성 업무가 비어 있어야 합니다.');
  const requestedTemplateId = process.env.E2E_TEMPLATE_ID;
  const template = requestedTemplateId
    ? dashboard.templates.find((candidate) => candidate.id === requestedTemplateId)
    : preferredTemplateKey
      ? dashboard.templates.find((candidate) => candidate.template_key === preferredTemplateKey)
      : (dashboard.templates.find(
          (candidate) =>
            candidate.template_key === 'weekly_report' &&
            (candidate.definition_format ?? 'docx_v1') === 'docx_v1',
        ) ?? dashboard.templates[0]);
  if (!template) {
    throw new Error(
      requestedTemplateId
        ? 'E2E_TEMPLATE_ID가 작성자에게 활성화된 양식 UUID와 일치하지 않습니다.'
        : preferredTemplateKey
          ? '시험에 사용할 명시된 양식 키가 작성자에게 활성화되어 있지 않습니다.'
          : '작성자에게 사용할 수 있는 양식이 없습니다.',
    );
  }
  const started = await author.call<StartResult>(
    'POST',
    '/workflows',
    {
      template_id: template.id,
      source_ids: [],
      input_modes: ['direct'],
      ...(template.definition_format === 'flow_v2'
        ? {
            work_context: { kind: 'personal' },
            completion_policy: 'independent_review',
          }
        : {}),
    } satisfies StartInput,
    201,
  );
  const run = started.run.id;
  onRunCreated?.(run);
  const bytes = Buffer.from(`격리 경합 시험: ${title}`);
  const item = await author.call<{ id: string }>(
    'POST',
    `/runs/${run}/inputs`,
    { source_kind: 'direct', client_filename: 'scenario.txt' },
    201,
  );
  const upload = await author.call<{ id: string }>(
    'POST',
    '/uploads',
    {
      purpose: 'input',
      size_bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      filename: 'scenario.txt',
      media_type: 'text/plain',
      run_id: run,
      input_id: item.id,
    },
    201,
  );
  await author.call('PUT', `/uploads/${upload.id}/content`, bytes);
  await author.call(
    'POST',
    `/inputs/${item.id}/upload`,
    { upload_id: upload.id, initial_classification: 'L1' },
    202,
  );
  await author.call('POST', `/runs/${run}/input-selection/complete`, { input_modes: ['direct'] });
  const reportId = await until(async () => {
    const state = await author.call<Run>('GET', `/runs/${run}`);
    if (state.status === 'blocked') throw new Error(`보고서 생성 중단: ${state.blocked_stage}`);
    if (state.status !== 'editing') return false;
    return (await author.call<Workflow>('GET', `/workflows/${started.workflow.id}`))
      .latest_report_id;
  }, 'report generation');
  const current = (await author.call<Report>('GET', `/reports/${reportId}`)).current_revision;
  if (!current) throw new Error('생성된 정식 버전이 없습니다.');
  await author.call('PUT', `/reports/${reportId}/reviewer`, {
    reviewer_id: reviewerId,
    expected_revision_id: current.id,
  });
  const submitted = await submitRevisionForReview(author, reportId, current, title);
  return { ...submitted, workflowId: started.workflow.id, runId: run };
}

/** 반려된 보고서를 새 정식 버전으로 고쳐 같은 검토자에게 다시 요청한다. */
export async function resubmitForReview(author: Actor, reportId: string, title: string) {
  const current = (await author.call<Report>('GET', `/reports/${reportId}`)).current_revision;
  if (!current) throw new Error('재요청할 정식 버전이 없습니다.');
  return submitRevisionForReview(author, reportId, current, title);
}

async function submitRevisionForReview(
  author: Actor,
  reportId: string,
  base: Revision,
  title: string,
) {
  const visibleSectionIds = await recipientVisibleSectionIds(author, base);
  let revision = base;
  let edit = await author.call<EditSession>(
    'POST',
    `/reports/${reportId}/edits`,
    { expected_revision_id: revision.id, observed_review_id: null, observed_approval_id: null },
    201,
  );
  const draft = edit.draft;
  if (!draft) throw new Error('편집 초안이 없습니다.');
  draft.title = title;
  draft.delivery_config.recipients = [
    {
      email: 'recipient@example.test',
      address_kind: 'to',
      recipient_role: 'recipient',
      visible_section_ids: visibleSectionIds,
      attachment_ref_ids: [],
      required_recipient: true,
    },
  ];
  draft.delivery_config.output_source_ids = [];
  edit = await author.call<EditSession>('PUT', `/edits/${edit.id}/draft`, {
    expected_revision_id: revision.id,
    expected_draft_version: edit.draft_version,
    draft,
  });
  revision = await author.call<Revision>(
    'POST',
    `/edits/${edit.id}/commit`,
    { expected_revision_id: revision.id, expected_draft_version: edit.draft_version },
    201,
  );
  await author.call(
    'POST',
    `/report-revisions/${revision.id}/outputs`,
    { expected_revision_id: revision.id },
    202,
  );
  const outputs = await until(async () => {
    const list = (await author.call<OutputList>('GET', `/report-revisions/${revision.id}/outputs`))
      .items;
    return list.length > 0 && list.every((o) => o.file) && list;
  }, 'PDF outputs');
  const review = await author.call<ReviewSummary>(
    'POST',
    `/reports/${reportId}/review-requests`,
    { expected_revision_id: revision.id, output_ids: outputs.map((x) => x.id) },
    201,
  );
  return { reportId, revisionId: revision.id, reviewId: review.id };
}

async function recipientVisibleSectionIds(author: Actor, revision: Revision): Promise<string[]> {
  if (revision.body && 'sections' in revision.body) {
    const section = revision.body.sections.find((item) => item.id === 'summary');
    const firstSection = section || revision.body.sections[0];
    if (!firstSection) throw new Error('수신 PDF에 표시할 보고서 항목이 없습니다.');
    return [firstSection.id];
  }
  if (!revision.template_id) throw new Error('수신 PDF 양식 정보가 없습니다.');
  const template = await author.call<Template>('GET', `/templates/${revision.template_id}`);
  const firstGroup = template.editor_definition?.document_spec.groups[0];
  if (!firstGroup) throw new Error('수신 PDF에 표시할 공식 양식 그룹이 없습니다.');
  return [firstGroup.id];
}

/** 시작 전 작성자 활성 슬롯이 비어 있는지 확인한다. 앞선 시나리오가 남긴 업무를 원인과 함께 알린다. */
export async function expectFreeSlot(storageState: string, role: ActorRole) {
  const owner = await actor(storageState, role);
  try {
    const { active_run: activeRun } = await owner.call<Dashboard>('GET', '/dashboard');
    if (activeRun)
      throw new Error(
        `앞선 시나리오가 ${role} 활성 업무를 남겼습니다: run ${activeRun.id} (${activeRun.status}/${activeRun.blocked_stage ?? '-'})`,
      );
  } finally {
    await owner.dispose();
  }
}

/** 녹음 시나리오가 만든 녹음과 업무를 성공·실패와 관계없이 정리해 활성 슬롯을 비운다. */
export async function releaseRecordingRun(
  storageState: string,
  role: ActorRole,
  runId: string | undefined,
  recordingId: string | undefined,
) {
  const owner = await actor(storageState, role);
  const failures: unknown[] = [];

  if (recordingId) {
    try {
      const recording = await owner.call<{ status: string }>('GET', `/recordings/${recordingId}`);
      if (recording.status === 'recording' || recording.status === 'uploading')
        await owner.call('POST', `/recordings/${recordingId}/interrupt`, {});
    } catch (error) {
      failures.push(error);
    }
  }

  try {
    await endRunIfActive(owner, runId);
  } catch (error) {
    failures.push(error);
  }

  try {
    await owner.dispose();
  } catch (error) {
    failures.push(error);
  }

  if (failures.length) {
    const details = failures
      .map((error, index) => {
        const message = error instanceof Error ? error.message : String(error);
        return `${String(index + 1)}: ${message}`;
      })
      .join('; ');
    throw new AggregateError(failures, `녹음 및 업무 정리 실패: ${details}`);
  }
}

/** 시나리오가 만든 업무가 아직 활성 슬롯을 차지하면 종료한다. 다른 업무는 건드리지 않는다. */
export async function releaseActiveRun(storageState: string, role: ActorRole, runId?: string) {
  const owner = await actor(storageState, role);
  try {
    await endRunIfActive(owner, runId);
  } finally {
    await owner.dispose();
  }
}

async function endRunIfActive(owner: Actor, runId: string | undefined) {
  if (!runId) return;
  const { active_run: activeRun } = await owner.call<Dashboard>('GET', '/dashboard');
  if (activeRun?.id !== runId) return;
  // 녹음 전사처럼 진행 중인 작업이 있으면 서버가 종료를 409로 미루므로 잠시 다시 시도한다.
  const deadline = Date.now() + 30_000;
  for (;;) {
    try {
      await owner.call('POST', `/runs/${runId}/end`, {});
      break;
    } catch (error) {
      if (!String(error).includes('409') || Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  const after = await owner.call<Dashboard>('GET', '/dashboard');
  if (after.active_run?.id === runId)
    throw new Error(`시나리오 업무를 정리하지 못했습니다: run ${runId}`);
}
