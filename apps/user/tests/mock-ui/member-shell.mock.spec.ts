import { expect, type Page, test } from '@playwright/test';

const taskId = (n: number) => `11111111-1111-4111-8111-11111111111${n}`;
const envelope = (data: unknown) => ({
  data,
  request_id: 'mock',
  server_time: '2026-12-25T00:00:00Z',
});

async function mockEvidence(page: Page) {
  const me = await (await page.request.get('/api/v1/me')).json();
  const items = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    id: taskId(n),
    approval_id: taskId(9),
    assignee_id: me.data.id,
    judge_id: null,
    status: 'waiting',
    deadline_at: '2026-12-30T09:00:00Z',
    revision_id: taskId(9),
    action_key: `action-${n}`,
    activated_at: '2026-12-24T00:00:00Z',
    activated_by_message_id: taskId(9),
    conditions: {
      description: `증빙 업무 ${n}`,
      rule_key: 'delivery',
      rule_parameters: { require_description: true, require_link: false },
      required_information: [],
      allow_links: true,
    },
  }));
  await page.route(/\/api\/v1\/evidence-tasks/, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const task = items.find((item) => path.includes(item.id));
    if (route.request().method() === 'POST')
      return route.fulfill({
        status: 201,
        json: envelope({
          id: taskId(9),
          task_id: task?.id,
          submitted_by: me.data.id,
          links: [],
          description: '제출',
          values: {},
          submitted_at: '2026-12-25T00:00:00Z',
        }),
      });
    if (path.endsWith('/submissions'))
      return route.fulfill({ json: envelope({ items: [], next_cursor: null }) });
    return route.fulfill({ json: envelope(task ?? { items, next_cursor: null }) });
  });
}
const menu = (page: Page, name: string) =>
  page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name }).click();

for (const path of [
  '/',
  '/?view=history',
  '/?view=calendar',
  `/?panel=request&id=${taskId(1)}`,
  '/mypage',
]) {
  test(`${path}에서 「새 업무」를 누르면 새 업무 칸으로 간다`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole('button', { name: /^새 업무/ }).click();
    await expect(page.getByRole('heading', { name: '업무 데스크', level: 1 })).toBeVisible();
    await expect(page.locator('#new-work')).toBeFocused();
  });
}

test('작성 중인 증빙은 다른 메뉴에 다녀와도 남고, 버리거나 제출하면 지워진다', async ({ page }) => {
  await mockEvidence(page);
  await page.goto('/?view=evidence');
  const entry = (n: number) => page.getByRole('button', { name: `증빙 업무 ${n}` });
  const description = page.getByRole('textbox', { name: /완료 내용/ });
  await entry(1).click();
  await description.fill('작성 중인 내용');
  await menu(page, '보고서 보관함');
  await expect(page.getByRole('heading', { name: '보고서 보관함', level: 1 })).toBeVisible();
  await menu(page, '마이페이지');
  await expect(page.getByRole('heading', { name: '마이페이지', level: 1 })).toBeVisible();
  await menu(page, '증빙 관리');
  await expect(description).toHaveValue('작성 중인 내용');

  await entry(2).click();
  await page.getByRole('button', { name: '입력 내용 버리기' }).click();
  await expect(description).toHaveValue('');
  await entry(1).click();
  await expect(description).toHaveValue('');

  await description.fill('제출할 내용');
  await page.getByRole('button', { name: '증빙 제출' }).click();
  await expect(page.getByText('증빙을 제출했습니다.')).toBeVisible();
  await menu(page, '보고서 보관함');
  await menu(page, '증빙 관리');
  await expect(page.getByText('왼쪽 목록에서 업무를 고르면')).toBeVisible();
});

test('작성 중인 증빙이 있을 때만 새로고침 전에 묻는다', async ({ page }) => {
  await mockEvidence(page);
  await page.goto('/?view=evidence');
  const asked: string[] = [];
  page.on('dialog', (dialog) => {
    asked.push(dialog.type());
    void dialog.accept();
  });
  await page.getByRole('button', { name: '증빙 업무 1' }).click();
  await page.reload();
  expect(asked).toEqual([]);
  await page.getByRole('button', { name: '증빙 업무 1' }).click();
  await page.getByRole('textbox', { name: /완료 내용/ }).fill('작성 중');
  await page.reload();
  expect(asked).toEqual(['beforeunload']);
});

test('좁은 화면에서 증빙을 고르면 상세가 화면 안에 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockEvidence(page);
  await page.goto('/?view=evidence');
  await page.getByRole('button', { name: '증빙 업무 1' }).click();
  await expect(page.locator('#evidence-task-title')).toBeInViewport();
});

test('검토 목록을 모르는 동안 배너는 화면 제목과 설명만 보여 준다', async ({ page }) => {
  await page.goto('/theme');
  await page.locator('.hz-theme-card').filter({ hasText: '하늘·주황' }).click();
  let respond = () => {};
  const held = new Promise<void>((resolve) => {
    respond = resolve;
  });
  await page.route('**/api/v1/dashboard*', async (route) => {
    await held;
    await route.fulfill({ status: 500, json: {} });
  });
  await page.goto('/review');
  const banner = page.getByTestId('sub-banner');
  await expect(banner).toContainText('검토 대기함');
  await expect(banner).toContainText('나에게 배정된 검토만 보여요.');
  await expect(banner).not.toContainText('검토할 보고서가 없어요');
  respond();
  await expect(banner).not.toContainText('검토할 보고서가 없어요');
});

/** Mock 서버 응답의 일부만 바꿔 화면 상태를 만든다. */
async function patch(page: Page, path: RegExp, change: (data: Record<string, unknown>) => object) {
  await page.route(path, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const body = await response.json();
    return route.fulfill({
      response,
      json: { ...body, data: { ...body.data, ...change(body.data) } },
    });
  });
}
const quietGuide = (page: Page, more: object = {}) =>
  patch(page, /\/api\/v1\/settings$/, () => ({
    guide_progress: { step: 1, completed: false, skipped: true },
    ...more,
  }));
const review = (n: number) => ({
  workflow_id: taskId(3),
  reviewer_id: taskId(4),
  config_digest: 'a'.repeat(64),
  output_ids: [taskId(5)],
  decision_reason: null,
  rejected_section_ids: [],
  decided_by: null,
  decided_at: null,
  id: `22222222-2222-4222-8222-2222222222${String(n).padStart(2, '0')}`,
  report_id: taskId(1),
  revision_id: taskId(1),
  title: `검토할 보고서 ${n}`,
  requested_at: '2026-12-24T00:00:00Z',
  status: 'pending',
  editing: false,
});

test('보관함에서 보기를 바꿔 목록에서 빠진 보고서는 상세도 닫힌다', async ({ page }) => {
  const received = [1, 2].map((n) => ({
    recipient_id: taskId(n),
    approval_id: taskId(3),
    revision_id: taskId(4),
    pdf: {
      id: taskId(5),
      filename: '보고서.pdf',
      media_type: 'application/pdf',
      size_bytes: 10,
      sha256: 'a'.repeat(64),
      expires_at: '2027-12-24T00:00:00Z',
    },
    permitted_attachments: [],
    title: `받은 보고서 ${n}`,
    confirmed_at: n === 2 ? '2026-12-24T00:00:00Z' : null,
    viewed_at: '2026-12-24T00:00:00Z',
    expires_at: '2027-12-24T00:00:00Z',
  }));
  await page.route(/\/api\/v1\/received-reports/, (route) => {
    const path = new URL(route.request().url()).pathname;
    const one = received.find((item) => path.includes(item.recipient_id));
    return route.fulfill({
      json: envelope(one ?? { items: received, next_cursor: null }),
    });
  });
  await page.goto('/?view=library');
  const filter = page.getByRole('group', { name: '받은 보고서 보기' });
  const empty = page.getByText('왼쪽 목록에서 보고서를 고르면');
  await page.getByRole('button', { name: /받은 보고서 1/ }).click();
  await expect(empty).toBeHidden();
  await filter.getByRole('button', { name: /^수신 확인 완료/ }).click();
  await expect(page.getByRole('button', { name: /받은 보고서 1/ })).toHaveCount(0);
  await expect(empty).toBeVisible();
  await page.locator('.hz-library-list').getByRole('button').click();
  await filter.getByRole('button', { name: /^받은 보고서/ }).click();
  await expect(empty).toBeHidden();
});

test('데스크의 진행 중 건수는 대시보드만 따르고 전체 업무 목록을 부르지 않는다', async ({
  page,
}) => {
  const lists: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/workflows') lists.push(request.url());
  });
  await patch(page, /\/api\/v1\/dashboard/, () => ({ active_run: null, review_pending: [] }));
  await page.goto('/');
  await expect(page.getByRole('link', { name: /진행 중 0/ })).toBeVisible();
  await expect(page.getByText('지금 할 일이 없어요.')).toBeVisible();
  await menu(page, '내 체크리스트');
  await expect(page.getByRole('heading', { name: '내 체크리스트', level: 1 })).toBeVisible();
  expect(lists).toEqual([]);
});

test('모바일 메뉴는 키보드로 열고 돌고 Esc로 닫을 수 있다', async ({ page }) => {
  await quietGuide(page);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: '메뉴 열기' });
  const side = page.locator('#app-navigation');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(side.getByRole('link', { name: '업무 데스크', exact: true })).toBeFocused();
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press('Tab');
    expect(await side.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();

  await toggle.click();
  await page.getByRole('button', { name: '메뉴 닫기' }).click();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await side.getByRole('button', { name: /^새 업무/ }).click();
  await expect(page.locator('#new-work')).toBeFocused();
});

test('시작 안내는 데스크에서만 보이고 모바일 메뉴를 가리지 않는다', async ({ page }) => {
  await patch(page, /\/api\/v1\/settings$/, () => ({
    guide_progress: { step: 1, completed: false, skipped: false },
  }));
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/?guide=1');
  const guide = page.locator('.guide-tour');
  await expect(guide).toBeVisible();
  await page.getByRole('button', { name: '메뉴 열기' }).focus();
  await page.keyboard.press('Enter');
  await expect(guide).toBeHidden();
  await menu(page, '업무 이력');
  await expect(page.getByRole('heading', { name: '업무 이력', level: 1 })).toBeVisible();
  await expect(guide).toHaveCount(0);
});

test('움직임을 줄인 마스코트는 링크를 가리지 않는 곳에 선다', async ({ page }) => {
  await quietGuide(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  // 업무 데스크 바로 가기의 '가이드 보기'(왼쪽 가이드 칸 단추와 이름이 겹치지 않게 정확히 고른다)
  const link = page.getByRole('link', { name: '가이드 보기', exact: true });
  const walker = page.locator('.desk-effects-walker');
  const bothClickable = async () => {
    await walker.click({ trial: true, timeout: 5_000 });
    await link.click({ trial: true, timeout: 5_000 });
  };
  await expect(link).toBeVisible();
  await bothClickable();
  // 창 아래 끝을 링크에 맞춰, 마스코트의 원래 자리(오른쪽 아래)가 링크와 겹치게 한다.
  const box = await link.boundingBox();
  if (!box) throw new Error('가이드 링크의 위치를 알 수 없습니다.');
  const fitted = { width: 1280, height: Math.round(box.y + box.height) + 8 };
  await page.setViewportSize(fitted);
  await bothClickable();
  await page.reload();
  await expect(link).toBeVisible();
  await bothClickable();
  await walker.click();
  await expect(page.getByRole('button', { name: '날아다니는 마스코트 숨기기' })).toBeInViewport();
});

test('T 다이얼은 Tab으로 빠져나오면 닫힌다', async ({ page }) => {
  await page.goto('/');
  const dial = page.getByRole('group', { name: '화면 테마' });
  await dial.getByRole('radio', { name: /바이올렛/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(dial).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Tab');
  await expect(dial).not.toHaveAttribute('data-open', 'true');
});

test.describe('UTC 기기', () => {
  test.use({ timezoneId: 'UTC' });
  test('데스크의 마감일은 기기가 아니라 사용자 시간대를 따른다', async ({ page }) => {
    await quietGuide(page, { timezone: 'Asia/Seoul' });
    await patch(page, /\/api\/v1\/dashboard/, () => ({
      checklist: [
        {
          id: taskId(1),
          kind: 'evidence',
          status: 'open',
          deadline_at: '2026-12-24T15:30:00Z',
          subject_id: taskId(2),
          next_notify_at: null,
          allowed_action: 'open',
          workflow_id: null,
          warning_kind: null,
          acknowledged_at: null,
          completed_at: null,
        },
      ],
    }));
    await page.goto('/');
    await expect(page.locator('[data-card="checklist"] [data-request-id]')).toContainText(
      '12월 25일까지',
    );
  });
});

test('검토가 20건 차면 더 있을 수 있음을 알린다', async ({ page }) => {
  await patch(page, /\/api\/v1\/dashboard/, () => ({
    review_pending: Array.from({ length: 20 }, (_, n) => review(n)),
  }));
  await page.goto('/review');
  await expect(page.getByRole('tab', { name: /보고서 검토/ })).toContainText('20+');
  const summary = page.getByRole('complementary', { name: '검토 요약' });
  await expect(summary).toContainText('20 건 이상 기다리고 있어요');
  await expect(summary).toContainText('현재 불러온 검토 20건 기준');
});

// 테마를 더하면 여기에도 더한다. 모든 화면이 어느 테마에서나 열리고 가로로 넘치지 않아야 한다.
for (const [theme, label] of [
  ['violet', '바이올렛'],
  ['sky', '하늘·주황'],
]) {
  test(`${label} 테마에서 주요 화면이 PC와 모바일에서 열린다`, async ({ page }) => {
    await mockEvidence(page);
    await page.goto('/theme');
    await page.locator('.hz-theme-card').filter({ hasText: label }).click();
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [path, heading] of [
        ['/', '업무 데스크'],
        ['/?view=active', '진행 중인 업무'],
        ['/?view=checklist', '내 체크리스트'],
        ['/?view=history', '업무 이력'],
        ['/?view=library', '보고서 보관함'],
        ['/?view=evidence', '증빙 관리'],
        ['/?view=absences', '휴가 관리'],
        ['/?view=calendar', '캘린더'],
        ['/review', '검토 대기함'],
        ['/mypage', '마이페이지'],
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
          `${path} ${width}px 가로 넘침`,
        ).toBeLessThanOrEqual(0);
      }
    }
  });
}
