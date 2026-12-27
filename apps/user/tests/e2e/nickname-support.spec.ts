import { expect, test } from '@playwright/test';

test('닉네임을 저장하면 다른 회원이 정확히 찾을 수 있고 내 문의는 작성자만 읽는다', async ({
  browser,
}) => {
  const reviewerState = process.env.E2E_REVIEWER_STATE;
  const authorState = process.env.E2E_AUTHOR_STATE;
  test.skip(
    !reviewerState || !authorState || process.env.E2E_ALLOW_MUTATIONS !== '1',
    '격리된 회원 두 명이 필요합니다.',
  );
  const reviewer = await browser.newContext({ storageState: reviewerState });
  const author = await browser.newContext({ storageState: authorState });
  try {
    const my = await reviewer.newPage();
    const nickname = `검토_${Date.now().toString(36)}`;
    // 마이페이지 첫 화면은 요약이고, 닉네임 칸은 계정 칸에 있다
    await my.goto('/mypage?section=account');
    await my.getByLabel('검토자로 검색될 닉네임').fill(nickname);
    await my.getByRole('button', { name: '닉네임 저장' }).click();
    await expect(
      my.getByRole('status').filter({ hasText: '닉네임을 저장했습니다.' }),
    ).toBeVisible();
    await my.reload();
    await expect(my.getByLabel('검토자로 검색될 닉네임')).toHaveValue(nickname);

    const other = await author.newPage();
    await other.goto('/mypage?section=account');
    await other.getByLabel('검토자로 검색될 닉네임').fill(`작성_${Date.now().toString(36)}`);
    await other.getByRole('button', { name: '닉네임 저장' }).click();
    await expect(
      other.getByRole('status').filter({ hasText: '닉네임을 저장했습니다.' }),
    ).toBeVisible();
    await other.goto('/mypage?section=report');
    const picker = other.getByLabel('검토자 닉네임').first();
    await picker.fill(nickname);
    await other.getByRole('button', { name: '검토자 검색' }).first().click();
    await other.getByRole('button', { name: '이 검토자 선택' }).first().click();
    await expect(other.getByRole('button', { name: '선택됨' }).first()).toBeVisible();

    await my.goto('/support');
    const question = `달력 사용 문의 ${Date.now()}`;
    await my.getByLabel('문의 내용').fill(question);
    await my.getByRole('button', { name: '문의 등록' }).click();
    await expect(
      my.getByRole('region', { name: '문의 상세' }).getByText(question, { exact: true }),
    ).toBeVisible();
    await other.goto('/support');
    await expect(other.getByRole('heading', { name: '내 문의' })).toBeVisible();
    await expect(other.getByRole('button', { name: new RegExp(question) })).toHaveCount(0);
  } finally {
    await author.close();
    await reviewer.close();
  }
});
