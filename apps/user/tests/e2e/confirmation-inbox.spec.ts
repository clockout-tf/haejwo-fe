import { expect, test } from '@playwright/test';
import dashboard from '../../mock/fixtures/getDashboard.json';
import user from '../../mock/fixtures/getMe.json';
import settings from '../../mock/fixtures/getSettings.json';
import sync from '../../mock/fixtures/getSync.json';
import type { Confirmation, Request } from '../../src/shared/api/generated/types';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const response = (data: unknown) => ({
  json: { data, request_id: user.id, server_time: sync.server_time, state_version: 1 },
  headers: { 'x-csrf-token': 'test-csrf' },
});
const kinds = ['receipt', 'backup', 'review', 'revision'] as const;
const requests: Request[] = kinds.map((kind, i) => ({
  id: id(10 + i),
  subject_id: id(20 + i),
  kind,
  status: i ? 'closed' : 'open',
  deadline_at: null,
  next_notify_at: null,
  allowed_action: kind,
  workflow_id: null,
  warning_kind: null,
  acknowledged_at: null,
  completed_at: null,
}));
const states = ['unconfirmed', 'excluded', 'confirmed', 'unavailable'] as const;
const records: Confirmation[] = states.map((classification, i) => ({
  id: id(30 + i),
  request_id: requests[i].id,
  user_id: user.id,
  classification,
  opportunity_at: i === 0 ? '2026-12-16T00:00:00Z' : null,
  confirmed_at: i === 2 ? '2026-12-16T01:00:00Z' : null,
  confirmation_kind: i === 2 ? 'explicit' : null,
  exclusion_reason: i === 1 ? 'absence' : null,
}));

test.beforeEach(async ({ page }) => {
  const fixtures = new Map<string, unknown>([
    ['/api/v1/me', user],
    ['/api/v1/dashboard', { ...dashboard, company_contexts: [] }],
    [
      '/api/v1/settings',
      { ...settings, guide_progress: { ...settings.guide_progress, completed: true } },
    ],
    ['/api/v1/sync', sync],
    ['/api/v1/requests', { items: requests, next_cursor: null }],
  ]);
  await page.route('**/api/v1/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/v1/confirmations') {
      const next = url.searchParams.get('cursor') === 'next';
      return route.fulfill(
        response({
          items: next ? records.slice(2) : records.slice(0, 2),
          next_cursor: next ? null : 'next',
        }),
      );
    }
    return route.fulfill(response(fixtures.get(url.pathname) ?? { items: [], next_cursor: null }));
  });
});

test('알림 목록은 업무를 열지 않고 상태와 시각을 구분하고 다음 기록을 이어서 표시한다', async ({
  page,
}) => {
  const opened: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/requests/')) opened.push(req.url());
  });
  await page.setViewportSize({ width: 1165, height: 833 });
  await page.goto('/?view=confirmations');
  const inbox = page.getByRole('region', { name: '내 알림' });
  await expect(inbox.getByRole('button', { name: '보고서 확인' })).toBeVisible();
  await inbox.getByRole('button', { name: /백업/ }).click();
  const detail = inbox.getByRole('region', { name: '알림 상세' });
  await expect(detail).toContainText('부재 기간');
  await expect(detail).not.toContainText('미확인');
  await inbox.getByRole('button', { name: '더 보기' }).click();
  await expect(inbox.getByRole('listitem')).toHaveCount(4);
  await inbox.getByRole('button', { name: /보고서 검토/ }).click();
  await expect(detail).toContainText('직접 확인');
  await expect(detail).toContainText('오전 10:00');
  await inbox.getByRole('button', { name: /반려 수정/ }).click();
  await expect(detail).toContainText('확인 불가');
  await expect(inbox).not.toContainText(/제외 사유 없음|absence|T01:00/);
  expect(opened).toEqual([]);
});

test('모바일에서 기록별 정정 사유를 유지하고 선택한 기록에만 제출한다', async ({ page }) => {
  const submissions: unknown[] = [];
  await page.route('**/confirmations/*/correction-requests', (route) => {
    const request = route.request();
    submissions.push([new URL(request.url()).pathname, request.postDataJSON()]);
    return route.fulfill(
      response({
        id: id(80),
        confirmation_id: id(30),
        status: 'pending',
        reason: '확인 시각 정정',
        created_at: sync.server_time,
      }),
    );
  });
  await page.setViewportSize({ width: 390, height: 833 });
  await page.goto('/?view=confirmations');
  const inbox = page.getByRole('region', { name: '내 알림' });
  await inbox.getByRole('button', { name: /수신 확인/ }).click();
  await inbox.getByRole('group').getByText('정정 요청', { exact: true }).click();
  const submit = inbox.getByRole('button', { name: '정정 요청 제출' });
  await inbox.getByLabel('정정 사유').fill('   ');
  await expect(submit).toBeDisabled();
  await inbox.getByLabel('정정 사유').fill('확인 시각 정정');
  await inbox.getByText('목록으로').click();
  await inbox.getByRole('button', { name: /백업/ }).click();
  await inbox.getByRole('group').getByText('정정 요청', { exact: true }).click();
  await expect(inbox.getByLabel('정정 사유').filter({ visible: true })).toHaveValue('');
  await inbox.getByText('목록으로').click();
  await inbox.getByRole('button', { name: /수신 확인/ }).click();
  await submit.click();
  await expect(inbox.getByText('정정 요청을 접수했습니다.')).toBeVisible();
  expect(submissions).toEqual([
    [`/api/v1/confirmations/${id(30)}/correction-requests`, { reason: '확인 시각 정정' }],
  ]);
});

test('알림 조회 실패 후 다시 조회하면 빈 목록을 구분한다', async ({ page }) => {
  // 미리 불러오기가 먼저 요청할 수 있어 횟수가 아니라 사용자가 다시 조회할 때 복구한다.
  let recovered = false;
  await page.route('**/api/v1/confirmations*', (route) => {
    if (recovered) return route.fulfill(response({ items: [], next_cursor: null }));
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/?view=confirmations');
  const inbox = page.getByRole('region', { name: '내 알림' });
  await expect(inbox.getByRole('alert')).toBeVisible();
  recovered = true;
  await inbox.getByRole('button', { name: '다시 조회' }).click();
  await expect(inbox.getByText('받은 알림이 없습니다.')).toBeVisible();
});

test('문의는 다섯 건씩 표시되고 상세에서 원래 페이지로 돌아간다', async ({ page }) => {
  const tickets = Array.from({ length: 12 }, (_, i) => ({
    id: id(50 + i),
    status: 'open',
    type: '이용 문의',
    body: `등록한 문의 ${i + 1}`,
    replies: [],
  }));
  await page.route('**/api/v1/support/tickets**', (route) => {
    const url = new URL(route.request().url());
    const ticket = tickets.find((row) => url.pathname.endsWith(row.id));
    if (ticket) return route.fulfill(response(ticket));
    const next = url.searchParams.get('cursor') === 'next';
    return route.fulfill(
      response({
        items: next ? tickets.slice(10) : tickets.slice(0, 10),
        next_cursor: next ? null : 'next',
      }),
    );
  });
  await page.goto('/support');
  const table = page.getByRole('table', { name: '내 문의 목록' });
  const pages = page.getByRole('navigation', { name: '문의 페이지' });
  await expect(table.getByRole('button')).toHaveCount(5);
  await pages.getByRole('button', { name: '3' }).click();
  await expect(table.getByRole('button')).toHaveCount(2);
  await pages.getByRole('button', { name: '이전 페이지' }).click();
  await table.getByText('등록한 문의 7').click();
  await expect(table).toHaveCount(0);
  await expect(page.getByRole('region', { name: '문의 상세' })).toContainText('등록한 문의 7');
  await page.getByRole('button', { name: '목록으로' }).click();
  await expect(pages.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page');
  await expect(table.getByRole('button')).toHaveCount(5);
});

test('알림함에서 증빙 관리 폼을 열고 작성 중인 내용과 알림 선택을 유지한다', async ({ page }) => {
  const request: Request = {
    ...requests[1],
    kind: 'evidence',
    status: 'open',
    allowed_action: 'evidence',
  };
  const task = {
    id: request.subject_id,
    approval_id: id(91),
    assignee_id: user.id,
    judge_id: null,
    conditions: {
      description: '매출 증빙',
      required_information: [],
      allow_links: true,
      rule_key: 'manual',
      rule_parameters: {},
    },
    deadline_at: null,
    status: 'waiting',
    revision_id: id(92),
    action_key: 'evidence',
    activated_at: sync.server_time,
    activated_by_message_id: id(93),
  };
  let verified = 0;
  const submissions: unknown[] = [];
  await page.route('**/api/v1/requests?*', (route) =>
    route.fulfill(response({ items: [requests[0], request], next_cursor: null })),
  );
  await page.route(`**/api/v1/requests/${request.id}`, (route) => {
    verified++;
    return route.fulfill(response(verified === 1 ? request : { ...request, status: 'closed' }));
  });
  await page.route('**/api/v1/evidence-tasks**', (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith(`/${task.id}/submissions`)) {
      if (req.method() === 'POST') {
        const body = req.postDataJSON();
        submissions.push(body);
        return route.fulfill(
          response({
            links: body.links,
            description: body.description,
            values: body.values,
            id: id(94),
            task_id: task.id,
            submitted_by: user.id,
            submitted_at: sync.server_time,
          }),
        );
      }
      return route.fulfill(response({ items: [], next_cursor: null }));
    }
    return route.fulfill(
      response(path.endsWith(`/${task.id}`) ? task : { items: [task], next_cursor: null }),
    );
  });
  await page.goto('/?view=confirmations');
  const row = page.getByRole('button', { name: /매출 증빙/ });
  await row.click();
  expect(verified).toBe(0);
  const open = page.getByRole('button', { name: '증빙 작성' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: '매출 증빙' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\?view=confirmations$/);
  await expect(page.getByRole('list', { name: '후속 업무 증빙 목록' })).toHaveCount(0);
  await dialog.getByLabel(/완료 내용/).fill('실적 정리 완료');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '계속 작성' }).click();
  await dialog.getByRole('button', { name: '증빙 제출' }).click();
  await expect(dialog).toContainText('증빙을 제출했습니다.');
  expect(submissions).toEqual([
    { approval_id: task.approval_id, links: [], description: '실적 정리 완료', values: {} },
  ]);
  await dialog.getByRole('button', { name: /닫기/ }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await open.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '증빙 요청이 변경되었습니다.',
  );
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\?view=confirmations$/);
});
