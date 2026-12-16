import type { DeliveryConfig, Revision, Source } from '@/shared/api/generated/types';

export function canSelectCompanyPcOutput(
  revision: Pick<Revision, 'actor_scope' | 'access_mode' | 'completion_policy'>,
  userId: string | undefined,
): boolean {
  const scope = revision.actor_scope;
  return (
    revision.access_mode === 'editor' &&
    revision.completion_policy === 'independent_review' &&
    scope?.owner.kind === 'company' &&
    scope.context.kind === 'company' &&
    scope.owner.company_id === scope.context.company_id &&
    !!userId &&
    scope.assignee_user_id === userId
  );
}

export function availableCompanyPcOutputs(sources: readonly Source[]): Source[] {
  return sources.filter(
    ({ kind, purpose, status, device_id }) =>
      kind === 'pc' && purpose === 'output' && status === 'active' && !!device_id,
  );
}

export function selectCompanyPcOutput(
  config: DeliveryConfig,
  sourceId: string,
  selected: boolean,
): DeliveryConfig {
  return {
    ...config,
    output_source_ids: selected
      ? [...new Set([...config.output_source_ids, sourceId])]
      : config.output_source_ids.filter((id) => id !== sourceId),
  };
}
