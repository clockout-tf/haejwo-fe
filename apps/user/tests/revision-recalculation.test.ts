import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { RevisionView } from '@/features/report/ReportFeature';
import type { Revision } from '@/shared/api/generated/types';

const revision: Revision = {
  id: 'revision',
  report_id: 'report',
  version_no: 1,
  display_label: null,
  title: '보존 중인 합성 보고서',
  body: null,
  delivery_config: {
    recipients: [],
    attachment_ref_ids: [],
    output_format: 'pdf',
    output_source_ids: [],
  },
  parent_revision_id: null,
  expires_at: '2027-01-01T00:00:00Z',
};
const blockedNotice =
  '생성에 사용한 원본이 만료되었거나 삭제되어 같은 자료로 재계산할 수 없습니다.';

test('기존 보고서 본문에 원본 소실로 인한 재계산 불가 사유를 표시한다', () => {
  const markup = renderToStaticMarkup(
    createElement(RevisionView, {
      revision: { ...revision, recalculation_blocked_reason: 'source_unavailable' },
    }),
  );
  expect(markup).toContain(blockedNotice);
  expect(markup).toContain(revision.title);
});

test('선택 필드가 없는 이전 응답은 기존 보고서 표시를 유지한다', () => {
  const markup = renderToStaticMarkup(createElement(RevisionView, { revision }));
  expect(markup).not.toContain(blockedNotice);
  expect(markup).toContain(revision.title);
});
