import { expect, type Page, test } from '@playwright/test';
import type { SourceClassificationDefault } from '@/shared/api/generated/types';

const userId = '11111111-1111-4111-8111-111111111111';
const sourceId = '22222222-2222-4222-8222-222222222222';
const companyId = '33333333-3333-4333-8333-333333333333';
const organizationId = '44444444-4444-4444-8444-444444444444';
const personalDefaultPath = `/sources/${sourceId}/classification-defaults/personal/${userId}`;
const companyDefaultPath = `/sources/${sourceId}/classification-defaults/company/${companyId}`;

type CapturedUpdate = {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
};

async function openSourceDefaults(page: Page, denyUpdate: boolean) {
  const currentDefaults: SourceClassificationDefault[] = [
    {
      source_id: sourceId,
      scope_type: 'personal' as const,
      scope_id: userId,
      classification_default: 'L2' as const,
      policy_version: 7,
    },
    {
      source_id: sourceId,
      scope_type: 'company' as const,
      scope_id: companyId,
      classification_default: 'L1' as const,
      policy_version: 12,
    },
    {
      source_id: sourceId,
      scope_type: 'organization' as const,
      scope_id: organizationId,
      classification_default: null,
      policy_version: 20,
    },
  ];
  let capturedUpdate: CapturedUpdate | null = null;
  const envelope = (data: unknown, status = 200, headers?: Record<string, string>) => ({
    status,
    headers,
    contentType: 'application/json' as const,
    body: JSON.stringify({
      data,
      request_id: sourceId,
      server_time: '2026-12-17T00:00:00Z',
    }),
  });

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');

    if (path === '/me')
      return route.fulfill(
        envelope(
          {
            id: userId,
            display_name: '등급 설정 사용자',
            email: 'classification@example.test',
            timezone: 'Asia/Seoul',
            status: 'active',
            is_org_admin: false,
            state_version: 1,
            admin_org_ids: [],
            is_service_admin: false,
          },
          200,
          { 'x-csrf-token': 'test-csrf' },
        ),
      );

    if (path === '/integrations' || path === '/channels')
      return route.fulfill(envelope({ items: [], next_cursor: null }));

    if (path === '/me/nickname') return route.fulfill(envelope({ nickname: null }));

    if (path === '/devices/heartbeat' && request.method() === 'POST') {
      const body = request.postDataJSON() as { device_id: string };
      return route.fulfill(envelope({ id: body.device_id, last_seen_at: '2026-12-17T00:00:00Z' }));
    }

    if (/^\/devices\/[^/]+\/commands$/.test(path))
      return route.fulfill(envelope({ items: [], next_cursor: null }));

    if (path === '/settings')
      return route.fulfill(
        envelope({
          settings_version: 1,
          timezone: 'Asia/Seoul',
          defaults: {
            recipients: [],
            input_source_ids: [],
            output_source_ids: [],
            input_modes: ['direct'],
          },
          alarm_interval_min: 5,
          sound_enabled: false,
          all_alerts_excluded: false,
          deletion_default: 'ask',
          version_display: 'numeric',
          guide_progress: { step: 1, completed: false, skipped: false },
        }),
      );

    if (path === '/sources' && request.method() === 'GET')
      return route.fulfill(
        envelope({
          items: [
            {
              id: sourceId,
              kind: 'drive',
              purpose: 'input',
              integration_id: '33333333-3333-4333-8333-333333333333',
              locator: 'classification-fixture-folder',
              status: 'active',
              classification_defaults: currentDefaults,
            },
          ],
          next_cursor: null,
        }),
      );

    if (
      path.startsWith(`/sources/${sourceId}/classification-defaults/`) &&
      request.method() === 'PUT'
    ) {
      capturedUpdate = {
        method: request.method(),
        path,
        headers: await request.allHeaders(),
        body: request.postDataJSON() as unknown,
      };
      if (denyUpdate)
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'CLASSIFICATION_DENIED',
              message: '이 기본 등급을 변경할 권한이 없습니다.',
              request_id: sourceId,
              retryable: false,
              origin: 'backend',
              resolution_owner: 'user',
              stage: 'settings',
              external_result: 'not_applicable',
            },
          }),
        });

      const body = request.postDataJSON() as { classification_default: 'L1' | 'L2' | 'L3' | null };
      const scope = path.split('/').slice(-2);
      const updated = currentDefaults.find(
        (entry) => entry.scope_type === scope[0] && entry.scope_id === scope[1],
      );
      if (!updated) return route.fulfill(envelope({ detail: 'scope not found' }, 404));
      updated.classification_default = body.classification_default;
      updated.policy_version += 1;
      return route.fulfill(
        envelope({
          source_id: sourceId,
          scope_type: updated.scope_type,
          scope_id: updated.scope_id,
          classification_default: updated.classification_default,
          policy_version: updated.policy_version,
        }),
      );
    }

    if (path === '/dashboard')
      return route.fulfill(
        envelope({
          active_run: null,
          checklist: [],
          review_pending: [],
          defaults: {
            recipients: [],
            input_source_ids: [],
            output_source_ids: [],
            input_modes: ['direct'],
          },
          templates: [],
          company_contexts: [],
        }),
      );

    if (path === '/sync')
      return route.fulfill(
        envelope({
          state_version: 1,
          server_time: '2026-12-17T00:00:00Z',
          active_run: null,
          requests: [],
          review_pending: [],
          pending_pc_commands: [],
        }),
      );

    return route.fulfill(envelope({ items: [], next_cursor: null }));
  });

  await page.goto('/mypage?section=sources');
  await expect(page.getByRole('heading', { name: '자동 수집 자료의 기본 등급' })).toBeVisible();
  return {
    personalSelect: page.getByLabel('Google Drive 개인 기본 등급'),
    companySelect: page.getByLabel(`Google Drive 회사 ${companyId} 기본 등급`),
    organizationSelect: page.getByLabel(`Google Drive 독립 조직 ${organizationId} 기본 등급`),
    getCapturedUpdate: () => capturedUpdate,
  };
}

test('자동 수집 기본 등급 저장은 서버에 범위·버전과 함께 전달되고 새 값을 표시한다', async ({
  page,
}) => {
  const defaults = await openSourceDefaults(page, false);
  const policy = page.getByText('일반은 기존 권한과 일반 처리 정책을 적용합니다.', {
    exact: false,
  });
  const hint = page.getByRole('button', { name: '기본 등급 안내' });
  await expect(policy).toBeHidden();
  await hint.hover();
  await expect(policy).toBeVisible();
  await hint.press('Escape');
  await expect(policy).toBeHidden();
  await hint.click();
  await expect(policy).toBeVisible();
  await expect(policy).toContainText('데이터 미보존 증빙과 보호 값 검사');
  await expect(policy).toContainText('기밀은 외부 AI 생성·검수와 외부 반출·출력이 금지');
  await expect(policy).toContainText('미확정 내부용은 등급 확인 전 외부 AI 처리와 전달을 보류');
  await hint.press('Escape');
  await expect(defaults.personalSelect).toHaveValue('L2');
  await expect(defaults.companySelect).toHaveValue('L1');
  await expect(defaults.organizationSelect).toHaveValue('unconfirmed');
  await defaults.personalSelect.selectOption('L3');

  await expect(defaults.personalSelect).toHaveValue('L3');
  await expect(
    page.getByText('새 자료에 적용할 기본 등급을 저장했습니다.', { exact: true }).first(),
  ).toBeVisible();
  const update = defaults.getCapturedUpdate();
  expect(update).not.toBeNull();
  expect(update).toMatchObject({
    method: 'PUT',
    path: personalDefaultPath,
    body: { classification_default: 'L3', expected_policy_version: 7 },
  });
  expect(update?.headers['x-haejwo-user']).toBe(userId);
  expect(update?.headers['idempotency-key']).toBeTruthy();
  expect(update?.headers['x-csrf-token']).toBe('test-csrf');
});

test('서버가 기본 등급 변경을 거부하면 오류를 알리고 미저장 값을 성공으로 표시하지 않는다', async ({
  page,
}) => {
  const defaults = await openSourceDefaults(page, true);
  await defaults.companySelect.selectOption('L3');

  const error = page
    .locator('.error[role="alert"]')
    .filter({ hasText: 'CLASSIFICATION_DENIED' })
    .first();
  await expect(error).toContainText('이 기본 등급을 변경할 권한이 없습니다.');
  await expect(error).toContainText('CLASSIFICATION_DENIED');
  await expect(page.getByText('새 자료에 적용할 기본 등급을 저장했습니다.')).toHaveCount(0);
  await expect(defaults.companySelect).toHaveValue('L1');
  expect(defaults.getCapturedUpdate()).toMatchObject({
    method: 'PUT',
    path: companyDefaultPath,
    body: { classification_default: 'L3', expected_policy_version: 12 },
  });
});
