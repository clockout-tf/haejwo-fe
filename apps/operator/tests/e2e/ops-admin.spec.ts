import { expect, test } from '@playwright/test';

const opsState = process.env.E2E_OPS_STATE;
const operator = process.env.E2E_OPS_INITIAL_ADMIN_EMAIL;
const member = process.env.E2E_OPS_MEMBER_EMAIL;
const memberOrigin = process.env.E2E_MEMBER_ORIGIN || '';
const operatorOrigin = process.env.E2E_OPERATOR_BASE_URL || process.env.E2E_BASE_URL || '';

function requireUserId(value: string | undefined, label: string): string {
  if (!value) throw new Error(`${label} 가입 사용자 ID를 확인하지 못했습니다.`);
  return value;
}

test.describe('독립 운영자 인증 UX', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('인증 전에는 Google 로그인만 보이고 운영 API를 요청하지 않는다', async ({ page }) => {
    const opsRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/ops/')) opsRequests.push(request.url());
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '운영자 로그인' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Google로 운영자 로그인' })).toBeVisible();
    await expect(page.getByRole('link', { name: /가입|회원가입/ })).toHaveCount(0);
    expect(opsRequests).toHaveLength(0);
  });
});

test.describe('서비스 운영 origin 분리', () => {
  test.use({ storageState: process.env.E2E_ADMIN_STATE || { cookies: [], origins: [] } });

  test('일반 origin은 운영 UI를 제공하지 않고 일반 세션 쿠키는 운영 API에서 거부된다', async ({
    page,
  }) => {
    test.skip(!memberOrigin || !operatorOrigin, 'member와 operator 전용 origin이 필요합니다.');
    test.skip(!process.env.E2E_ADMIN_STATE, '격리된 팀 관리자 세션이 필요합니다.');

    const memberSession = await page.request.get(new URL('/api/v1/me', memberOrigin).toString());
    expect(memberSession.status()).toBe(200);

    await page.goto(memberOrigin);
    await expect(page.getByRole('link', { name: /서비스 운영|내부 운영/ })).toHaveCount(0);
    const memberOpsPage = await page.goto(new URL('/ops', memberOrigin).toString());
    expect(memberOpsPage?.status()).toBe(404);

    const operatorApi = await page.request.get(
      new URL('/api/v1/ops/teams', operatorOrigin).toString(),
    );
    expect([401, 403]).toContain(operatorApi.status());
  });

  test('회사 관리자 세션은 회원 관리 화면을 열고 운영 API 접근은 거부된다', async ({ page }) => {
    test.skip(!memberOrigin || !operatorOrigin, 'member와 operator 전용 origin이 필요합니다.');
    test.skip(!process.env.E2E_ADMIN_STATE, '격리된 회사 관리자 세션이 필요합니다.');

    const memberSession = await page.request.get(new URL('/api/v1/me', memberOrigin).toString());
    expect(memberSession.status()).toBe(200);
    const user = (await memberSession.json()).data;
    expect(user.is_org_admin).toBe(true);
    expect(user.is_service_admin).toBe(false);

    await page.goto(new URL('/admin', memberOrigin).toString());
    await expect(page.getByRole('heading', { name: /회사 관리자|팀 관리자/ })).toBeVisible();

    const operatorApi = await page.request.get(
      new URL('/api/v1/ops/teams', operatorOrigin).toString(),
    );
    expect([401, 403]).toContain(operatorApi.status());
  });
});

test.describe('실제 서비스 운영 통합 흐름', () => {
  test.use({ storageState: opsState || { cookies: [], origins: [] } });

  test('개요는 수동 새로고침과 재진입 때만 운영 데이터를 다시 요청한다', async ({ page }) => {
    test.setTimeout(60_000);
    test.skip(!opsState, '격리된 서비스 운영자 세션이 필요합니다.');

    const requests = { teams: 0, usage: 0 };
    page.on('request', (request) => {
      if (request.method() !== 'GET') return;
      const path = new URL(request.url()).pathname;
      if (path === '/api/v1/ops/teams') requests.teams += 1;
      if (path === '/api/v1/ops/usage') requests.usage += 1;
    });

    await page.goto('/');
    await expect(page.locator('main h1').last()).toHaveText('오늘의 서비스를 차분하게 살펴봅니다.');
    await expect.poll(() => requests.teams).toBe(1);
    await expect.poll(() => requests.usage).toBe(1);

    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(31_000);
    expect(requests).toEqual({ teams: 1, usage: 1 });

    await page.getByRole('button', { name: '개요 새로고침' }).click();
    await expect.poll(() => requests.teams).toBe(2);
    await expect.poll(() => requests.usage).toBe(2);
    await expect(page.getByRole('button', { name: '개요 새로고침' })).toBeEnabled();

    await page.reload();
    await expect.poll(() => requests.teams).toBe(3);
    await expect.poll(() => requests.usage).toBe(3);
  });

  test('여러 페이지의 활성 팀과 삭제 대기 팀을 구분해 집계한다', async ({ page }) => {
    test.skip(!opsState, '격리된 서비스 운영자 세션이 필요합니다.');
    let envelope: Record<string, unknown> | undefined;
    await page.route('**/api/v1/ops/teams*', async (route) => {
      const cursor = new URL(route.request().url()).searchParams.get('cursor');
      if (!envelope) {
        const response = await route.fetch();
        envelope = await response.json();
      }
      const first = {
        id: '00000000-0000-4000-8000-000000000001',
        name: '활성 팀',
        status: 'active',
        purge_due_at: null,
        active_member_count: 2,
        active_admin_count: 1,
        revision: 1,
      };
      const second = {
        id: '00000000-0000-4000-8000-000000000002',
        name: '삭제 대기 팀',
        status: 'retired',
        purge_due_at: '2030-01-02T00:00:00Z',
        active_member_count: 0,
        active_admin_count: 0,
        revision: 1,
      };
      const third = {
        id: '00000000-0000-4000-8000-000000000003',
        name: '관리자 없는 팀',
        status: 'active',
        purge_due_at: null,
        active_member_count: 1,
        active_admin_count: 0,
        revision: 1,
      };
      await route.fulfill({
        json: {
          ...envelope,
          data: {
            total_count: 3,
            items: cursor ? [second, third] : [first],
            next_cursor: cursor ? null : 'next',
          },
        },
      });
    });
    await page.goto('/');
    const metric = (label: string) => page.locator('article').filter({ hasText: label });
    await expect(metric('전체 팀')).toContainText('3개');
    await expect(metric('현재 불러온 팀')).toContainText('1개');
    await expect(metric('현재 페이지 분포')).toContainText('1 / 0');
    await page.getByRole('button', { name: '팀 목록 더 불러오기' }).click();
    await expect(metric('현재 불러온 팀')).toContainText('3개');
    await expect(metric('현재 페이지 분포')).toContainText('2 / 1');
    await expect(page.getByText('목록 끝까지 조회했습니다.')).toBeVisible();
    const panel = page.getByRole('heading', { name: '팀 현황' }).locator('xpath=../..');
    await expect(panel.getByText('관리자 0명 활성 팀').locator('..')).toContainText('1개');
    await expect(panel.getByText('불러온 삭제 대기 팀').locator('..')).toContainText('1개');
    await expect(panel.getByText('불러온 팀 중 가장 빠른 삭제 예정일').locator('..')).toContainText(
      '2030',
    );
  });

  test('팀 목록이 로딩될 때와 정상적으로 비어 있을 때를 구분한다', async ({ page }) => {
    test.skip(!opsState, '격리된 서비스 운영자 세션이 필요합니다.');
    let releaseResponse = () => {};
    const responseReady = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    await page.route('**/api/v1/ops/teams*', async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      await responseReady;
      body.data.items = [];
      body.data.total_count = 0;
      body.data.next_cursor = null;
      await route.fulfill({ response, json: body });
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main h1').last()).toHaveText(
      '오늘의 서비스를 차분하게 살펴봅니다.',
      {
        timeout: 15_000,
      },
    );
    await expect(page.getByText('불러오는 중…').first()).toBeVisible();
    await expect(page.getByText('팀 목록이 비어 있습니다.')).toHaveCount(0);
    releaseResponse();
    await expect(page.getByText('팀 목록이 비어 있습니다.')).toBeVisible();
    await expect(page.getByText('목록 끝까지 조회했습니다.')).toBeVisible();
  });

  test('팀 조회 실패와 새로고침 실패에 기존 집계를 표시하지 않는다', async ({ page }) => {
    test.skip(!opsState, '격리된 서비스 운영자 세션이 필요합니다.');
    await page.goto('/');
    await expect(page.locator('main h1').last()).toHaveText(
      '오늘의 서비스를 차분하게 살펴봅니다.',
      {
        timeout: 15_000,
      },
    );
    await expect(page.getByText('현재 불러온 팀', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '팀 현황' })).toBeVisible();

    await page.route('**/api/v1/ops/teams*', (route) => route.fulfill({ status: 503, body: '{}' }));
    await page.getByRole('button', { name: '개요 새로고침' }).click();
    await expect(
      page.getByRole('region', { name: '서비스 운영 개요' }).getByRole('alert'),
    ).toBeVisible();
    await expect(page.getByText('현재 불러온 팀', { exact: true })).toHaveCount(0);
    await expect(page.getByText('목록 끝까지 조회했습니다.')).toHaveCount(0);
    await expect(page.getByText('팀 목록이 비어 있습니다.')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '팀 현황' })).toHaveCount(0);
    await page.reload();
    await expect(
      page.getByRole('region', { name: '서비스 운영 개요' }).getByRole('alert'),
    ).toBeVisible();
    await expect(page.getByText('현재 불러온 팀', { exact: true })).toHaveCount(0);
    await expect(page.getByText('팀 목록이 비어 있습니다.')).toHaveCount(0);
  });

  test('저장량 조회 권한이 회수되면 표시 중인 운영 집계를 제거한다', async ({ page }) => {
    test.skip(!opsState, '격리된 서비스 운영자 세션이 필요합니다.');
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '서비스 저장량' })).toBeVisible();
    await expect(page.getByText('현재 불러온 팀', { exact: true })).toBeVisible();
    const findOpsCacheSize = () =>
      page.evaluate(() => {
        type QueryClient = {
          getQueryCache: () => {
            getAll: () => { queryKey: unknown[]; state: { data: unknown } }[];
          };
        };
        type Fiber = { return: Fiber | null; memoizedProps?: { client?: QueryClient } };
        const element = document.querySelector('main');
        const key =
          element && Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
        let fiber = element && key ? (Reflect.get(element, key) as Fiber | null) : null;
        while (fiber) {
          const client = fiber.memoizedProps?.client;
          if (typeof client?.getQueryCache === 'function') {
            const store = window as Window & { opsTestClient?: QueryClient };
            store.opsTestClient = client;
            return client
              .getQueryCache()
              .getAll()
              .filter(
                (query) =>
                  ['listOpsTeams', 'getOpsUsage'].includes(String(query.queryKey[0])) &&
                  query.state.data !== undefined,
              ).length;
          }
          fiber = fiber.return;
        }
        throw new Error('운영 쿼리 캐시를 찾지 못했습니다.');
      });
    expect(await findOpsCacheSize()).toBeGreaterThanOrEqual(2);
    await page.route('**/api/v1/ops/usage*', (route) => route.fulfill({ status: 403, body: '{}' }));
    await page.getByRole('button', { name: '개요 새로고침' }).click();
    await expect(
      page.getByRole('heading', { name: '서비스 운영 권한이 회수되었습니다.' }),
    ).toBeVisible();
    await expect(page.getByText('운영 조회 결과를 화면과 캐시에서 제거했습니다.')).toBeVisible();
    await expect(page.getByRole('heading', { name: '서비스 저장량' })).toHaveCount(0);
    await expect(page.getByText('현재 불러온 팀', { exact: true })).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const store = window as Window & {
            opsTestClient?: {
              getQueryCache: () => {
                getAll: () => { queryKey: unknown[]; state: { data: unknown } }[];
              };
            };
          };
          return store.opsTestClient
            ?.getQueryCache()
            .getAll()
            .filter(
              (query) =>
                ['listOpsTeams', 'getOpsUsage'].includes(String(query.queryKey[0])) &&
                query.state.data !== undefined,
            ).length;
        }),
      )
      .toBe(0);
  });

  test('팀 등록·정확 이메일 소속 변경·사용량 조회·팀 제거', async ({ page }) => {
    test.skip(
      !opsState || !operator || !member || process.env.E2E_OPS_ALLOW_MUTATIONS !== '1',
      '격리된 서비스 운영자 세션, 가입된 두 사용자와 운영 변경 허용이 필요합니다.',
    );
    test.skip(
      operator?.trim().toLowerCase() === member?.trim().toLowerCase(),
      '초기 관리자와 신규 소속 사용자는 서로 달라야 합니다.',
    );

    const teamName = `E2E 운영팀 ${Date.now()}`;
    await page.goto('/');
    await expect(page.locator('main h1').last()).toHaveText('오늘의 서비스를 차분하게 살펴봅니다.');
    await expect(page.getByRole('heading', { name: '서비스 저장량' })).toBeVisible();
    await expect(page.getByText('물리 저장량', { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: '팀 관리' }).click();

    await page.getByLabel('팀 이름', { exact: true }).fill(teamName);
    await page.getByLabel('초기 팀 관리자 이메일').fill(operator ?? '');
    const adminLookupForm = page.getByLabel('초기 팀 관리자 이메일').locator('xpath=../..');
    await adminLookupForm.getByRole('button', { name: '정확히 조회' }).click();
    const adminResult = page.getByText(/가입 사용자를 확인했습니다/);
    await expect(adminResult).toBeVisible();
    const adminText = (await adminResult.textContent()) ?? '';
    const adminId = requireUserId(
      adminText.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0],
      '초기 관리자',
    );

    await page.getByRole('button', { name: '팀 등록' }).click();
    await expect(page.getByRole('heading', { name: `${teamName} · 운영 상태` })).toBeVisible();
    const adminRow = page.getByRole('row').filter({ hasText: adminId });
    await expect(adminRow).toContainText('팀 관리자');

    await page.getByLabel('가입 이메일 정확 조회').fill(member ?? '');
    const memberLookupForm = page.getByLabel('가입 이메일 정확 조회').locator('xpath=../..');
    await memberLookupForm.getByRole('button', { name: '정확히 조회' }).click();
    await expect(page.getByText('현재 소속: absent')).toBeVisible();
    const memberResult = page.getByText(/가입 사용자 확인 ·/);
    const memberText = (await memberResult.textContent()) ?? '';
    const memberId = requireUserId(
      memberText.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0],
      '구성원',
    );
    await page.getByRole('button', { name: '소속 등록' }).click();
    await expect(page.getByRole('row').filter({ hasText: memberId })).toContainText('구성원');

    await page.getByRole('tab', { name: '개요' }).click();
    await expect(page.getByText('관리자 0명 활성 팀', { exact: true })).toBeVisible();
    await expect(
      page.getByText('불러온 팀 중 가장 빠른 삭제 예정일', { exact: true }),
    ).toBeVisible();
    await page.getByRole('tab', { name: '팀 관리' }).click();

    // 2단계 확인: 팀 이름을 똑같이 입력하기 전에는 제거 단추가 꺼져 있다
    const retireButton = page.getByRole('button', { name: '팀 제거' });
    await expect(retireButton).toBeDisabled();
    await page.getByLabel(/확인을 위해 팀 이름/).fill(teamName);
    await retireButton.click();
    await expect(page.getByText('삭제 대기', { exact: true }).first()).toBeVisible();

    await page.getByRole('tab', { name: '저장량' }).click();
    await expect(page.getByText('논리 사용량', { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: '개인 AI 사용량' }).click();
    await page.getByLabel('조회할 가입 사용자 이메일').fill(member ?? '');
    const aiLookupForm = page.getByLabel('조회할 가입 사용자 이메일').locator('xpath=../..');
    await aiLookupForm.getByRole('button', { name: '정확히 조회' }).click();
    await expect(page.getByText(`조회 대상 ${memberId}`, { exact: true })).toBeVisible();
    const periodEnd = new Date();
    periodEnd.setUTCHours(0, 0, 0, 0);
    const periodStart = new Date(periodEnd);
    periodStart.setUTCDate(periodStart.getUTCDate() - 2);
    const startDate = periodStart.toISOString().slice(0, 10);
    const endDate = periodEnd.toISOString().slice(0, 10);
    await page.getByLabel('시작일 (UTC)').fill(startDate);
    await page.getByLabel('종료 경계 (UTC, 미포함)').fill(endDate);
    const usageRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === `/api/v1/ops/users/${memberId}/ai-usage`;
    });
    await page.getByRole('button', { name: 'AI 사용량 새로고침' }).click();
    const requestUrl = new URL((await usageRequest).url());
    expect(requestUrl.searchParams.get('period_start')).toBe(`${startDate}T00:00:00.000Z`);
    expect(requestUrl.searchParams.get('period_end')).toBe(`${endDate}T00:00:00.000Z`);
    await expect(page.getByText('집계 범위', { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: '저장량' }).click();
    await page.getByLabel('저장량 범위').selectOption('user');
    await page.getByLabel('조회할 개인의 가입 이메일').fill(member ?? '');
    const storageLookupForm = page.getByLabel('조회할 개인의 가입 이메일').locator('xpath=../..');
    await storageLookupForm.getByRole('button', { name: '정확히 조회' }).click();
    await expect(page.getByText(`가입 사용자 확인 · ${memberId}`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '저장량 새로고침' }).click();
    const storagePanel = page.getByRole('heading', { name: '저장량 조회' }).locator('xpath=../..');
    await expect(storagePanel.getByText(memberId, { exact: true })).toBeVisible();
  });
});
