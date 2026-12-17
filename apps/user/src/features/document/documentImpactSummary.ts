import type { Document, DocumentVersion, Revision } from '@/shared/api/generated/types';

type ChangeImpact = NonNullable<Document['change_impacts']>[number];

export type DocumentImpactSummary = {
  report: string;
  usedVersions: string;
  latestVersion: string;
  affectedSections: string[];
  followups: string[];
};

export function comparableDocumentVersions(
  impact: ChangeImpact,
  versions: DocumentVersion[],
): DocumentVersion[] {
  const versionsById = new Map(versions.map((version) => [version.id, version]));
  return impact.used_version_ids.flatMap((id) => {
    const version = versionsById.get(id);
    return version && id !== impact.latest_version_id ? [version] : [];
  });
}

export function summarizeDocumentImpact(
  impact: ChangeImpact,
  versions: DocumentVersion[],
  revision?: Revision,
): DocumentImpactSummary {
  const sections =
    revision?.body && 'sections' in revision.body
      ? revision.body.sections
      : revision?.document?.blocks;
  const sectionTitles = sections
    ?.filter((section) => impact.section_ids.includes(section.id))
    .map((section) => section.title);
  const followupDescriptions = revision?.body?.followups
    .filter((followup) => impact.followup_keys.includes(followup.action_key))
    .map((followup) => followup.description);

  return {
    report: revision
      ? `보고서 v${revision.version_no} · ${revision.title}`
      : '보고서 버전 정보 불러오는 중',
    usedVersions:
      impact.used_version_ids.map((id) => versionLabel(id, versions)).join(', ') || '없음',
    latestVersion: versionLabel(impact.latest_version_id, versions),
    affectedSections: sectionTitles?.length
      ? sectionTitles
      : [`${impact.section_ids.length}개 항목`],
    followups: followupDescriptions?.length
      ? followupDescriptions
      : [`${impact.followup_keys.length}개 후속 업무`],
  };
}

function versionLabel(id: string, versions: DocumentVersion[]): string {
  const version = versions.find((item) => item.id === id);
  return version ? `v${version.version_no}` : '버전 확인 중';
}
