import { describe, expect, it } from 'vitest';
import {
  canPrepareReviewOutput,
  openFollowupEditor,
  prepareConfirmedFollowups,
  reviewRequestPreparation,
} from '@/features/report/review-request-preparation';
import type { Followup } from '@/shared/api/generated/types';

const confirmedFollowup: Followup = {
  action_key: 'practice-guide',
  description: '사용 안내 문서를 작성하고 검토를 받습니다.',
  assignee_id: '8cf6d1c4-47c3-551c-9647-172783c5d50c',
  deadline_at: null,
  conditions: {
    description: '작성 결과를 제출합니다.',
    required_information: [],
    allow_links: true,
    rule_key: 'manual',
    rule_parameters: {},
  },
  judge_id: '17ba308b-0379-523d-9f29-64c2e29e4884',
  assignee_candidates: ['작성자 후보'],
  deadline_candidate: '2026-12-20T00:00:00Z',
  condition_candidate: 'AI가 제안한 증빙 조건',
  source_refs: [],
};

const readyForReview = {
  hasBody: true,
  outputPolicyAllows: true,
  reviewerReady: true,
  outputsReady: true,
  requestPending: false,
  stateChecking: false,
  workflowQueryFailed: false,
  activeRunReady: true,
};

describe('독립 검토 요청의 후속 업무 조건', () => {
  it.each([
    ['확정된 L1', 'L1', 'confirmed', true],
    ['확정된 L2', 'L2', 'confirmed', true],
    ['미확정 L2', 'L2', 'unconfirmed', false],
    ['L3', 'L3', 'confirmed', false],
  ] as const)('%s 서버 분류에 따라 검토용 출력을 결정한다', (_label, level, state, allowed) => {
    expect(
      canPrepareReviewOutput({
        effective_classification: level,
        confirmation_state: state,
      }),
    ).toBe(allowed);
  });

  it.each(['실제 사용자', 'Flow 실습 계정'])('%s에서도 미확정 후속 업무를 차단한다', (context) => {
    const result = reviewRequestPreparation({
      ...readyForReview,
      followups: [{ ...confirmedFollowup, assignee_id: null, conditions: null }],
    });

    expect(result.canRequestReview, context).toBe(false);
    expect(result.bodyReady).toBe(false);
    expect(result.unresolvedFollowupCount).toBe(1);
  });

  it('후속 업무 검증이 실패하면 작성 단계의 후속 업무 편집 탭을 연다', () => {
    const result = reviewRequestPreparation({
      ...readyForReview,
      followups: [{ ...confirmedFollowup, assignee_id: null, conditions: null }],
    });
    const navigation: string[] = [];

    if (!result.bodyReady) {
      openFollowupEditor(
        (stage) => navigation.push(`stage:${stage}`),
        (section) => navigation.push(`editor:${section}`),
      );
    }

    expect(navigation).toEqual(['stage:draft', 'editor:followups']);
  });

  it('정식 확정 전에 AI 후보 필드를 제거하고 ConfirmedFollowup으로 검증한다', () => {
    const prepared = prepareConfirmedFollowups([confirmedFollowup]);

    expect(prepared.errors).toEqual([]);
    expect(prepared.followups[0]).not.toHaveProperty('assignee_candidates');
    expect(prepared.followups[0]).not.toHaveProperty('deadline_candidate');
    expect(prepared.followups[0]).not.toHaveProperty('condition_candidate');
  });

  it('후속 업무를 확정하고 나머지 조건도 준비되면 검토 요청을 허용한다', () => {
    const prepared = prepareConfirmedFollowups([confirmedFollowup]);
    const result = reviewRequestPreparation({ ...readyForReview, followups: prepared.followups });

    expect(prepared.errors).toEqual([]);
    expect(result.bodyReady).toBe(true);
    expect(result.canRequestReview).toBe(true);
  });

  it('L3 출력 정책이 허용되지 않으면 PDF가 준비되어도 검토 요청을 차단한다', () => {
    const prepared = prepareConfirmedFollowups([confirmedFollowup]);
    const result = reviewRequestPreparation({
      ...readyForReview,
      outputPolicyAllows: false,
      followups: prepared.followups,
    });

    expect(result.bodyReady).toBe(true);
    expect(result.canRequestReview).toBe(false);
  });
});
