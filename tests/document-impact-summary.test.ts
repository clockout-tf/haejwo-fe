import { describe, expect, it } from 'vitest';
import {
  comparableDocumentVersions,
  summarizeDocumentImpact,
} from '../src/features/document/documentImpactSummary';
import type { Document, DocumentVersion, Revision } from '../src/shared/api/generated/types';

const documentVersion = (id: string, version_no: number): DocumentVersion => ({
  id,
  document_id: 'document-internal-id',
  version_no,
  file: null,
  parent_version_id: null,
  expires_at: '2027-01-01T00:00:00Z',
});

const impact: NonNullable<Document['change_impacts']>[number] = {
  report_id: 'report-internal-id',
  revision_id: 'revision-internal-id',
  section_ids: ['section-a', 'section-b'],
  followup_keys: ['task-a'],
  used_version_ids: ['version-used-id'],
  latest_version_id: 'version-latest-id',
};

describe('원본 변경 영향 요약', () => {
  it('내부 식별자 대신 버전 번호와 영향 건수를 표시한다', () => {
    const summary = summarizeDocumentImpact(
      impact,
      [documentVersion('version-used-id', 2), documentVersion('version-latest-id', 3)],
      revision(),
    );

    expect(summary).toEqual({
      report: '보고서 v4 · 월간 보고서',
      usedVersions: 'v2',
      latestVersion: 'v3',
      affectedSections: ['매출 요약', '주요 이슈'],
      followups: ['검토 의견 반영'],
    });
    expect(JSON.stringify(summary)).not.toContain('internal-id');
    expect(JSON.stringify(summary)).not.toContain('section-a');
    expect(JSON.stringify(summary)).not.toContain('task-a');
  });

  it('버전 목록에 없는 식별자는 사람이 이해할 수 있는 상태로 표시한다', () => {
    const summary = summarizeDocumentImpact(impact, []);

    expect(summary.usedVersions).toBe('버전 확인 중');
    expect(summary.latestVersion).toBe('버전 확인 중');
    expect(summary.affectedSections).toEqual(['2개 항목']);
    expect(summary.followups).toEqual(['1개 후속 업무']);
  });

  it('한 보고서가 여러 과거 원본을 사용했다면 모두 비교 대상으로 돌려준다', () => {
    const multipleVersionsImpact = {
      ...impact,
      used_version_ids: ['version-used-id', 'version-used-second-id', 'version-latest-id'],
    };
    const versions = [
      documentVersion('version-used-id', 2),
      documentVersion('version-used-second-id', 3),
      documentVersion('version-latest-id', 4),
    ];

    expect(comparableDocumentVersions(multipleVersionsImpact, versions)).toEqual(
      versions.slice(0, 2),
    );
  });
});

function revision(): Revision {
  return {
    id: 'revision-internal-id',
    report_id: 'report-internal-id',
    version_no: 4,
    display_label: null,
    title: '월간 보고서',
    body: {
      sections: [
        { id: 'section-a', title: '매출 요약', order: 1, text: '', source_refs: [] },
        { id: 'section-b', title: '주요 이슈', order: 2, text: '', source_refs: [] },
      ],
      followups: [
        {
          action_key: 'task-a',
          description: '검토 의견 반영',
          assignee_id: null,
          deadline_at: null,
          conditions: null,
          judge_id: null,
        },
      ],
    },
    delivery_config: {
      recipients: [],
      attachment_ref_ids: [],
      output_format: 'pdf',
      output_source_ids: [],
    },
    parent_revision_id: null,
    expires_at: '2027-01-01T00:00:00Z',
  };
}
