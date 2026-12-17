import type { SourceClassificationDefault, WorkContext } from '@/shared/api/generated/types';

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
  if (setting.classification_default === null) return '미설정 · 미확정 L2';
  const labels = { L1: '일반', L2: '내부용', L3: '기밀' } as const;
  return `${setting.classification_default} · ${labels[setting.classification_default]}`;
}
