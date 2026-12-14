import { describe, expect, test } from 'vitest';
import {
  addTableItem,
  getAuthoredValue,
  makeEditableFlow,
  removeTableItem,
  renameAddedColumn,
  setAuthoredValue,
} from '@/features/report/flow-document-edit';
import type { TemplateDataV2 } from '@/shared/api/generated/types';

const body: TemplateDataV2 = {
  body_format: 'template_data_v2',
  data: {
    facts: {},
    provenance: {},
    authored: {
      summary: '실적이 80%입니다.',
      table: { order: ['authored-row'], rows: { 'authored-row': { detail: '초안' } } },
      memo: '추가 설명',
    },
    authored_evidence: {},
  },
  layout_patch: {
    block_order: [],
    hidden_block_ids: [],
    styles: [],
    tables: [
      {
        table_id: 'table-block',
        row_order: ['calculated-row', 'authored-row'],
        column_order: ['total', 'detail'],
        added_row_ids: [],
        added_columns: [],
        custom_cells: [
          { row_id: 'calculated-row', column_id: 'detail', authored_field_id: 'memo' },
        ],
      },
    ],
  },
  followups: [],
};

describe('flow_v2 문서 작성', () => {
  test('본문 숫자를 수정해도 저장 요청에 사실값과 계산 근거를 포함하지 않는다', () => {
    const edit = makeEditableFlow(body);
    const target = { kind: 'field', field_id: 'summary' } as const;
    const updated = setAuthoredValue(edit, target, '실적이 75%입니다.');
    expect(getAuthoredValue(updated, target)).toBe('실적이 75%입니다.');
    expect(updated).not.toHaveProperty('data');
    expect(updated).not.toHaveProperty('facts');
    expect(updated).not.toHaveProperty('provenance');
    expect(body.data.authored.summary).toBe('실적이 80%입니다.');
  });

  test('원자료 행 숨김은 순서와 해당 작성 메모만 제거한다', () => {
    const edit = makeEditableFlow(body);
    const table = edit.layout_patch.tables[0];
    const updated = removeTableItem(edit, table, 'row', 'calculated-row', 'table');
    expect(updated.layout_patch.tables[0].row_order).toEqual(['authored-row']);
    expect(updated.authored.table).toEqual(body.data.authored.table);
    expect(updated.authored.memo).toBeUndefined();
  });

  test('작성 행 삭제는 행의 안정 ID와 그 셀도 제거한다', () => {
    const edit = makeEditableFlow(body);
    const table = edit.layout_patch.tables[0];
    const updated = removeTableItem(edit, table, 'row', 'authored-row', 'table');
    expect(updated.layout_patch.tables[0].row_order).toEqual(['calculated-row']);
    expect(updated.authored.table).toEqual({ order: [], rows: {} });
  });
});

test('작성 열 제목은 추가한 열에서만 변경할 수 있다', () => {
  const edit = makeEditableFlow(body);
  const patch = edit.layout_patch.tables[0];
  const withColumn = addTableItem(edit, patch, 'column', 1);
  const table = withColumn.layout_patch.tables[0];
  const columnId = table.added_columns[0].id;
  expect(table.column_order).toEqual(['total', columnId, 'detail']);
  const renamed = renameAddedColumn(withColumn, table, columnId, '검토 메모');
  expect(renamed.layout_patch.tables[0].added_columns).toEqual([
    { id: columnId, title: '검토 메모' },
  ]);
  expect(renameAddedColumn(withColumn, table, 'total', '변경 시도')).toBe(withColumn);
});

test('계산 표에 작성 오버레이가 아직 없을 때 첫 작성 셀을 만들 수 있다', () => {
  const edit = makeEditableFlow(body);
  const target = {
    kind: 'row_cell',
    field_id: 'decision_notes',
    row_id: 'calculated-row',
    cell_field_id: 'decision',
  } as const;
  const updated = setAuthoredValue(edit, target, '측정 후 결정');
  expect(getAuthoredValue(updated, target)).toBe('측정 후 결정');
  expect(updated.authored.decision_notes).toEqual({
    order: ['calculated-row'],
    rows: { 'calculated-row': { decision: '측정 후 결정' } },
  });
});
