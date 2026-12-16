import type { BoundBlock, Revision, SourceRef } from '@/shared/api/generated/types';

type RevisionItem = { id: string; title: string; source_refs: SourceRef[] };

function projectedItems(blocks: BoundBlock[]): RevisionItem[] {
  return blocks.flatMap((block) => [
    { id: block.id, title: block.title || block.text.slice(0, 80) || block.id, source_refs: [] },
    ...projectedItems(block.children),
  ]);
}

export function revisionItems(revision: Revision): RevisionItem[] {
  if (revision.document) return projectedItems(revision.document.blocks);
  return revision.body && 'sections' in revision.body ? revision.body.sections : [];
}
