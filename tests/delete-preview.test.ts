import { describe, expect, it } from 'vitest';
import {
  createLatestRequest,
  fetchLatestPreview,
  isAccountWithdrawal,
} from '../src/features/lifecycle/delete-preview';
import type { DeleteImpact, DeletePreviewInput } from '../src/shared/api/generated/types';

const documentInput: DeletePreviewInput = {
  target_kind: 'document',
  target_id: '3c2b1a09-8f7e-4d6c-9b5a-0f1e2d3c4b5a',
  scope: 'source_only',
};
const accountInput: DeletePreviewInput = {
  target_kind: 'account',
  target_id: 'd5949981-26e8-402b-a69c-0b35667b71de',
  scope: 'account',
};
function impactFor(id: string): DeleteImpact {
  return {
    id,
    scope: 'source_only',
    affected_resources: [],
    impact_digest: 'a'.repeat(64),
    requires_confirmation: true,
    last_admin_teams: [],
  };
}
// 응답 도착 시점을 테스트에서 직접 정하는 지연 응답
function delayed() {
  let resolve: (value: DeleteImpact) => void = () => {};
  const promise = new Promise<DeleteImpact>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('삭제 미리보기 응답과 입력 변경 경합', () => {
  it('test_조회_중_대상을_바꾸면_늦게_온_이전_응답을_버린다', async () => {
    const guard = createLatestRequest();
    const late = delayed();
    const pending = fetchLatestPreview(guard, accountInput, () => late.promise);
    guard.invalidate();
    late.resolve(impactFor('11111111-1111-4111-8111-111111111111'));
    expect(await pending).toBeUndefined();
  });

  it('test_먼저_시작한_조회가_나중에_도착해도_마지막_조회_결과만_반영한다', async () => {
    const guard = createLatestRequest();
    const first = delayed();
    const second = delayed();
    const a = fetchLatestPreview(guard, accountInput, () => first.promise);
    const b = fetchLatestPreview(guard, documentInput, () => second.promise);
    second.resolve(impactFor('22222222-2222-4222-8222-222222222222'));
    first.resolve(impactFor('11111111-1111-4111-8111-111111111111'));
    expect(await a).toBeUndefined();
    expect(await b).toEqual({
      input: documentInput,
      impact: impactFor('22222222-2222-4222-8222-222222222222'),
    });
  });

  it('test_미리보기에는_요청_당시_입력을_함께_묶는다', async () => {
    const guard = createLatestRequest();
    const sent: DeletePreviewInput[] = [];
    const preview = await fetchLatestPreview(guard, accountInput, async (input) => {
      sent.push(input);
      return impactFor('33333333-3333-4333-8333-333333333333');
    });
    expect(sent).toEqual([accountInput]);
    expect(preview?.input).toEqual(accountInput);
  });

  it('test_회원_탈퇴_여부는_현재_입력이_아니라_미리보기_대상으로_판단한다', () => {
    const impact = impactFor('44444444-4444-4444-8444-444444444444');
    expect(isAccountWithdrawal({ input: accountInput, impact })).toBe(true);
    expect(isAccountWithdrawal({ input: documentInput, impact })).toBe(false);
  });
});
