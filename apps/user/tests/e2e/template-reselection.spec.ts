import { expect, test } from '@playwright/test';

const templateId = '326839cf-2180-4d4a-9264-6100925d1862';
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
