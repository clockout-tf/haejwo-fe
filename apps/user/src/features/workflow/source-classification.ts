import type { SourceClassificationDefault, WorkContext } from '@/shared/api/generated/types';
import { levelNames, unsetClassificationLabel } from '@/shared/ui/classification-policy';

export function sourceClassificationLabel(
  defaults: SourceClassificationDefault[],
  context: WorkContext,
  userId: string | undefined,
): string {
  const scope =
    context.kind === 'personal'
      ? { type: 'personal', id: userId }
      : context.kind === 'company'
        ? { type: 'company', id: context.company_id }
        : { type: 'organization', id: context.org_id };
  const setting = defaults.find(
    (item) => item.scope_type === scope.type && item.scope_id === scope.id,
  );
  if (!setting) return '확인 불가';
  return setting.classification_default
    ? levelNames[setting.classification_default]
    : unsetClassificationLabel;
}
