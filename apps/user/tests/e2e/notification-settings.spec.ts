import { randomUUID } from 'node:crypto';
import { type APIRequestContext, expect, test } from '@playwright/test';
import type { Settings } from '@/shared/api/generated/types';
import { assertDistinctActors, assertVirtualActor } from './report-isolation';
import { verifyIsolatedServer } from './support/isolation';

const authorState = process.env.E2E_AUTHOR_STATE;
const reviewerState = process.env.E2E_REVIEWER_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
const baseURL = process.env.E2E_BASE_URL;

async function readSettings(api: APIRequestContext): Promise<Settings> {
  const response = await api.get('/api/v1/settings');
  expect(response.ok(), '설정 조회가 성공해야 합니다.').toBe(true);
  return ((await response.json()) as { data: Settings }).data;
}

test('알림 간격은 사용자별로 저장되고 새로고침 후에도 유지된다', async ({ browser }) => {
  test.skip(
    !authorState || !reviewerState || !runId || !baseURL || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리된 작성자·검토자 세션과 변경 허용이 필요합니다.',
  );

  const base = await verifyIsolatedServer(baseURL || '', runId);
  const authorContext = await browser.newContext({ baseURL: base, storageState: authorState });
  const reviewerContext = await browser.newContext({ baseURL: base, storageState: reviewerState });
  let originalAlarmInterval: number | undefined;

  try {
    const authorMe = await authorContext.request.get('/api/v1/me');
    expect(authorMe.ok()).toBe(true);
    const authorId = assertVirtualActor('author', (await authorMe.json()).data);

    const reviewerMe = await reviewerContext.request.get('/api/v1/me');
    expect(reviewerMe.ok()).toBe(true);
    const reviewerId = assertVirtualActor('reviewer', (await reviewerMe.json()).data);
    assertDistinctActors([authorId, reviewerId]);

    const initialSettings = await readSettings(authorContext.request);
    const reviewerAlarmInterval = (await readSettings(reviewerContext.request)).alarm_interval_min;
    originalAlarmInterval = initialSettings.alarm_interval_min;
    const updatedAlarmInterval =
      originalAlarmInterval < 120 ? originalAlarmInterval + 1 : originalAlarmInterval - 1;

    const page = await authorContext.newPage();
    await page.goto('/mypage?section=notifications');
    await page.getByLabel(/반복 알림 간격/).fill(String(updatedAlarmInterval));

    const updateResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/settings') && response.request().method() === 'PATCH',
    );
    await page
      .locator('form')
      .filter({ has: page.getByLabel(/반복 알림 간격/) })
      .getByRole('button', { name: '설정 저장' })
      .click();
    const updated = await updateResponse;
    expect(updated.status()).toBe(200);
    expect(((await updated.json()) as { data: Settings }).data.alarm_interval_min).toBe(
      updatedAlarmInterval,
    );

    await page.reload();
    await expect(page.getByLabel(/반복 알림 간격/)).toHaveValue(String(updatedAlarmInterval));
    expect((await readSettings(reviewerContext.request)).alarm_interval_min).toBe(
      reviewerAlarmInterval,
    );
  } finally {
    try {
      if (originalAlarmInterval !== undefined) {
        const currentSettings = await readSettings(authorContext.request);
        if (currentSettings.alarm_interval_min !== originalAlarmInterval) {
          const me = await authorContext.request.get('/api/v1/me');
          const csrfToken = me.headers()['x-csrf-token'];
          expect(me.ok() && csrfToken, '설정 복구용 인증 정보를 확인합니다.').toBeTruthy();
          const restored = await authorContext.request.patch('/api/v1/settings', {
            headers: {
              Origin: base,
              'X-CSRF-Token': csrfToken || '',
              'Idempotency-Key': randomUUID(),
            },
            data: {
              expected_settings_version: currentSettings.settings_version,
              alarm_interval_min: originalAlarmInterval,
            },
          });
          expect(restored.status(), '테스트 전 알림 설정을 복구합니다.').toBe(200);
        }
      }
    } finally {
      await authorContext.close();
      await reviewerContext.close();
    }
  }
});
