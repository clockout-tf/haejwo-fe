import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Dashboard, GuideProgress } from '@/shared/api/generated/types';
import { assertVirtualActor } from './report-isolation';
import { actor } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

test('신규 사용자는 첫 접속에서 가이드를 자동으로 보고, 알림 링크 진입과 완료 후 재진입에서는 자동으로 열리지 않는다', async ({
  page,
  baseURL,
}) => {
  test.skip(!authorState || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1', '격리 작성자 필요');
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  assertVirtualActor('author', (await identity.json()).data);

  const owner = await actor(authorState || '', 'author');
  const initialProgress = (await owner.call<{ guide_progress: GuideProgress }>('GET', '/settings'))
    .guide_progress;
  const fresh: GuideProgress = { step: 1, completed: false, skipped: false };
  const stepTitles = ['작업 공간', '업무 흐름', '새 업무', '내 체크리스트', '검토와 기본값'];
  const guideProgress = async () =>
    (await owner.call<{ guide_progress: GuideProgress }>('GET', '/settings')).guide_progress;

  const writes: Array<{ path: string; body?: unknown }> = [];
  page.on('request', (request) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return;
    const path = new URL(request.url()).pathname;
    writes.push({
      path,
      body: path === '/api/v1/settings/guide-progress' ? request.postDataJSON() : undefined,
    });
  });

  const guide = page.getByRole('dialog');
  try {
    // 앞선 시나리오와 상관없이 매번 신규 사용자 상태(완료·건너뛰기 기록 없음)에서 시작한다.
    await owner.call('PUT', '/settings/guide-progress', fresh);

    // 알림 링크로 들어오면 상세 응답이 늦어도 가이드가 업무 화면보다 먼저 열리지 않는다.
    const { checklist } = await owner.call<Dashboard>('GET', '/dashboard');
    const requestId = checklist[0]?.id ?? randomUUID();
    let releaseRequest = () => {};
    const held = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });
    const requestRoute = `**/api/v1/requests/${requestId}`;
    await page.route(requestRoute, async (route) => {
      await held;
      await route.continue();
    });
    const settingsLoaded = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/api/v1/settings' && response.ok(),
    );
    await page.goto(`${base}/?request_id=${requestId}`);
    await settingsLoaded;
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    // 알림 처리 코드가 주소의 request_id를 지운 뒤에도 처음 진입 경로를 기억해야 한다.
    await expect(page).not.toHaveURL(/request_id=/);
    await expect(guide).toHaveCount(0);
    const requestAnswered = page.waitForResponse((response) =>
      response.url().includes(`/api/v1/requests/${requestId}`),
    );
    releaseRequest();
    await requestAnswered;
    await expect(guide).toHaveCount(0);
    await page.unroute(requestRoute);
    expect(await guideProgress()).toMatchObject(fresh);

    // AT-21: 완료·건너뛰기 기록이 없는 신규 사용자는 첫 접속에서 가이드가 자동으로 열린다.
    await page.goto(`${base}/`);
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide.getByRole('heading', { name: stepTitles[0] })).toBeVisible();
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    await expect(guide).toHaveCount(0);
    expect(await guideProgress()).toMatchObject({ step: 1, completed: false, skipped: true });

    // 건너뛴 뒤에는 다시 접속해도 자동으로 열리지 않고, 상단 가이드로만 다시 연다.
    await page.goto(`${base}/`);
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide).toHaveCount(0);
    await page.getByRole('link', { name: '가이드', exact: true }).click();
    await expect(guide.getByRole('heading', { name: '작업 공간' })).toBeVisible();
    await guide.getByRole('button', { name: '다음 영역 보기' }).click();
    await expect(guide.getByRole('heading', { name: '업무 흐름' })).toBeVisible();
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    await expect(guide).toHaveCount(0);
    expect(await guideProgress()).toMatchObject({ step: 2, completed: false, skipped: true });

    await page.reload();
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide).toHaveCount(0);
    await page.getByRole('link', { name: '가이드', exact: true }).click();
    await expect(guide.getByRole('heading', { name: '업무 흐름' })).toBeVisible();

    await guide.getByRole('button', { name: '이전' }).click();
    await expect(guide.getByRole('heading', { name: '작업 공간' })).toBeVisible();
    await expect(guide.getByRole('button', { name: '이전' })).toBeDisabled();

    for (const title of stepTitles.slice(1)) {
      await guide.getByRole('button', { name: '다음 영역 보기' }).click();
      await expect(guide.getByRole('heading', { name: title })).toBeVisible();
    }
    await guide.getByRole('button', { name: '가이드 완료' }).click();
    await expect(guide).toHaveCount(0);
    expect(await guideProgress()).toMatchObject({ step: 5, completed: true, skipped: false });

    // 완료한 뒤 다시 접속해도 자동으로 열리지 않는다.
    await page.reload();
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide).toHaveCount(0);

    expect(writes.length).toBeGreaterThan(0);
    const allowedWrites = ['/api/v1/settings/guide-progress', '/api/v1/devices/heartbeat'];
    const businessWrites = writes.filter(({ path }) => !allowedWrites.includes(path));
    expect(
      businessWrites.map(({ path }) => path),
      '가이드 중 업무 변경 요청이 없어야 한다',
    ).toEqual([]);
    const guideWrites = writes.filter(({ path }) => path === '/api/v1/settings/guide-progress');
    expect(guideWrites.length).toBeGreaterThan(0);
    expect(
      guideWrites.every(({ body }) => {
        if (!body || typeof body !== 'object') return false;
        return Object.keys(body).every((key) => ['step', 'completed', 'skipped'].includes(key));
      }),
    ).toBe(true);
  } finally {
    // 뒤 시나리오에 가이드가 끼어들지 않게 한다. 처음 상태가 신규였다면 완료 상태로 남긴다.
    const restore =
      initialProgress.completed || initialProgress.skipped
        ? initialProgress
        : { step: 5, completed: true, skipped: false };
    await owner.call('PUT', '/settings/guide-progress', restore).catch(() => undefined);
    await owner.dispose();
  }
});
