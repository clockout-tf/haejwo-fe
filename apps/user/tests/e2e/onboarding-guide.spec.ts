import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import type { Dashboard, GuideProgress, Settings } from '@/shared/api/generated/types';
import { assertVirtualActor } from './report-isolation';
import { type Actor, actor } from './support/actor';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;

test.use({ storageState: authorState || { cookies: [], origins: [] } });

// 상단 가이드는 안내 페이지를 열고, 그 페이지에서 저장된 단계부터 메인 화면 안내를 다시 시작한다.
async function openGuideFromHeader(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: '가이드', exact: true }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await page.getByRole('button', { name: '메인 화면에서 안내 시작', exact: true }).click();
}

async function withFreshGuideProgress(owner: Actor, run: () => Promise<void>) {
  let previousProgress: GuideProgress | undefined;
  const errors: unknown[] = [];

  try {
    const settings = await owner.call<Settings>('GET', '/settings');
    previousProgress = settings.guide_progress;
    if (!previousProgress) {
      throw new Error('기존 가이드 설정을 읽지 못해 테스트를 안전하게 초기화할 수 없습니다.');
    }

    await owner.call('PUT', '/settings/guide-progress', {
      step: 1,
      completed: false,
      skipped: false,
    });
    await run();
  } catch (error) {
    errors.push(error);
  } finally {
    if (previousProgress) {
      try {
        await owner.call('PUT', '/settings/guide-progress', previousProgress);
      } catch (error) {
        console.error('테스트 종료 후 기존 가이드 설정 복원에 실패했습니다.', error);
        errors.push(
          new Error('테스트 종료 후 기존 가이드 설정 복원에 실패했습니다.', { cause: error }),
        );
      }
    }

    try {
      await owner.dispose();
    } catch (error) {
      console.error('가이드 설정 테스트 계정 정리에 실패했습니다.', error);
      errors.push(new Error('가이드 설정 테스트 계정 정리에 실패했습니다.', { cause: error }));
    }
  }

  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) {
    throw new AggregateError(
      errors,
      '가이드 설정 테스트와 정리 작업 중 복수의 오류가 발생했습니다.',
    );
  }
}

async function reloadWithoutAutomaticGuide(page: Page) {
  const settingsLoaded = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/settings' &&
      response.request().method() === 'GET' &&
      response.ok(),
  );
  await page.reload();
  await settingsLoaded;
  await expect(page.getByRole('link', { name: '가이드', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('신규 사용자도 첫 접속에서 가이드가 저절로 열리지 않고, 상단 가이드로 열어 건너뛰거나 이어 볼 수 있다', async ({
  page,
  baseURL,
}) => {
  test.skip(!authorState || !runId || process.env.E2E_ALLOW_MUTATIONS !== '1', '격리 작성자 필요');
  const base = await verifyIsolatedServer(baseURL || '', runId);
  const identity = await page.request.get(`${base}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status()).toBe(200);
  assertVirtualActor('author', (await identity.json()).data);

  const owner = await actor(authorState || '', 'author');
  await withFreshGuideProgress(owner, async () => {
    const initialStep = 1;
    const stepTitles = ['시작', '입력', '생성·검수', '버전·승인', '정기 보고·알림'];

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
      (response) =>
        new URL(response.url()).pathname === '/api/v1/settings' &&
        response.request().method() === 'GET' &&
        response.ok(),
    );
    await page.goto(`${base}/?request_id=${requestId}`);
    await settingsLoaded;
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(page).not.toHaveURL(/request_id=/);
    await expect(guide).toHaveCount(0);
    const requestAnswered = page.waitForResponse((response) =>
      response.url().includes(`/api/v1/requests/${requestId}`),
    );
    releaseRequest();
    await requestAnswered;
    await expect(guide).toHaveCount(0);
    await page.unroute(requestRoute);

    for (const entry of ['?request_id=unassigned', '?panel=request&id=unassigned', '?view=desk']) {
      const settingsLoaded = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/v1/settings' &&
          response.request().method() === 'GET' &&
          response.ok(),
      );
      await page.goto(`${base}/${entry}`);
      await settingsLoaded;
      await expect(page.getByRole('link', { name: '가이드', exact: true })).toBeVisible();
      await expect(guide).toHaveCount(0);
    }

    // 12/25 결정(기획 AT-21과 다름): 완료·건너뛰기 기록이 없어도 첫 접속에서 가이드를 저절로 열지 않는다.
    await reloadWithoutAutomaticGuide(page);
    await page.goto(`${base}/`);
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide).toHaveCount(0);
    await openGuideFromHeader(page);
    await expect(guide.getByRole('heading', { name: stepTitles[initialStep - 1] })).toBeVisible();
    await expect(page.locator('.guide-tour-target')).toHaveCount(1);
    if (process.env.E2E_SCREENSHOT_PATH) {
      await page.screenshot({ path: process.env.E2E_SCREENSHOT_PATH, fullPage: false });
    }
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    await expect(guide).toHaveCount(0);
    const skipped = await page.request.get(`${base}/api/v1/settings`, { maxRedirects: 0 });
    expect(skipped.status()).toBe(200);
    expect((await skipped.json()).data.guide_progress).toMatchObject({
      step: initialStep,
      completed: false,
      skipped: true,
    });

    await page.goto(`${base}/`);
    await expect(page.getByRole('heading', { name: '새 업무', exact: true })).toBeVisible();
    await expect(guide).toHaveCount(0);
    await openGuideFromHeader(page);
    await expect(guide.getByRole('heading', { name: stepTitles[initialStep - 1] })).toBeVisible();
    for (let step = initialStep; step > 1; step -= 1) {
      await guide.getByRole('button', { name: '이전' }).click();
      await expect(guide.getByRole('heading', { name: stepTitles[step - 2] })).toBeVisible();
    }
    await expect(guide.getByRole('heading', { name: stepTitles[0] })).toBeVisible();
    await guide.getByRole('button', { name: '다음 영역 보기' }).click();
    await expect(guide.getByRole('heading', { name: stepTitles[1] })).toBeVisible();
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    await expect(guide).toHaveCount(0);

    const settings = await page.request.get(`${base}/api/v1/settings`, { maxRedirects: 0 });
    expect(settings.status()).toBe(200);
    expect((await settings.json()).data.guide_progress).toMatchObject({
      step: 2,
      completed: false,
      skipped: true,
    });
    await reloadWithoutAutomaticGuide(page);
    await openGuideFromHeader(page);
    await expect(guide.getByRole('heading', { name: stepTitles[1] })).toBeVisible();

    await owner.call('PUT', '/settings/guide-progress', {
      step: 3,
      completed: false,
      skipped: false,
    });
    await reloadWithoutAutomaticGuide(page);
    await openGuideFromHeader(page);
    await expect(guide.getByRole('heading', { name: stepTitles[2] })).toBeVisible();
    const resumeSkipResponse = page.waitForResponse((response) => {
      if (new URL(response.url()).pathname !== '/api/v1/settings/guide-progress') return false;
      const body = response.request().postDataJSON();
      return body.step === 3 && body.skipped === true;
    });
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    const savedResumeResponse = await resumeSkipResponse;
    expect(savedResumeResponse.status()).toBe(200);
    const savedResumeProgress = (await savedResumeResponse.json()).data;
    expect(savedResumeProgress).toMatchObject({
      step: 3,
      completed: false,
      skipped: true,
    });
    const resumedSettings = await owner.call<Settings>('GET', '/settings');
    expect(resumedSettings.guide_progress).toMatchObject({
      step: 3,
      completed: false,
      skipped: true,
    });
    await reloadWithoutAutomaticGuide(page);
    await openGuideFromHeader(page);
    await expect(guide.getByRole('heading', { name: stepTitles[2] })).toBeVisible();

    for (let step = 3; step > 1; step -= 1) {
      await guide.getByRole('button', { name: '이전' }).click();
      await expect(guide.getByRole('heading', { name: stepTitles[step - 2] })).toBeVisible();
    }
    await expect(guide.getByRole('heading', { name: stepTitles[0] })).toBeVisible();
    await expect(guide.getByRole('button', { name: '이전' })).toBeDisabled();

    for (const title of stepTitles.slice(1)) {
      await guide.getByRole('button', { name: '다음 영역 보기' }).click();
      await expect(guide.getByRole('heading', { name: title })).toBeVisible();
      await expect(page.locator('.guide-tour-target')).toHaveCount(1);
    }
    await guide.getByRole('button', { name: '가이드 완료' }).click();
    await expect(guide).toHaveCount(0);

    const completedSettings = await page.request.get(`${base}/api/v1/settings`, {
      maxRedirects: 0,
    });
    expect(completedSettings.status()).toBe(200);
    expect((await completedSettings.json()).data.guide_progress).toMatchObject({
      step: 5,
      completed: true,
      skipped: false,
    });
    await reloadWithoutAutomaticGuide(page);
    await page.goto(`${base}/guide`);
    const overviewSteps = page.locator('.guide-overview-steps li');
    await expect(overviewSteps).toHaveCount(stepTitles.length);
    for (let index = 0; index < stepTitles.length; index += 1) {
      const step = overviewSteps.nth(index);
      await expect(step.getByText(stepTitles[index], { exact: true })).toBeVisible();
      await step.getByRole('button', { name: '여기부터' }).click();
      await expect(step.getByRole('button', { name: '선택됨' })).toBeVisible();
    }
    const approvalStep = overviewSteps.nth(3);
    await approvalStep.getByRole('button', { name: '여기부터' }).click();
    await page.getByRole('button', { name: '메인 화면에서 안내 시작' }).click();
    await expect(guide.getByRole('heading', { name: '버전·승인' })).toBeVisible();
    await expect(page.locator('.guide-tour-target')).toHaveCount(1);
    const selectedSkipResponse = page.waitForResponse((response) => {
      if (new URL(response.url()).pathname !== '/api/v1/settings/guide-progress') return false;
      const body = response.request().postDataJSON();
      return body.step === 4 && body.skipped === true;
    });
    await guide.getByRole('button', { name: '건너뛰기' }).click();
    const savedSelectedProgress = await selectedSkipResponse;
    expect(savedSelectedProgress.status()).toBe(200);
    await expect(guide).toHaveCount(0);
    const selectedProgress = await owner.call<Settings>('GET', '/settings');
    expect(selectedProgress.guide_progress).toMatchObject({
      step: 4,
      completed: false,
      skipped: true,
    });
    await reloadWithoutAutomaticGuide(page);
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
  });
});
