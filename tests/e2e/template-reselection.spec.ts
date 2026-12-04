import { expect, test } from '@playwright/test';

const templateId = '326839cf-2180-4d4a-9264-6100925d1862';
const scheduleId = '9d06d06c-45d2-4a08-88b7-980fbe99c771';
const occurrenceId = '1706d7d5-59d7-426c-ad76-8df0359e76bc';
const template = {
  id: templateId,
  template_key: 'test-own',
  version: 1,
  title: '내 테스트 양식',
  schema: {},
};
const sharedTemplate = {
  ...template,
  id: 'd06f778d-10c7-4b9f-84b2-3b878ae0ab11',
  template_key: 'shared-test',
  title: '공용 테스트 양식',
};

async function login(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByText('로컬 가상 계정 (외부 연동 없음)').click();
  await page.getByRole('button', { name: '가상 계정 로그인' }).click();
  await expect(page.getByRole('heading', { name: '업무 데스크', exact: true })).toBeVisible();
}

test('개인 목록 오류가 발생하면 공용 양식 분류를 보류한다', async ({ page }) => {
  await login(page);
  await page.route('**/api/v1/dashboard', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.templates.push(template, sharedTemplate);
    await route.fulfill({ response, json: body });
  });
  await page.route('**/api/v1/templates/mine**', (route) =>
    route.fulfill({ status: 500, body: '{}' }),
  );
  await page.goto('/mypage?section=report');
  const publicPanel = page
    .getByRole('heading', { name: '공용 양식' })
    .locator('xpath=ancestor::section[1]');
  await expect(
    page.getByText('개인 양식 목록을 모두 확인한 후 공용 양식을 표시합니다.'),
  ).toBeVisible();
  await expect(publicPanel.getByText('내 테스트 양식')).toHaveCount(0);
  await expect(publicPanel.getByText('공용 테스트 양식')).toHaveCount(0);
  await page.unrouteAll({ behavior: 'wait' });
});

test('개인 양식 enabled 상태를 표시하고 공용 목록에서 제외한다', async ({ page }) => {
  await login(page);
  await page.route('**/api/v1/dashboard', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.templates.push(template, sharedTemplate);
    await route.fulfill({ response, json: body });
  });
  await page.route('**/api/v1/templates/mine**', (route) =>
    route.fulfill({
      json: {
        data: { items: [{ ...template, enabled: false }], next_cursor: null },
        request_id: occurrenceId,
        server_time: '2026-12-04T00:00:00Z',
      },
    }),
  );
  await page.goto('/mypage?section=report');
  const personal = page.getByRole('region', { name: '내 테스트 양식 버전 목록' });
  await expect(personal.getByText('사용 중지').first()).toBeVisible();
  await expect(personal.getByRole('button', { name: '다시 사용' })).toBeVisible();
  const publicPanel = page
    .getByRole('heading', { name: '공용 양식' })
    .locator('xpath=ancestor::section[1]');
  await expect(publicPanel.getByText('내 테스트 양식')).toHaveCount(0);
  await expect(publicPanel.getByText('공용 테스트 양식')).toBeVisible();
  await page.unrouteAll({ behavior: 'wait' });
});

test('재선택 안내에서 양식과 미실행 회차 적용 범위를 선택한다', async ({ page }) => {
  await login(page);
  let submitted: unknown;
  const config = {
    frequency: 'daily',
    timezone: 'Asia/Seoul',
    local_time: '09:00',
    period_rule: {},
    defaults: {
      template_id: templateId,
      recipients: [],
      input_source_ids: [],
      output_source_ids: [],
      input_modes: ['direct'],
    },
    enabled: true,
  };
  const schedule = { id: scheduleId, schedule_version: 3, config };
  await page.route('**/api/v1/schedules', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.items = [schedule];
    body.data.next_cursor = null;
    await route.fulfill({ response, json: body });
  });
  await page.route(`**/api/v1/schedules/${scheduleId}/occurrences**`, (route) =>
    route.fulfill({
      json: {
        data: {
          items: [
            {
              id: occurrenceId,
              schedule_id: scheduleId,
              scheduled_at: '2026-12-04T01:00:00Z',
              period_start: '2026-12-03T01:00:00Z',
              period_end: '2026-12-04T01:00:00Z',
              status: 'queued',
              workflow_id: null,
              template_action_required: true,
            },
          ],
          next_cursor: null,
        },
        request_id: occurrenceId,
        server_time: '2026-12-04T00:00:00Z',
      },
    }),
  );
  await page.route(`**/api/v1/schedules/${scheduleId}`, async (route) => {
    submitted = route.request().postDataJSON();
    await route.fulfill({
      json: {
        data: { ...schedule, schedule_version: 4 },
        request_id: occurrenceId,
        server_time: '2026-12-04T00:00:00Z',
      },
    });
  });
  await page.route('**/api/v1/dashboard', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.templates = [template];
    await route.fulfill({ response, json: body });
  });
  await page.goto('/mypage?section=report');
  await page.getByRole('button', { name: '일정 설정 / 회차' }).click();
  await expect(
    page.getByText('기존 양식을 사용할 수 없어 이 회차의 양식을 다시 선택해야 합니다.'),
  ).toBeVisible();
  await page.getByRole('button', { name: '양식 다시 선택' }).click();
  const panel = page.getByRole('region', { name: '예약 양식 다시 선택' });
  await panel.getByLabel('사용할 양식').selectOption(templateId);
  await expect(panel.getByRole('button', { name: '양식 변경' })).toBeDisabled();
  await panel.getByLabel('예정·대기 중인 모든 회차에도 적용').check();
  await panel.getByRole('button', { name: '양식 변경' }).click();
  await expect
    .poll(() => submitted)
    .toEqual({ expected_schedule_version: 3, apply_template_to_pending: true, config });
  await page.unrouteAll({ behavior: 'wait' });
});
