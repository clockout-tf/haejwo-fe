import { expect, type Page, test } from '@playwright/test';
import type { Report, Run, Workflow } from '@/shared/api/generated/types';
import dashboard from '../../mock/fixtures/getDashboard.json';
import me from '../../mock/fixtures/getMe.json';
import settings from '../../mock/fixtures/getSettings.json';
import sync from '../../mock/fixtures/getSync.json';

const now = '2026-12-19T00:00:00Z';
const runId = '11111111-1111-4111-8111-111111111111';
const workflowId = '22222222-2222-4222-8222-222222222222';
const reportId = '33333333-3333-4333-8333-333333333333';
const revisionId = '44444444-4444-4444-8444-444444444444';
const workflow: Workflow = {
  id: workflowId,
  owner_id: me.id,
  active_run_id: runId,
  latest_report_id: reportId,
  created_at: now,
};
const run: Run = {
  id: runId,
  workflow_id: workflowId,
  kind: 'initial',
  status: 'editing',
  input_modes: ['direct'],
  period_start: now,
  period_end: '2026-12-20T00:00:00Z',
  deadline_at: null,
  slot_held: true,
  state_version: 1,
  input_selection_closed_at: null,
  selection_finalized_at: null,
  input_ready: true,
};
const report: Report = {
  id: reportId,
  workflow_id: workflowId,
  latest_revision_id: revisionId,
  state_version: 1,
  reviewer_assignment: null,
  classification: {
    current_classification: 'L1',
    effective_classification: 'L1',
    confirmation_state: 'confirmed',
    owner_only_read: false,
    sole_viewer_user_id: null,
    policy_version: 1,
  },
  current_revision: {
    id: revisionId,
    report_id: reportId,
    version_no: 1,
    display_label: null,
    title: '영업 보고서',
    body: { sections: [], followups: [] },
    parent_revision_id: null,
    expires_at: '2027-03-19T00:00:00Z',
    delivery_config: {
      recipients: [
        {
          email: 'sales@example.test',
          address_kind: 'to',
          recipient_role: 'recipient',
          visible_section_ids: [],
          attachment_ref_ids: [],
        },
      ],
      attachment_ref_ids: [],
      output_format: 'pdf',
      output_source_ids: [],
    },
  },
};

async function mockWorkspace(page: Page, items: Workflow[]) {
  const data = new Map<string, unknown>([
    ['me', me],
    ['dashboard', dashboard],
    ['settings', settings],
    ['sync', sync],
    ['workflows', { items, next_cursor: null }],
    [`runs/${runId}`, run],
    [`reports/${reportId}`, report],
  ]);
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1/'.length);
    if (path === 'events') return route.fulfill({ contentType: 'text/event-stream', body: '' });
    return route.fulfill({
      json: {
        data: data.get(path) ?? { items: [], next_cursor: null },
        request_id: runId,
        server_time: now,
      },
    });
  });
}

test('전달 대상 창은 키보드 초점을 유지하고 닫으면 열었던 버튼으로 복귀한다', async ({ page }) => {
  await mockWorkspace(page, [workflow]);
  await page.goto('/?view=active');
  const trigger = page.getByRole('button', { name: /전달 예정/ });
  const dialog = page.getByRole('dialog', { name: '전달 대상' });
  await trigger.press('Enter');
  const close = dialog.getByRole('button', { name: '닫기' });
  await expect(close).toBeFocused();
  await expect(dialog).toContainText('sales@example.test');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.dblclick();
  await expect(dialog).toBeVisible();
  await close.click();
  await expect(trigger).toBeFocused();
});

test('모바일에서 보고서 조회를 다시 시도하고 동작 줄이기를 적용한다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 833 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockWorkspace(page, [workflow]);
  await page.route(`**/reports/${reportId}*`, (route) => route.abort(), { times: 1 });
  await page.goto('/?view=active');
  await page.getByRole('button', { name: '보고서 다시 조회' }).click();
  await page.getByRole('button', { name: /전달 예정/ }).click();
  const dialog = page.getByRole('dialog', { name: '전달 대상' });
  await expect(dialog).toHaveCSS('animation-name', 'none');
  await expect(dialog).toBeInViewport();
});

test('진행 중인 업무가 없으면 빈 상태를 표시한다', async ({ page }) => {
  await mockWorkspace(page, []);
  await page.goto('/?view=active');
  await expect(page.getByText('진행 중인 업무가 없습니다.')).toBeVisible();
});
