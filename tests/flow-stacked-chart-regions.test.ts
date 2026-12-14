import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { BoundDocumentView } from '@/features/report/BoundDocumentView';
import type { BoundBlock, BoundDocument, PrintLayout } from '@/shared/api/generated/types';

function chart(id: string): BoundBlock {
  return {
    id,
    kind: 'chart',
    title: id,
    text: '',
    editable: false,
    style: {},
    columns: [],
    row_ids: [],
    cells: [],
    points: [],
    children: [],
    asset_key: null,
    evidence_ids: [],
    edit_target: null,
    level: null,
    chart_kind: 'line',
    x_label: '',
    y_label: '',
    series_labels: [],
    repeat_header: false,
    required_display: true,
    asset_width_pct: null,
    empty_policy: 'empty_message',
    visibility_group: 'monthly_review',
  };
}

const page: BoundDocument['page'] = {
  size: 'A4',
  orientation: 'portrait',
  margin_pt: 36,
  header: '',
  footer: '',
  page_numbers: false,
};

function render(layout: PrintLayout) {
  const blocks = [chart('left-chart'), chart('right-top'), chart('right-bottom')];
  const document: BoundDocument = {
    template_version_id: 'D11-01-stack-test',
    revision_id: null,
    document_digest: 'stack-test',
    audience_key: 'full',
    page,
    groups: [],
    blocks,
    print_layout: layout,
  };
  return renderToStaticMarkup(createElement(BoundDocumentView, { document }));
}

test('stacked print regions render separate child chart frames and preserve flat rows', () => {
  const stackedHtml = render({
    version: 1,
    show_section_rule: false,
    rows: [
      {
        regions: [
          { width_pct: 58, block_ids: ['left-chart'] },
          {
            width_pct: 42,
            block_ids: ['right-top', 'right-bottom'],
            stack_gap_pt: 9,
            stack_regions: [
              {
                block_ids: ['right-top'],
                label: '상단 카드',
                background: '#F4F7F9',
                border_color: '#DCE5ED',
                border_width_pt: 0.6,
                corner_radius_pt: 4,
                padding_pt: 6,
              },
              {
                block_ids: ['right-bottom'],
                label: '하단 카드',
                background: '#FFFFFF',
                border_color: '#C9D8D5',
                border_width_pt: 0.5,
                padding_pt: 8,
              },
            ],
          },
        ],
      },
    ],
  });

  expect(stackedHtml).toContain('class="flow-print-region-stack" style="gap:9pt"');
  expect(stackedHtml.match(/flow-print-stack-child/g)).toHaveLength(2);
  expect(stackedHtml).toContain('aria-label="상단 카드"');
  expect(stackedHtml).toContain('background-color:#F4F7F9');
  expect(stackedHtml).toContain('border-radius:4pt');
  expect(stackedHtml).toContain('background-color:#FFFFFF');
  for (const blockId of ['left-chart', 'right-top', 'right-bottom']) {
    expect(stackedHtml.match(new RegExp(`data-block-id="${blockId}"`, 'g'))).toHaveLength(1);
  }

  const flatHtml = render({
    version: 1,
    show_section_rule: false,
    rows: [
      {
        regions: [
          { width_pct: 58, block_ids: ['left-chart'] },
          { width_pct: 42, block_ids: ['right-top', 'right-bottom'] },
        ],
      },
    ],
  });

  expect(flatHtml).not.toContain('flow-print-region-stack');
  expect(flatHtml.match(/class="flow-print-region"/g)).toHaveLength(2);
});

test('repeat layout rows place source blocks and leave undeclared children in source order', () => {
  const itemBlocks = [
    { ...chart('display-citation'), source_block_id: 'citation' },
    { ...chart('display-plot'), source_block_id: 'plot' },
    { ...chart('display-heading'), source_block_id: 'heading' },
    { ...chart('display-extra'), source_block_id: 'extra' },
  ];
  const repeatBlock: BoundBlock = {
    ...chart('candidate-reports'),
    kind: 'repeat',
    chart_kind: null,
    repeat_items: [{ id: 'candidate-1', blocks: itemBlocks }],
  };
  const document: BoundDocument = {
    template_version_id: 'repeat-row-test',
    revision_id: null,
    document_digest: 'repeat-row-test',
    audience_key: 'full',
    page,
    groups: [],
    blocks: [repeatBlock],
    print_layout: {
      version: 1,
      repeat_styles: {
        'candidate-reports': {
          rows: [
            {
              space_before_pt: 4,
              gap_pt: 8,
              regions: [
                { width_pct: 40, block_ids: ['heading'], background: '#F4F7F9', padding_pt: 4 },
                { width_pct: 60, block_ids: ['plot'] },
              ],
            },
            { regions: [{ width_pct: 100, block_ids: ['citation'] }] },
          ],
        },
      },
    },
  };

  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));

  for (const id of ['display-heading', 'display-plot', 'display-citation', 'display-extra']) {
    expect(html.match(new RegExp(`data-block-id="${id}"`, 'g'))).toHaveLength(1);
  }
  expect(html.indexOf('data-block-id="display-heading"')).toBeLessThan(
    html.indexOf('data-block-id="display-plot"'),
  );
  expect(html.indexOf('data-block-id="display-plot"')).toBeLessThan(
    html.indexOf('data-block-id="display-citation"'),
  );
  expect(html.indexOf('data-block-id="display-citation"')).toBeLessThan(
    html.indexOf('data-block-id="display-extra"'),
  );
  expect(html).toContain('minmax(0, 40fr) minmax(0, 60fr)');
  expect(html).toContain('gap:8pt');
  expect(html).toContain('margin-block-start:4pt');
  expect(html).toContain('background-color:#F4F7F9');
});
