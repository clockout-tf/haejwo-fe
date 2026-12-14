import { createHash, randomUUID } from 'node:crypto';
import { expect, request } from '@playwright/test';
import type {
  Company,
  CompanyDocumentResult,
  Dashboard,
  JobList,
  MyCompanyList,
  Report,
  StartResult,
  Template,
  TemplateList,
  User,
  Workflow,
} from '@/shared/api/generated/types';
import { type Actor, until } from './actor';

export async function companyDocxTemplate(
  actor: Actor,
  renderedDashboard?: Dashboard,
): Promise<Template> {
  const dashboard = renderedDashboard ?? (await actor.call<Dashboard>('GET', '/dashboard'));
  const personalIds = new Set<string>();
  let cursor: string | null | undefined;
  do {
    const query = new URLSearchParams({ limit: '100' });
    if (cursor) query.set('cursor', cursor);
    const page = await actor.call<TemplateList>('GET', `/templates/mine?${query}`);
    for (const template of page.items) personalIds.add(template.id);
    cursor = page.next_cursor;
  } while (cursor);
  const allowed = dashboard.templates.filter(
    (template) =>
      (template.definition_format ?? 'docx_v1') === 'docx_v1' &&
      template.catalog_visibility !== 'excluded' &&
      (template.owner ? template.owner.kind === 'public' : !personalIds.has(template.id)),
  );
  const requestedId = process.env.E2E_TEMPLATE_ID;
  const selected = requestedId
    ? allowed.find((template) => template.id === requestedId)
    : (allowed
        .filter((template) => template.template_key === 'weekly_report')
        .sort((first, second) => second.version - first.version)[0] ?? allowed[0]);
  if (!selected)
    throw new Error('회사 시험에 사용할 활성 공용 DOCX 양식과 E2E_TEMPLATE_ID를 확인하세요.');
  return selected;
}

export async function createCompany(
  origin: string,
  storageState: string,
  name: string,
  adminId: string,
) {
  const operator = await request.newContext({ baseURL: origin, storageState });
  try {
    const me = await operator.get('/api/v1/me', { maxRedirects: 0 });
    const csrf = me.headers()['x-csrf-token'];
    const identity = (await me.json()).data;
    expect(
      me.ok() && identity.is_service_admin && identity.email.endsWith('@example.test') && !!csrf,
    ).toBe(true);
    const response = await operator.post('/api/v1/ops/companies', {
      headers: { Origin: origin, 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
      data: { name, initial_admin_id: adminId, quota_bytes: 50_000_000 },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(201);
    return ((await response.json()) as { data: Company }).data;
  } finally {
    await operator.dispose();
  }
}

export async function createVacantCompanyFixture(
  origin: string,
  operatorState: string,
  owner: Actor,
  reader: Actor,
  activeAdmin: Actor,
  ownerEmail: string,
) {
  if (
    new Set([owner.id, reader.id, activeAdmin.id]).size !== 3 ||
    !/^vacancy-owner-[0-9a-f]{32}@example[.]test$/.test(ownerEmail)
  ) {
    throw new Error('이번 공석 시험 전용 관리자만 탈퇴할 수 있습니다.');
  }
  const nonce = randomUUID().slice(0, 8);
  const active = await createCompany(
    origin,
    operatorState,
    `활성 회사 시험 ${nonce}`,
    activeAdmin.id,
  );
  const vacant = await createCompany(origin, operatorState, `공석 회사 시험 ${nonce}`, owner.id);
  const addReader = (company: Company) => ({
    expected_company_revision: company.revision,
    expected_member_revision: null,
    active: true,
    is_admin: false,
  });
  await activeAdmin.call(
    'PUT',
    `/admin/companies/${active.id}/members/${reader.id}`,
    addReader(active),
  );
  const adminPath = `/admin/companies/${vacant.id}`;
  await owner.call('PUT', `${adminPath}/members/${reader.id}`, addReader(vacant));
  const bytes = Buffer.from('공석 시험 회사가 보존할 주간 업무 실제 원문입니다.');
  const upload = await owner.call<{ id: string }>(
    'POST',
    '/uploads',
    {
      purpose: 'company_library',
      filename: `vacancy-${nonce}.txt`,
      media_type: 'text/plain',
      size_bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      owner: { kind: 'company', company_id: vacant.id },
    },
    201,
  );
  await owner.call('PUT', `/uploads/${upload.id}/content`, bytes);
  const companyRevision = async () => {
    const list = await owner.call<MyCompanyList>('GET', '/companies/mine');
    const current = list.items.find((scope) => scope.company.id === vacant.id);
    if (!current?.membership.is_admin) throw new Error('시험 관리자의 회사 권한이 없습니다.');
    return current.company.revision;
  };
  const material = await owner.call<CompanyDocumentResult>(
    'POST',
    `${adminPath}/documents`,
    {
      upload_id: upload.id,
      org_id: null,
      title: `공석 시험 원문 ${nonce}`,
      expected_company_revision: await companyRevision(),
    },
    201,
  );
  const grant = async (resourceKind: 'document' | 'report', resourceId: string, userId: string) =>
    owner.call('PUT', `${adminPath}/grants`, {
      resource_kind: resourceKind,
      resource_id: resourceId,
      user_id: userId,
      role: 'reader',
      active: true,
      expected_company_revision: await companyRevision(),
    });
  await grant('document', material.document_id, owner.id);
  const template = await companyDocxTemplate(owner);
  const started = await owner.call<StartResult>(
    'POST',
    '/workflows',
    {
      template_id: template.id,
      source_ids: [],
      input_modes: ['direct'],
      work_context: { kind: 'company', company_id: vacant.id, org_id: null },
    },
    201,
  );
  const runPath = `/runs/${started.run.id}`;
  await owner.call(
    'POST',
    `${runPath}/inputs`,
    {
      source_kind: 'company_library',
      company_document_version_id: material.version_id,
    },
    201,
  );
  await owner.call('POST', `${runPath}/input-selection/complete`, { input_modes: ['direct'] });
  const reportId = await until(
    async () => {
      const jobs = await owner.call<JobList>('GET', `${runPath}/jobs`);
      const failed = jobs.items.find((job) => job.status === 'failed' || job.status === 'blocked');
      if (failed) throw new Error(`회사 보고서 Worker 실패 ${failed.kind}/${failed.error?.code}`);
      if (!jobs.items.some((job) => job.kind === 'check_report' && job.status === 'succeeded'))
        return;
      const workflow = await owner.call<Workflow>('GET', `/workflows/${started.workflow.id}`);
      return workflow.latest_report_id || undefined;
    },
    '회사 보고서 생성 Worker 및 검수 Worker',
    45_000,
  );
  const reportPath = `/reports/${reportId}`;
  const revision = (await owner.call<Report>('GET', reportPath)).current_revision;
  if (!revision) throw new Error('회사가 생성한 보고서의 정식 버전이 없습니다.');
  expect((await reader.api.get(`/api/v1${reportPath}`)).status()).toBe(404);
  await grant('report', reportId, reader.id);
  expect((await reader.call<Report>('GET', reportPath)).current_revision?.id).toBe(revision.id);
  const withdrawing = await owner.call<User>('GET', '/me');
  expect(withdrawing.id === owner.id && withdrawing.email === ownerEmail).toBe(true);
  const impact = await owner.call<{ id: string; impact_digest: string }>(
    'POST',
    '/deletions/preview',
    {
      target_kind: 'account',
      target_id: owner.id,
      scope: 'account',
    },
  );
  await owner.call(
    'POST',
    `/deletions/${impact.id}/confirm`,
    {
      impact_digest: impact.impact_digest,
      confirmed: true,
      team_dispositions: [],
      remember_scope: false,
    },
    202,
  );
  const memberships = await reader.call<MyCompanyList>('GET', '/companies/mine');
  expect(memberships.items).toContainEqual(
    expect.objectContaining({
      company: expect.objectContaining({ id: vacant.id, status: 'admin_vacant' }),
    }),
  );
  expect(memberships.items).toContainEqual(
    expect.objectContaining({
      company: expect.objectContaining({ id: active.id, status: 'active' }),
    }),
  );
  expect((await reader.call<Report>('GET', reportPath)).current_revision?.id).toBe(revision.id);
  return { activeId: active.id, vacantId: vacant.id, reportId, revisionId: revision.id };
}
