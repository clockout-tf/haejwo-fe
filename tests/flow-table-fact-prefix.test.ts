import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { BoundDocumentView } from '@/features/report/BoundDocumentView';
import type {
  BoundBlock,
  BoundDocument,
  EditableBodyV2,
  PrintLayout,
} from '@/shared/api/generated/types';

const actionCell = {
  row_id: 'record',
  column_id: 'action',
  text: '원천 수료 기록 검증',
  fact_prefix: {
    text: '최고 진도 100%, 수료 미확인 → ',
    evidence_ids: ['risk-rule-source'],
  },
  role: 'authored' as const,
  editable: true,
  style: {},
  evidence_ids: [],
  edit_target: {
    kind: 'row_cell' as const,
    field_id: 'action_suggestions',
    row_id: 'record',
    cell_field_id: 'action',
  },
};

const table: BoundBlock = {
  id: 'risk_criteria',
  kind: 'table',
  title: '판정 기준 / 실무 확인',
  text: '',
  editable: true,
  style: {},
  columns: [{ id: 'action', title: '판정 기준 / 실무 확인' }],
  row_ids: ['record'],
  cells: [actionCell],
  points: [],
  children: [],
  asset_key: null,
  evidence_ids: [],
  edit_target: null,
  level: null,
  chart_kind: null,
  x_label: '',
  y_label: '',
  series_labels: [],
  repeat_header: true,
  required_display: true,
  asset_width_pct: null,
  empty_policy: null,
  visibility_group: 'monthly_review',
};

const document: BoundDocument = {
  template_version_id: 'D05-04-prefix',
  revision_id: null,
  document_digest: 'test-digest',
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
  blocks: [table],
};

const editBody: EditableBodyV2 = {
  body_format: 'template_data_v2',
  authored: {
    action_suggestions: {
      order: ['record'],
      rows: { record: { action: '원천 수료 기록 검증' } },
    },
  },
  authored_evidence: {},
  followups: [],
  layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
};

test('표의 잠금 fact prefix는 읽기·편집·표 미리 보기에 이어서 표시한다', () => {
  const read = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const edit = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document,
      edit: { body: editBody, onChange: () => {} },
    }),
  );
  const prefixPosition = read.indexOf('최고 진도 100%, 수료 미확인 → ');
  const bodyPosition = read.indexOf('원천 수료 기록 검증');

  expect(prefixPosition).toBeGreaterThanOrEqual(0);
  expect(bodyPosition).toBeGreaterThan(prefixPosition);
  expect(edit).toContain(
    'aria-label="판정 기준 / 실무 확인 잠금 기준 최고 진도 100%, 수료 미확인 → "',
  );
  expect(edit).toContain('>원천 수료 기록 검증</textarea>');
  expect(edit).not.toContain('>최고 진도 100%, 수료 미확인 → 원천 수료 기록 검증</textarea>');
});

test('표 행 구분선은 지정한 행에만 일반·그룹 셀로 표시한다', () => {
  const columns = [
    { id: 'label', title: '항목' },
    { id: 'actual', title: '현재' },
    { id: 'previous', title: '이전' },
  ];
  const rows = ['before', 'boundary', 'after'];
  const tableBlock: BoundBlock = {
    ...table,
    id: 'monthly_values',
    title: '월별 값',
    columns,
    row_ids: rows,
    row_separators: [{ row_id: 'boundary', color: '#007F83', width_pt: 1.2 }],
    cells: rows.flatMap((row) =>
      columns.map((column) => ({
        row_id: row,
        column_id: column.id,
        text: `${row}-${column.id}`,
        role: 'fact' as const,
        editable: false,
        style: {},
        evidence_ids: [],
        edit_target: null,
      })),
    ),
  };

  function renderRows(printLayout?: PrintLayout, separators = true) {
    const block = separators ? tableBlock : { ...tableBlock, row_separators: undefined };
    const html = renderToStaticMarkup(
      createElement(BoundDocumentView, {
        document: { ...document, blocks: [block], print_layout: printLayout },
      }),
    );
    const body = html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
    return body.match(/<tr\b[\s\S]*?<\/tr>/g) ?? [];
  }

  const ordinaryRows = renderRows();
  expect(ordinaryRows).toHaveLength(3);
  expect(ordinaryRows[0]).not.toContain('border-block-start');
  expect(ordinaryRows[1]).toContain('border-block-start:1.2pt solid #007F83');
  expect(ordinaryRows[2]).not.toContain('border-block-start');

  const groupedLayout: PrintLayout = {
    version: 1,
    tables: {
      monthly_values: {
        column_groups: [
          { id: 'period_values', title: '기간 값', column_ids: ['actual', 'previous'] },
        ],
      },
    },
  };
  const groupedRows = renderRows(groupedLayout);
  expect(groupedRows).toHaveLength(3);
  expect(groupedRows[0]).not.toContain('border-block-start');
  expect(groupedRows[1].match(/border-block-start:1\.2pt solid #007F83/g)).toHaveLength(2);
  expect(groupedRows[2]).not.toContain('border-block-start');

  const legacyRows = renderRows(undefined, false);
  expect(legacyRows).toHaveLength(3);
  expect(legacyRows.every((row) => !row.includes('border-block-start'))).toBe(true);
});

test('고정 제목의 하단 구분선은 선언한 색과 폭으로 표시한다', () => {
  const heading: BoundBlock = {
    ...table,
    id: 'company_theme_heading',
    kind: 'fixed',
    title: '',
    text: '기업 및 테마 분석',
    editable: false,
    columns: [],
    row_ids: [],
    cells: [],
    level: 'heading',
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        blocks: [heading],
        print_layout: {
          version: 1,
          block_styles: {
            company_theme_heading: {
              border_bottom_color: '#007E78',
              border_bottom_width_pt: 0.85,
            },
          },
        },
      },
    }),
  );

  expect(html).toContain('border-bottom-color:#007E78');
  expect(html).toContain('border-bottom-width:0.85pt');
  expect(html).toContain('border-bottom-style:solid');
});
