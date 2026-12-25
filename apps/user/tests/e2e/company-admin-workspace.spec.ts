import { expect, type Page, type Route, test } from '@playwright/test';

const firstCompany = '10000000-0000-4000-8000-000000000001';
const otherCompany = '20000000-0000-4000-8000-000000000002';
const admin = '30000000-0000-4000-8000-000000000003';
const last = '40000000-0000-4000-8000-000000000004';
const independentTeam = '51000000-0000-4000-8000-000000000005';
const team = '50000000-0000-4000-8000-000000000005';
const member = {
  user_id: admin,
  display_name: '시험 관리자',
  is_admin: true,
  active: true,
  revision: 1,
};
const companies = [firstCompany, otherCompany].map((id, index) => ({
  company: {
    id,
    quota_bytes: 10000000,
    authz_revision: 1,
    retired_at: null,
    purge_due_at: null,
    name: index ? '두 번째 회사' : '첫 회사',
    status: 'active',
    revision: 1,
  },
  membership: member,
  teams: index ? [] : [{ id: team, name: '개발팀', status: 'active', company_id: id, revision: 1 }],
}));
function reply(route: Route, data: unknown) {
  return route.fulfill({
    headers: { 'x-csrf-token': 'test-csrf' },
    json: { data, request_id: team, server_time: '2026-12-18T00:00:00Z' },
  });
}

async function setup(page: Page, access: 'both' | 'none' | 'error' | 'company', blocked = false) {
  let failing = access === 'error';
  let scheduleAssignee = last;
  const defaults = {
    input_modes: ['direct'],
    recipients: [],
    input_source_ids: [],
    output_source_ids: [],
  };
  await page.route('**/api/v1/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice('/api/v1'.length);
    const send = (data: unknown) => reply(route, data);
    if (path === '/me')
      return send({
        id: admin,
        email: 'test@example.test',
        timezone: 'Asia/Seoul',
        is_service_admin: false,
        display_name: '시험 관리자',
        status: 'active',
        is_org_admin: access === 'both',
        admin_org_ids: access === 'both' ? [independentTeam] : [],
        state_version: 1,
      });
    if (path === '/dashboard') {
      if (failing) return route.fulfill({ status: 503, json: {} });
      return send({
        defaults,
        active_run: null,
        templates: [],
        checklist: [],
        review_pending: [],
        company_contexts:
          access === 'none' ? [] : access === 'company' ? companies.slice(0, 1) : companies,
      });
    }
    if (path === '/settings')
      return send({
        defaults,
        timezone: 'Asia/Seoul',
        settings_version: 1,
        alarm_interval_min: 30,
        all_alerts_excluded: false,
        deletion_default: 'ask',
        version_display: 'numeric',
        guide_progress: { step: 1, completed: true, skipped: false },
        sound_enabled: false,
      });
    if (path === '/sync')
      return send({
        state_version: 1,
        server_time: '2026-12-18T00:00:00Z',
        active_run: null,
        requests: [],
        pending_pc_commands: [],
        review_pending: [],
      });
    const companyPath = `/admin/companies/${firstCompany}`;
    if (path === `/admin/organizations/${independentTeam}/members/lookup`)
      return send({ user_id: admin, membership_state: 'admin', team_revision: 3 });
    if (
      route.request().method() === 'POST' &&
      (path === `${companyPath}/teams` || path === `${companyPath}/teams/attach`)
    )
      return send({ ...companies[0].teams[0], id: independentTeam, name: '시험팀' });
    if (path === `${companyPath}/schedules/${team}/reassign`) {
      scheduleAssignee = route.request().postDataJSON().assignee_user_id;
      return send({
        schedule_id: team,
        assignee_user_id: scheduleAssignee,
        schedule_version: 2,
        enabled: false,
        status: 'paused',
      });
    }
    if (path === `/companies/${firstCompany}/assets`)
      return send({
        items: [
          {
            id: last,
            title: '원본 자료.pdf',
            kind: 'document',
            org_id: null,
            version_id: null,
            expires_at: null,
            access_state: 'active',
          },
        ],
        next_cursor: null,
      });
    if (path === `${companyPath}/assets/delete-preview`)
      return send({
        resource: { id: last, kind: 'document' },
        expected_company_revision: 1,
        impact_digest: 'b'.repeat(64),
        affected_items: 2,
        expires_at: new Date(Date.now() + 600000).toISOString(),
      });
    if (path === `${companyPath}/workflows/${team}/reassign`) {
      blocked = false;
      return send({
        workflow_id: team,
        report_id: null,
        run_id: last,
        title: '매출 현황',
        status: 'editing',
        org_id: null,
        assignee_user_id: last,
        state_version: 2,
        expires_at: '2027-01-01T00:00:00Z',
      });
    }
    if (path === `/runs/${last}`)
      return send({
        id: last,
        workflow_id: team,
        kind: 'initial',
        status: 'blocked',
        blocked_stage: 'assignee_unavailable',
        input_modes: ['direct'],
        period_start: '2026-12-01T00:00:00Z',
        period_end: '2026-12-08T00:00:00Z',
        deadline_at: null,
        slot_held: false,
        state_version: 1,
        input_selection_closed_at: null,
        selection_finalized_at: null,
        input_ready: false,
      });
    if (path === '/schedules')
      return send({
        items: [
          {
            id: team,
            assignee_user_id: scheduleAssignee,
            schedule_version: 1,
            config: {
              frequency: 'weekly',
              weekday: 1,
              period_rule: {},
              enabled: false,
              timezone: 'Asia/Seoul',
              local_time: '09:00',
              defaults: {
                ...defaults,
                work_context: { kind: 'company', company_id: firstCompany, org_id: null },
              },
            },
          },
        ],
        next_cursor: null,
      });
    if (path.endsWith('/teams')) return send({ items: companies[0].teams, next_cursor: null });
    if (path.endsWith('/workflows'))
      return send({
        items: url.searchParams.has('org_id')
          ? []
          : [
              {
                workflow_id: team,
                report_id: null,
                run_id: last,
                title: '매출 현황',
                status: blocked ? 'blocked' : 'editing',
                org_id: null,
                assignee_user_id: blocked ? null : last,
                state_version: 1,
                expires_at: '2027-01-01T00:00:00Z',
              },
            ],
        next_cursor: null,
      });
    if (path === `/admin/companies/${firstCompany}/members`) {
      if (url.searchParams.get('cursor') === 'last')
        return send({
          items: [{ ...member, user_id: last, display_name: '마지막 담당자', is_admin: false }],
          next_cursor: null,
        });
      return send({
        items: [
          member,
          ...Array.from({ length: 99 }, (_, i) => ({
            ...member,
            user_id: `60000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
            display_name: `구성원 ${i}`,
            active: i !== 0,
            is_admin: false,
          })),
        ],
        next_cursor: 'last',
      });
    }
    if (path === `/admin/companies/${otherCompany}/members`)
      return send({ items: [member], next_cursor: null });
    return send({ items: [], next_cursor: null });
  });
  await page.goto('/admin?view=company');
  return () => {
    failing = false;
  };
}

test('101번째 담당자가 목록 조작 없이 일정에 표시된다', async ({ page }) => {
  await setup(page, 'company');
  await page.getByRole('button', { name: '업무와 일정' }).click();
  await expect(page.getByText('담당자 마지막 담당자', { exact: true })).toBeVisible();
  await expect(page.getByText('현재 회사 구성원 아님')).toHaveCount(0);
});
test('관리 권한 조회 실패는 다시 조회할 수 있다', async ({ page }) => {
  const restore = await setup(page, 'error');
  await expect(page.getByText('관리 권한을 확인하지 못했습니다.')).toBeVisible();
  await expect(page.getByText('접근 권한이 없습니다.')).toHaveCount(0);
  restore();
  await page.getByRole('button', { name: '다시 조회' }).click();
  await expect(page.getByLabel('관리할 회사')).toBeVisible();
});
test('관리 권한이 없는 계정에는 관리 기능이 없다', async ({ page }) => {
  await setup(page, 'none');
  await expect(page.getByText('접근 권한이 없습니다.')).toBeVisible();
  await expect(page.getByLabel('관리할 회사')).toHaveCount(0);
});
test('겸임 관리자는 제목 아래 링크 없이 사이드바에서 관리 화면을 전환한다', async ({ page }) => {
  await page.setViewportSize({ width: 1165, height: 833 });
  await setup(page, 'both');
  const menu = page.getByRole('navigation', { name: '주 메뉴' });
  const headerLinks = page.locator('.admin-heading').getByRole('link');
  for (const name of ['팀 관리자', '회사 관리자']) {
    const link = menu.getByRole('link', { name: new RegExp(`^${name}`) });
    await link.click();
    await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(headerLinks).toHaveCount(0);
  }
});
test('겸임 관리자가 회사를 바꿀 때 이전 권한 변경을 닫는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 833 });
  await setup(page, 'both');
  await page.getByRole('button', { name: '권한 변경', exact: true }).first().click();
  const role = page.getByRole('dialog', { name: '권한 변경' });
  await expect(role).toContainText('시험 관리자');
  const warning = role.getByText('유일한 회사 관리자입니다. 관리자 추가가 필요합니다.');
  await expect(warning).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(
    await warning.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    }),
  ).toBe(1);
  await expect(role.getByRole('radio', { name: /^회사 관리자/ })).toBeChecked();
  await expect(role.getByRole('radio', { name: /^구성원/ })).toBeDisabled();
  await expect(role.getByRole('button', { name: '소속 해제' })).toBeDisabled();
  await expect(role.getByRole('button', { name: '변경 사항 저장' })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await role.getByRole('button', { name: '취소' }).click();
  await expect(role).toBeHidden();
  await page.getByLabel('관리할 회사').selectOption(otherCompany);
  await expect(page.getByRole('button', { name: '권한 변경', exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: '소속 해제' })).toHaveCount(0);
});

test('회사 한 곳은 이름만 보이고 소속 해제자는 권한을 변경할 수 없다', async ({ page }) => {
  await setup(page, 'company');
  await expect(page.locator('.admin-company-name')).toHaveText('첫 회사');
  await expect(page.getByRole('combobox', { name: '관리할 회사' })).toHaveCount(0);
  const inactive = page.locator('.company-member-line[data-active=false]');
  await expect(inactive).toContainText('소속 해제');
  await expect(inactive.getByRole('button')).toHaveCount(0);
  await page.getByText('개발팀', { exact: true }).first().click();
  await expect(page.getByLabel('팀 구성원 이메일')).toBeVisible();
});

test('기간별 업무 목록이 같은 조건으로 다시 조회되고 팀과 날짜가 함께 적용된다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1165, height: 833 });
  await setup(page, 'company');
  await page.getByRole('button', { name: '업무와 일정' }).click();
  const panel = page
    .locator('.panel')
    .filter({ has: page.getByRole('heading', { name: '기간별 회사 업무' }) });
  const table = panel.getByRole('table', { name: '회사 업무 목록' });
  await expect(table).toContainText('매출 현황');
  await expect(table).toContainText('마지막 담당자');
  const submit = panel.getByRole('button', { name: '업무 현황 조회' });
  const alignment = await panel
    .locator('.company-work-filters :is(input,select,button)')
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().bottom));
  expect(alignment).toHaveLength(4);
  expect(Math.max(...alignment) - Math.min(...alignment)).toBeLessThan(1);
  const refresh = page.waitForRequest(/\/workflows\?/);
  await submit.click();
  await refresh;
  await expect(panel.getByText(/조회 완료/)).toBeVisible();
  await panel.getByLabel('업무 생성 시작일').fill('2026-12-10');
  await panel.getByLabel('업무 생성 종료일').fill('2026-12-10');
  await panel.getByRole('combobox', { name: '조회할 팀' }).selectOption(team);
  const request = page.waitForRequest(/\/workflows\?/);
  await submit.click();
  const params = new URL((await request).url()).searchParams;
  expect(params.get('start_at')).toBe('2026-12-09T15:00:00.000Z');
  expect(params.get('end_at')).toBe('2026-12-10T15:00:00.000Z');
  expect(params.get('org_id')).toBe(team);
  await expect(table).toHaveCount(0);
  await expect(panel.getByText('선택한 기간과 팀에 해당하는 업무가 없습니다.')).toBeVisible();
  await expect(panel.getByText(/적용 중|해결 필요 업무 보기/)).toHaveCount(0);
});

test('팀 등록과 편입은 독립된 모달에서만 입력하고 선택한 회사를 확인한다', async ({ page }) => {
  await setup(page, 'both');
  const create = page.getByRole('button', { name: '팀 등록', exact: true });
  await create.click();
  const dialog = page.getByRole('dialog', { name: '팀 등록' });
  await expect(dialog).toContainText('첫 회사');
  await dialog.getByLabel('팀 이름').fill('임시');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await create.click();
  await expect(dialog.getByLabel('팀 이름')).toHaveValue('');
  await dialog.getByLabel('팀 이름').fill('시험팀');
  await dialog.getByLabel('첫 팀 관리자').selectOption(admin);
  const creation = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().endsWith('/teams'),
  );
  await dialog.getByRole('button', { name: '회사 팀 등록' }).click();
  expect((await creation).postDataJSON()).toEqual({
    name: '시험팀',
    initial_admin_id: admin,
    expected_company_revision: 1,
  });
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: '독립 팀 편입' }).click();
  const attach = page.getByRole('dialog', { name: '독립 팀 편입' });
  await expect(attach.getByRole('button', { name: '선택 팀 편입' })).toBeDisabled();
  await attach.getByLabel('편입할 독립 팀').selectOption(independentTeam);
  const request = page.waitForRequest((req) => req.url().endsWith('/teams/attach'));
  await attach.getByRole('button', { name: '선택 팀 편입' }).click();
  expect((await request).postDataJSON()).toEqual({
    org_id: independentTeam,
    expected_company_revision: 1,
    expected_org_revision: 3,
  });
  await expect(attach).toBeHidden();
});

test('일정 재배정 창에서 현재 담당자를 제외하고 완료 후 새 담당자를 표시한다', async ({ page }) => {
  await setup(page, 'company');
  await page.getByRole('button', { name: '업무와 일정' }).click();
  const open = page.getByRole('button', { name: '담당자 재배정', exact: true });
  await expect(page.getByLabel('새 일정 담당자')).toHaveCount(0);
  await open.click();
  const dialog = page.getByRole('dialog', { name: '일정 담당자 재배정' });
  await expect(dialog.getByLabel('새 일정 담당자').locator(`option[value="${last}"]`)).toHaveCount(
    0,
  );
  await dialog.getByLabel('새 일정 담당자').selectOption(admin);
  await dialog.getByRole('button', { name: '취소' }).click();
  await open.click();
  await expect(dialog.getByLabel('새 일정 담당자')).toHaveValue('');
  await dialog.getByLabel('새 일정 담당자').selectOption(admin);
  await dialog.getByRole('button', { name: '일정 담당자 재배정', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.company-schedule p')).toHaveText('담당자 시험 관리자');
  await expect(page.locator('.completion-toast')).toBeVisible();
});

test('해결 필요만 볼 때 재배정된 업무가 사라져도 완료 토스트는 남는다', async ({ page }) => {
  await setup(page, 'company', true);
  await page.getByRole('button', { name: '업무와 일정' }).click();
  await page.getByLabel('해결 필요만 보기').check();
  const assignee = page
    .getByRole('row', { name: /매출 현황/ })
    .getByRole('cell')
    .last();
  const select = assignee.getByRole('combobox', { name: '새 담당자', exact: true });
  const reassign = assignee.getByRole('button', { name: '업무 담당자 재배정' });
  await expect(reassign).toBeDisabled();
  await expect(select).toHaveValue('');
  await select.selectOption(last);
  await reassign.click();
  await expect(page.getByText('해결이 필요한 업무가 없습니다.')).toBeVisible();
  await expect(page.locator('.completion-toast')).toContainText(
    '새 담당자가 업무를 인수할 수 있습니다.',
  );
  await expect(page.locator('.completion-toast')).toBeVisible();
  await expect(page.locator('.company-work-table .notice')).toHaveCount(0);
});

test('자료별 관리와 접근 권한 창을 구분하고 미리보기에서 삭제를 실행하지 않는다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 833 });
  const requests: string[] = [];
  page.on('request', (req) => {
    if (req.method() !== 'GET' && req.url().includes('/assets/'))
      requests.push(new URL(req.url()).pathname);
  });
  await setup(page, 'company');
  await page.getByRole('button', { name: '자료와 양식' }).click();
  await page.locator('.company-asset').getByRole('button', { name: '관리', exact: true }).click();
  const management = page.getByRole('dialog', { name: '자료 관리' });
  await management.getByRole('button', { name: '접근 권한 관리' }).click();
  const access = page.getByRole('dialog', { name: '접근 권한 관리' });
  await expect(access).toContainText('원본 자료.pdf');
  await expect(management).toBeHidden();
  await expect(access.getByRole('button', { name: '권한 부여' })).toBeDisabled();
  await access.getByRole('button', { name: '관리로 돌아가기' }).click();
  await management.getByRole('button', { name: '삭제 영향 미리보기' }).click();
  const preview = page.getByRole('dialog', { name: '삭제 영향 미리보기' });
  await expect(management).toBeHidden();
  await expect(preview).toContainText('원본 자료.pdf');
  await expect(preview.getByRole('status')).toContainText('삭제 영향 2건');
  await expect(preview.getByRole('status')).toContainText('미리보기 유효 기한');
  await expect(preview.getByRole('button', { name: '삭제 요청' })).toBeEnabled();
  await preview.getByRole('button', { name: '관리로 돌아가기' }).click();
  await expect(management).toBeVisible();
  await page.keyboard.press('Escape');
  expect(requests).toEqual([`/api/v1/admin/companies/${firstCompany}/assets/delete-preview`]);
});

test('삭제 미리보기 기한이 지나면 삭제 요청을 차단한다', async ({ page }) => {
  await page.clock.install();
  await setup(page, 'company');
  await page.getByRole('button', { name: '자료와 양식' }).click();
  await page.locator('.company-asset').getByRole('button', { name: '관리', exact: true }).click();
  await page.getByRole('button', { name: '삭제 영향 미리보기' }).click();
  const preview = page.getByRole('dialog', { name: '삭제 영향 미리보기' });
  const request = preview.getByRole('button', { name: '삭제 요청' });
  await expect(request).toBeEnabled();
  await page.clock.fastForward('10:01');
  await expect(request).toBeDisabled();
  await expect(preview.getByRole('status')).toContainText('유효 기한이 지났거나');
  await preview.getByRole('button', { name: '관리로 돌아가기' }).click();
  await expect(page.getByRole('button', { name: '삭제 영향 미리보기' })).toBeEnabled();
});

test('회사 자료 등록 폼에서 파일 이름을 수정하고 등록 방법을 바꿔도 입력을 보존한다', async ({
  page,
}) => {
  await setup(page, 'company');
  const file = { name: '정산.txt', mimeType: 'text/plain', buffer: Buffer.from('정산 안내') };
  const upload = {
    id: last,
    declared_bytes: file.buffer.length,
    reserved_bytes: file.buffer.length,
    purpose: 'company_library',
    filename: file.name,
    media_type: file.mimeType,
    run_id: null,
    target_id: null,
    input_id: null,
    expires_at: '2027-02-01T00:00:00Z',
  };
  let digest = '';
  await page.route('**/api/v1/uploads', (route) => {
    const body = route.request().postDataJSON();
    expect(body.owner).toEqual({ kind: 'company', company_id: firstCompany });
    digest = body.sha256;
    return reply(route, { ...upload, status: 'reserved', actual_bytes: null, sha256: null });
  });
  await page.route(`**/api/v1/uploads/${last}/content`, (route) =>
    reply(route, {
      ...upload,
      status: 'staged',
      actual_bytes: file.buffer.length,
      sha256: digest,
    }),
  );
  const url = `**/api/v1/admin/companies/${firstCompany}/documents`;
  await page.route(url, (route) =>
    reply(route, { document_id: admin, version_id: team, job_id: null }),
  );
  await page.getByRole('button', { name: '자료와 양식' }).click();
  await page.getByRole('button', { name: '회사 자료 등록' }).click();
  const dialog = page.getByRole('dialog', { name: '회사 자료 등록' });
  const title = dialog.getByLabel('자료 이름');
  const submit = dialog.getByRole('button', { name: '자료 등록', exact: true });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel('회사 자료 파일').setInputFiles(file);
  await expect(title).toHaveValue(file.name);
  await title.fill('  ');
  await expect(submit).toBeDisabled();
  await title.fill('정산 안내');
  await dialog.getByRole('button', { name: '개인 자료 복제' }).click();
  await expect(dialog.getByText('복제할 수 있는 직접 입력 자료가 없습니다.')).toBeVisible();
  await expect(title).toBeHidden();
  await dialog.getByRole('button', { name: '파일 업로드' }).click();
  await expect(title).toHaveValue('정산 안내');
  const request = page.waitForRequest(url);
  await submit.click();
  await expect(dialog).toBeHidden();
  expect((await request).postDataJSON()).toEqual({
    title: '정산 안내',
    upload_id: last,
    org_id: null,
    expected_company_revision: 1,
  });
});

test('회사 백업 복원은 세 파일과 복원 방식을 확인하고 취소 시 입력을 지운다', async ({ page }) => {
  await setup(page, 'company');
  await page.getByRole('button', { name: '자료와 양식' }).click();
  const open = page.getByRole('button', { name: '회사 백업 복원', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: '회사 백업 복원' });
  const json = { name: '자료.json', mimeType: 'application/json', buffer: Buffer.from('{}') };
  await dialog.getByLabel('구조화 JSON (필수)').setInputFiles(json);
  await dialog.getByLabel('서명 목록 (필수)').setInputFiles({ ...json, name: '서명.json' });
  await dialog.getByLabel('복원 동작').selectOption('keep_existing');
  const verify = dialog.getByRole('button', { name: '서명 백업 검증' });
  await expect(verify).toBeDisabled();
  await dialog
    .getByLabel('PDF (필수)')
    .setInputFiles({ name: '자료.pdf', mimeType: 'application/pdf', buffer: Buffer.from('예시') });
  await expect(verify).toBeEnabled();
  await dialog.getByLabel('복원 동작').selectOption('use_imported');
  const restore = dialog.getByRole('button', { name: '서명 백업 복원' });
  await expect(restore).toBeEnabled();
  await dialog.getByRole('button', { name: '취소' }).click();
  await open.click();
  await expect(dialog.getByLabel('구조화 JSON (필수)')).toHaveValue('');
  await expect(restore).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

for (const unknown of [2, 0]) {
  test(`AI 토큰 집계 기간과 미확인 ${unknown}건 표시를 정렬한다`, async ({ page }) => {
    await setup(page, 'company');
    const end = '2026-12-19T04:00:00Z';
    await page.route(`**/admin/companies/${firstCompany}/usage?*`, (route) =>
      reply(route, {
        company_id: firstCompany,
        as_of: end,
        storage: { used_bytes: 100, reserved_bytes: 0, quota_bytes: 10000 },
        ai: {
          start_at: '2026-12-17T04:00:00Z',
          end_at: end,
          confirmed_input_tokens: 126000,
          confirmed_output_tokens: 10500,
          confirmed_cost_microusd: 6500000,
          reserved_cost_microusd: 0,
          unknown_attempt_count: unknown,
          coverage: unknown ? 'partial' : 'complete',
        },
      }),
    );
    await page.getByRole('button', { name: '사용량', exact: true }).click();
    const count = page.getByText(`미확인 ${unknown}건`, { exact: true });
    await expect(count).toBeVisible();
    const status = page.locator('.company-usage-summary');
    await expect(status).toHaveCSS('text-align', 'right');
    await expect(status).toContainText(unknown ? '일부 집계' : '집계 완료');
    const color = await count.evaluate((el) => getComputedStyle(el).color);
    const base = await status.evaluate((el) => getComputedStyle(el).color);
    expect(color !== base).toBe(unknown > 0);
    const heading = await page.getByRole('heading', { name: 'AI 토큰 사용량' }).boundingBox();
    const period = await page.locator('.company-usage-heading time').last().boundingBox();
    expect(
      heading && period && Math.abs(heading.y + heading.height / 2 - period.y - period.height / 2),
    ).toBeLessThan(2);
  });
}
