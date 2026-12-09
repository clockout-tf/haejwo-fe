import type { PersonalTemplate, Template } from '@/shared/api/generated/types';

export function publicTemplatesForDisplay(
  templates: Template[],
  personalTemplates: PersonalTemplate[] | undefined,
  complete: boolean,
): Template[] {
  if (!personalTemplates || !complete) return [];
  const ownedIds = new Set(personalTemplates.map((template) => template.id));
  return templates.filter((template) => !ownedIds.has(template.id));
}
