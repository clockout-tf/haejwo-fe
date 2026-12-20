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
    const reply = '마이페이지의 음성 및 알림에서 확인하시기 바랍니다.';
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
        ops.getByText('답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인합니다.'),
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
    await expect(
      page.getByText('희망 팀 이름을 적어 주시기 바랍니다.', { exact: false }),
    ).toBeVisible();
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
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다').check();
    await register.click();
    await expect(
      ops.getByText(`③ “${teamName}” 팀 등록을 서버에서 확인했습니다`, { exact: false }),
    ).toBeVisible();

    await ops.getByRole('button', { name: '결과 답변 문구 넣기' }).click();
    await expect(ops.getByLabel('답변 내용')).toHaveValue(
      new RegExp(`“${teamName}” 팀을 만들었습니다`),
    );
    await ops.getByRole('button', { name: '답변 등록' }).click();
    await expect(
      ops.getByText('답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인합니다.'),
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

async function openTeamCreationTicket(
  browser: import('@playwright/test').Browser,
  teamName: string,
) {
  const member = await browser.newContext({
    storageState: process.env.E2E_AUTHOR_STATE,
    baseURL: process.env.E2E_MEMBER_ORIGIN,
  });
  const operator = await browser.newContext({
    storageState: process.env.E2E_OPS_STATE,
    baseURL: process.env.E2E_OPERATOR_BASE_URL,
  });
  const page = await member.newPage();
  await page.goto('/support');
  await page.getByLabel('문의 유형').selectOption('팀 생성 신청');
  await page.getByLabel('문의 내용').fill(`희망 팀 이름: ${teamName}`);
  await page.getByRole('button', { name: '문의 등록' }).click();
  await expect(page.getByText('문의를 접수했습니다.')).toBeVisible();
  const ops = await operator.newPage();
  const openTicket = async () => {
    await ops.goto('/');
    await ops.getByRole('tab', { name: '고객 문의' }).click();
    await ops.getByRole('button', { name: '팀 생성 신청', exact: true }).click();
    await ops.getByRole('button', { name: new RegExp(teamName) }).click();
  };
  await openTicket();
  return { member, operator, ops, openTicket };
}

function skipWithoutSessions() {
  test.skip(
    !process.env.E2E_OPS_STATE ||
      !process.env.E2E_AUTHOR_STATE ||
      !process.env.E2E_MEMBER_ORIGIN ||
      process.env.E2E_OPS_ALLOW_MUTATIONS !== '1',
    '격리 회원과 운영자 세션이 필요합니다.',
  );
}

test('팀 등록 응답이 유실되면 이름·키를 잠그고 같은 키 재시도로 기존 팀을 복구한다', async ({
  browser,
}) => {
  skipWithoutSessions();
  const teamName = `E2E 유실팀 ${Date.now()}`;
  const { member, operator, ops, openTicket } = await openTeamCreationTicket(browser, teamName);
  try {
    const keys: string[] = [];
    let createdTeamId = '';
    // 첫 요청은 서버까지 보내 팀을 실제로 만든 뒤, 브라우저에는 응답을 주지 않는다.
    await ops.route('**/api/v1/ops/teams', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      keys.push(route.request().headers()['idempotency-key'] ?? '');
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      createdTeamId = (await response.json()).data.id;
      await route.abort('connectionreset');
    });
    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await ops.getByLabel(/② 팀 이름/).fill(teamName);
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다').check();
    await ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' }).click();

    await expect(ops.getByText(/결과 불명확/)).toBeVisible();
    await expect(
      ops.getByText(`“${teamName}” 팀 등록 결과를 아직 확인하지 못했습니다`, { exact: false }),
    ).toBeVisible();
    await expect(ops.getByLabel(/② 팀 이름/)).toBeDisabled();
    await expect(ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' })).toHaveCount(0);
    expect(createdTeamId).not.toBe('');
    await ops.unroute('**/api/v1/ops/teams');

    // 새로고침해도 잠금이 남고, 작성자 확인 뒤 같은 키·같은 이름으로만 다시 보낸다.
    await openTicket();
    await expect(
      ops.getByText(`“${teamName}” 팀 등록 결과를 아직 확인하지 못했습니다`, { exact: false }),
    ).toBeVisible();
    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await expect(ops.getByLabel(/② 팀 이름/)).toHaveValue(teamName);
    await expect(ops.getByLabel(/② 팀 이름/)).toBeDisabled();
    const retry = ops.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/ops/teams',
    );
    await ops.getByRole('button', { name: '같은 요청으로 결과 확인' }).click();
    const retried = await retry;
    expect(retried.request().headers()['idempotency-key']).toBe(keys[0]);
    expect((await retried.json()).data.id).toBe(createdTeamId);
    await expect(
      ops.getByText(`③ “${teamName}” 팀 등록을 서버에서 확인했습니다`, { exact: false }),
    ).toBeVisible();
    await expect(
      ops.getByText(`팀 ID ${createdTeamId.slice(0, 8)}`, { exact: false }),
    ).toBeVisible();
    expect(keys).toHaveLength(1);

    // 확인이 끝나면 잠금 기록을 지워 새로고침 뒤 다시 잠기지 않는다.
    await openTicket();
    await expect(
      ops.getByText('팀 등록 결과를 아직 확인하지 못했습니다', { exact: false }),
    ).toHaveCount(0);
  } finally {
    await operator.close();
    await member.close();
  }
});

test('작성자 계정을 확인할 수 없으면(404) 등록을 보류하고 보류 안내를 넣는다', async ({
  browser,
}) => {
  skipWithoutSessions();
  const teamName = `E2E 보류팀 ${Date.now()}`;
  const { member, operator, ops } = await openTeamCreationTicket(browser, teamName);
  try {
    // 비활성 계정 픽스처가 없어 서버 404 응답 모양만 흉내 낸다.
    await ops.route('**/api/v1/ops/teams', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({
              error: { code: 'RESOURCE_NOT_FOUND', message: '대상을 찾을 수 없습니다.' },
            }),
          })
        : route.fallback(),
    );
    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await ops.getByLabel(/② 팀 이름/).fill(teamName);
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다').check();
    await ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' }).click();
    await expect(ops.getByText('③ 등록 보류', { exact: false })).toBeVisible();
    await ops.getByRole('button', { name: '보류 안내 문구 넣기' }).click();
    await expect(ops.getByLabel('답변 내용')).toHaveValue(/등록을 보류했습니다/);
    await expect(
      ops.getByText('팀 등록 결과를 아직 확인하지 못했습니다', { exact: false }),
    ).toHaveCount(0);
  } finally {
    await operator.close();
    await member.close();
  }
});

test('브라우저 저장소가 고장 나도 고정 키로 다른 이름 재등록은 막고 같은 이름은 기존 팀으로 복구한다', async ({
  browser,
}) => {
  skipWithoutSessions();
  const teamName = `E2E 저장소팀 ${Date.now()}`;
  const otherName = `${teamName} 다른이름`;
  const { member, operator, ops, openTicket } = await openTeamCreationTicket(browser, teamName);
  try {
    // 팀 등록 잠금 기록만 읽기·쓰기가 실패하게 만든다(사생활 보호 모드·저장 공간 부족 흉내).
    await ops.addInitScript(() => {
      const prefix = 'haejwo.ops.team-creation:';
      const { getItem, setItem } = Storage.prototype;
      Storage.prototype.getItem = function (key: string) {
        if (key.startsWith(prefix)) throw new DOMException('blocked', 'SecurityError');
        return getItem.call(this, key);
      };
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.startsWith(prefix)) throw new DOMException('full', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    });
    await openTicket();

    const keys: string[] = [];
    let createdTeamId = '';
    await ops.route('**/api/v1/ops/teams', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      keys.push(route.request().headers()['idempotency-key'] ?? '');
      const response = await route.fetch();
      if (!createdTeamId) {
        // 첫 요청은 서버에서 팀을 만들고 브라우저에는 응답을 주지 않는다.
        expect(response.status()).toBe(201);
        createdTeamId = (await response.json()).data.id;
        return route.abort('connectionreset');
      }
      return route.fulfill({ response });
    });

    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await expect(ops.getByText('이 브라우저에 남긴 팀 등록 기록을 읽지 못했습니다')).toBeVisible();
    await ops.getByLabel(/② 팀 이름/).fill(teamName);
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다').check();
    await ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' }).click();
    await expect(ops.getByText(/결과 불명확/)).toBeVisible();
    expect(createdTeamId).not.toBe('');

    // 새로고침하면 잠금 기록이 없어 이름을 다시 고를 수 있지만, 같은 문의 키라 서버가 막는다.
    await openTicket();
    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await expect(ops.getByText('이 브라우저에 남긴 팀 등록 기록을 읽지 못했습니다')).toBeVisible();
    await ops.getByLabel(/② 팀 이름/).fill(otherName);
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다').check();
    await ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' }).click();
    await expect(ops.getByText('③ 이 문의로 이미 다른 이름의 팀이 등록되었습니다')).toBeVisible();
    await expect(ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' })).toHaveCount(0);

    // 같은 이름으로 다시 보내면 서버가 처음 만든 팀을 그대로 돌려준다.
    await openTicket();
    await ops.getByRole('button', { name: '작성자 계정 확인' }).click();
    await ops.getByLabel(/② 팀 이름/).fill(teamName);
    await ops.getByLabel('팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다').check();
    const replay = ops.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/ops/teams',
    );
    await ops.getByRole('button', { name: '작성자를 첫 관리자로 팀 등록' }).click();
    expect((await (await replay).json()).data.id).toBe(createdTeamId);
    await expect(
      ops.getByText(`팀 ID ${createdTeamId.slice(0, 8)}`, { exact: false }),
    ).toBeVisible();

    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    await ops.unroute('**/api/v1/ops/teams');
    await ops.getByRole('tab', { name: '팀 관리' }).click();
    await expect(ops.getByText(teamName, { exact: true })).toHaveCount(1);
    await expect(ops.getByText(otherName)).toHaveCount(0);
  } finally {
    await operator.close();
    await member.close();
  }
});
