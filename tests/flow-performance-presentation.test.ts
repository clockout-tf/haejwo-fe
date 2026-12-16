import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { BoundChart } from '@/features/report/BoundChart';
import {
  BoundDocumentView,
  getInlineTableEditorPosition,
  tablePaddingChange,
} from '@/features/report/BoundDocumentView';
import {
  addTableItem,
  commitTableEditorDraft,
  findTableDefinition,
  protectedTableColumns,
  protectedTableRows,
  removeTableItem,
  setAuthoredValue,
  setDocumentStyle,
  tablePatchFor,
} from '@/features/report/flow-document-edit';
import { formatReportNumericDisplay } from '@/features/report/numeric-display';
import { ReportPrintLayout } from '@/features/report/ReportPrintLayout';
import type {
  Block,
  BoundBlock,
  BoundDocument,
  DocumentSpec,
  EditableBodyV2,
} from '@/shared/api/generated/types';

const block: BoundBlock = {
  id: 'performance',
  kind: 'field',
  title: '',
  level: 'heading',
  text: '특이값 집중 12건의 검토 방향',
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

test('안쪽 여백 변경은 좌우 값이 있던 표에서만 두 축을 함께 바꾼다', () => {
  expect(tablePaddingChange({ padding_pt: 3.5, padding_x_pt: 5.3 }, 8)).toEqual({
    padding_pt: 8,
    padding_x_pt: 8,
  });
  expect(tablePaddingChange({ padding_pt: 3.5 }, 8)).toEqual({ padding_pt: 8 });
});

test('작성 필드는 명시 서식을 유지하며 단일 입력 대상으로 편집한다', () => {
  const field: BoundBlock = {
    ...block,
    id: 'b_operations',
    level: 'paragraph',
    text: '기존 콘텐츠를 먼저 검토한다.',
    content_role: 'authored',
    editable: true,
    edit_target: { kind: 'field', field_id: 'operations' },
    style: { font_size_pt: 8, foreground: '#546776' },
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
    authored: { operations: field.text },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(html).toContain('font-size:8pt;color:#546776');
  expect(html).toContain('<textarea');
  expect(html).toContain('기존 콘텐츠를 먼저 검토한다.');
});

test('보고서 제목·본문·표·SVG 라벨은 전역 제목 글꼴보다 Noto를 우선한다', () => {
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toMatch(
    /\.flow-report-paper\.flow-document,\s*\.flow-report-paper\.flow-document\s+\*/,
  );
  expect(css).toContain('font-family: "Noto Sans KR", "Noto Sans", sans-serif;');
});

test('편집 화면의 용지 외곽선은 원본 본문 폭을 줄이지 않는다', () => {
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  const paper = css.match(/\.flow-report-paper\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(paper).toContain('box-sizing: border-box');
  expect(paper).toContain('border: 0');
  expect(paper).toContain('outline: 1px solid');
});

test('인라인 작성 라벨과 편집 가능한 본문은 같은 흐름에 유지된다', () => {
  const field: BoundBlock & { label_placement: 'inline' } = {
    ...block,
    id: 'question',
    title: '원본 질문:',
    text: '질문을 확인합니다.',
    level: 'paragraph',
    content_role: 'authored',
    editable: true,
    edit_target: { kind: 'field', field_id: 'question' },
    label_placement: 'inline',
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
      page_numbers: true,
    },
    groups: [],
    blocks: [field],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: { question: '질문을 확인합니다.' },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const read = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const edit = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(read).toContain('data-label-placement="inline"');
  expect(read).toContain('class="flow-inline-label">원본 질문: </span><p');
  expect(edit).toContain('class="flow-inline-label">원본 질문: </span><textarea');
  expect(edit).not.toContain('<h3>원본 질문:');
});

test('연속 보고서 푸터는 왼쪽 출처와 상단 구분선을 사용한다', () => {
  const html = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 36,
        header: '',
        footer: '',
        page_numbers: true,
      },
      layout: {
        version: 1,
        footer_text: '출처',
        footer_align: 'right',
        footer_style: { border_style: 'solid', border_color: '#aabbcc', border_width_pt: 1 },
      },
      blocks: [],
      renderBlock: () => null,
    }),
  );
  expect(html).toContain('text-align:left');
  expect(html).toContain('border-block-start-color:#aabbcc');
  expect(html).not.toContain('border-block-end-color:#aabbcc');
  expect(html).not.toContain('01/02');
});

test('영역 레이블 스타일은 명시한 레이블에만 적용한다', () => {
  const page = {
    size: 'A4' as const,
    orientation: 'portrait' as const,
    margin_pt: 36,
    header: '',
    footer: '',
    page_numbers: false,
  };
  const region = { width_pct: 100, block_ids: [block.id], label: '자료 정보' };
  const render = (styled: boolean) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, {
        page,
        layout: {
          version: 1,
          rows: [
            {
              regions: [
                {
                  ...region,
                  ...(styled
                    ? { label_style: { font_size_pt: 9, foreground: '#123456', bold: true } }
                    : {}),
                },
              ],
            },
          ],
        },
        blocks: [block],
        renderBlock: () => '본문',
      }),
    );
  expect(render(true)).toContain(
    'class="flow-region-label" style="text-align:left;font-size:9pt;color:#123456;font-weight:bold"',
  );
  expect(render(false)).toContain('<p class="flow-region-label">자료 정보</p>');
});

test('브랜드 스타일이 명시된 헤더만 세 공백에서 분리한다', () => {
  const page = {
    size: 'A4' as const,
    orientation: 'portrait' as const,
    margin_pt: 36,
    header: '',
    footer: '',
    page_numbers: false,
  };
  const render = (layout: Parameters<typeof ReportPrintLayout>[0]['layout']) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, { page, layout, blocks: [], renderBlock: () => null }),
    );
  const base = {
    version: 1 as const,
    header_text: 'INVESTLENS   RESEARCH',
    theme: { accent: '#112233', muted: '#445566' },
  };
  const split = render({ ...base, header_brand_style: { foreground: '#abcdef' } });
  expect(split).toContain('font-size:11pt;color:#abcdef;font-weight:bold');
  expect(split).toContain('margin-inline-start:6pt;font-size:8pt;color:#445566;font-weight:normal');
  expect(render(base)).toContain('INVESTLENS   RESEARCH');
  expect(
    render({
      ...base,
      header_brand_style: {},
      header_style: { border_color: '#123456', space_after_pt: 19.1 },
    }),
  ).toContain('margin-inline-start:6pt');
  expect(render({ ...base, header_brand_style: {}, header_right_text: '기준일' })).not.toContain(
    'margin-inline-start:6pt',
  );
  expect(render({ ...base, header_brand_style: {}, header_text: '공백 없음' })).not.toContain(
    'margin-inline-start:6pt',
  );
});

test('헤더 우측은 독립 기본 서식과 명시 서식을 사용한다', () => {
  const page = {
    size: 'A4' as const,
    orientation: 'portrait' as const,
    margin_pt: 36,
    header: '',
    footer: '',
    page_numbers: false,
  };
  const render = (rightStyle?: { bold?: boolean; font_size_pt?: number }) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, {
        page,
        blocks: [],
        renderBlock: () => null,
        layout: {
          version: 1,
          header_text: '왼쪽',
          header_style: { bold: true },
          header_right_text: '오른쪽',
          header_right_style: rightStyle,
          theme: { muted: '#556677' },
        },
      }),
    );
  expect(render()).toContain('font-size:8pt;color:#556677;font-weight:normal');
  expect(render({ bold: true, font_size_pt: 9 })).toContain(
    'font-size:9pt;color:#556677;font-weight:bold',
  );
});

test('명시 헤더 간격은 kicker의 기본 위 여백과 중복되지 않는다', () => {
  const page = {
    size: 'A4' as const,
    orientation: 'portrait' as const,
    margin_pt: 36,
    header: '',
    footer: '',
    page_numbers: false,
  };
  const render = (space?: number) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, {
        page,
        blocks: [],
        renderBlock: () => null,
        layout: {
          version: 1,
          header_text: '헤더',
          kicker: '본문',
          ...(space === undefined ? {} : { header_style: { space_after_pt: space } }),
        },
      }),
    );
  expect(render(19.1)).toContain('margin-block-end:19.1pt');
  expect(render(19.1)).toContain('class="flow-paper-kicker" style="margin-block-start:0"');
  expect(render(0)).toContain('margin-block-end:0pt');
  expect(render()).toContain('<p class="flow-paper-kicker">');
});

test('명시 헤더 간격은 첫 행 또는 첫 구분선 앞 여백을 대체한다', () => {
  const page = {
    size: 'A4' as const,
    orientation: 'portrait' as const,
    margin_pt: 36,
    header: '',
    footer: '',
    page_numbers: false,
  };
  const render = (headerGap: boolean, rule: boolean) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, {
        page,
        blocks: [block],
        renderBlock: () => '본문',
        layout: {
          version: 1,
          header_text: '헤더',
          ...(headerGap ? { header_style: { space_after_pt: 12 } } : {}),
          rows: [
            {
              regions: [{ block_ids: [block.id], width_pct: 100 }],
              space_before_pt: 7,
              ...(rule ? { rule_before: { color: '#123456', width_pt: 1 } } : {}),
            },
          ],
        },
      }),
    );
  expect(render(true, false)).toContain('margin-block-start:0');
  expect(render(false, false)).toContain('margin-block-start:7pt');
  const ruled = render(true, true);
  expect(ruled).toContain('margin-block-start:0;border-block-start-color:#123456');
  expect(ruled).toContain('margin-block-start:7pt');
});

test('필드 레이블 스타일은 인라인과 블록 레이블에만 적용한다', () => {
  const field: BoundBlock & { label_placement: 'inline' | 'block' } = {
    ...block,
    id: 'question',
    title: '원본 질문:',
    text: '본문 내용',
    level: 'paragraph',
    label_placement: 'inline',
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
    print_layout: {
      version: 1,
      label_styles: { question: { font_size_pt: 8, foreground: '#123456' } },
    },
  };
  const inline = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(inline).toContain('class="flow-inline-label" style="font-size:8pt;color:#123456"');
  expect(inline).toContain('원본 질문: </span><p class="flow-text">본문 내용</p>');
  const blockLabel = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: { ...document, blocks: [{ ...field, label_placement: 'block' }] },
    }),
  );
  expect(blockLabel).toContain('<h3 style="font-size:8pt;color:#123456">원본 질문:</h3>');
  expect(blockLabel).toContain('<p class="flow-text">본문 내용</p>');
});

test('반복 항목의 연결 레이블은 같은 흐름에 두고 편집 필드는 독립 유지한다', () => {
  const first: BoundBlock = {
    ...block,
    id: 'goal',
    title: '목표:',
    text: '첫 값',
    level: 'paragraph',
    editable: true,
    content_role: 'authored',
    edit_target: { kind: 'field', field_id: 'goal' },
  };
  const second = {
    ...first,
    id: 'material',
    title: '소재:',
    text: '둘째 값',
    edit_target: { kind: 'field' as const, field_id: 'material' },
    inline_separator: ' / ',
  };
  const repeat: BoundBlock = {
    ...block,
    id: 'items',
    kind: 'repeat',
    level: null,
    text: '',
    repeat_items: [{ id: 'one', blocks: [first, second] }],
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
    blocks: [repeat],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: { goal: '첫 값', material: '둘째 값' },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(html).toContain('class="flow-repeat-inline"');
  expect(html).toContain('class="flow-repeat-separator"> / </span>');
  expect(html).toContain('aria-label="목표:"');
  expect(html).toContain('aria-label="소재:"');
  expect(html.match(/<textarea/g)).toHaveLength(2);
});

test('전치 표는 실제 행을 머리글로 사용하며 원래 셀 편집 대상을 보존한다', () => {
  const table: BoundBlock = {
    ...block,
    id: 'network',
    kind: 'table',
    title: '네트워크',
    level: null,
    text: '',
    columns: [
      { id: 'rating', title: '정격' },
      { id: 'value', title: '실측' },
      { id: 'rate', title: '달성률' },
    ],
    row_ids: ['first', 'second'],
    cells: ['first', 'second'].flatMap((row, index) =>
      ['rating', 'value', 'rate'].map((column) => ({
        row_id: row,
        column_id: column,
        text: `${column}-${index + 1}`,
        role: 'authored' as const,
        editable: true,
        edit_target: {
          kind: 'row_cell' as const,
          field_id: 'data',
          row_id: row,
          cell_field_id: column,
        },
        style: {
          vertical_align: 'middle' as const,
          ...(column === 'rating' ? { text_align: 'center' as const } : {}),
        },
        evidence_ids: [],
      })),
    ),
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
    blocks: [table],
    print_layout: { version: 1, tables: { network: { transpose_header_column: 'rating' } } },
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {
      data: {
        order: ['first', 'second'],
        rows: {
          first: { rating: '10', value: '7', rate: '70%' },
          second: { rating: '20', value: '18', rate: '90%' },
        },
      },
    },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(html).toMatch(/<thead[^>]*>.*정격.*>10<\/textarea>.*>20<\/textarea>.*<\/thead>/);
  expect(html).toMatch(
    /<th scope="col" style="[^"]*text-align:center[^"]*"><div[^>]*>.*?10<\/textarea>/,
  );
  expect(html).toMatch(/<tbody>.*실측/);
  expect(html).toContain('aria-label="1행 실측"');
  expect(html).toContain('aria-label="2행 실측"');
  const readWithoutHeaderOverride = renderToStaticMarkup(
    createElement(BoundDocumentView, { document }),
  );
  const transposedHeaderOverride = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        print_layout: {
          version: 1,
          tables: {
            network: { transpose_header_column: 'rating', header_alignments: { rating: 'right' } },
          },
        },
      },
    }),
  );
  expect(transposedHeaderOverride).toBe(readWithoutHeaderOverride);
  const labelDocument = {
    ...document,
    print_layout: {
      version: 1 as const,
      tables: {
        network: {
          transpose_header_column: 'rating',
          transpose_row_label_style: { bold: false },
        },
      },
    },
  };
  const unbolded = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: labelDocument }),
  );
  expect(unbolded).toContain(
    '<th scope="row" class="flow-transpose-row-label" style="font-weight:normal">실측</th>',
  );
  const userBold = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: labelDocument,
      edit: {
        body: {
          ...body,
          layout_patch: {
            ...body.layout_patch,
            styles: [
              {
                target: { kind: 'column', table_id: 'network', column_id: 'value' },
                style: { bold: true },
              },
            ],
          },
        },
        onChange: () => {},
      },
    }),
  );
  expect(userBold).toContain(
    '<th scope="row" class="flow-transpose-row-label" style="font-weight:bold">실측</th>',
  );
  expect(userBold).toContain(
    '<th scope="row" class="flow-transpose-row-label" style="font-weight:normal">달성률</th>',
  );
  const coloredLabel = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        print_layout: {
          version: 1,
          tables: {
            network: {
              transpose_header_column: 'rating',
              transpose_row_label_style: { foreground: '#123456', background: '#abcdef' },
            },
          },
        },
      },
    }),
  );
  expect(coloredLabel).toContain(
    'class="flow-transpose-row-label" style="color:#123456;background-color:#abcdef"',
  );
  expect(coloredLabel).not.toContain('class="flow-transpose-row-label" style="color:#ffffff');
  const backgroundCells = table.cells.map((cell) => {
    if (cell.column_id === 'value') {
      return { ...cell, style: { ...cell.style, background: '#F1F2F3' } };
    }
    if (cell.column_id === 'rate') {
      return {
        ...cell,
        style: {
          ...cell.style,
          background: cell.row_id === 'first' ? '#F1F2F3' : '#F4F5F6',
        },
      };
    }
    return cell;
  });
  const backgroundDocument = {
    ...document,
    blocks: [{ ...table, cells: backgroundCells }],
  };
  const legacyBackgroundHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...backgroundDocument,
        print_layout: {
          version: 1,
          tables: { network: { transpose_header_column: 'rating' } },
        },
      },
    }),
  );
  const inheritedBackgroundHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...backgroundDocument,
        print_layout: {
          version: 1,
          tables: {
            network: {
              transpose_header_column: 'rating',
              transpose_inherit_column_background: true,
            },
          },
        },
      },
    }),
  );
  const transposedLabel = (html: string, label: string) =>
    html.match(new RegExp(`<th[^>]*class="flow-transpose-row-label"[^>]*>${label}</th>`))?.[0] ??
    '';
  expect(transposedLabel(legacyBackgroundHtml, '실측')).not.toContain('background-color:');
  expect(transposedLabel(inheritedBackgroundHtml, '실측')).toMatch(/background-color:#f1f2f3/i);
  expect(transposedLabel(inheritedBackgroundHtml, '달성률')).not.toContain('background-color:');
  const one = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: { ...document, blocks: [{ ...table, row_ids: ['first'] }] },
    }),
  );
  expect(one).toMatch(/<thead[^>]*>.*rating-1.*<\/thead>/);
  expect(one).not.toContain('rating-2');
  expect(one).not.toContain('min-width:max(');
  const many = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        blocks: [{ ...table, row_ids: Array.from({ length: 18 }, (_, index) => `row-${index}`) }],
      },
    }),
  );
  expect(many).toContain('min-width:max(271.42857142857144%, 1368px)');
  expect(many).toContain('aria-label="네트워크 스크롤" tabindex="0"');
  const manyEditing = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        blocks: [{ ...table, row_ids: Array.from({ length: 18 }, (_, index) => `row-${index}`) }],
      },
      edit: { body, onChange: () => {} },
    }),
  );
  expect(manyEditing).toContain('min-width:max(271.42857142857144%, 1368px)');
  expect(manyEditing).toContain('aria-label="네트워크 스크롤" tabindex="0"');
  const empty = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: { ...document, blocks: [{ ...table, row_ids: [] }] },
    }),
  );
  expect(empty).toContain('표시할 항목이 없습니다.');
  const missing = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        print_layout: {
          version: 1,
          tables: { network: { transpose_header_column: 'missing' } },
        },
      },
    }),
  );
  expect(missing).toContain('표의 전치 기준 열을 표시할 수 없습니다.');
});

test('교차 행 시작은 odd만 명시하고 기본은 even이며 셀 명시 배경을 보존한다', () => {
  const table: BoundBlock = {
    ...block,
    id: 'stripes',
    kind: 'table',
    level: null,
    text: '',
    columns: [{ id: 'name', title: '이름' }],
    row_ids: ['first', 'second'],
    cells: ['first', 'second'].map((row) => ({
      row_id: row,
      column_id: 'name',
      text: row,
      editable: false,
      role: 'fact' as const,
      edit_target: null,
      evidence_ids: [],
      style: row === 'first' ? { background: '#ff0000' } : {},
    })),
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
    blocks: [table],
    print_layout: { version: 1, tables: { stripes: { alternate_background: '#eeeeee' } } },
  };
  const regular = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(regular).toContain('data-alternate-start="even"');
  const odd = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        print_layout: {
          version: 1,
          tables: { stripes: { alternate_background: '#eeeeee', alternate_start: 'odd' } },
        },
      },
    }),
  );
  expect(odd).toContain('data-alternate-start="odd"');
  expect(odd).toContain('background-color:#ff0000');
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toContain('[data-alternate-start="odd"] tbody tr:nth-child(odd)');
  expect(css).toContain(':not([data-alternate-start="odd"]) tbody tr:nth-child(even)');
});

test('배치 정보가 없는 편집 문서도 출처만 하단 푸터로 표시한다', () => {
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
      footer: '자료: 내부 원본',
      page_numbers: true,
    },
    groups: [],
    blocks: [block],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(html).toContain('<footer class="flow-paper-footer">자료: 내부 원본</footer>');
  expect(html).not.toContain('01/02');
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toMatch(/\.flow-report-paper \.flow-paper-footer\s*\{[^}]*border-block-start:/);
});

test('표 셀의 기본 정렬보다 명시한 행·열·셀 서식이 우선한다', () => {
  const table: BoundBlock = {
    ...block,
    id: 'metrics',
    kind: 'table',
    title: '지표',
    text: '',
    level: null,
    columns: [{ id: 'count', title: '건수' }],
    row_ids: ['first', 'second'],
    cells: ['first', 'second'].map((row_id) => ({
      row_id,
      column_id: 'count',
      text: '42',
      role: 'fact',
      editable: false,
      edit_target: null,
      style: { text_align: 'center', vertical_align: 'middle' },
      evidence_ids: [],
    })),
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
      page_numbers: true,
    },
    groups: [],
    blocks: [table],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: {
      block_order: [],
      hidden_block_ids: [],
      tables: [],
      styles: [
        {
          target: { kind: 'column', table_id: 'metrics', column_id: 'count' },
          style: { text_align: 'right' },
        },
        {
          target: { kind: 'cell', table_id: 'metrics', row_id: 'second', column_id: 'count' },
          style: { text_align: 'left' },
        },
      ],
    },
  };
  const read = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const headerAligned = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        print_layout: {
          version: 1,
          tables: { metrics: { header_alignments: { count: 'right' } } },
        },
      },
    }),
  );
  expect(headerAligned).toMatch(/<th[^>]*text-align:right[^>]*>건수<\/th>/);
  expect(headerAligned.match(/text-align:center;vertical-align:middle/g)).toHaveLength(2);
  const edit = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(read.match(/text-align:center;vertical-align:middle/g)).toHaveLength(2);
  expect(edit).toContain('text-align:right;vertical-align:middle');
  expect(edit).toContain('text-align:left;vertical-align:middle');
});

test('원본 제목 블록이 없으면 문서 브랜드 대신 보고서 제목을 사용한다', () => {
  const html = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 42,
        header: 'FINOPS / MONTHLY REVIEW',
        footer: '',
        page_numbers: true,
      },
      title: '비용 개요 보고서',
      layout: { version: 1, header_text: 'FINOPS / MONTHLY REVIEW', rows: [] },
      blocks: [],
      renderBlock: () => null,
    }),
  );
  expect(html).toContain(
    '<h2 class="flow-paper-title" style="text-align:left">비용 개요 보고서</h2>',
  );
  expect(html).not.toContain(
    '<h2 class="flow-paper-title" style="text-align:left">FINOPS / MONTHLY REVIEW</h2>',
  );
});

test('표 편집 진입은 외곽선 없는 펜 아이콘이며 키보드 포커스를 표시한다', () => {
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toMatch(
    /\.flow-table-edit-trigger\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s,
  );
  expect(css).toContain('.flow-table-edit-trigger:focus-visible');
  expect(css).not.toContain('.flow-table-editor-mode');
});

test('A 표 편집 패널은 좁은 화면과 문서 아래쪽에서도 뷰포트 안에 배치한다', () => {
  const mobile = getInlineTableEditorPosition(
    { top: 254, bottom: 286, right: 324, width: 32, height: 32 },
    { width: 358, height: 590 },
    { width: 390, height: 844 },
  );
  expect(mobile).toMatchObject({ position: 'fixed', left: 16, top: 16 });
  expect(Number(mobile.left) + 358).toBeLessThanOrEqual(390 - 16);
  expect(Number(mobile.top) + 590).toBeLessThanOrEqual(844 - 16);

  const nearBottom = getInlineTableEditorPosition(
    { top: 900, bottom: 932, right: 1151, width: 32, height: 32 },
    { width: 768, height: 640 },
    { width: 1440, height: 1080 },
  );
  expect(nearBottom).toMatchObject({ position: 'fixed', left: 383, top: 252 });
  expect(Number(nearBottom.top) + 640).toBeLessThanOrEqual(1080 - 16);
});

test('인라인 영역·꼬리말 블록·오른쪽 머리말을 원본 순서로 배치하고 페이지 수를 만들지 않는다', () => {
  const inlineFirst = { ...block, id: 'inline-first', text: '첫 항목' };
  const inlineSecond = { ...block, id: 'inline-second', text: '둘째 항목' };
  const bodyBlock = { ...block, id: 'body-block', text: '본문 항목' };
  const footerLeft = { ...block, id: 'footer-left', text: '작성 부서' };
  const footerRight = { ...block, id: 'footer-right', text: '검토 완료' };
  const html = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 42,
        header: '',
        footer: '',
        page_numbers: true,
      },
      layout: {
        version: 1,
        header_text: '원본 기관명',
        header_right_text: '내부용',
        header_right_style: { foreground: '#23313e', font_size_pt: 8 },
        footer_block_ids: [footerLeft.id, footerRight.id],
        page_number_format: 'page_total',
        rows: [
          {
            regions: [
              { width_pct: 100, block_ids: [inlineFirst.id, inlineSecond.id], flow: 'inline' },
            ],
          },
          {
            page_break_before: true,
            header_right_text: '두 번째 장',
            regions: [{ width_pct: 100, block_ids: [bodyBlock.id] }],
          },
        ],
      },
      blocks: [inlineFirst, inlineSecond, bodyBlock, footerLeft, footerRight],
      renderBlock: (value) => createElement('p', { 'data-block': value.id }, value.text),
    }),
  );
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );

  expect(html).toContain('class="flow-paper-header" data-has-right="true"');
  expect(html.indexOf('원본 기관명')).toBeLessThan(html.indexOf('내부용'));
  expect(html).toContain('class="flow-print-region" data-flow="inline"');
  expect(html.indexOf('첫 항목')).toBeLessThan(html.indexOf('둘째 항목'));
  expect(html.indexOf('두 번째 장')).toBeLessThan(html.indexOf('본문 항목'));
  expect(html.indexOf('본문 항목')).toBeLessThan(html.indexOf('작성 부서'));
  expect(html.indexOf('작성 부서')).toBeLessThan(html.indexOf('검토 완료'));
  expect(html.match(/data-block="footer-left"/g)).toHaveLength(1);
  expect(html.match(/data-block="footer-right"/g)).toHaveLength(1);
  expect(html).not.toContain('1/1');
  expect(css).toContain('.flow-print-region[data-flow="inline"] > .flow-block');
  expect(css).toContain(
    '.flow-document.flow-report-paper :where(.flow-paper-footer .flow-block) textarea',
  );
});

test('인라인 영역의 명시된 끝 간격은 컨테이너에만 적용한다', () => {
  const inlineBlock = { ...block, id: 'inline-date', text: '2025.12.15 | 12.08–12.14' };
  const render = (inlineSpaceAfter?: number) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, {
        page: {
          size: 'A4',
          orientation: 'portrait',
          margin_pt: 42,
          header: '',
          footer: '',
          page_numbers: false,
        },
        layout: {
          version: 1,
          rows: [
            {
              regions: [
                {
                  width_pct: 100,
                  block_ids: [inlineBlock.id],
                  flow: 'inline',
                  ...(inlineSpaceAfter === undefined
                    ? {}
                    : { inline_space_after_pt: inlineSpaceAfter }),
                },
              ],
            },
          ],
        },
        blocks: [inlineBlock],
        renderBlock: (value) => createElement('span', null, value.text),
      }),
    );
  const existingMarkup = render();
  const explicitGapMarkup = render(2);
  const regionContent = (html: string) =>
    html.match(/<section class="flow-print-region"[^>]*>([\s\S]*?)<\/section>/)?.[1];

  expect(existingMarkup).toContain('2025.12.15 | 12.08–12.14');
  expect(existingMarkup).not.toContain('margin-block-end:2pt');
  expect(explicitGapMarkup).toContain('data-flow="inline" style="margin-block-end:2pt"');
  expect(explicitGapMarkup).toMatch(/class="flow-print-row"[^>]*style="[^"]*margin-block-end:0/);
  expect(regionContent(explicitGapMarkup)).toBe(regionContent(existingMarkup));
});

test('테두리와 왼쪽 강조선은 너비·색이 있을 때만 그리고 모서리 반경을 반영한다', () => {
  const html = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 42,
        header: '',
        footer: '',
        page_numbers: false,
      },
      layout: {
        version: 1,
        rows: [
          {
            regions: [
              {
                width_pct: 50,
                block_ids: [block.id],
                background: '#F5F8F9',
                border_color: '#D5E0E5',
                border_width_pt: 0.65,
                border_style: 'solid',
                corner_radius_pt: 4,
                left_rule_color: '#177D85',
                left_rule_width_pt: 3.5,
                padding_x_pt: 13,
              },
              {
                width_pct: 50,
                block_ids: ['unframed-region'],
                background: '#F5F8F9',
                border_color: '#D5E0E5',
                left_rule_color: '#177D85',
                corner_radius_pt: 4,
              },
            ],
          },
          {
            regions: [
              {
                width_pct: 100,
                block_ids: ['bounded-region'],
                left_rule_color: '#177D85',
                left_rule_width_pt: 3,
                left_rule_height_pt: 12,
                left_rule_top_pt: 3.84,
                padding_pt: 2,
                padding_x_pt: 10,
              },
            ],
          },
        ],
      },
      blocks: [block, { ...block, id: 'unframed-region' }, { ...block, id: 'bounded-region' }],
      renderBlock: () => createElement('p', null, '요약'),
    }),
  );

  const [framed, unframed, bounded] = [
    ...html.matchAll(/class="flow-print-region"[^>]*style="([^"]*)"/g),
  ].map((match) => match[1]);
  expect(framed).toContain('background-color:#F5F8F9');
  expect(framed).toContain('border-color:#D5E0E5');
  expect(framed).toContain('border-width:0.65pt');
  expect(framed).toContain('border-radius:4pt');
  expect(framed).toContain('border-inline-start-color:#177D85');
  expect(framed).toContain('border-inline-start-width:3.5pt');
  expect(framed).toContain('padding-inline-start:max(0pt, calc(13pt - 3.5pt))');
  expect(unframed).toContain('border-radius:4pt');
  expect(unframed).not.toContain('border-color');
  expect(unframed).not.toContain('border-inline-start');
  expect(bounded).toContain('padding-inline:10pt');
  expect(bounded).not.toContain('border-inline-start');
  expect(bounded).not.toContain('padding-inline-start');
  expect(html).toContain(
    '<span aria-hidden="true" class="flow-region-left-rule-clip" style="inline-size:3pt"><span class="flow-region-left-rule" style="inset-inline-start:0;inset-block-start:3.84pt;inline-size:100%;block-size:12pt;background-color:#177D85"></span></span>',
  );
  expect(html).toContain('data-bounded-left-rule="true"');
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toContain('.flow-print-region[data-bounded-left-rule="true"]');
  expect(css).toContain('.flow-region-left-rule-clip');
  expect(css).toContain('overflow: clip');
});

test('명시된 행 앞 간격은 앞 행의 기본 간격을 대체한다', () => {
  const nodes = ['first', 'second', 'third'].map((id) => ({ ...block, id, text: id }));
  const html = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 42,
        header: '',
        footer: '',
        page_numbers: false,
      },
      layout: {
        version: 1,
        rows: [
          { regions: [{ width_pct: 100, block_ids: ['first'] }] },
          { space_before_pt: 0, regions: [{ width_pct: 100, block_ids: ['second'] }] },
          { regions: [{ width_pct: 100, block_ids: ['third'] }] },
        ],
      },
      blocks: nodes,
      renderBlock: (value) => createElement('p', null, value.text),
    }),
  );
  const styles = [...html.matchAll(/class="flow-print-row"[^>]*style="([^"]*)"/g)].map(
    (match) => match[1],
  );
  expect(styles[0]).toContain('margin-block-end:0');
  expect(styles[1]).toContain('margin-block-start:0pt');
  expect(styles[1]).not.toContain('margin-block-end');
});

test('명시된 블록 뒤 간격은 행의 기본 간격을 중복하지 않는다', () => {
  const nodes = [
    { ...block, id: 'explicit', text: '명시', style: { space_after_pt: 5 } },
    { ...block, id: 'default', text: '기본', style: {} },
  ];
  const html = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 42,
        header: '',
        footer: '',
        page_numbers: false,
      },
      layout: {
        version: 1,
        rows: nodes.map(({ id }) => ({ regions: [{ width_pct: 100, block_ids: [id] }] })),
      },
      blocks: nodes,
      renderBlock: (value) => createElement('p', null, value.text),
    }),
  );
  const styles = [...html.matchAll(/class="flow-print-row"[^>]*style="([^"]*)"/g)].map(
    (match) => match[1],
  );
  expect(styles[0]).toContain('margin-block-end:0');
  expect(styles[1]).not.toContain('margin-block-end');
});

test('명시된 연결선은 보이는 영역 사이에만 배치한다', () => {
  const nodes = ['left', 'middle', 'right', 'below'].map((id) => ({ ...block, id, text: id }));
  const layout = {
    version: 1 as const,
    rows: [
      {
        gap_pt: 12,
        connector: { direction: 'horizontal' as const, color: '#177D85', width_pt: 1 },
        regions: nodes.slice(0, 3).map(({ id }) => ({ width_pct: 33, block_ids: [id] })),
      },
      {
        space_before_pt: 16,
        connector: { direction: 'from_above' as const, color: '#177D85', width_pt: 1 },
        regions: [{ width_pct: 33, block_ids: ['below'] }],
      },
    ],
  };
  const render = (visible: BoundBlock[]) =>
    renderToStaticMarkup(
      createElement(ReportPrintLayout, {
        page: {
          size: 'A4',
          orientation: 'portrait',
          margin_pt: 42,
          header: '',
          footer: '',
          page_numbers: false,
        },
        layout,
        blocks: visible,
        renderBlock: (value) => createElement('p', null, value.text),
      }),
    );
  const html = render(nodes);
  expect(html).toContain('data-connector="horizontal"');
  expect(html).toContain('data-connector="from_above"');
  expect(html).toContain('--flow-connector-color:#177D85');
  expect(html).toContain('--flow-connector-length:16pt');
  expect(html).toContain('--flow-region-tracks:minmax(0, 33%)');
  expect(html).toContain('data-center-single-region="true"');
  const missing = render(nodes.filter(({ id }) => id !== 'middle'));
  expect(missing).not.toContain('data-connector=');
  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toMatch(
    /@media screen and \(max-width: 720px\)[\s\S]*?\.flow-print-row\[data-connector\][\s\S]*?display:\s*none/,
  );
});

test('차트 제목 숨김은 시각 제목만 제거하고 접근성 이름은 보존한다', () => {
  const chart: BoundBlock = {
    ...block,
    id: 'progress',
    kind: 'chart',
    level: null,
    title: '진도 분포',
    text: '',
    chart_kind: 'composition',
    chart_svg: '<svg></svg>',
    points: [{ id: 'a', x: '구간', ys: ['3'], series: '구간', size: null }],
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
    blocks: [chart],
    print_layout: { version: 1, charts: { progress: { suppress_title: true } } },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(html).not.toContain('<h3>진도 분포</h3>');
  expect(html).toContain('aria-label="진도 분포"');
});

test('새 범례 상세 정책은 서버 SVG가 없으면 대체 차트를 표시하지 않는다', () => {
  const chart: BoundBlock = {
    ...block,
    kind: 'chart',
    chart_kind: 'composition',
    points: [{ id: 'a', x: '구간', ys: ['3'], series: '구간', size: null }],
  };
  for (const layout of [
    { render_mode: 'composition_bar', legend_detail: 'two_line' },
    { render_mode: 'composition_bar', legend_detail: 'overflow' },
    { render_mode: 'composition_bar', count_fixed_decimals: 2 },
  ] as const) {
    const missing = renderToStaticMarkup(createElement(BoundChart, { block: chart, layout }));
    expect(missing).toContain('이 그래프를 표시할 수 없습니다');
    const shared = renderToStaticMarkup(
      createElement(BoundChart, { block: { ...chart, chart_svg: '<svg></svg>' }, layout }),
    );
    expect(shared).toContain('data-chart-renderer="shared-svg"');
  }
  const positioned = renderToStaticMarkup(
    createElement(BoundChart, { block: chart, layout: { legend_position: 'bottom' } }),
  );
  expect(positioned).toContain('이 그래프를 표시할 수 없습니다');
});

test('공유 SVG는 안전한 이미지로 표시하고 표 형식 차트는 계속 표로 표시한다', () => {
  const chartBlock: BoundBlock = {
    ...block,
    kind: 'chart',
    title: '월별 비용',
    chart_kind: 'line',
    x_label: '월',
    y_label: '비용',
    series_labels: ['기준'],
    points: [{ id: 'jan', x: '1월', ys: ['12.25'], series: '기준', size: null }],
    chart_svg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="240.5" height="90.25" viewBox="0 0 240.5 90.25"><path d="M0 0L1 1"/></svg>',
  };
  const shared = renderToStaticMarkup(
    createElement(BoundChart, {
      block: chartBlock,
      layout: { inner_title: '원본 차트 제목', subtitle: '최근 2개월' },
    }),
  );
  const inlineBars = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...chartBlock, chart_kind: 'inline_bars', chart_svg: '' },
    }),
  );
  const profiledInlineBars = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...chartBlock, chart_kind: 'inline_bars' },
    }),
  );

  expect(shared).toContain('data-chart-renderer="shared-svg"');
  expect(shared).toContain('class="flow-chart-shared-svg"');
  expect(shared).toContain('data:image/svg+xml;charset=utf-8,%3Csvg');
  expect(shared).toContain('alt="월별 비용, 원본 차트 제목, 최근 2개월, 가로축 월, 세로축 비용"');
  expect(shared).not.toContain('<svg');
  expect(shared).not.toContain('<figcaption');
  expect(shared).toContain('그래프 수치 확인');
  expect(shared).toContain('1월 · 기준 · 12.3');
  expect(inlineBars).toContain('class="flow-inline-bars"');
  expect(inlineBars).not.toContain('flow-chart-shared-svg');
  expect(profiledInlineBars).toContain('data-chart-renderer="shared-svg"');
  expect(profiledInlineBars).toContain('class="flow-chart-shared-svg"');
  expect(profiledInlineBars).not.toContain('class="flow-inline-bars"');
});

test('반복 자식 표는 바인딩된 fact 행을 잠그고 기존 facts 표 구조 보호도 유지한다', () => {
  const columns = [{ id: 'detail', title: '내용' }];
  const childTable: BoundBlock = {
    ...block,
    id: 'investigation-details',
    kind: 'table',
    title: '조사 결과',
    columns,
    row_ids: ['fact-row', 'authored-row', 'added-row'],
    cells: [
      {
        row_id: 'fact-row',
        column_id: 'detail',
        text: '서버 계산값',
        role: 'fact',
        editable: false,
        edit_target: null,
        style: {},
        evidence_ids: [],
      },
      {
        row_id: 'authored-row',
        column_id: 'detail',
        text: '작성 메모',
        role: 'authored',
        editable: true,
        edit_target: { kind: 'field', field_id: 'investigation_memo' },
        style: {},
        evidence_ids: [],
      },
      {
        row_id: 'added-row',
        column_id: 'detail',
        text: '계산 빈칸',
        role: 'fact',
        editable: false,
        edit_target: null,
        style: {},
        evidence_ids: [],
      },
    ],
  };
  const patch = {
    table_id: childTable.id,
    row_order: childTable.row_ids,
    column_order: ['detail'],
    added_row_ids: ['added-row'],
    added_columns: [],
    custom_cells: [],
  };

  expect([...protectedTableRows(childTable, patch)]).toEqual(['fact-row']);

  const factsDefinition: Block = {
    id: childTable.id,
    visibility_group: 'investigation',
    required_display: true,
    style: {},
    kind: 'table',
    title: '조사 결과',
    row_source: { origin: 'facts', field_id: 'investigation_rows' },
    columns: [],
    repeat_header: true,
    empty_policy: 'empty_message',
  };
  expect([...protectedTableRows({ ...childTable, cells: [] }, patch, factsDefinition)]).toEqual([
    'fact-row',
    'authored-row',
  ]);
});

test('계산표의 추가 행에 계산값 입력은 없고 새 메모 열은 편집할 수 있다', () => {
  const table: BoundBlock = {
    ...block,
    kind: 'table',
    required_display: false,
    title: '계산 결과',
    columns: [{ id: 'total', title: '합계' }],
    row_ids: ['source-row'],
    cells: [
      {
        row_id: 'source-row',
        column_id: 'total',
        text: '42',
        role: 'fact',
        editable: false,
        edit_target: null,
        style: {},
        evidence_ids: [],
      },
    ],
  };
  const document: BoundDocument = {
    template_version_id: 'template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 42,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [table],
    print_layout: {
      version: 1,
      rows: [{ regions: [{ width_pct: 100, block_ids: [table.id] }] }],
    },
  };
  const spec: DocumentSpec = {
    page: document.page,
    groups: [],
    default_style: {},
    blocks: [
      {
        id: table.id,
        kind: 'table',
        title: table.title,
        required_display: table.required_display,
        visibility_group: table.visibility_group,
        style: {},
        row_source: { origin: 'facts', field_id: 'totals' },
        columns: [
          {
            id: 'total',
            title: '합계',
            role: 'fact',
            style: {},
            binding: { kind: 'row', field_id: 'total' },
          },
        ],
        repeat_header: true,
        empty_policy: 'empty_message',
      },
    ],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const withMemoColumn = addTableItem(body, tablePatchFor(table, body), 'column', 1);
  const patch = tablePatchFor(table, withMemoColumn);
  const protectedColumns = protectedTableColumns(table, patch, findTableDefinition(spec, table));
  const added = addTableItem(withMemoColumn, patch, 'row', 1, protectedColumns);
  const addedTable = tablePatchFor(table, added);
  const addedRow = addedTable.added_row_ids[0];
  expect(addedTable.custom_cells.filter(({ row_id }) => row_id === addedRow)).toMatchObject([
    { column_id: addedTable.added_columns[0].id },
  ]);

  const memo = addedTable.custom_cells.find(({ row_id }) => row_id === addedRow);
  if (!memo) throw new Error('추가 행에 메모 셀이 필요합니다.');
  const edited = setAuthoredValue(
    added,
    { kind: 'custom_cell', field_id: memo.authored_field_id },
    '원인 확인 필요',
  );
  expect(edited.authored[memo.authored_field_id]).toBe('원인 확인 필요');

  const draft = addTableItem(withMemoColumn, patch, 'row', 1);
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body: draft, spec, onChange: () => {} } }),
  );
  expect(html).toContain('aria-label="계산값 42 · 잠금"');
  expect(html).not.toContain('aria-label="1행 합계"');
  expect(html).not.toContain('aria-label="2행 합계"');
  expect(html).toContain('aria-label="2행 추가 항목"');
  const paperStart = html.indexOf('<article class="flow-document flow-report-paper"');
  expect(paperStart).toBeGreaterThanOrEqual(0);
  const paper = html.slice(paperStart);
  expect(html).not.toContain('A · 표 옆 편집');
  expect(html).not.toContain('B · 서식 창');
  expect(html).not.toContain('flow-table-editor-mode');
  expect(paper).toContain('aria-label="계산 결과 표 편집"');
  expect(paper).toContain('<dialog');
  expect(paper).toContain('표 서식 설정');
  expect(paper).toContain('aria-label="서식 창 닫기"');
  expect(paper).not.toContain('선택 행 앞에 추가');
  expect(paper).toContain('data-has-added-columns="true"');
  expect(paper).toContain('aria-label="2행 추가 항목"');
  expect(paper).toContain('data-edit-role="authored"');
  expect(paper).toContain('data-edit-role="locked"');
  expect(paper).toContain('aria-label="합계 빈 잠금 항목"');
  expect(paper).toContain('flow-locked-button-empty');

  const rebound = {
    ...document,
    blocks: [
      {
        ...table,
        row_ids: [...table.row_ids, addedRow],
        cells: [
          ...table.cells,
          {
            ...table.cells[0],
            row_id: addedRow,
            text: '',
            role: 'authored' as const,
          },
        ],
      },
    ],
  };
  const savedMarkup = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: rebound,
      edit: { body: edited, spec, onChange: () => {} },
    }),
  );
  const bodyMarkup = savedMarkup.slice(savedMarkup.indexOf('<tbody>'));
  expect(bodyMarkup.match(/data-edit-role="locked"/g)).toHaveLength(2);
  expect(bodyMarkup).not.toContain('flow-lock-label');
});

test('표 서식 창은 취소 초안을 버리고 적용에서 한 번만 발행한다', () => {
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const draft = structuredClone(body);
  const changedDraft = setDocumentStyle(
    draft,
    { kind: 'table', table_id: 'sample-table' },
    { background: '#eaf1ff' },
  );
  const onChange = vi.fn();

  commitTableEditorDraft(null, onChange);
  expect(onChange).not.toHaveBeenCalled();
  expect(body.layout_patch.styles).toHaveLength(0);

  commitTableEditorDraft(changedDraft, onChange);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(changedDraft);
  expect(body.layout_patch.styles).toHaveLength(0);
});

test('반복 블록은 repeat_items 순서와 표 그룹을 유지하고 repeat ID는 표시하지 않는다', () => {
  const field = (id: string, title: string, text: string, level: 'heading' | 'paragraph') => ({
    ...block,
    id,
    kind: 'field' as const,
    title,
    text,
    level,
    children: [],
  });
  const storyTable = (id: string, timecode: string, screen: string, narration: string) => ({
    ...block,
    id,
    kind: 'table' as const,
    title: '콘티',
    columns: [
      { id: `${id}-timecode`, title: '타임코드' },
      { id: `${id}-screen`, title: '화면/편집' },
      { id: `${id}-narration`, title: '내레이션' },
    ],
    row_ids: [`${id}-row`],
    cells: [
      [timecode, screen, narration].map((text, index) => ({
        row_id: `${id}-row`,
        column_id: `${id}-${['timecode', 'screen', 'narration'][index]}`,
        text,
        role: 'authored' as const,
        editable: false,
        edit_target: null,
        style: {},
        evidence_ids: [],
      })),
    ][0],
  });
  const repeat: BoundBlock = {
    ...block,
    id: 'storyboards',
    kind: 'repeat',
    title: '제작 콘티',
    text: '',
    level: null,
    children: [field('legacy-child', '이전 구조', '이전 children 내용', 'paragraph')],
    repeat_items: [
      {
        id: 'private-repeat-row-1',
        blocks: [
          field('phase-one', '제작 구분', '1차 계획', 'paragraph'),
          field('heading-one', '', '분수 개념', 'heading'),
          storyTable('story-steps-one', '00:00', '피자 도식', '분수는 전체를 나눈 수입니다.'),
        ],
      },
      {
        id: 'private-repeat-row-2',
        blocks: [
          field('phase-two', '제작 구분', '후속 계획', 'paragraph'),
          field('heading-two', '', '문장제 응용', 'heading'),
          storyTable('story-steps-two', '01:00', '수직선', '분수를 수직선에 표시합니다.'),
        ],
      },
    ],
  };
  const document: BoundDocument = {
    template_version_id: 'D01-02',
    revision_id: null,
    document_digest: 'repeat-digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 40,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [repeat],
    print_layout: {
      version: 1,
      rows: [{ regions: [{ width_pct: 100, block_ids: ['storyboards'] }] }],
    },
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );

  expect(html.indexOf('1차 계획')).toBeLessThan(html.indexOf('분수 개념'));
  expect(html.indexOf('분수 개념')).toBeLessThan(html.indexOf('00:00'));
  expect(html.indexOf('후속 계획')).toBeLessThan(html.indexOf('문장제 응용'));
  expect(html.indexOf('문장제 응용')).toBeLessThan(html.indexOf('01:00'));
  expect(html.match(/class="flow-repeat-item"/g)).toHaveLength(2);
  expect(html.match(/aria-label="콘티 표 편집"/g)).toHaveLength(2);
  expect(html).not.toContain('private-repeat-row-1');
  expect(html).not.toContain('private-repeat-row-2');
  expect(html).not.toContain('이전 children 내용');
});

test('반복 표는 원본 정의로 작성 행을 삭제하고 사실 행은 보호한다', () => {
  const column = {
    id: 'screen',
    title: '화면',
    role: 'authored' as const,
    style: {},
    binding: { kind: 'row' as const, field_id: 'screen' },
  };
  const child = {
    kind: 'child_table',
    id: 'story_steps',
    title: '콘티',
    parent_field_id: 'story_id',
    row_source: { origin: 'authored', field_id: 'steps' },
    columns: [column],
    repeat_header: true,
  };
  const spec: DocumentSpec = {
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    default_style: {},
    blocks: [
      {
        id: 'storyboards',
        kind: 'repeat',
        title: '제작 콘티',
        visibility_group: 'overview',
        required_display: true,
        style: {},
        row_source: { origin: 'authored', field_id: 'stories' },
        item_blocks: [child],
      },
    ],
  };
  const instance: BoundBlock = {
    ...block,
    id: 'instance-for-story-a',
    kind: 'table',
    source_block_id: 'story_steps',
    repeat_block_id: 'storyboards',
    columns: [{ id: 'screen', title: '화면' }],
    row_ids: ['step-a'],
    cells: [],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {
      steps: {
        order: ['step-a', 'step-b'],
        rows: {
          'step-a': { story_id: 'story-a', screen: '첫 화면' },
          'step-b': { story_id: 'story-b', screen: '다른 콘티 화면' },
        },
      },
    },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const definition = findTableDefinition(spec, instance);
  expect(definition?.row_source).toEqual({ origin: 'authored', field_id: 'steps' });
  const patch = tablePatchFor(instance, body);
  expect(protectedTableRows(instance, patch, definition).size).toBe(0);
  const removed = removeTableItem(body, patch, 'row', 'step-a', definition?.row_source.field_id);
  expect(removed.authored.steps).toEqual({
    order: ['step-b'],
    rows: { 'step-b': { story_id: 'story-b', screen: '다른 콘티 화면' } },
  });
  const added = addTableItem(body, patch, 'row', 1);
  expect(added.layout_patch.tables[0].table_id).toBe(instance.id);
  expect(added.authored.steps).toEqual(body.authored.steps);
  expect(findTableDefinition(spec, { ...instance, repeat_block_id: 'unknown' })).toBeUndefined();

  const factChild = {
    ...child,
    row_source: { origin: 'facts', field_id: 'steps' },
    columns: [{ ...column, role: 'fact' }],
  };
  const factSpec: DocumentSpec = {
    ...spec,
    blocks: spec.blocks.map((item) =>
      item.kind === 'repeat' ? { ...item, item_blocks: [factChild] } : item,
    ),
  };
  const factDefinition = findTableDefinition(factSpec, instance);
  expect(protectedTableRows(instance, patch, factDefinition).has('step-a')).toBe(true);
  expect(protectedTableColumns(instance, patch, factDefinition).has('screen')).toBe(true);
});

test('개편 후보 제목은 차트와 캡션 및 표보다 앞에 표시된다', () => {
  const heading = {
    ...block,
    id: 'revision_heading',
    kind: 'fixed' as const,
    text: '4. 개별 강의 개편 후보',
  };
  const progress = {
    ...block,
    id: 'chart_progress',
    kind: 'chart' as const,
    chart_kind: 'composition' as const,
    points: [{ id: 'a', x: '진도 구간', ys: ['10'], size: null, series: null }],
    chart_svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  };
  const caption = {
    ...block,
    id: 'figure_3_caption',
    text: '진도 분포 해석',
    level: 'caption' as const,
  };
  const table = {
    ...block,
    id: 'revision_candidates',
    kind: 'table' as const,
    title: '후보 결과표',
    text: '',
    level: null,
    columns: [{ id: 'name', title: '강의' }],
    row_ids: [],
    cells: [],
  };
  const document: BoundDocument = {
    template_version_id: 'template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [heading, progress, caption, table],
    print_layout: {
      version: 1,
      rows: [
        {
          regions: [{ width_pct: 100, block_ids: [heading.id, progress.id, caption.id, table.id] }],
        },
      ],
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(html.indexOf('4. 개별 강의 개편 후보')).toBeLessThan(
    html.indexOf('data-chart-renderer="shared-svg"'),
  );
  expect(html.indexOf('data-chart-renderer="shared-svg"')).toBeLessThan(
    html.indexOf('진도 분포 해석'),
  );
  expect(html.indexOf('진도 분포 해석')).toBeLessThan(html.indexOf('후보 결과표</h3>'));
});

test('원본 반복 카드는 0·1·여러 항목의 흐름, 구분선, 작성 셀 역할을 보존한다', () => {
  const style = {
    background: '#f8f9fa',
    padding_pt: 6,
    min_height_pt: 50,
    border_color: '#cad2da',
    border_width_pt: 0.5,
    corner_radius_pt: 4,
    left_rule_color: '#2864e8',
    left_rule_width_pt: 2,
    gap_pt: 3,
    separator_color: '#4a6688',
    separator_width_pt: 1,
  };
  const cardTable = (id: string, rowId: string): BoundBlock => ({
    ...block,
    id,
    kind: 'table',
    title: '카드 내용',
    columns: [
      { id: 'memo', title: '작성 메모' },
      { id: 'amount', title: '계산 금액' },
    ],
    row_ids: [rowId],
    cells: [
      {
        row_id: rowId,
        column_id: 'memo',
        text: '기본 작성 문장',
        role: 'authored',
        editable: true,
        edit_target: {
          kind: 'row_cell',
          field_id: 'card_rows',
          row_id: rowId,
          cell_field_id: 'memo',
        },
        style: {},
        evidence_ids: [],
      },
      {
        row_id: rowId,
        column_id: 'amount',
        text: '13,750원',
        role: 'fact',
        editable: false,
        edit_target: null,
        style: {},
        evidence_ids: [],
      },
    ],
  });
  const repeat = (id: string, items: BoundBlock['repeat_items']): BoundBlock => ({
    ...block,
    id,
    kind: 'repeat',
    title: '원본 카드',
    level: null,
    children: [],
    repeat_items: items,
  });
  const renderRepeat = (source: BoundBlock, edit?: EditableBodyV2) => {
    const document: BoundDocument = {
      template_version_id: 'source-cards',
      revision_id: null,
      document_digest: 'repeat-style-digest',
      audience_key: 'full',
      page: {
        size: 'A4',
        orientation: 'portrait',
        margin_pt: 36,
        header: '',
        footer: '',
        page_numbers: true,
      },
      groups: [],
      blocks: [source],
      print_layout: {
        version: 1,
        rows: [{ regions: [{ width_pct: 100, block_ids: [source.id] }] }],
        repeat_styles: { [source.id]: style },
      },
    };
    return renderToStaticMarkup(
      createElement(BoundDocumentView, {
        document,
        ...(edit ? { edit: { body: edit, onChange: () => {} } } : {}),
      }),
    );
  };

  const emptyHtml = renderRepeat(repeat('empty-cards', []));
  expect(emptyHtml).toContain('class="flow-repeat-items" data-styled="true"');
  expect(emptyHtml).not.toContain('class="flow-repeat-item"');
  expect(emptyHtml).not.toContain('<table');

  const firstTable = cardTable('card-table-1', 'card-row-1');
  const oneHtml = renderRepeat(
    repeat('one-card', [{ id: 'internal-card-1', blocks: [firstTable] }]),
  );
  expect(oneHtml.match(/class="flow-repeat-item"/g)).toHaveLength(1);
  expect(oneHtml).toContain('background-color:#f8f9fa');
  expect(oneHtml).toContain('min-height:50pt');
  expect(oneHtml).toContain('padding:6pt');
  expect(oneHtml).toContain('border-inline-start-width:2pt');
  expect(oneHtml).not.toContain('data-separator-before="true"');
  expect(oneHtml.match(/<table/g)).toHaveLength(1);
  const spacedRepeatTable = {
    ...firstTable,
    style: { padding_pt: 3.5, padding_x_pt: 5.3 },
    cells: firstTable.cells.map((cell) => ({
      ...cell,
      style: { ...cell.style, padding_pt: 3.5, padding_x_pt: 5.3 },
    })),
  };
  const spacedRepeat = renderRepeat(
    repeat('spaced-cards', [{ id: 'internal-card-1', blocks: [spacedRepeatTable] }]),
  );
  expect(spacedRepeat).toContain('padding:3.5pt;padding-inline:5.3pt');

  const secondTable = cardTable('card-table-2', 'card-row-2');
  const manyHtml = renderRepeat(
    repeat('multiple-cards', [
      { id: 'internal-card-1', blocks: [firstTable] },
      { id: 'internal-card-2', blocks: [secondTable] },
    ]),
  );
  expect(manyHtml.match(/class="flow-repeat-item"/g)).toHaveLength(2);
  expect(manyHtml.match(/data-separator-before="true"/g)).toHaveLength(1);
  expect(manyHtml).toContain('border-block-start-color:#4a6688');
  expect(manyHtml).not.toContain('internal-card-1');
  expect(manyHtml).not.toContain('internal-card-2');
  expect(manyHtml.match(/<table/g)).toHaveLength(2);

  const editBody: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {
      card_rows: {
        order: ['card-row-1'],
        rows: { 'card-row-1': { memo: '수정한 작성 문장' } },
      },
    },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const editHtml = renderRepeat(
    repeat('editable-card', [{ id: 'internal-card-1', blocks: [firstTable] }]),
    editBody,
  );
  expect(editHtml).toContain('aria-label="1행 작성 메모"');
  expect(editHtml).toContain('>수정한 작성 문장</textarea>');
  expect(editHtml).toContain('aria-label="계산값 13,750원 · 잠금"');
  expect(editHtml).toContain('class="flow-locked-button" aria-label="계산 금액 13,750원"');
  expect(editHtml).not.toContain('>13,750원</textarea>');
});

test('원본 양식의 구획과 표 머리글을 적용하고 읽기에는 편집 안내를 표시하지 않는다', () => {
  const sidebar = {
    ...block,
    id: 'scope',
    title: '범위',
    text: '범위 근거',
    level: 'paragraph' as const,
  };
  const table: BoundBlock = {
    ...block,
    id: 'documents',
    kind: 'table',
    title: '주간 신규 문서',
    style: { padding_pt: 5 },
    columns: [
      { id: 'date', title: '날짜' },
      { id: 'company', title: '기업' },
      { id: 'judgment', title: '판단' },
    ],
    row_ids: ['source'],
    cells: [
      { column_id: 'date', text: '2025-02-03' },
      { column_id: 'company', text: '자료 기업' },
    ].map((cell) => ({
      ...cell,
      row_id: 'source',
      editable: false,
      role: 'fact',
      edit_target: null,
      evidence_ids: [],
      style: { vertical_align: 'middle' as const, padding_pt: 5 },
    })),
  };
  const document: BoundDocument = {
    template_version_id: 'template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 42,
      header: '고정 보고서 제목',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [table, sidebar],
    print_layout: {
      version: 1,
      header_text: '원본 머리글',
      kicker: '원본 참조 코드',
      rows: [
        {
          page_break_before: true,
          space_before_pt: 18,
          regions: [
            { width_pct: 25, block_ids: [sidebar.id], label: '요약 구획' },
            { width_pct: 75, block_ids: [table.id] },
          ],
        },
      ],
      tables: {
        documents: {
          column_groups: [{ id: 'source', title: '일자 / 기업', column_ids: ['date', 'company'] }],
        },
      },
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(html).not.toContain('flow-table-editor-mode');
  expect(html).not.toContain('표 편집"');
  expect(html).toContain('원본 머리글');
  expect(html).toContain(
    '<h2 class="flow-paper-title" style="text-align:left">고정 보고서 제목</h2>',
  );
  expect(html.indexOf('원본 참조 코드')).toBeLessThan(html.indexOf('고정 보고서 제목'));
  expect(html.indexOf('고정 보고서 제목')).toBeLessThan(html.indexOf('요약 구획'));
  expect(html).toContain('minmax(0, 25fr) minmax(0, 75fr)');
  expect(html).toContain('data-page-break-before="true"');
  expect(html).toContain('margin-block-start:18pt');
  expect(html.indexOf('요약 구획')).toBeLessThan(html.indexOf('주간 신규 문서'));
  expect(html.match(/<th scope="col"/g)).toHaveLength(2);
  expect(html).toContain('일자 / 기업');
  expect(html).toContain('class="flow-grouped-column" style="padding:5pt;vertical-align:middle"');
  expect(html.match(/class="flow-table-scroll"[^>]*style="([^"]*)"/)?.[1] ?? '').not.toContain(
    'padding:',
  );
  expect(html).toContain('계산값 2025-02-03');
  expect(html).toContain('계산값 자료 기업');
  expect(html.match(/class="flow-locked-button"/g)).toHaveLength(2);
  expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
  expect(html).not.toContain('고칠 수 없는 항목입니다');
  expect(html).not.toContain('문서 편집 안내');
  expect(html).not.toContain('data-edit-role');
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: {
      block_order: [],
      hidden_block_ids: [],
      tables: [],
      styles: [
        {
          target: { kind: 'cell', table_id: 'documents', row_id: 'source', column_id: 'company' },
          style: { padding_pt: 8 },
        },
      ],
    },
  };
  const originalLayout = document.print_layout;
  if (!originalLayout?.tables?.documents) throw new Error('표 레이아웃이 없습니다.');
  const alignedHeaderDocument = {
    ...document,
    print_layout: {
      ...originalLayout,
      tables: {
        documents: {
          ...originalLayout.tables.documents,
          header_alignments: { source: 'center' as const, judgment: 'right' as const },
        },
      },
    },
  };
  const alignedHeader = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: alignedHeaderDocument }),
  );
  expect(alignedHeader).toMatch(/<th[^>]*text-align:center[^>]*>일자 \/ 기업<\/th>/);
  expect(alignedHeader).toMatch(/<th[^>]*text-align:right[^>]*>판단<\/th>/);
  const userAlignedHeader = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: alignedHeaderDocument,
      edit: {
        body: {
          ...body,
          layout_patch: {
            ...body.layout_patch,
            styles: [
              {
                target: { kind: 'column', table_id: 'documents', column_id: 'date' },
                style: { bold: true },
              },
              {
                target: { kind: 'column', table_id: 'documents', column_id: 'company' },
                style: { text_align: 'left' },
              },
            ],
          },
        },
        onChange: () => {},
      },
    }),
  );
  expect(userAlignedHeader).toMatch(/<th[^>]*text-align:left[^>]*>일자 \/ 기업<\/th>/);
  const edited = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );
  expect(edited).toContain(
    'class="flow-grouped-column" style="padding:0;padding-inline:0;vertical-align:middle"',
  );
  expect(edited).toContain('padding:8pt');
  const savedTable = {
    ...table,
    cells: table.cells.map((cell) =>
      cell.column_id === 'company' ? { ...cell, style: { ...cell.style, padding_pt: 8 } } : cell,
    ),
  };
  const saved = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: { ...document, blocks: [savedTable, sidebar] } }),
  );
  expect(saved).toContain(
    'class="flow-grouped-column" style="padding:0;padding-inline:0;vertical-align:middle"',
  );
  expect(saved).toContain('padding:8pt');
  const horizontalTable = {
    ...table,
    style: { ...table.style, padding_pt: 3.5, padding_x_pt: 5.3 },
    cells: table.cells.map((cell) => ({ ...cell, style: { ...cell.style, padding_x_pt: 5.3 } })),
  };
  const originalPrintLayout = document.print_layout;
  const originalTableLayouts = originalPrintLayout?.tables;
  const originalDocumentsLayout = originalTableLayouts?.documents;
  if (!originalPrintLayout || !originalTableLayouts || !originalDocumentsLayout) {
    throw new Error('문서의 표 레이아웃이 필요합니다.');
  }
  const horizontalDocument = {
    ...document,
    blocks: [horizontalTable, sidebar],
    print_layout: {
      ...originalPrintLayout,
      tables: {
        ...originalTableLayouts,
        documents: {
          ...originalDocumentsLayout,
          row_rule: 'horizontal' as const,
          border_width_pt: 0.5,
        },
      },
    },
  };
  const horizontal = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: horizontalDocument }),
  );
  expect(horizontal).toContain('padding:3.5pt;padding-inline:5.3pt');
  expect(horizontal).toContain('padding:5pt;padding-inline:5.3pt;vertical-align:middle');
  expect(horizontal).toContain('data-precise-row-rule="true"');
  expect(horizontal).not.toContain('data-top-rule=');
  expect(html).not.toContain('data-precise-row-rule');
  const topRulePolicy = {
    ...originalDocumentsLayout,
    row_rule: 'horizontal' as const,
    border_width_pt: 0.5,
    top_rule: true,
  };
  const topRuleDocument = {
    ...horizontalDocument,
    print_layout: {
      ...originalPrintLayout,
      tables: { ...originalTableLayouts, documents: topRulePolicy },
    },
  };
  const topRule = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: topRuleDocument }),
  );
  expect(topRule).toContain('data-top-rule="true"');
  const transposedTopRuleDocument = {
    ...topRuleDocument,
    print_layout: {
      ...topRuleDocument.print_layout,
      tables: {
        ...originalTableLayouts,
        documents: { ...topRulePolicy, transpose_header_column: 'date' },
      },
    },
  };
  const transposedTopRule = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: transposedTopRuleDocument }),
  );
  expect(transposedTopRule).toContain('data-top-rule="true"');
  expect(transposedTopRule).toContain('flow-transpose-row-label');
  const bottomDocument = {
    ...horizontalDocument,
    print_layout: {
      ...horizontalDocument.print_layout,
      tables: {
        documents: {
          ...horizontalDocument.print_layout.tables.documents,
          row_rule: 'bottom' as const,
        },
      },
    },
  };
  const bottom = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: bottomDocument }),
  );
  expect(bottom).toContain('data-row-rule="bottom"');
  expect(bottom).toContain('data-has-data-rows="true"');
  expect(bottom).not.toContain('data-precise-row-rule');
  const emptyBottom = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: { ...bottomDocument, blocks: [{ ...horizontalTable, row_ids: [] }, sidebar] },
      edit: { body, onChange: () => {} },
    }),
  );
  expect(emptyBottom).toContain('data-row-rule="bottom"');
  expect(emptyBottom).not.toContain('data-has-data-rows');
  const bodyRuleDocument = {
    ...bottomDocument,
    print_layout: {
      ...bottomDocument.print_layout,
      tables: {
        documents: {
          ...bottomDocument.print_layout.tables.documents,
          row_rule: 'body_horizontal' as const,
        },
      },
    },
  };
  const bodyRule = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: bodyRuleDocument }),
  );
  expect(bodyRule).toContain('data-row-rule="body_horizontal"');
  expect(bodyRule).toContain('data-has-data-rows="true"');
  expect(bodyRule).not.toContain('data-precise-row-rule');
  const spacedDocument = {
    ...horizontalDocument,
    print_layout: {
      ...horizontalDocument.print_layout,
      tables: {
        documents: { ...horizontalDocument.print_layout.tables.documents, space_after_pt: 7 },
      },
    },
  };
  const spaced = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: spacedDocument }),
  );
  expect(spaced.match(/margin-block-end:7pt/g)).toHaveLength(1);
  const explicitZero = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...spacedDocument,
        print_layout: {
          ...spacedDocument.print_layout,
          tables: {
            documents: { ...spacedDocument.print_layout.tables.documents, space_after_pt: 0 },
          },
        },
      },
    }),
  );
  expect(explicitZero).toContain('margin-block-end:0pt');
  const changedSpace = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: spacedDocument,
      edit: {
        body: {
          ...body,
          layout_patch: {
            ...body.layout_patch,
            styles: [
              { target: { kind: 'table', table_id: 'documents' }, style: { space_after_pt: 12 } },
            ],
          },
        },
        onChange: () => {},
      },
    }),
  );
  expect(changedSpace.match(/margin-block-end:12pt/g)).toHaveLength(1);
  expect(changedSpace).not.toContain('margin-block-end:7pt');
  const continuationDocument = {
    ...spacedDocument,
    blocks: [horizontalTable, { ...horizontalTable, id: 'documents_next' }, sidebar],
    print_layout: {
      ...spacedDocument.print_layout,
      rows: [
        { regions: [{ width_pct: 100, block_ids: ['documents'] }] },
        { regions: [{ width_pct: 100, block_ids: ['documents_next'] }] },
      ],
      tables: {
        ...spacedDocument.print_layout.tables,
        documents_next: { continuation_of: 'documents', space_after_pt: 2 },
      },
    },
  };
  const continuation = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: continuationDocument }),
  );
  expect(continuation).not.toContain('margin-block-end:7pt');
  expect(continuation).toContain('margin-block-end:2pt');
  const editedContinuation = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: continuationDocument,
      edit: {
        body: {
          ...body,
          layout_patch: {
            ...body.layout_patch,
            styles: [
              { target: { kind: 'table', table_id: 'documents' }, style: { space_after_pt: 12 } },
            ],
          },
        },
        onChange: () => {},
      },
    }),
  );
  expect(editedContinuation).not.toContain('margin-block-end:12pt');
  const hiddenContinuation = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: continuationDocument,
      edit: {
        body: {
          ...body,
          layout_patch: { ...body.layout_patch, hidden_block_ids: ['documents_next'] },
        },
        onChange: () => {},
      },
    }),
  );
  expect(hiddenContinuation).toContain('margin-block-end:7pt');
});

test('D04 원본 표시 정책은 template version UUID가 달라도 적용하고 다른 양식에는 적용하지 않는다', () => {
  const rowId = 'DOC_0165';
  const evidenceId = 'source-evidence';
  const reviewTable: BoundBlock = {
    ...block,
    id: 'b_documents',
    kind: 'table',
    title: '주간 신규 문서',
    style: { min_row_height_pt: 34 },
    columns: [
      { id: 'published', title: '일자' },
      { id: 'company', title: '기업' },
      { id: 'doc_id', title: '문서 ID' },
    ],
    row_ids: [rowId],
    cells: [
      { column_id: 'published', text: '2025-02-03' },
      { column_id: 'company', text: '네이버' },
      { column_id: 'doc_id', text: rowId },
    ].map((cell) => ({
      ...cell,
      row_id: rowId,
      editable: false,
      role: 'fact' as const,
      edit_target: null,
      style: {},
      evidence_ids: [evidenceId],
    })),
  };
  const count: BoundBlock = {
    ...block,
    id: 'b_document_count',
    title: '신규 문서',
    text: '1',
    level: 'metric',
    content_role: 'fact',
    evidence_ids: [evidenceId],
  };
  const weeklyReview: BoundDocument = {
    template_version_id: 'different-installation-version',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 42,
      header: '주간 투자 이슈',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [count, reviewTable],
    print_layout: {
      version: 1,
      rows: [
        {
          regions: [
            {
              width_pct: 25.74,
              label: 'WEEK IN REVIEW',
              block_ids: [count.id],
              background: '#eaf4f2',
              padding_pt: 8,
            },
            { width_pct: 74.26, block_ids: [reviewTable.id] },
          ],
        },
      ],
      block_styles: { [count.id]: { font_size_pt: 24, foreground: '#007e77', bold: true } },
      tables: {
        [reviewTable.id]: {
          column_groups: [
            {
              id: 'source',
              title: '일자 / 기업',
              column_ids: ['published', 'company', 'doc_id'],
            },
          ],
        },
      },
    },
  };
  const provenance = { [evidenceId]: { kind: 'sample' as const, label: '원본 문서' } };
  const d04Markup = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: weeklyReview, provenance }),
  );

  expect(d04Markup).toContain('data-display-profile="weekly-investment-review"');
  expect(d04Markup).toContain('background-color:#eaf4f2');
  expect(d04Markup).toContain('font-size:24pt');
  expect(d04Markup).toContain('color:#007e77');
  expect(d04Markup).toContain('aria-label="신규 문서 1"');
  expect(d04Markup).not.toContain(rowId);
  expect(d04Markup).not.toContain('근거 1개');
  expect(d04Markup).toContain('<tr style="height:34pt">');
  const tableSectionLabel = d04Markup.indexOf('aria-label="주간 신규 문서"');
  const tableSectionStart = d04Markup.lastIndexOf('<section class="flow-block"', tableSectionLabel);
  const tableSectionEnd = d04Markup.indexOf('>', tableSectionLabel);
  expect(d04Markup.slice(tableSectionStart, tableSectionEnd)).not.toContain('height:34pt');

  const otherForm = {
    ...weeklyReview,
    page: { ...weeklyReview.page, header: '분기 운영 현황' },
  };
  const otherMarkup = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: otherForm, provenance }),
  );
  expect(otherMarkup).not.toContain('data-display-profile="weekly-investment-review"');
  expect(otherMarkup).toContain(rowId);
  expect(otherMarkup).not.toContain('근거 1개');
  expect(otherMarkup).toContain('height:34pt');
});

test('일반 양식은 서버가 숨긴 열만 감추고 본문 근거와 내부 행 ID를 표시하지 않는다', () => {
  const table: BoundBlock = {
    ...block,
    id: 'records',
    kind: 'table',
    title: '처리 내역',
    columns: [
      { id: 'item', title: '항목' },
      { id: 'memo', title: '작성 메모' },
      { id: 'internal_key', title: '내부 키' },
    ],
    row_ids: ['ROW_INTERNAL_01'],
    cells: [
      { column_id: 'item', text: '지출 확인' },
      { column_id: 'memo', text: '영수증을 대조한다' },
      { column_id: 'internal_key', text: 'INTERNAL_VALUE_01' },
    ].map((cell) => ({
      ...cell,
      row_id: 'ROW_INTERNAL_01',
      editable: false,
      role: 'fact' as const,
      edit_target: null,
      style: {},
      evidence_ids: ['internal-evidence-id'],
    })),
  };
  const document: BoundDocument = {
    template_version_id: 'other-template-version',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '비용 보고서',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [table],
    print_layout: {
      version: 1,
      tables: { records: { hidden_column_ids: ['internal_key'] } },
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(html).toContain('항목');
  expect(html).toContain('작성 메모');
  expect(html).not.toContain('내부 키');
  expect(html).not.toContain('INTERNAL_VALUE_01');
  expect(html).not.toContain('ROW_INTERNAL_01');
  expect(html).not.toContain('internal-evidence-id');
  expect(html).not.toContain('근거 1개');
});

test('레이아웃 없는 문서도 투영된 작성·계산 역할을 지키고 안내를 토글할 수 있다', () => {
  const authored: BoundBlock = {
    ...block,
    id: 'editable-summary',
    kind: 'field',
    title: '요약',
    level: 'paragraph',
    text: '기존 요약',
    editable: true,
    content_role: 'authored',
    edit_target: { kind: 'field', field_id: 'internal-summary-id' },
    evidence_ids: ['evidence-secret'],
  };
  const fact: BoundBlock = {
    ...block,
    id: 'computed-count',
    kind: 'field',
    title: '계산 문서 수',
    level: 'metric',
    text: '4건',
    content_role: 'fact',
    evidence_ids: ['evidence-secret'],
  };
  const fixedTitle: BoundBlock = {
    ...block,
    id: 'fixed-title',
    kind: 'fixed',
    title: '고정 제목 캡션',
    level: 'heading',
    text: '원본 보고서 제목',
    editable: false,
    content_role: 'fixed',
  };
  const document: BoundDocument = {
    template_version_id: 'legacy-template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '기존 보고서',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [fixedTitle, authored, fact],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: { 'internal-summary-id': '수정한 요약' },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document,
      provenance: { 'evidence-secret': { kind: 'sample', label: '숨길 근거' } },
      edit: { body, onChange: () => {} },
    }),
  );
  expect(html).toContain('>수정한 요약</textarea>');
  expect(html).toContain('class="flow-locked-button" aria-label="계산 문서 수 4건"');
  expect(html).not.toContain('internal-summary-id');
  expect(html).not.toContain('evidence-secret');
  expect(html).not.toContain('숨길 근거');
  expect(html.match(/<textarea/g)).toHaveLength(1);
  expect(html).toContain('원본 보고서 제목');
  expect(html.match(/고정 제목 캡션/g)).toHaveLength(1);
  expect(html).toContain('aria-label="고정 제목 캡션"');
});

test('동적 원본 제목은 위치에 한 번만 나오고 제목 필드가 숨겨지면 고정 제목으로 복귀한다', () => {
  const titleBlock: BoundBlock = {
    ...block,
    id: 'month-title',
    kind: 'field',
    title: '기술 필드명',
    text: '2025-01 금융 거래 월간 내부 보고서',
    style: { font_size_pt: 25, foreground: '#23313e' },
    content_role: 'authored',
    editable: true,
    edit_target: { kind: 'field', field_id: 'month_title' },
  };
  const document: BoundDocument = {
    template_version_id: 'monthly-template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '고정 월간 보고서 제목',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [titleBlock],
    print_layout: {
      version: 1,
      title_block_id: titleBlock.id,
      rows: [{ regions: [{ width_pct: 100, block_ids: [titleBlock.id] }] }],
    },
  };
  const readHtml = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(readHtml).not.toContain('고정 월간 보고서 제목');
  expect(readHtml).toContain('data-document-title="true"');
  expect(readHtml).toContain('aria-label="기술 필드명"');
  expect(readHtml.match(/2025-01 금융 거래 월간 내부 보고서/g)).toHaveLength(1);
  expect(readHtml).toContain(
    '<h1 class="flow-paper-title flow-text" style="font-size:25pt;color:#23313e">2025-01 금융 거래 월간 내부 보고서</h1>',
  );
  expect(readHtml).not.toContain('>기술 필드명</h3>');

  const editBody: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: { month_title: '2025-02 금융 거래 월간 내부 보고서' },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const editHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document,
      edit: { body: editBody, onChange: () => {} },
    }),
  );
  expect(editHtml).toContain(
    '<h1 class="flow-paper-title flow-text" style="font-size:25pt;color:#23313e">',
  );
  expect(editHtml).toContain(
    'aria-label="기술 필드명" class="flow-heading-input flow-paper-title-input"',
  );
  expect(editHtml).toContain('>2025-02 금융 거래 월간 내부 보고서</textarea>');
  expect(editHtml).not.toContain('>기술 필드명</h3>');

  const bodyBlock = { ...block, id: 'monthly-body', title: '본문', text: '월간 본문' };
  const titleOutsideRows: BoundDocument = {
    ...document,
    blocks: [titleBlock, bodyBlock],
    print_layout: {
      version: 1,
      header_text: '원본 머리글',
      title_block_id: titleBlock.id,
      rows: [{ regions: [{ width_pct: 100, block_ids: [bodyBlock.id] }] }],
    },
  };
  const unassignedHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: titleOutsideRows }),
  );
  expect(unassignedHtml).toContain('data-document-title="true"');
  expect(unassignedHtml.match(/2025-01 금융 거래 월간 내부 보고서/g)).toHaveLength(1);
  expect(unassignedHtml).toContain(
    '<h1 class="flow-paper-title flow-text" style="font-size:25pt;color:#23313e">2025-01 금융 거래 월간 내부 보고서</h1>',
  );
  expect(unassignedHtml.indexOf('2025-01 금융 거래 월간 내부 보고서')).toBeLessThan(
    unassignedHtml.indexOf('월간 본문'),
  );

  const defaultTitleDocument: BoundDocument = {
    ...titleOutsideRows,
    print_layout: {
      version: 1,
      header_text: '원본 머리글',
      rows: [{ regions: [{ width_pct: 100, block_ids: [bodyBlock.id] }] }],
    },
  };
  const defaultTitleHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: defaultTitleDocument }),
  );
  expect(defaultTitleHtml).toContain(
    '<h2 class="flow-paper-title" style="text-align:left">고정 월간 보고서 제목</h2>',
  );
  expect(defaultTitleHtml).not.toContain('data-document-title="true"');

  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: {
      block_order: [],
      hidden_block_ids: [titleBlock.id],
      styles: [],
      tables: [],
    },
  };
  const filteredHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document,
      edit: { body, onChange: () => {} },
    }),
  );
  expect(filteredHtml).toContain('고정 월간 보고서 제목');
  expect(filteredHtml).not.toContain('2025-01 금융 거래 월간 내부 보고서');
});

test('서버에서 바인딩한 작성 제목을 보고서의 제목으로 표시한다', () => {
  const document: BoundDocument = {
    template_version_id: 'template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    blocks: [block],
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 42,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [{ id: 'overview', title: '오류 분포' }],
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  expect(html).toMatch(/<h[2-4][^>]*>특이값 집중 12건의 검토 방향<\/h[2-4]>/);
});

test('히트맵의 열 제목과 양수·음수·미관측 셀을 구별한다', () => {
  const html = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        title: '전체 요청 피어슨 r',
        chart_kind: 'heatmap',
        points: [
          { id: 'a', x: '입력', ys: ['1.00'], series: 'VRAM', size: null },
          { id: 'b', x: '출력', ys: ['-0.50'], series: 'VRAM', size: null },
          { id: 'c', x: '지연', ys: [null], series: 'VRAM', size: null },
        ],
        y_label: '피어슨 r',
        series_labels: ['coefficient'],
      },
    }),
  );
  expect(html).toMatch(/<text[^>]*>입력<\/text>/);
  expect(html).toMatch(/<text[^>]*>지연<\/text>/);
  expect(html).toContain('fill="#385d91"');
  expect(html).toContain('fill="#974a23"');
  expect(html).toContain('지연 · VRAM · 미관측');
});

test('3색 히트맵은 양수·중립·음수 팔레트를 고정 범위로 보간한다', () => {
  const points = [
    { id: 'positive', x: '양수', ys: ['1'], series: '행', size: null },
    { id: 'middle', x: '중립', ys: ['0'], series: '행', size: null },
    { id: 'negative', x: '음수', ys: ['-1'], series: '행', size: null },
    { id: 'partial', x: '부분', ys: ['-0.5'], series: '행', size: null },
    { id: 'missing', x: '미관측', ys: [null], series: '행', size: null },
  ];
  const html = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...block, kind: 'chart', title: '상관', chart_kind: 'heatmap', points },
      layout: { palette: ['#376c91', '#f1f4f6', '#b6654b'] },
    }),
  );
  expect(html).toContain('fill="#376c91" opacity="1"');
  expect(html).toContain('fill="#f1f4f6" opacity="1"');
  expect(html).toContain('fill="#b6654b" opacity="1"');
  expect(html).toContain('fill="#d4ada1" opacity="1"');
  expect(html).toContain('fill="#e5e7eb" opacity="1"');
  expect(html).toMatch(/<text[^>]*>행<\/text>/);
});

test('원본 차트 팔레트와 높이를 적용한다', () => {
  const html = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        title: '구성',
        chart_kind: 'composition',
        points: [{ id: 'one', x: '완료', ys: ['10'], series: 'done', size: null }],
      },
      layout: { height_pt: 120, palette: ['#123456'] },
    }),
  );
  expect(html).toContain('--flow-chart-height:120pt');
  expect(html).toContain('fill="#123456"');
});

test('공유 차트 표현은 선·막대·구성 막대와 축·점 설정을 따른다', () => {
  const points = [
    { id: 'first', x: '월요일', ys: ['25'], series: '방문', size: null },
    { id: 'second', x: '화요일', ys: ['75'], series: '방문', size: null },
  ];
  const line = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        title: '위험 추이',
        chart_kind: 'bar',
        points,
      },
      layout: {
        render_mode: 'line',
        palette: ['#006e70'],
        y_scale: { min: 0, max: 100 },
        point_radius_pt: 2.4,
      },
    }),
  );
  expect(line).toContain('>100</text>');
  expect(line).toContain('>0</text>');
  expect(line).toContain('stroke="#006e70"');
  expect(line).toContain('r="3.2"');
  expect(line).not.toContain('<rect');

  const styledLine = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...block, kind: 'chart', title: '기본 선 그래프', chart_kind: 'line', points },
      layout: { y_scale: { min: 0, max: 100 }, point_radius_pt: 2.4 },
    }),
  );
  expect(styledLine).toContain('>100</text>');
  expect(styledLine).toContain('r="3.2"');

  const bar = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...block, kind: 'chart', title: '방문 수', chart_kind: 'line', points },
      layout: { render_mode: 'bar' },
    }),
  );
  expect(bar).toContain('<rect');
  expect(bar).not.toContain('<circle');

  const composition = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...block, kind: 'chart', title: '체류 구성', chart_kind: 'line', points },
      layout: {
        height_pt: 20,
        render_mode: 'composition_bar',
        point_colors: { first: '#8da0aa', second: '#436f9a' },
      },
    }),
  );
  expect(composition).toContain('--flow-chart-height:20pt');
  expect(composition).toContain('preserveAspectRatio="none"');
  expect(composition).toContain('fill="#8da0aa"');
  expect(composition).toContain('fill="#436f9a"');
  expect(composition).toContain('height="64"');
});

function chart(kind: NonNullable<BoundBlock['chart_kind']>, points: BoundBlock['points']) {
  return renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...block, kind: 'chart', title: '비용·수요 근거', chart_kind: kind, points },
    }),
  ).replaceAll('<!-- -->', '');
}

test('공유 SVG가 없는 버블은 실제 축과 크기를 추측하지 않는다', () => {
  const points = [
    { id: 'a', x: '-20', ys: ['25'], series: 'A 영상', size: '9' },
    { id: 'b', x: '0', ys: ['55'], series: 'B 실습', size: '16' },
    { id: 'c', x: '80', ys: ['15'], series: 'C 퀴즈', size: '25' },
  ];
  expect(chart('bubble', [])).not.toContain('<circle');
  for (const visible of [points.slice(0, 1), points]) {
    const html = chart('bubble', visible);
    expect(html).toContain('이 그래프를 표시할 수 없습니다');
    expect(html).not.toContain('<circle');
  }
  const shared = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        chart_kind: 'bubble',
        points,
        chart_svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      },
    }),
  );
  expect(shared).toContain('data-chart-renderer="shared-svg"');
  expect(shared).not.toContain('이 그래프를 표시할 수 없습니다');
});

test('값 라벨이 필요한 선 그래프는 공유 SVG 없이 라벨을 생략하지 않는다', () => {
  const line = {
    ...block,
    kind: 'chart' as const,
    chart_kind: 'line' as const,
    points: [{ id: 'a', x: '1일', ys: ['11'], size: null, series: null }],
  };
  const withoutSvg = renderToStaticMarkup(
    createElement(BoundChart, { block: line, layout: { show_value_labels: true } }),
  );
  expect(withoutSvg).toContain('이 그래프를 표시할 수 없습니다');
  const withSvg = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...line, chart_svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
      layout: { show_value_labels: true },
    }),
  );
  expect(withSvg).toContain('data-chart-renderer="shared-svg"');
});

test('위험도 구간 색이 있는 차트는 공유 SVG 없이 구간을 생략하지 않는다', () => {
  const risk = {
    ...block,
    kind: 'chart' as const,
    chart_kind: 'line' as const,
    points: [
      { id: 'a', x: '04-01', ys: ['96'], size: null, series: null },
      { id: 'b', x: '04-02', ys: [null], size: null, series: null },
    ],
  };
  for (const layout of [
    { y_bands: [{ min: 0, max: 25, color: '#edf5f0' }] },
    { point_bands: [{ min: 50, max: 100, color: '#bb5544' }] },
    { y_scale: { min: 0, max: 100 }, missing_value_marker: 'cross' as const },
    { y_scale: { min: 0, max: 100 }, axis_contract: { y: { integral: true } } },
    { value_label_series: [0], value_fixed_decimals: 2 },
    { y_scale: { min: 0, max: 100 }, show_reference_value: true },
    { y_scale: { min: 0, max: 100 }, legend_value_order: 'percent_first' as const },
  ]) {
    const html = renderToStaticMarkup(createElement(BoundChart, { block: risk, layout }));
    expect(html).toContain('이 그래프를 표시할 수 없습니다');
    expect(html).not.toContain('<svg');
    const shared = renderToStaticMarkup(
      createElement(BoundChart, {
        block: { ...risk, chart_svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
        layout,
      }),
    );
    expect(shared).toContain('data-chart-renderer="shared-svg"');
  }
});

test('부분 관측 상태와 표시는 공유 SVG에 위임한다', () => {
  const chartBlock = {
    ...block,
    kind: 'chart' as const,
    chart_kind: 'line' as const,
    points: [
      {
        id: 'partial',
        x: '04-01',
        ys: ['3'],
        size: null,
        series: null,
        observation_state: 'partial' as const,
      },
    ],
  };
  const partialPoint = renderToStaticMarkup(createElement(BoundChart, { block: chartBlock }));
  expect(partialPoint).toContain('이 그래프를 표시할 수 없습니다');
  expect(partialPoint).not.toContain('<svg');

  const annotatedPoint = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...chartBlock,
        points: [
          {
            id: 'annotated',
            x: '04-03',
            ys: ['0'],
            size: null,
            series: null,
            observation_note: '무로그 3일',
          },
        ],
      },
    }),
  );
  expect(annotatedPoint).toContain('이 그래프를 표시할 수 없습니다');
  expect(annotatedPoint).not.toContain('<svg');

  const partialStyle = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...chartBlock,
        points: [
          {
            id: 'complete',
            x: '04-02',
            ys: ['4'],
            size: null,
            series: null,
          },
        ],
      },
      layout: { partial_observation_style: { foreground: '#B16C2E' } },
    }),
  );
  expect(partialStyle).toContain('이 그래프를 표시할 수 없습니다');
  expect(partialStyle).not.toContain('<svg');
});

test('모두 미관측이어도 공유 SVG의 미관측 표시는 유지한다', () => {
  const risk = {
    ...block,
    kind: 'chart' as const,
    chart_kind: 'line' as const,
    points: [{ id: 'missing', x: '04-01', ys: [null], size: null, series: null }],
  };
  const layout = { missing_value_marker: 'cross' as const };
  const noSvg = renderToStaticMarkup(createElement(BoundChart, { block: risk, layout }));
  expect(noSvg).toContain('이 그래프를 표시할 수 없습니다');
  const shared = renderToStaticMarkup(
    createElement(BoundChart, {
      block: { ...risk, chart_svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
      layout,
    }),
  );
  expect(shared).toContain('data-chart-renderer="shared-svg"');
  expect(shared).not.toContain('표시할 값이 없습니다');
});

test('단위가 지정된 구성비는 공유 SVG가 없으면 잘못된 차트 대신 미지원 상태를 표시한다', () => {
  const html = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        chart_kind: 'composition',
        points: [{ id: 'a', x: '구간', ys: ['11'], size: null, series: null }],
      },
      layout: { render_mode: 'composition_bar', value_suffix: '%' },
    }),
  );
  expect(html).toContain('이 그래프를 표시할 수 없습니다');
  expect(html).not.toContain('<svg');
});

test('가로 신뢰구간은 공유 SVG 없이 세로 구간으로 대체하지 않는다', () => {
  const layout = {
    render_mode: 'horizontal_interval' as const,
    axis_contract: { x: { bounds: [0, null], target_intervals: 6 } },
    x_reference_lines: [
      {
        value: 5,
        style: {
          foreground: '#B16C2E',
          border_width_pt: 1,
          border_style: 'dashed' as const,
        },
      },
    ],
    x_tick_position: 'top' as const,
    point_label_heading: '5분 이상 비율',
  };
  const html = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        chart_kind: 'interval',
        points: [{ id: 'a', x: '분야', ys: ['-1', '2', '0.5'], size: null, series: null }],
      },
      layout,
    }),
  );
  expect(html).toContain('이 그래프를 표시할 수 없습니다');
  expect(html).not.toContain('<svg');
  const sharedHtml = renderToStaticMarkup(
    createElement(BoundChart, {
      block: {
        ...block,
        kind: 'chart',
        chart_kind: 'interval',
        chart_svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        points: [{ id: 'a', x: '분야', ys: ['-1', '2', '0.5'], size: null, series: null }],
      },
      layout,
    }),
  );
  expect(sharedHtml).toContain('data-chart-renderer="shared-svg"');
});

test('차트 라벨 숫자를 소수 1자리 half-away로 표시하고 전체 정밀도의 좌표를 유지한다', () => {
  expect(formatReportNumericDisplay('1.25')).toBe('1.3');
  expect(formatReportNumericDisplay('-1.25')).toBe('-1.3');
  expect(formatReportNumericDisplay('0.05')).toBe('0.1');
  expect(formatReportNumericDisplay('1.04')).toBe('1');
  expect(formatReportNumericDisplay('-0.04')).toBe('0');
  expect(formatReportNumericDisplay('2.00')).toBe('2');
  expect(formatReportNumericDisplay('1.25', 0)).toBe('1');
  expect(formatReportNumericDisplay('1.25', 8)).toBe('1.3');
  expect(formatReportNumericDisplay(1e-7)).toBe('0');
  expect(formatReportNumericDisplay(-1250.5, undefined, true)).toBe('-1,250.5');
  expect(formatReportNumericDisplay('1,234.56')).toBe('1,234.6');
  expect(formatReportNumericDisplay('1234.56', undefined, true)).toBe('1,234.6');
  expect(formatReportNumericDisplay('1.25%')).toBe('1.3%');
  expect(formatReportNumericDisplay('1.25 명')).toBe('1.3 명');
  expect(formatReportNumericDisplay('1.25원/건')).toBe('1.3원/건');
  expect(formatReportNumericDisplay('123456789012345678.25')).toBe('123456789012345678.3');
  expect(formatReportNumericDisplay('2025-02-10')).toBe('2025-02-10');
  expect(formatReportNumericDisplay('ID-1.25')).toBe('ID-1.25');
  expect(formatReportNumericDisplay('원가 1.25')).toBe('원가 1.25');

  const renderLine = (value: string) =>
    renderToStaticMarkup(
      createElement(BoundChart, {
        block: {
          ...block,
          kind: 'chart',
          title: '수치 추이',
          chart_kind: 'line',
          points: [{ id: 'point', x: 1.25, ys: [value], series: null, size: null }],
        },
        layout: { y_scale: { min: 0, max: 2 } },
      }),
    );
  const exactChart = renderLine('1.25');
  const nearbyChart = renderLine('1.3');
  const exactPointY = exactChart.match(/<circle cx="[^"]+" cy="([^"]+)"/);
  const nearbyPointY = nearbyChart.match(/<circle cx="[^"]+" cy="([^"]+)"/);

  expect(exactChart).toContain('1.3');
  expect(exactChart).toContain('>2</text>');
  expect(exactPointY?.[1]).not.toBe(nearbyPointY?.[1]);
});

test('비용 순위 그래프는 동일 리소스의 이름·막대·값을 한 행으로 이동한다', () => {
  const points = [
    { id: 'b', x: '스토리지 B', ys: ['741.27'], series: 'project-b / sku-b', size: null },
    { id: 'a', x: '스토리지 A', ys: ['113.32'], series: 'project-a / sku-a', size: null },
  ];
  const html = chart('inline_bars', points);
  const rows = html.match(/<tr>[\s\S]*?<\/tr>/g) ?? [];
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatch(/스토리지 B.*project-b \/ sku-b.*<rect.*741\.3/);
  expect(rows[1]).toMatch(/스토리지 A.*project-a \/ sku-a.*<rect.*113\.3/);
  expect(chart('inline_bars', [...points].reverse())).toMatch(
    /스토리지 A.*113\.3.*스토리지 B.*741\.3/,
  );

  const longAmount = chart('inline_bars', [
    {
      id: 'long-amount',
      x: '컴퓨팅 리소스 비용 상세 항목',
      ys: ['123456789012345678.25'],
      series: null,
      size: null,
    },
  ]);
  expect(longAmount).toContain(
    '<td class="flow-inline-amount"><span>123456789012345678.3</span></td>',
  );

  const css = readFileSync(
    new URL('../src/features/report/bound-document.css', import.meta.url),
    'utf8',
  );
  expect(css).toMatch(
    /\.flow-inline-bars \.flow-inline-amount\s*\{[^}]*width:\s*max-content;[^}]*white-space:\s*nowrap;/s,
  );
  expect(css).toMatch(/\.flow-inline-amount span\s*\{[^}]*white-space:\s*nowrap;/s);
  expect(css).toMatch(
    /\.flow-inline-bars \.flow-inline-track svg\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;/s,
  );
  expect(css).toMatch(
    /\.flow-inline-bars th\s*\{[^}]*max-width:\s*35%;[^}]*overflow-wrap:\s*anywhere;/s,
  );
});

test('비용 폭포 그래프는 각 단계의 전후 금액과 부호가 있는 차액을 표시한다', () => {
  const html = chart('waterfall', [
    { id: 'before', x: '월 비용', ys: ['0', '1000', '1000'], series: null, size: null },
    { id: 'saving', x: '가정 절감', ys: ['1000', '950', '-50'], series: null, size: null },
    { id: 'after', x: '적용 후', ys: ['0', '950', '950'], series: null, size: null },
  ]);
  expect(html).toContain('가정 절감 · 1000 → 950 · -50');
  expect(html).toContain('stroke-dasharray="3 3"');
  expect(html).toContain('<rect');
});

test('레이아웃 없는 기본·개인 양식과 반복표 안의 표도 같은 서식 창 도구를 제공한다', () => {
  const nestedTable: BoundBlock = {
    ...block,
    id: 'personal-records',
    kind: 'table',
    title: '개인 기록',
    columns: [{ id: 'memo', title: '작성 메모' }],
    row_ids: ['authored-row'],
    cells: [
      {
        row_id: 'authored-row',
        column_id: 'memo',
        text: '영수증 확인',
        role: 'authored',
        editable: true,
        edit_target: {
          kind: 'row_cell',
          field_id: 'memo',
          row_id: 'authored-row',
          cell_field_id: 'memo',
        },
        style: {},
        evidence_ids: [],
      },
    ],
  };
  const repeat: BoundBlock = {
    ...block,
    id: 'personal-repeat',
    kind: 'repeat',
    title: '개인 항목',
    repeat_items: [{ id: 'item-internal-id', blocks: [nestedTable] }],
  };
  const document: BoundDocument = {
    template_version_id: 'personal-template',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '개인 비용 보고서',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [nestedTable, repeat],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );

  expect(html.match(/aria-label="개인 기록 표 편집"/g)).toHaveLength(2);
  expect(html).not.toContain('flow-table-editor-mode');
  expect(html).not.toContain('class="flow-table-inline-panel"');
  expect(html).toContain('class="flow-table-editor-dialog"');
  expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
  expect(html).not.toContain('class="flow-table-controls"');
  expect(html).not.toContain('item-internal-id');
});

test('빈 표는 읽기에서 숨기고 편집 중에는 표 제목과 머리글을 유지한다', () => {
  const emptyTable: BoundBlock = {
    ...block,
    id: 'empty-services',
    kind: 'table',
    title: '서비스별 순증감',
    columns: [{ id: 'service', title: '서비스' }],
    row_ids: [],
    cells: [],
    empty_policy: 'hide',
  };
  const document: BoundDocument = {
    template_version_id: 'empty-table-template',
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
    blocks: [emptyTable],
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: {},
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const readHtml = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const editHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );

  expect(readHtml).not.toContain('표시할 항목이 없습니다.');
  expect(readHtml).not.toContain('서비스별 순증감');
  expect(readHtml).not.toContain('<table aria-label="서비스별 순증감">');
  const messageHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: { ...document, blocks: [{ ...emptyTable, empty_policy: 'empty_message' }] },
    }),
  );
  expect(messageHtml).toContain('표시할 항목이 없습니다.');
  const withLayout = {
    ...document,
    blocks: [{ ...block, id: 'separate-title', text: '독립 작성 제목' }, emptyTable],
    print_layout: {
      version: 1 as const,
      rows: [
        { regions: [{ block_ids: ['separate-title'], width_pct: 100 }] },
        { regions: [{ block_ids: ['empty-services'], width_pct: 100 }] },
      ],
    },
  };
  const emptyLayout = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: withLayout }),
  );
  expect(emptyLayout).toContain('독립 작성 제목');
  expect(emptyLayout).not.toContain('표시할 항목이 없습니다.');
  expect(emptyLayout).not.toContain('empty-services');
  const editableLayout = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: withLayout, edit: { body, onChange: () => {} } }),
  );
  expect(editableLayout).toContain('서비스별 순증감 표 편집');
  expect(editHtml).toContain('aria-label="서비스별 순증감 표 편집"');
  expect(editHtml).toContain('<table aria-label="서비스별 순증감">');
  expect(editHtml).toContain('>서비스</th>');
});

test('continuation 표는 호스트 열 폭을 쓰고 제목·머리글을 감추며 연결 간격을 없앤다', () => {
  const columns = [
    { id: 'period', title: '기간' },
    { id: 'amount', title: '합계' },
  ];
  const host: BoundBlock = {
    ...block,
    id: 'weekly-totals',
    kind: 'table',
    title: '주별 합계',
    columns,
    row_ids: ['week-1'],
    cells: columns.map(({ id, title }) => ({
      row_id: 'week-1',
      column_id: id,
      text: title === '기간' ? '1주' : '12.34',
      role: 'fact' as const,
      editable: false,
      edit_target: null,
      style: {},
      evidence_ids: [],
    })),
  };
  const continuation: BoundBlock = {
    ...host,
    id: 'monthly-total',
    title: '월간 합계',
    row_ids: ['month'],
    cells: columns.map(({ id, title }) => ({
      row_id: 'month',
      column_id: id,
      text: title === '기간' ? '월간 합계' : '12.34',
      role: 'fact' as const,
      editable: false,
      edit_target: null,
      style: {},
      evidence_ids: [],
    })),
  };
  const document: BoundDocument = {
    template_version_id: 'monthly-report',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '월간 합계 보고서',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [host, continuation],
    print_layout: {
      version: 1,
      rows: [
        { regions: [{ width_pct: 100, block_ids: [host.id] }] },
        { space_before_pt: 18, regions: [{ width_pct: 100, block_ids: [continuation.id] }] },
      ],
      tables: {
        [host.id]: {
          column_widths_pct: { period: 35, amount: 65 },
          header_style: { min_row_height_pt: 32, text_align: 'center', vertical_align: 'middle' },
        },
        [continuation.id]: {
          continuation_of: host.id,
          suppress_title: true,
          suppress_header: true,
          header_style: { text_align: 'right' },
        },
      },
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));

  expect(html).toContain('data-table-continuation-before="true"');
  expect(html).toContain('data-table-continuation-after="true"');
  expect(html).toContain('data-table-continuation-of="weekly-totals"');
  expect(html).toContain('class="flow-table-accessible-header"');
  expect(html.match(/<tr style="height:32pt">/g)).toHaveLength(2);
  expect(html.match(/text-align:center;vertical-align:middle/g)).toHaveLength(2);
  expect(html.match(/text-align:right;vertical-align:middle/g)).toHaveLength(2);
  expect(html).toContain('margin-block-start:0');
  expect(html.match(/width:35%/g)).toHaveLength(4);
  expect(html.match(/width:65%/g)).toHaveLength(4);
  expect(html).toContain('>월간 합계</button>');
  expect(html).not.toContain('>월간 합계</h3>');
});

test('단독 표는 호스트 없이도 원본 머리글 억제 설정을 적용한다', () => {
  const columns = [
    { id: 'period', title: '기간' },
    { id: 'amount', title: '금액' },
  ];
  const table: BoundBlock = {
    ...block,
    id: 'source-summary',
    kind: 'table',
    title: '지출 기본 정보',
    columns,
    row_ids: ['row-1'],
    cells: columns.map(({ id, title }) => ({
      row_id: 'row-1',
      column_id: id,
      text: title === '기간' ? '2026년 12월' : '120,000원',
      role: 'fact' as const,
      editable: false,
      edit_target: null,
      style: {},
      evidence_ids: [],
    })),
  };
  const document: BoundDocument = {
    template_version_id: 'source-layout',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [table],
    print_layout: {
      version: 1,
      rows: [{ regions: [{ width_pct: 100, block_ids: [table.id] }] }],
      tables: { [table.id]: { suppress_header: true } },
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));

  expect(html).toContain('data-suppress-header="true"');
  expect(html).toContain('<thead class="flow-table-accessible-header">');
  expect(html).toContain('scope="col">기간</th>');
  expect(html).toContain('scope="col">금액</th>');
});

test('continuation 표의 명시된 자체 열 그룹과 폭을 호스트보다 우선한다', () => {
  const columns = [
    { id: 'period', title: '기간' },
    { id: 'amount', title: '합계' },
    { id: 'tax', title: '세액' },
  ];
  const host: BoundBlock = {
    ...block,
    id: 'layout-host',
    kind: 'table',
    title: '호스트 표',
    columns,
    row_ids: [],
    cells: [],
  };
  const continuation: BoundBlock = {
    ...host,
    id: 'layout-child',
    title: '합계 이어보기',
    row_ids: ['month'],
    cells: columns.map(({ id, title }) => ({
      row_id: 'month',
      column_id: id,
      text: title,
      role: 'fact' as const,
      editable: false,
      edit_target: null,
      style: {},
      evidence_ids: [],
    })),
  };
  const document: BoundDocument = {
    template_version_id: 'source-layout',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [continuation],
    print_layout: {
      version: 1,
      rows: [{ regions: [{ width_pct: 100, block_ids: [continuation.id] }] }],
      tables: {
        [host.id]: {
          column_groups: [
            {
              id: 'host-group',
              title: '호스트 병합',
              column_ids: ['period', 'amount'],
              width_pct: 65,
            },
          ],
          column_widths_pct: { tax: 35 },
        },
        [continuation.id]: {
          continuation_of: host.id,
          column_groups: [
            { id: 'child-group', title: '기간 자체 그룹', column_ids: ['period'], width_pct: 20 },
          ],
          column_widths_pct: { amount: 55, tax: 25 },
        },
      },
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));

  expect(html).toContain('>기간 자체 그룹</th>');
  expect(html).not.toContain('>호스트 병합</th>');
  expect(html).toContain('style="width:20%"');
  expect(html).toContain('style="width:55%"');
  expect(html).toContain('style="width:25%"');
});

test('빈 호스트나 투영에서 빠진 호스트가 있으면 continuation 표 머리글을 복구한다', () => {
  const columns = [
    { id: 'period', title: '기간' },
    { id: 'amount', title: '합계' },
  ];
  const host: BoundBlock = {
    ...block,
    id: 'weekly-totals',
    kind: 'table',
    title: '주별 합계',
    columns,
    row_ids: [],
    cells: [],
    empty_policy: 'empty_message',
  };
  const continuation: BoundBlock = {
    ...host,
    id: 'monthly-total',
    title: '월간 합계',
    row_ids: ['month'],
    cells: columns.map(({ id, title }) => ({
      row_id: 'month',
      column_id: id,
      text: title === '기간' ? '월간 합계' : '12.34',
      role: 'fact' as const,
      editable: false,
      edit_target: null,
      style: {},
      evidence_ids: [],
    })),
  };
  const document: BoundDocument = {
    template_version_id: 'monthly-report',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '월간 합계 보고서',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [host, continuation],
    print_layout: {
      version: 1,
      rows: [
        { regions: [{ width_pct: 100, block_ids: [host.id] }] },
        { regions: [{ width_pct: 100, block_ids: [continuation.id] }] },
      ],
      tables: {
        [host.id]: {
          column_widths_pct: { period: 35, amount: 65 },
          header_style: { min_row_height_pt: 32, text_align: 'center', vertical_align: 'middle' },
        },
        [continuation.id]: {
          continuation_of: host.id,
          suppress_title: true,
          suppress_header: true,
          header_style: { text_align: 'right' },
        },
      },
    },
  };
  const emptyHostHtml = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const hostAbsentHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: { ...document, blocks: [continuation] },
    }),
  );

  expect(emptyHostHtml).toContain('표시할 항목이 없습니다.');
  expect(emptyHostHtml).not.toContain('class="flow-table-accessible-header"');
  expect(emptyHostHtml).toContain('scope="col" style="text-align:right">기간</th>');
  expect(emptyHostHtml).not.toContain('width:35%');
  expect(emptyHostHtml).not.toContain('height:32pt');
  expect(emptyHostHtml).not.toContain('vertical-align:middle');
  expect(hostAbsentHtml).not.toContain('class="flow-table-accessible-header"');
  expect(hostAbsentHtml).toContain('scope="col" style="text-align:right">기간</th>');
  expect(hostAbsentHtml).not.toContain('width:35%');
  expect(hostAbsentHtml).not.toContain('height:32pt');
  expect(hostAbsentHtml).not.toContain('vertical-align:middle');

  const layout = document.print_layout;
  if (!layout?.tables) throw new Error('표 레이아웃이 필요합니다.');
  const visibleHost = { ...host, row_ids: ['week'], empty_policy: 'hide' as const };
  const headerlessHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, {
      document: {
        ...document,
        blocks: [visibleHost, continuation],
        print_layout: {
          ...layout,
          tables: {
            ...layout.tables,
            [host.id]: { ...layout.tables[host.id], suppress_header: true },
          },
        },
      },
    }),
  );
  expect(headerlessHtml).toContain(
    'scope="col" style="text-align:right;vertical-align:middle;width:35%">기간</th>',
  );
  expect(headerlessHtml).toContain('height:32pt');
  expect(headerlessHtml.match(/class="flow-table-accessible-header"/g)).toHaveLength(1);
});

test('원본 머리글·바닥글 스타일과 공통 섹션선을 원본 위치에 렌더링한다', () => {
  const title: BoundBlock = {
    ...block,
    id: 'source-title',
    kind: 'fixed',
    title: '',
    level: 'heading',
    text: '원본 제목',
    content_role: 'fixed',
    editable: false,
  };
  const body: BoundBlock = {
    ...block,
    id: 'source-body',
    title: '본문',
    text: '원본 단위 값은 72명',
    content_role: 'fact',
    editable: false,
  };
  const document: BoundDocument = {
    template_version_id: 'source-layout',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '기본 제목',
      footer: '기본 바닥글',
      page_numbers: true,
    },
    groups: [],
    blocks: [title, body],
    print_layout: {
      version: 1,
      header_text: '원본 머리글',
      footer_text: '원본 바닥글',
      header_align: 'center',
      footer_align: 'right',
      header_style: {
        font_size_pt: 14,
        foreground: '#23313e',
        vertical_align: 'middle',
        column_width_pct: 90,
        min_row_height_pt: 24,
        border_style: 'none',
      },
      footer_style: { text_align: 'center', border_style: 'none' },
      title_block_id: title.id,
      rows: [
        { regions: [{ width_pct: 100, block_ids: [title.id] }] },
        {
          regions: [
            { width_pct: 100, block_ids: [body.id], background: '#eef3f8', label: '본문 구획' },
          ],
        },
      ],
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const ruleIndex = html.indexOf('class="flow-section-rule"');
  const backgroundRegionIndex = html.indexOf('aria-label="본문 구획"');

  expect(html).toContain('text-align:center');
  expect(html).toContain('font-size:14pt');
  expect(html).toContain('color:#23313e');
  expect(html).toContain('vertical-align:middle');
  expect(html).toContain('width:90%');
  expect(html).toContain('min-height:24pt');
  expect(html).toContain('border-block-end-style:none');
  expect(html).toContain('class="flow-paper-footer" style="text-align:left"');
  expect(ruleIndex).toBeGreaterThan(-1);
  expect(ruleIndex).toBeLessThan(backgroundRegionIndex);
  expect(html).toContain('원본 단위 값은 72명');
  expect(html).not.toContain('72명명');

  const noBackgroundDocument: BoundDocument = {
    ...document,
    print_layout: {
      ...(document.print_layout ?? { version: 1 }),
      show_section_rule: true,
      rows: [
        { regions: [{ width_pct: 100, block_ids: [title.id] }] },
        { regions: [{ width_pct: 100, block_ids: [body.id] }] },
      ],
    },
  };
  const afterTitleHtml = renderToStaticMarkup(
    createElement(BoundDocumentView, { document: noBackgroundDocument }),
  );
  expect(afterTitleHtml.indexOf('class="flow-section-rule"')).toBeGreaterThan(
    afterTitleHtml.indexOf('data-document-title="true"'),
  );

  const noRuleDocument: BoundDocument = {
    ...noBackgroundDocument,
    print_layout: {
      ...(noBackgroundDocument.print_layout ?? { version: 1 }),
      show_section_rule: false,
    },
  };
  expect(
    renderToStaticMarkup(createElement(BoundDocumentView, { document: noRuleDocument })),
  ).not.toContain('flow-section-rule');
});

test('원본 행 규칙은 공통 섹션선이 꺼져도 지정 행 바로 앞에 흐름으로 렌더링한다', () => {
  const before = { ...block, id: 'before-rule', title: '이전 항목', text: '이전 내용' };
  const target = { ...block, id: 'rule-target', title: '대상 구획', text: '대상 내용' };
  const document: BoundDocument = {
    template_version_id: 'row-rule-source',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [before, target],
    print_layout: {
      version: 1,
      show_section_rule: false,
      rows: [
        { regions: [{ width_pct: 100, block_ids: [before.id] }] },
        {
          rule_before: { color: '#4a6688', width_pt: 2, space_after_pt: 7.25 },
          regions: [{ width_pct: 100, block_ids: [target.id] }],
        },
      ],
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const ruleIndex = html.indexOf('data-source-rule-before="true"');
  const rowIndex = html.indexOf('data-flow="stack"', html.indexOf('data-source-rule-before'));
  const targetIndex = html.indexOf('대상 내용');

  expect(html.match(/class="flow-section-rule/g)).toHaveLength(1);
  expect(html).toContain('margin-block-end:7.25pt');
  expect(html).toContain('border-block-start-color:#4a6688');
  expect(html).toContain('border-block-start-width:2pt');
  expect(ruleIndex).toBeGreaterThan(html.indexOf('이전 내용'));
  expect(ruleIndex).toBeLessThan(rowIndex);
  expect(ruleIndex).toBeLessThan(targetIndex);
});

test('원본 예약 공간은 비어 있어도 유지하고 제목 38pt와 작성 입력을 보존한다', () => {
  const reservedTitle: BoundBlock = {
    ...block,
    id: 'reserved-title',
    kind: 'fixed',
    title: '',
    level: 'heading',
    text: '원본 결재 제목',
    editable: false,
    style: { font_size_pt: 38 },
    content_role: 'fixed',
  };
  const emptyAuthoredField: BoundBlock = {
    ...block,
    id: 'empty-authored-slot',
    kind: 'field',
    title: '작성 의견',
    level: 'paragraph',
    text: '',
    editable: true,
    style: {},
    content_role: 'authored',
    edit_target: { kind: 'field', field_id: 'approval_comment' },
  };
  const document: BoundDocument = {
    template_version_id: 'reserved-source-areas',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [reservedTitle, emptyAuthoredField],
    print_layout: {
      version: 1,
      block_layouts: {
        [reservedTitle.id]: { min_height_pt: 140 },
        [emptyAuthoredField.id]: { min_height_pt: 180 },
      },
    },
  };
  const body: EditableBodyV2 = {
    body_format: 'template_data_v2',
    authored: { approval_comment: '' },
    authored_evidence: {},
    followups: [],
    layout_patch: { block_order: [], hidden_block_ids: [], styles: [], tables: [] },
  };
  const html = renderToStaticMarkup(
    createElement(BoundDocumentView, { document, edit: { body, onChange: () => {} } }),
  );

  expect(html).toContain('원본 결재 제목');
  expect(html).toContain('style="font-size:38pt;min-height:140pt"');
  expect(html).toContain('aria-label="작성 의견"');
  expect(html).toMatch(/<textarea[^>]*aria-label="작성 의견"[^>]*><\/textarea>/);
  expect(html).toContain('style="min-height:180pt"');
});

test('원본 제목 서식과 y축 제목 위치를 적용하면서 범례 비활성화 상태를 전달한다', () => {
  const chart: BoundBlock = {
    ...block,
    id: 'weekly-chart',
    kind: 'chart',
    title: '주별 학습 이용량',
    text: '',
    chart_kind: 'bar',
    x_label: '주간 기간',
    y_label: '세션(건)',
    points: [{ id: 'week-1', x: '1주', ys: ['4'], size: null, series: null }],
  };
  const document: BoundDocument = {
    template_version_id: 'learning-monthly',
    revision_id: null,
    document_digest: 'digest',
    audience_key: 'full',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margin_pt: 36,
      header: '교육 성과 보고서',
      footer: '',
      page_numbers: true,
    },
    groups: [],
    blocks: [chart],
    print_layout: {
      version: 1,
      block_styles: {
        [chart.id]: {
          padding_pt: 6,
          border_color: '#23313e',
          border_width_pt: 1,
          border_style: 'solid',
        },
      },
      charts: {
        [chart.id]: {
          title_style: { font_size_pt: 12, bold: true, foreground: '#163b5c' },
          y_label_position: 'top-left',
          show_legend: false,
        },
      },
    },
  };
  const html = renderToStaticMarkup(createElement(BoundDocumentView, { document }));
  const yLabelIndex = html.indexOf('<figcaption data-position="top-left">세션(건)</figcaption>');
  const chartIndex = html.indexOf('<figure class="flow-chart"');

  expect(html).toContain('font-size:12pt;color:#163b5c;font-weight:bold');
  expect(html).toContain(
    'style="padding:6pt;border-color:#23313e;border-width:1pt;border-style:solid"',
  );
  expect(html).toContain('data-show-legend="false"');
  expect(yLabelIndex).toBeGreaterThan(chartIndex);
  expect(yLabelIndex).toBeLessThan(html.indexOf('<svg'));
  expect(html.match(/세션\(건\)/g)).toHaveLength(2);
});
