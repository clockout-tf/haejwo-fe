import { expect, test } from '@playwright/test';

test('격리 모드에서 문의 답변의 이메일 발송 실패를 회원에게 표시한다', async ({ browser }) => {
  const storageState = process.env.E2E_OPS_STATE;
  const author = process.env.E2E_AUTHOR_STATE;
  const memberOrigin = process.env.E2E_MEMBER_ORIGIN;
  test.skip(
    !storageState || !author || !memberOrigin || process.env.E2E_OPS_ALLOW_MUTATIONS !== '1',
    '격리 회원과 운영자 세션이 필요합니다.',
  );
  const member = await browser.newContext({ storageState: author, baseURL: memberOrigin });
  const operator = await browser.newContext({
    storageState,
    baseURL: process.env.E2E_OPERATOR_BASE_URL,
  });
  const evidence: {
    operatorReplyStatus?: number;
    operatorReplyErrorCode?: string;
    memberDetailStatus?: number;
    memberReplyStatuses?: string[];
  } = {};
  try {
    const question = `일정 알림 문의 ${Date.now()}`;
    const reply = '마이페이지의 음성 및 알림에서 확인해 주세요.';
    const page = await member.newPage();
    page.on('response', async (response) => {
      const url = new URL(response.url());
      if (
        response.request().method() !== 'GET' ||
        !/^\/api\/v1\/support\/tickets\/[^/]+$/.test(url.pathname)
      )
        return;
      evidence.memberDetailStatus = response.status();
      try {
        const payload = await response.json();
        evidence.memberReplyStatuses = payload.data?.replies?.map(
          (item: { delivery_status: string }) => item.delivery_status,
        );
      } catch {
        evidence.memberReplyStatuses = [];
      }
    });
    await page.goto('/support');
    await page.getByLabel('문의 내용').fill(question);
    await page.getByRole('button', { name: '문의 등록' }).click();
    await expect(page.getByText(question, { exact: true })).toBeVisible();
    const ops = await operator.newPage();
    ops.on('response', async (response) => {
      const url = new URL(response.url());
      if (
        response.request().method() !== 'POST' ||
        !/^\/api\/v1\/ops\/support\/tickets\/[^/]+\/replies$/.test(url.pathname)
      )
        return;
      evidence.operatorReplyStatus = response.status();
      if (response.status() >= 400) {
        try {
          const payload = await response.json();
          evidence.operatorReplyErrorCode = payload.error?.code;
        } catch {
          evidence.operatorReplyErrorCode = 'INVALID_ERROR_RESPONSE';
        }
      }
    });
    await ops.goto('/');
    await ops.getByRole('tab', { name: '고객 문의' }).click();
    await ops.getByRole('button', { name: new RegExp(question) }).click();
    // 일반 문의에서는 작성자 계정(UUID) 조회 버튼을 보여 주지 않는다.
    await expect(ops.getByRole('button', { name: '작성자 계정 확인' })).toHaveCount(0);
    await ops.getByLabel('답변 내용').fill(reply);
    await ops.getByRole('button', { name: '답변 등록' }).click();
    try {
      await expect(
        ops.getByText('답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인하세요.'),
      ).toBeVisible({ timeout: 5000 });
    } catch {
      throw new Error(
        `운영 답변 저장 UI 확인 실패: HTTP ${evidence.operatorReplyStatus ?? '미관찰'}, 오류 ${evidence.operatorReplyErrorCode ?? '없음'}`,
      );
    }
    await expect(ops.getByText(reply, { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: new RegExp(question) }).click();
    await expect(page.getByText(reply, { exact: true })).toBeVisible();
    try {
      await expect(async () => {
        await page.reload();
        await page.getByRole('button', { name: new RegExp(question) }).click();
        await expect(page.getByText('이메일 발송 실패', { exact: true })).toBeVisible({
          timeout: 1000,
        });
      }).toPass({ timeout: 25000, intervals: [1000, 2000, 3000] });
    } catch {
      throw new Error(
        `회원 문의 API에서 실패 상태를 확인하지 못했습니다: HTTP ${evidence.memberDetailStatus ?? '미관찰'}, 배송 상태 ${evidence.memberReplyStatuses?.join(',') ?? '미관찰'}`,
      );
    }
  } finally {
    await operator.close();
    await member.close();
  }
});

test('팀 생성 신청 문의에서 작성자를 첫 관리자로 팀을 등록하고 결과를 답변한다', async ({
  browser,
}) => {
  const storageState = process.env.E2E_OPS_STATE;
  const author = process.env.E2E_AUTHOR_STATE;
  const memberOrigin = process.env.E2E_MEMBER_ORIGIN;
  test.skip(
    !storageState || !author || !memberOrigin || process.env.E2E_OPS_ALLOW_MUTATIONS !== '1',
    '격리 회원과 운영자 세션이 필요합니다.',
  );
  const member = await browser.newContext({ storageState: author, baseURL: memberOrigin });
  const operator = await browser.newContext({
    storageState,
    baseURL: process.env.E2E_OPERATOR_BASE_URL,
  });
  try {
    const teamName = `E2E 신청팀 ${Date.now()}`;
    const page = await member.newPage();
    await page.goto('/support');
    await page.getByLabel('문의 유형').selectOption('팀 생성 신청');
    await expect(page.getByText('희망 팀 이름을 적어 주세요.', { exact: false })).toBeVisible();
    await page.getByLabel('문의 내용').fill(`희망 팀 이름: ${teamName}`);
    await page.getByRole('button', { name: '문의 등록' }).click();
    await expect(page.getByText('문의를 접수했습니다.')).toBeVisible();

    const ops = await operator.newPage();
    const lookups: string[] = [];
    ops.on('request', (request) => {
      const url = new URL(request.url());
      if (/^\/api\/v1\/ops\/support\/tickets\/[^/]+$/.test(url.pathname))
        lookups.push(url.searchParams.get('purpose') ?? '');
    });
    await ops.goto('/');
    await ops.getByRole('tab', { name: '고객 문의' }).click();
    await ops.getByRole('button', { name: '팀 생성 신청', exact: true }).click();
    await ops.getByRole('button', { name: new RegExp(teamName) }).click();
    // 상세를 열기만 하면 작성자 UUID를 조회하지 않는다.
    await expect(ops.getByRole('button', { name: '작성자 계정 확인' })).toBeVisible();
    expect(lookups).not.toContain('team_creation');

    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await expect(ops.getByText(/① 작성자 계정 [0-9a-f-]{36}/)).toBeVisible();
    expect(lookups).toContain('team_creation');

    const register = ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' });
    await ops.getByLabel(/② 팀 이름/).fill(teamName);
    await expect(register).toBeDisabled();
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했어요').check();
    await register.click();
    await expect(
      ops.getByText(`③ “${teamName}” 팀 등록을 서버에서 확인했어요`, { exact: false }),
    ).toBeVisible();

    await ops.getByRole('button', { name: '결과 답변 문구 넣기' }).click();
    await expect(ops.getByLabel('답변 내용')).toHaveValue(
      new RegExp(`“${teamName}” 팀을 만들었습니다`),
    );
    await ops.getByRole('button', { name: '답변 등록' }).click();
    await expect(
      ops.getByText('답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인하세요.'),
    ).toBeVisible();

    await ops.getByRole('tab', { name: '팀 관리' }).click();
    await expect(ops.getByText(teamName).first()).toBeVisible();

    await page.reload();
    await page.getByRole('button', { name: new RegExp(teamName) }).click();
    await expect(page.getByText(`“${teamName}” 팀을 만들었습니다`, { exact: false })).toBeVisible();
  } finally {
    await operator.close();
    await member.close();
  }
});
