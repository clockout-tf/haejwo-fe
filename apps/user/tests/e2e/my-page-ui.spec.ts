import { expect, test } from '@playwright/test';
import user from '../../mock/fixtures/getMe.json';
import defaults from '../../mock/fixtures/getSettings.json';

const response = (data: unknown) => ({
  json: { data, request_id: user.id, server_time: new Date().toISOString(), state_version: 1 },
  headers: { 'x-csrf-token': 'test-csrf' },
});

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    switch (path) {
      case '/api/v1/me':
        return route.fulfill(response(user));
      case '/api/v1/me/nickname':
        return route.fulfill(response({ nickname: '테스트' }));
      case '/api/v1/settings':
        return route.fulfill(response(defaults));
      case '/api/v1/dashboard':
        return route.fulfill(
          response({
            active_run: null,
            checklist: [],
            review_pending: [],
            defaults: defaults.defaults,
            templates: [],
            company_contexts: [],
          }),
        );
      default:
        return route.fulfill(response({ items: [], next_cursor: null }));
    }
  });
});

test('개인 설정에서 알림음 하나만 표시하고 한국어 버전 이름과 저장 값을 구분한다', async ({
  page,
}) => {
  const updates: unknown[] = [];
  await page.route('**/api/v1/settings', (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    const update = route.request().postDataJSON();
    updates.push(update);
    return route.fulfill(
      response({ ...defaults, sound_enabled: update.sound_enabled, settings_version: 2 }),
    );
  });
  await page.goto('/mypage?section=profile');
  const content = page.locator('.settings-content');
  await expect(content.getByRole('heading', { name: '내 프로필' })).toHaveCount(0);
  const display = content.getByLabel('보고서 버전 표시 방식');
  await expect(display.locator('option')).toHaveText([/숫자/, /글자/]);
  await display.selectOption('text');
  await expect(display).toHaveValue('text');
  const sound = content.getByRole('checkbox');
  await expect(sound).toHaveCount(1);
  await expect(sound).toHaveAccessibleName('알림음 활성화');
  await sound.uncheck();
  await content
    .locator('.panel')
    .filter({ hasText: '알림 설정' })
    .getByRole('button', { name: '설정 저장' })
    .click();
  await expect
    .poll(() => updates)
    .toEqual([{ expected_settings_version: 1, alarm_interval_min: 30, sound_enabled: false }]);
});

test('개인 양식 등록에서 자동 분석과 직접 설정을 선택하고 항목을 연속 입력한다', async ({
  page,
}) => {
  await page.goto('/mypage?section=report');
  const register = page.getByRole('button', { name: '개인 양식 등록', exact: true });
  const dialog = page.getByRole('dialog', { name: '개인 양식 등록' });
  await register.click();
  await dialog.getByRole('button', { name: /파일 자동 분석/ }).click();
  await expect(dialog.getByLabel('PDF·DOCX 파일 한 개')).toHaveAttribute('accept', '.pdf,.docx');
  await page.keyboard.press('Escape');
  await register.click();
  await dialog.getByRole('button', { name: /직접 설정/ }).click();
  const field = dialog.getByLabel('항목 1', { exact: true });
  await field.fill('');
  await field.pressSequentially('Title');
  await expect(field).toHaveValue('Title');
  await dialog.getByLabel('양식 이름').fill('개인 보고서');
  await dialog.getByRole('button', { name: '파일과 배치 설정' }).click();
  await expect(dialog.getByText('선택된 파일이 없습니다.')).toHaveCount(2);
});

test('탈퇴 영향 확인과 최종 확인 취소는 탈퇴 요청을 보내지 않는다', async ({ page }) => {
  const requests: string[] = [];
  await page.route('**/api/v1/deletions/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    if (path !== '/api/v1/deletions/preview') return route.abort();
    expect(route.request().postDataJSON()).toEqual({
      target_kind: 'account',
      target_id: user.id,
      scope: 'account',
    });
    return route.fulfill(
      response({
        id: user.id,
        scope: 'account',
        affected_resources: [{ kind: 'account', id: user.id, access_effect: 'delete' }],
        impact_digest: 'a'.repeat(64),
        requires_confirmation: true,
        last_admin_teams: [],
      }),
    );
  });
  await page.goto('/mypage?section=retention');
  await page.getByRole('button', { name: '회원 탈퇴', exact: true }).click();
  const preview = page.getByRole('button', { name: '탈퇴 영향 확인' });
  await preview.click();
  await expect(page.getByText('영향을 받는 항목 1건')).toBeVisible();
  await expect(page.getByText('접근 차단 후 삭제')).toHaveCount(0);
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: '회원 탈퇴 확정' }).click();
  await page.getByRole('button', { name: '취소', exact: true }).click();
  await expect(preview).toBeVisible();
  expect(requests).toEqual(['/api/v1/deletions/preview']);
});
