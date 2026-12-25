import { createHash, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type {
  CompanyAssetList,
  CompanyDocumentResult,
  Dashboard,
  DocumentList,
  InputList,
  StartResult,
} from '@/shared/api/generated/types';
import { type Actor, actor, until } from './support/actor';
import { createCompany } from './support/company-fixture';
import { verifyIsolatedServer } from './support/isolation';

async function createPersonalDocument(owner: Actor, filename: string) {
  const dashboard = await owner.call<Dashboard>('GET', '/dashboard');
  expect(dashboard.active_run, '회사 복제 시험 계정에 다른 활성 업무가 없어야 합니다.').toBeNull();
  const template = dashboard.templates.find((entry) => entry.definition_format !== 'flow_v2');
  if (!template) throw new Error('시험 관리자에게 기존 보고 양식이 필요합니다.');
  const { run } = await owner.call<StartResult>(
    'POST',
    '/workflows',
    {
      template_id: template.id,
      source_ids: [],
      input_modes: ['direct'],
    },
    201,
  );
  try {
    const bytes = Buffer.from('격리 시험에서만 사용하는 회사 사본 원본입니다.');
    const input = await owner.call<{ id: string }>(
      'POST',
      `/runs/${run.id}/inputs`,
      {
        source_kind: 'direct',
        client_filename: filename,
      },
      201,
    );
    const upload = await owner.call<{ id: string }>(
      'POST',
      '/uploads',
      {
        purpose: 'input',
        size_bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        filename,
        media_type: 'text/plain',
        run_id: run.id,
        input_id: input.id,
      },
      201,
    );
    await owner.call('PUT', `/uploads/${upload.id}/content`, bytes);
    await owner.call(
      'POST',
      `/inputs/${input.id}/upload`,
      { upload_id: upload.id, initial_classification: 'L1' },
      202,
    );
    const version = await until(
      async () => {
        const result = await owner.call<InputList>('GET', `/runs/${run.id}/inputs`);
        const attached = result.items.find((entry) => entry.id === input.id);
        if (attached?.status === 'failed') throw new Error(`원본 추출 실패 ${attached.error_code}`);
        return attached?.document_version_id || undefined;
      },
      '회사 복제 시험의 개인 원본 버전',
      25_000,
    );
    const documents = await owner.call<DocumentList>('GET', '/documents?limit=100');
    const document = documents.items.find((entry) => entry.latest_version_id === version);
    if (!document) throw new Error('현재 관리자 본인의 직접 입력 자료가 없습니다.');
    expect(document.copy_to_company_allowed).toBe(true);
    return { id: document.id, title: document.title, version };
  } finally {
    await owner.call('POST', `/runs/${run.id}/end`, {});
  }
}

test('AT-C11 개인 원본의 지정 버전을 명시 확인하여 회사 사본으로 등록한다', async ({
  browser,
}, testInfo) => {
  test.setTimeout(90_000);
  const {
    E2E_BASE_URL,
    E2E_OPERATOR_BASE_URL,
    E2E_OPS_STATE,
    E2E_RECIPIENT_STATE,
    HAEJWO_E2E_RUN_ID,
  } = process.env;
  if (
    !E2E_BASE_URL ||
    !E2E_OPERATOR_BASE_URL ||
    !E2E_OPS_STATE ||
    !E2E_RECIPIENT_STATE ||
    process.env.E2E_ALLOW_MUTATIONS !== '1'
  ) {
    throw new Error('격리 회원·운영 포트, 운영자와 가상 수신자 세션 및 변경 허용을 지정합니다.');
  }
  const [baseURL, operatorOrigin] = await Promise.all([
    verifyIsolatedServer(E2E_BASE_URL, HAEJWO_E2E_RUN_ID),
    verifyIsolatedServer(E2E_OPERATOR_BASE_URL, HAEJWO_E2E_RUN_ID),
  ]);
  expect(baseURL).not.toBe(operatorOrigin);
  const admin = await actor(E2E_RECIPIENT_STATE, 'recipient');
  const context = await browser.newContext({ baseURL, storageState: E2E_RECIPIENT_STATE });
  context.setDefaultTimeout(10_000);
  try {
    const nonce = randomUUID().slice(0, 8);
    const company = await createCompany(
      operatorOrigin,
      E2E_OPS_STATE,
      `C11 복제 시험 ${nonce}`,
      admin.id,
    );
    const source = await createPersonalDocument(admin, `c11-${nonce}.txt`);
    const page = await context.newPage();
    await page.goto('/admin?view=company');
    const picker = page.getByRole('combobox', { name: '관리할 회사', exact: true });
    const name = page.locator('.admin-company-name');
    await expect(name.or(picker)).toBeVisible();
    if (await picker.isVisible()) await picker.selectOption(company.id);
    else await expect(name).toHaveText(`C11 복제 시험 ${nonce}`);
    await page.getByRole('button', { name: '자료와 양식' }).click();
    const assets = page.locator('section.panel').filter({
      has: page.getByRole('heading', { name: '회사 자료실', exact: true }),
    });
    await assets.getByRole('button', { name: '회사 자료 등록', exact: true }).click();
    await assets.getByRole('button', { name: '개인 자료 복제', exact: true }).click();
    await assets
      .getByRole('combobox', { name: '복제할 개인 자료', exact: true })
      .selectOption(source.id);
    const submit = assets.getByRole('button', { name: '회사 소유 사본 등록', exact: true });
    await expect(submit).toBeDisabled();
    await assets.getByRole('checkbox', { name: /선택한 버전의 사본을/ }).check();
    const copying = page.waitForResponse(
      (reply) =>
        reply.request().method() === 'POST' &&
        new URL(reply.url()).pathname === `/api/v1/admin/companies/${company.id}/documents/copy`,
    );
    await submit.click();
    const response = await copying;
    expect(response.status()).toBe(201);
    expect(response.request().postDataJSON()).toMatchObject({
      source_document_version_id: source.version,
      expected_company_revision: company.revision,
      confirm_company_copy: true,
    });
    const copied = ((await response.json()) as { data: CompanyDocumentResult }).data;
    expect(copied.document_id).not.toBe(source.id);
    expect(copied.version_id).not.toBe(source.version);
    const companyAssets = await admin.call<CompanyAssetList>(
      'GET',
      `/companies/${company.id}/assets?kind=document`,
    );
    expect(companyAssets.items).toContainEqual(
      expect.objectContaining({
        id: copied.document_id,
        version_id: copied.version_id,
        title: source.title,
      }),
    );
    await expect(
      assets.getByText(`${company.name} 라이브러리에 사본을 등록했습니다.`),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('company-copy-desktop.png'),
      fullPage: true,
    });
  } finally {
    await context.close();
    await admin.dispose();
  }
});
