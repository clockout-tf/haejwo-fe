import { type BrowserContext, expect, test } from '@playwright/test';
import {
  assertExecutionRunId,
  assertVirtualActor,
  type TestActorRole,
  validateReportTestTarget,
} from './report-isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const recipientState = process.env.E2E_RECIPIENT_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const baseUrl = process.env.E2E_BASE_URL;

async function requireIsolatedAccount(context: BrowserContext, role: TestActorRole) {
  if (process.env.E2E_ALLOW_MUTATIONS !== '1') {
    throw new Error('격리 테스트 실행에서만 변경 검증을 허용합니다.');
  }

  const origin = validateReportTestTarget(
    baseUrl || '',
    runId || '',
    process.env.HAEJWO_BACKEND_PROJECT || '',
  );

  const isolation = await context.request.get(new URL('/test/isolation', origin).toString(), {
    headers: { 'X-Test-Key': 'local-test-only' },
    maxRedirects: 0,
  });
  expect(isolation.status(), '전용 격리 서버 응답이 필요합니다.').toBe(200);
  assertExecutionRunId((await isolation.json()).run_id, runId || '');

  const identity = await context.request.get(new URL('/api/v1/me', origin).toString(), {
    maxRedirects: 0,
  });
  expect(identity.status(), '가상 계정 인증이 필요합니다.').toBe(200);
  const userId = assertVirtualActor(role, (await identity.json()).data);
  return { origin, userId };
}

test.describe('업무 정책과 데이터 보존 계약', () => {
  test.use({ storageState: authorState || { cookies: [], origins: [] } });

  test('자동 수집을 선택할 때만 제목 검색 조건을 요구한다', async ({ browser }) => {
    test.skip(!recipientState, '활성 업무가 없는 격리 수신자 세션 필요');
    const context = await browser.newContext({ storageState: recipientState, baseURL: baseUrl });
    try {
      await requireIsolatedAccount(context, 'recipient');
      const page = await context.newPage();
      await page.goto('/');
      const skipGuide = page.getByRole('button', { name: '건너뛰기' });
      if (await skipGuide.isVisible()) await skipGuide.click();
      await page.getByRole('button', { name: '자료로 시작', exact: true }).click();

      const automatic = page.getByRole('checkbox', { name: /자동 수집/ });
      const title = page.getByLabel('제목 검색 조건');
      await expect(title).toHaveCount(0);
      await automatic.check();
      await expect(title).toBeVisible();
      await title.fill('주간보고');
      await expect(title).toHaveValue('주간보고');
      await automatic.uncheck();
      await expect(title).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  test('달력 꾸미기 초기화는 실제 일정 데이터를 바꾸지 않는다', async ({ page }) => {
    test.skip(!authorState, '격리 작성자 세션 필요');
    const { origin } = await requireIsolatedAccount(page.context(), 'author');

    const before = await page
      .context()
      .request.get(new URL('/api/v1/schedules?limit=100', origin).toString(), {
        maxRedirects: 0,
      });
    expect(before.ok()).toBe(true);
    let beforeSchedules = (await before.json()).data;
    if (beforeSchedules.items.length === 0) {
      await page.goto('/');
      await page.getByRole('link', { name: '정기 보고 설정' }).click();
      await page.getByRole('button', { name: '일정 등록' }).click();
      const scheduleForm = page.locator('form.stack').filter({
        has: page.getByRole('button', { name: '정기 일정 저장' }),
      });
      await scheduleForm.getByLabel('활성화').uncheck();
      const createdSchedule = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/v1/schedules') && response.request().method() === 'POST',
      );
      await scheduleForm.getByRole('button', { name: '정기 일정 저장' }).click();
      expect((await createdSchedule).status()).toBe(201);
      const seeded = await page
        .context()
        .request.get(new URL('/api/v1/schedules?limit=100', origin).toString(), {
          maxRedirects: 0,
        });
      expect(seeded.ok()).toBe(true);
      beforeSchedules = (await seeded.json()).data;
    }
    expect(beforeSchedules.items.length).toBeGreaterThan(0);

    await page.goto('/');
    await page.getByRole('button', { name: '달력 열기', exact: true }).click();
    const calendar = page.getByRole('main');
    await calendar.getByRole('button', { name: '스티커', exact: true }).click();
    await calendar.getByRole('button', { name: '커피 스티커 붙이기' }).click();
    await expect(calendar.getByRole('button', { name: '커피 스티커 이동' })).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await calendar.getByRole('button', { name: '꾸미기 초기화' }).click();
    await expect(calendar.getByRole('button', { name: '커피 스티커 이동' })).toHaveCount(0);

    const after = await page
      .context()
      .request.get(new URL('/api/v1/schedules?limit=100', origin).toString(), {
        maxRedirects: 0,
      });
    expect(after.ok()).toBe(true);
    expect((await after.json()).data).toEqual(beforeSchedules);
  });

  test('꾸미기 저장소 오류를 저장 완료로 표시하지 않는다', async ({ page }) => {
    test.skip(!authorState, '격리 작성자 세션 필요');
    await requireIsolatedAccount(page.context(), 'author');

    await page.goto('/');
    await page.getByRole('button', { name: '달력 열기', exact: true }).click();
    await page.evaluate(() => {
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('haejwo.calendar.decorations:')) {
          throw new DOMException('저장 공간 부족');
        }
        originalSetItem.call(this, key, value);
      };
    });
    await page.getByRole('button', { name: '스티커', exact: true }).click();
    await page.getByRole('button', { name: '커피 스티커 붙이기' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText('저장하지 못했습니다');
  });

  test('개인 테마를 저장해 새로고침 뒤 복구하고 모바일 업무 메뉴를 연다', async ({ page }) => {
    test.skip(!authorState, '격리 작성자 세션 필요');
    await requireIsolatedAccount(page.context(), 'author');

    await page.goto('/mypage?section=appearance');
    await page.getByRole('button', { name: '테마', exact: true }).click();
    const theme = page
      .getByRole('dialog', { name: '화면 테마' })
      .locator('input[value="rofl-pixel"]');
    await theme.check();
    await page.getByRole('button', { name: '화면 테마 닫기' }).click();
    await page.reload();
    await page.getByRole('button', { name: '테마', exact: true }).click();
    await expect(
      page.getByRole('dialog', { name: '화면 테마' }).locator('input[value="rofl-pixel"]'),
    ).toBeChecked();
    await page.getByRole('button', { name: '화면 테마 닫기' }).click();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: '업무 메뉴' });
    await expect(navigation).not.toBeVisible();
    await page.getByRole('button', { name: '메뉴', exact: true }).click();
    await expect(navigation).toBeVisible();
    await expect(navigation.getByRole('link', { name: /내 체크리스트/ })).toBeVisible();
  });
});

test('같은 브라우저에서 계정을 바꾸면 개인 테마를 공유하지 않는다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const bootstrap = await browser.newContext({ baseURL: baseUrl });
  let storageState: Awaited<ReturnType<BrowserContext['storageState']>>;
  try {
    const origin = validateReportTestTarget(
      baseUrl || '',
      runId || '',
      process.env.HAEJWO_BACKEND_PROJECT || '',
    );
    const isolation = await bootstrap.request.get(new URL('/test/isolation', origin).toString(), {
      headers: { 'X-Test-Key': 'local-test-only' },
      maxRedirects: 0,
    });
    expect(isolation.status()).toBe(200);
    assertExecutionRunId((await isolation.json()).run_id, runId || '');
    const authorLogin = await bootstrap.request.post(
      new URL('/test/session?email=author%40example.test', origin).toString(),
      { headers: { 'X-Test-Key': 'local-test-only' }, maxRedirects: 0 },
    );
    expect(authorLogin.status()).toBe(200);
    const authorIdentity = await bootstrap.request.get(new URL('/api/v1/me', origin).toString(), {
      maxRedirects: 0,
    });
    expect(authorIdentity.status()).toBe(200);
    assertVirtualActor('author', (await authorIdentity.json()).data);
    storageState = await bootstrap.storageState();
  } finally {
    await bootstrap.close();
  }

  const context = await browser.newContext({ storageState, baseURL: baseUrl });
  try {
    const page = await context.newPage();
    const { origin, userId: authorId } = await requireIsolatedAccount(context, 'author');
    await page.goto('/mypage?section=appearance');
    await page.getByRole('button', { name: '테마', exact: true }).click();
    const authorTheme = page
      .getByRole('dialog', { name: '화면 테마' })
      .locator('input[value="rofl-pixel"]');
    await authorTheme.check();
    await page.getByRole('button', { name: '화면 테마 닫기' }).click();
    await page.reload();
    const authorPreference = await page.evaluate(
      (id) => localStorage.getItem(`haejwo.personalization:${id}`),
      authorId,
    );
    expect(JSON.parse(authorPreference || '{}').theme).toBe('rofl-pixel');

    const login = await context.request.post(
      new URL('/test/session?email=recipient%40example.test', origin).toString(),
      { headers: { 'X-Test-Key': 'local-test-only' }, maxRedirects: 0 },
    );
    expect(login.status()).toBe(200);
    const identity = await context.request.get(new URL('/api/v1/me', origin).toString(), {
      maxRedirects: 0,
    });
    expect(identity.status()).toBe(200);
    const recipientId = assertVirtualActor('recipient', (await identity.json()).data);
    expect(recipientId).not.toBe(authorId);

    await page.goto('/mypage?section=appearance');
    const recipientPreference = await page.evaluate(
      (id) => localStorage.getItem(`haejwo.personalization:${id}`),
      recipientId,
    );
    expect(recipientPreference).toBeNull();
    await page.getByRole('button', { name: '테마', exact: true }).click();
    await expect(
      page.getByRole('dialog', { name: '화면 테마' }).locator('input[value="rofl-pixel"]'),
    ).not.toBeChecked();
  } finally {
    await context.close();
  }
});
