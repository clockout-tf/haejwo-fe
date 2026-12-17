import type { ClassificationSummary, Followup } from '@/shared/api/generated/types';
import { validate } from '@/shared/api/schema';
import { canPrepareInternalOutput } from './classification-output-policy';

export type ReportPanelStage = 'draft' | 'review-request' | 'review' | 'delivery';
export type ReportEditorSection = 'body' | 'followups' | 'delivery';

type ReviewPreparationInput = {
  hasBody: boolean;
  followups: readonly Followup[];
  outputPolicyAllows: boolean;
  reviewerReady: boolean;
  outputsReady: boolean;
  requestPending: boolean;
  stateChecking: boolean;
  workflowQueryFailed: boolean;
  activeRunReady: boolean;
};

export function canPrepareReviewOutput(
  classification: Pick<ClassificationSummary, 'effective_classification' | 'confirmation_state'>,
) {
  return canPrepareInternalOutput(classification);
}

function followupValidation(followups: readonly Followup[]) {
  const errorsByFollowup = followups.map((followup, index) =>
    validate(
      { $ref: '#/components/schemas/ConfirmedFollowup' },
      followup,
      `후속 업무 ${index + 1}`,
    ),
  );

  return {
    errors: errorsByFollowup.flat(),
    unresolvedCount: errorsByFollowup.filter((errors) => errors.length > 0).length,
  };
}

export function prepareConfirmedFollowups(followups: readonly Followup[]) {
  const confirmedFollowups = followups.map(
    ({ assignee_candidates, deadline_candidate, condition_candidate, ...confirmed }) => confirmed,
  );
  const validation = followupValidation(confirmedFollowups);

  return { followups: confirmedFollowups, ...validation };
}

export function reviewRequestPreparation(input: ReviewPreparationInput) {
  const validation = followupValidation(input.followups);
  const bodyReady = input.hasBody && validation.unresolvedCount === 0;

  return {
    bodyReady,
    unresolvedFollowupCount: validation.unresolvedCount,
    canRequestReview:
      bodyReady &&
      input.outputPolicyAllows &&
      input.reviewerReady &&
      input.outputsReady &&
      !input.requestPending &&
      !input.stateChecking &&
      !input.workflowQueryFailed &&
      input.activeRunReady,
  };
}

export function openFollowupEditor(
  onStageChange: ((stage: ReportPanelStage) => void) | undefined,
  openReportEditor: (section: ReportEditorSection) => void,
) {
  onStageChange?.('draft');
  openReportEditor('followups');
}
