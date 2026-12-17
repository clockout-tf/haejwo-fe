import { expect, test } from '@playwright/test';
import type { CompanyAssetList, Dashboard } from '@/shared/api/generated/types';
import { isolatedActor } from './support/actor';
import { createVacantCompanyFixture } from './support/company-fixture';
import { verifyIsolatedServer } from './support/isolation';

test('회사 전환과 관리자 공석에서 허용된 기존 보고서 읽기 전용 UI를 확인한다', async ({
  browser,
}, testInfo) => {
  test.setTimeout(105_000);
  const base = process.env.E2E_BASE_URL;
  const operatorBase = process.env.E2E_OPERATOR_BASE_URL;
  const operatorState = process.env.E2E_OPS_STATE;
  const readerState = process.env.E2E_COMPANY_VACANCY_READER_STATE;
  const readerEmail = process.env.E2E_COMPANY_VACANCY_READER_EMAIL;
  const ownerState = process.env.E2E_COMPANY_VACANCY_OWNER_STATE;
  const ownerEmail = process.env.E2E_COMPANY_VACANCY_OWNER_EMAIL;
  const activeState = process.env.E2E_COMPANY_VACANCY_ACTIVE_STATE;
  const activeEmail = process.env.E2E_COMPANY_VACANCY_ACTIVE_EMAIL;
  if (
    !base ||
    !operatorBase ||
    !operatorState ||
    !readerState ||
    !readerEmail ||
    !ownerState ||
    !ownerEmail ||
    !activeState ||
    !activeEmail ||
    process.env.E2E_COMPANY_VACANCY !== '1' ||
    process.env.E2E_ALLOW_MUTATIONS !== '1'
  )
    throw new Error('run_ops_e2e.mjs --company-vacancy-only로 격리 시험을 실행하세요.');
  const runId = process.env.HAEJWO_E2E_RUN_ID;
  const [baseURL, operatorOrigin] = await Promise.all([
    verifyIsolatedServer(base, runId),
    verifyIsolatedServer(operatorBase, runId),
  ]);
  expect(baseURL).not.toBe(operatorOrigin);
  const member = await isolatedActor(readerState, readerEmail);
  const owner = await isolatedActor(ownerState, ownerEmail);
  const activeAdmin = await isolatedActor(activeState, activeEmail);
  const context = await browser.newContext({
    baseURL,
    storageState: readerState,
    viewport: { width: 390, height: 844 },
  });
  context.setDefaultTimeout(10_000);
  try {
    const fixture = await createVacantCompanyFixture(
      operatorOrigin,
      operatorState,
      owner,
      member,
      activeAdmin,
      ownerEmail,
    );
    await testInfo.attach('company-vacancy-fixture', {
      body: JSON.stringify(fixture),
      contentType: 'application/json',
    });
    await member.call('PUT', '/settings/guide-progress', {
      step: 1,
      completed: false,
      skipped: true,
    });
    const dashboard = await member.call<Dashboard>('GET', '/dashboard');
    expect(dashboard.active_run, '시험 작성자의 활성 슬롯이 비어 있어야 합니다.').toBeNull();
    const scopes = dashboard.company_contexts?.filter((scope) => scope.membership.active) ?? [];
    const active = scopes.find(
      ({ company }) => company.status === 'active' && company.id === fixture.activeId,
    );
    const vacant = scopes.find(
      ({ company }) => company.status === 'admin_vacant' && company.id === fixture.vacantId,
    );
    if (!active || !vacant)
      throw new Error(
        '시험 작성자가 활성 회사와 관리자 공석 회사에 각각 활성 소속으로 준비돼 있어야 합니다.',
      );

    const assets = await member.call<CompanyAssetList>(
      'GET',
      `/companies/${vacant.company.id}/assets?kind=report&limit=50`,
    );
    const readable = assets.items.find(
      (asset) =>
        asset.id === fixture.reportId && asset.kind === 'report' && asset.access_state === 'active',
    );
    if (!readable)
      throw new Error('공석 회사의 기존 보고서에 읽기 권한을 부여한 실제 fixture가 필요합니다.');

    const page = await context.newPage();
    await page.goto('/');
    const picker = page.getByRole('combobox', { name: '업무 소유 범위', exact: true });
    await picker.selectOption(active.company.id);
    await expect(picker).toHaveValue(active.company.id);
    await expect(page.getByRole('combobox', { name: '회사 팀', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '자료로 시작', exact: true })).toBeEnabled();

    await picker.selectOption(vacant.company.id);
    await expect(picker).toHaveValue(vacant.company.id);
    const readOnly = page.getByRole('region', { name: '회사 기록 읽기 전용', exact: true });
    await expect(readOnly).toBeVisible();
    await expect(page.getByRole('button', { name: '자료로 시작', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: '녹음으로 시작', exact: true })).toBeDisabled();

    await readOnly.getByRole('link', { name: readable.title, exact: true }).click();
    await expect(page.getByText('회사 기록 읽기 전용', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '보고서 수정', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '명시 복원', exact: true })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: '업무 단계 이동' })).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('vacant-company-readonly-mobile.png') });
  } finally {
    await Promise.allSettled([
      context.close(),
      member.dispose(),
      owner.dispose(),
      activeAdmin.dispose(),
    ]);
  }
});
