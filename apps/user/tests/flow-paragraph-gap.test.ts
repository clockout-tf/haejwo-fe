import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { BoundDocumentView } from '@/features/report/BoundDocumentView';
import type { BoundBlock, BoundDocument, EditableBodyV2 } from '@/shared/api/generated/types';

test('첫 문단 스타일과 개행 간격을 표시하고 편집은 단일 필드로 유지한다', () => {
  const field: BoundBlock = {
    id: 'body',
    kind: 'field',
    title: '',
    level: 'paragraph',
    text: '첫 문단\n둘째 문단',
    editable: true,
    content_role: 'authored',
    edit_target: { kind: 'field', field_id: 'body' },
    style: {
      font_size_pt: 10,
      line_height: 1.665,
      paragraph_gap_pt: 5,
      first_paragraph_style: {
        foreground: '#A34532',
        bold: true,
        font_size_pt: 9.3,
        line_height: 1.45,
      },
    },
    columns: [],
    row_ids: [],
    cells: [],
    points: [],
    children: [],
    asset_key: null,
    evidence_ids: [],
    chart_kind: null,
    x_label: '',
    y_label: '',
    series_labels: [],
    repeat_header: false,
    required_display: true,
    asset_width_pct: null,
    empty_policy: null,
    visibility_group: 'overview',
  };
  const document: BoundDocument = {
    template_version_id: 'test',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: false,
    },
    groups: [],
    blocks: [field],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: { body: field.text },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const read = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const edit = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(read).toContain(
    'class="flow-paragraph" style="font-size:9.3pt;line-height:1.45;color:#A34532;font-weight:bold">첫 문단</span>',
  );
  expect(read).toContain('class="flow-paragraph" style="margin-block-start:5pt">둘째 문단</span>');
  expect(edit.match(/<textarea/g)).toHaveLength(1);
  expect(edit).toContain('첫 문단\n둘째 문단');
  expect(edit).not.toContain('flow-paragraph');
  field.style = { font_size_pt: 10 };
  expect(renderToStaticMarkup(createElement(BoundDocumentView, { document }))).not.toContain(
    'flow-paragraph',
  );
  field.level = 'heading';
  field.style = { font_size_pt: 22, space_after_pt: 0 };
  document.print_layout = {
    version: 1,
    title_block_id: field.id,
    rows: [{ regions: [{ width_pct: 100, block_ids: [field.id] }] }],
  };
  expect(renderToStaticMarkup(createElement(BoundDocumentView, { document }))).toMatch(
    /<h1[^>]*margin-block-end:0/,
  );
});
