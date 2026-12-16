import type { Registration } from '@/shared/api/generated/types';

type RegistrationGate = Pick<
  Registration,
  'status' | 'questions' | 'answers' | 'candidate_digest' | 'validated_digest' | 'issues'
>;

export function registrationActions(registration: RegistrationGate, dirty: boolean) {
  const answered = registration.questions.every(
    (question) => !question.required || Boolean(registration.answers[question.id]?.trim()),
  );
  const blocked = registration.issues.some((issue) => issue.blocking);
  const boundDigest = registration.candidate_digest;
  return {
    validate:
      registration.status === 'needs_confirmation' &&
      answered &&
      !dirty &&
      !blocked &&
      Boolean(boundDigest),
    activate:
      registration.status === 'ready' &&
      answered &&
      !dirty &&
      !blocked &&
      Boolean(boundDigest && registration.validated_digest),
  };
}

export function registrationMode(
  definitionFormat: 'docx_v1' | 'flow_v2' | undefined,
): 'legacy' | 'flow' {
  return definitionFormat === 'flow_v2' ? 'flow' : 'legacy';
}
