import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { safetyWarningLabel } from '../src/features/review/findingPresentation';
import { ReviewDetail } from '../src/features/review/ReviewFeature';
import { ReviewFindings } from '../src/features/review/ReviewFindings';
import type { Finding, ReviewDetail as ReviewData } from '../src/shared/api/generated/types';

describe('검토 Finding 표시', () => {
  it('test_외부_링크_경고와_원문_참조를_기본_영역에_렌더한다', () => {
    expect(safetyWarningLabel('link_warning')).toBe('외부 링크 확인 필요');

    const warning = finding('link_warning', '외부 링크를 검토합니다.', '외부 링크 · 3쪽');
    const markup = renderFindings([warning]);

    expect(markup).toContain('외부 링크 확인 필요');
    expect(markup).toContain('외부 링크를 검토합니다.');
    expect(markup).toContain('외부 링크 · 3쪽');
    expect(markup).toContain('document-version-link-warning');
    expect(markup).toContain('허용 원본 열기');
    expect(markup.indexOf('외부 링크를 검토합니다.')).toBeLessThan(
      markup.indexOf('<details class="review-check"><summary>AI 검수 후보'),
    );
    expect(markup).toContain('AI 검수 후보 <small>0개</small>');
  });

  it('test_원문_AI_지시_경고와_원문_참조를_기본_영역에_렌더한다', () => {
    expect(safetyWarningLabel('instruction_warning')).toBe('원문 AI 지시 인용');

    const warning = finding(
      'instruction_warning',
      '원문에 AI 지시 문구가 포함되어 있습니다.',
      '회의록 · 5쪽',
    );
    const markup = renderFindings([warning]);

    expect(markup).toContain('원문 AI 지시 인용');
    expect(markup).toContain('원문에 AI 지시 문구가 포함되어 있습니다.');
    expect(markup).toContain('회의록 · 5쪽');
    expect(markup).toContain('document-version-instruction-warning');
    expect(markup).toContain('허용 원본 열기');
    expect(markup.indexOf('원문에 AI 지시 문구가 포함되어 있습니다.')).toBeLessThan(
      markup.indexOf('<details class="review-check"><summary>AI 검수 후보'),
    );
    expect(markup).toContain('AI 검수 후보 <small>0개</small>');
  });

  it('test_보호_정보_경고는_원문_메시지와_위치를_노출하지_않는다', () => {
    expect(safetyWarningLabel('sensitive_warning')).toBe('보호 정보 확인 필요');

    const warning = finding(
      'sensitive_warning',
      'SYNTHETIC_PROTECTED_VALUE_SHOULD_NOT_RENDER',
      'SYNTHETIC_SOURCE_LOCATION_SHOULD_NOT_RENDER',
    );
    const markup = renderFindings([warning]);

    expect(markup).toContain('보호 정보 확인 필요');
    expect(markup).toContain('보호가 필요한 정보일 수 있어 세부 내용과 위치를 표시하지 않습니다.');
    expect(markup).not.toContain('SYNTHETIC_PROTECTED_VALUE_SHOULD_NOT_RENDER');
    expect(markup).not.toContain('SYNTHETIC_SOURCE_LOCATION_SHOULD_NOT_RENDER');
    expect(markup).not.toContain('document-version-sensitive-warning');
    expect(
      markup.indexOf('보호가 필요한 정보일 수 있어 세부 내용과 위치를 표시하지 않습니다.'),
    ).toBeLessThan(markup.indexOf('<details class="review-check"><summary>AI 검수 후보'));
    expect(markup).toContain('AI 검수 후보 <small>0개</small>');
  });

  it('test_일반_AI_검수_후보는_안전_경고로_표시하지_않는다', () => {
    expect(safetyWarningLabel('duplicate')).toBeUndefined();
    expect(safetyWarningLabel('missing')).toBeUndefined();
    expect(safetyWarningLabel('contradiction')).toBeUndefined();
    expect(safetyWarningLabel('uncertain')).toBeUndefined();
  });

  it('test_일반_AI_검수_결과는_접힌_후보_영역에_렌더한다', () => {
    const markup = renderFindings([finding('duplicate', '중복 후보입니다.', '보고서 2쪽')]);
    const findingsStart = markup.indexOf('<details class="review-check"><summary>AI 검수 후보');

    expect(findingsStart).toBeGreaterThanOrEqual(0);
    expect(markup.indexOf('중복 후보입니다.')).toBeGreaterThan(findingsStart);
    expect(markup.indexOf('중복 후보입니다.')).toBeLessThan(
      markup.indexOf('</details>', findingsStart),
    );
    expect(markup).not.toContain('안전 경고 ·');
  });
});

it('내부 검토는 서버가 승인 가능하다고 응답한 검토자에게 고정 PDF와 내부 승인만 제공한다', () => {
  const timestamp = '2026-12-11T00:00:00Z';
  const review: ReviewData = {
    review: {
      id: 'review',
      workflow_id: 'work',
      report_id: 'report',
      revision_id: 'revision',
      title: '회사 보고서',
      reviewer_id: 'reviewer',
      editing: false,
      requested_at: timestamp,
      status: 'pending',
      config_digest: 'fixed-config',
      output_ids: ['output'],
      decision_reason: null,
      rejected_section_ids: [],
      decided_by: null,
      decided_at: null,
    },
    revision: {
      id: 'revision',
      report_id: 'report',
      version_no: 1,
      display_label: null,
      title: '회사 보고서',
      body: { sections: [], followups: [] },
      parent_revision_id: null,
      expires_at: timestamp,
      delivery_config: {
        recipients: [],
        attachment_ref_ids: [],
        output_format: 'pdf',
        output_source_ids: [],
      },
    },
    findings: [],
    permitted_attachments: [],
    can_approve: true,
    can_reject: true,
    blocking_codes: [],
    sensitive_warning_acknowledgement: {
      status: 'not_required',
      can_acknowledge: false,
      revision_id: 'revision',
      warning_set_digest: null,
      warning_summary: [],
      rule_version: 'vul01-r3',
      acknowledged_by: null,
      acknowledged_at: null,
    },
    outputs: [
      {
        id: 'output',
        revision_id: 'revision',
        audience_key: 'full',
        config_digest: 'fixed-config',
        author_name: '회사 담당자',
        file: {
          id: 'approved-file',
          filename: '회사-고정.pdf',
          size_bytes: 256,
          sha256: 'hash',
          media_type: 'application/pdf',
          expires_at: timestamp,
        },
      },
    ],
  };
  const queryClient = new QueryClient();
  const render = (canApprove: boolean) => {
    queryClient.setQueryData(['getReview', { review_id: 'review' }, {}], {
      ...review,
      can_approve: canApprove,
    });
    return renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(ReviewDetail, { id: 'review', onDone: () => undefined }),
      ),
    );
  };
  expect(render(true)).toContain('회사-고정.pdf');
  expect(render(true)).toContain('class="dark-button">내부 승인');
  expect(render(false)).toMatch(/<button[^>]*disabled=""[^>]*>내부 승인<\/button>/);
});

function renderFindings(findings: Finding[]): string {
  const queryClient = new QueryClient();
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(ReviewFindings, { findings }),
    ),
  );
}

function finding(kind: Finding['kind'], message: string, locator: string): Finding {
  const versionId = `document-version-${kind.replace('_', '-')}`;
  return {
    section_id: 'report-section-1',
    kind,
    message,
    source_refs: [{ kind: 'document', version_id: versionId, locator }],
  };
}
