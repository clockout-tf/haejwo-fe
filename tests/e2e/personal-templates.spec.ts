import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { type Browser, type BrowserContextOptions, expect, test } from '@playwright/test';

const authorState = process.env.E2E_AUTHOR_STATE;
const outsiderState = process.env.E2E_OUTSIDER_STATE;
const baseURL = process.env.E2E_BASE_URL;

async function openAuthor(browser: Browser) {
  const context = await browser.newContext({
    storageState: authorState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
  });
  return { context, page: await context.newPage() };
}

async function submitTemplate(
  page: import('@playwright/test').Page,
  title: string,
  mode: 'create' | 'version',
) {
  const dialog = page.getByRole('dialog', {
    name: mode === 'create' ? '개인 양식 등록' : '개인 양식 새 버전 등록',
  });
  const schema = {
    title,
    sections: ['summary'],
    'x-docx-mapping': {
      fields: [{ source: 'section', section_id: 'summary', table: 1, row: 1, column: 1 }],
      repeats: [],
    },
  };
  await dialog.getByLabel('양식 이름').fill(title);
  await dialog.locator('textarea[name="schema"]').fill(JSON.stringify(schema, null, 2));
  await dialog.getByLabel('작성 기준 MD').setInputFiles({
    name: 'guide.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('보고서 작성 기준\n'),
  });
  await dialog.getByLabel('출력 원본 DOCX').setInputFiles({
    name: 'template.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: readFileSync(path.resolve(process.cwd(), 'tests/fixtures/personal-template.docx')),
  });
  const endpoint =
    mode === 'create' ? '/api/v1/templates/mine' : /\/api\/v1\/templates\/mine\/[^/]+\/versions$/;
  const response = page.waitForResponse((candidate) => {
    const url = new URL(candidate.url());
    return (
      (typeof endpoint === 'string' ? url.pathname === endpoint : endpoint.test(url.pathname)) &&
      candidate.request().method() === 'POST'
    );
  });
  await dialog.getByRole('button', { name: '검증 후 등록' }).click();
  return response;
}

test('개인 양식 목록·기본값 선택과 서버 검증 오류를 연결한다', async ({ browser }) => {
  test.skip(!authorState, '격리 작성자 세션 필요');
  const author = await openAuthor(browser);
  try {
    const listResponse = author.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === '/api/v1/templates/mine' && response.request().method() === 'GET';
    });
    await author.page.goto('/mypage?section=report');
    await expect(author.page.getByRole('heading', { name: '내 개인 양식' })).toBeVisible();
    expect((await listResponse).status()).toBe(200);

    const defaultTemplate = author.page.getByLabel('보고서 양식', { exact: true });
    await expect(defaultTemplate).toBeVisible();
    const selectedTemplateId = await defaultTemplate.inputValue();
    if (selectedTemplateId) {
      await expect(defaultTemplate.locator(`option[value="${selectedTemplateId}"]`)).toHaveCount(1);
    }

    await author.page.getByRole('button', { name: '개인 양식 등록' }).click();
    const dialog = author.page.getByRole('dialog', { name: '개인 양식 등록' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('양식 이름').fill('검증 실패 테스트 양식');
    await dialog.getByLabel('작성 기준 MD').setInputFiles({
      name: 'guide.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('보고서 작성 기준\n'),
    });
    await dialog.getByLabel('출력 원본 DOCX').setInputFiles({
      name: 'invalid.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from('invalid docx bytes'),
    });
    const uploadResponse = author.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === '/api/v1/templates/mine' && response.request().method() === 'POST';
    });
    await dialog.getByRole('button', { name: '검증 후 등록' }).click();
    expect((await uploadResponse).status()).toBe(422);
    await expect(author.page.getByRole('alert').first()).toBeVisible();
    await expect(dialog).toBeVisible();
  } finally {
    await author.context.close();
  }
});

test('개인 양식을 등록하고 버전·활성 상태 및 계정 소유 범위를 검증한다', async ({ browser }) => {
  test.skip(!authorState || !outsiderState, '격리 작성자·타인 세션 필요');
  const author = await openAuthor(browser);
  const outsiderContext = await browser.newContext({
    storageState: outsiderState as NonNullable<BrowserContextOptions['storageState']>,
    baseURL,
  });
  const outsiderPage = await outsiderContext.newPage();
  const title = `실제 통합 양식 ${randomUUID().slice(0, 8)}`;

  try {
    await author.page.goto('/mypage?section=report');
    await expect(author.page.getByRole('heading', { name: '내 개인 양식' })).toBeVisible();
    await author.page.getByRole('button', { name: '개인 양식 등록' }).click();
    const createResponse = await submitTemplate(author.page, title, 'create');
    expect(createResponse.status()).toBe(200);
    const firstVersion = (await createResponse.json()).data as { id: string; version: number };
    expect(firstVersion.version).toBe(1);

    const group = author.page.getByRole('region', { name: `${title} 버전 목록` });
    await expect(group.getByText('v1', { exact: true })).toBeVisible();
    await group.getByRole('button', { name: '새 버전 등록' }).click();
    const versionResponse = await submitTemplate(author.page, title, 'version');
    expect(versionResponse.status()).toBe(200);
    const secondVersion = (await versionResponse.json()).data as { id: string; version: number };
    expect(secondVersion.version).toBe(2);
    await expect(group.getByText('v2', { exact: true })).toBeVisible();

    await author.page.goto('/');
    const enabledV1 = author.page.locator(`.template-option input[value="${firstVersion.id}"]`);
    const enabledV2 = author.page.locator(`.template-option input[value="${secondVersion.id}"]`);
    await expect(enabledV1).toHaveCount(1);
    await expect(enabledV2).toHaveCount(1);

    await author.page.goto('/mypage?section=report');
    const secondRow = author.page
      .getByRole('region', { name: `${title} 버전 목록` })
      .locator('li')
      .filter({ hasText: 'v2' });
    const disableResponse = author.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === `/api/v1/templates/mine/${secondVersion.id}` &&
        response.request().method() === 'PATCH'
      );
    });
    await secondRow.getByRole('button', { name: '사용 중지' }).click();
    expect((await disableResponse).status()).toBe(200);
    await expect(secondRow.getByText('사용 중지')).toBeVisible();

    await author.page.goto('/');
    await expect(
      author.page.locator(`.template-option input[value="${firstVersion.id}"]`),
    ).toHaveCount(1);
    await expect(
      author.page.locator(`.template-option input[value="${secondVersion.id}"]`),
    ).toHaveCount(0);

    await author.page.goto('/mypage?section=report');
    const enableResponse = author.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === `/api/v1/templates/mine/${secondVersion.id}` &&
        response.request().method() === 'PATCH'
      );
    });
    await secondRow.getByRole('button', { name: '다시 활성화' }).click();
    expect((await enableResponse).status()).toBe(200);
    await expect(secondRow.getByText('사용 가능')).toBeVisible();
    await author.page.goto('/');
    await expect(
      author.page.locator(`.template-option input[value="${secondVersion.id}"]`),
    ).toHaveCount(1);

    await outsiderPage.goto('/mypage?section=report');
    await expect(outsiderPage.getByRole('heading', { name: '내 개인 양식' })).toBeVisible();
    await expect(outsiderPage.getByText(title, { exact: true })).toHaveCount(0);
    await outsiderPage.goto('/');
    await expect(
      outsiderPage.locator(`.template-option input[value="${firstVersion.id}"]`),
    ).toHaveCount(0);
    await expect(
      outsiderPage.locator(`.template-option input[value="${secondVersion.id}"]`),
    ).toHaveCount(0);

    await author.page.goto('/mypage?section=report');
    const firstRow = author.page
      .getByRole('region', { name: `${title} 버전 목록` })
      .locator('li')
      .filter({ hasText: 'v1' });
    const cleanupV1 = author.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === `/api/v1/templates/mine/${firstVersion.id}` &&
        response.request().method() === 'PATCH'
      );
    });
    await firstRow.getByRole('button', { name: '사용 중지' }).click();
    expect((await cleanupV1).status()).toBe(200);
    const cleanupV2 = author.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === `/api/v1/templates/mine/${secondVersion.id}` &&
        response.request().method() === 'PATCH'
      );
    });
    await secondRow.getByRole('button', { name: '사용 중지' }).click();
    expect((await cleanupV2).status()).toBe(200);
  } finally {
    await author.context.close();
    await outsiderContext.close();
  }
});
