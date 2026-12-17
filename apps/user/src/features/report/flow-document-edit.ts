import type {
  Block,
  BoundBlock,
  DocumentSpec,
  EditableBodyV2,
  EditTarget,
  Style,
  StyleTarget,
  TablePatch,
  TemplateDataV2,
} from '@/shared/api/generated/types';

type TableDefinition = Pick<Extract<Block, { kind: 'table' }>, 'row_source' | 'columns'>;

function isChildTable(
  value: unknown,
): value is TableDefinition & { kind: 'child_table'; id: string } {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    item.kind === 'child_table' &&
    typeof item.id === 'string' &&
    typeof item.row_source === 'object' &&
    item.row_source !== null &&
    Array.isArray(item.columns)
  );
}

export function findTableDefinition(
  spec: DocumentSpec | undefined,
  block: BoundBlock,
): TableDefinition | undefined {
  if (!spec) return undefined;
  if (!block.source_block_id && !block.repeat_block_id) {
    const direct = spec.blocks.find((item) => item.kind === 'table' && item.id === block.id);
    return direct?.kind === 'table' ? direct : undefined;
  }
  if (!block.source_block_id || !block.repeat_block_id) return undefined;
  const repeat = spec.blocks.find(
    (item) => item.kind === 'repeat' && item.id === block.repeat_block_id,
  );
  if (repeat?.kind !== 'repeat') return undefined;
  return repeat.item_blocks.find(
    (item): item is TableDefinition & { kind: 'child_table'; id: string } =>
      isChildTable(item) && item.id === block.source_block_id,
  );
}

export function makeEditableFlow(body: TemplateDataV2): EditableBodyV2 {
  return {
    body_format: body.body_format,
    authored: body.data.authored,
    authored_evidence: body.data.authored_evidence,
    layout_patch: body.layout_patch,
    followups: body.followups,
  };
}

export function commitTableEditorDraft(
  draft: EditableBodyV2 | null,
  onChange: (body: EditableBodyV2) => void,
) {
  if (draft) onChange(draft);
}

type AuthoredValue = string | number | boolean | null;

export function getAuthoredValue(
  body: EditableBodyV2,
  target: EditTarget,
): AuthoredValue | undefined {
  const value = body.authored[target.field_id];
  if (target.kind === 'row_cell') {
    return value && typeof value === 'object'
      ? value.rows[target.row_id]?.[target.cell_field_id]
      : undefined;
  }
  return typeof value === 'object' && value !== null ? undefined : value;
}

export function setAuthoredValue(
  body: EditableBodyV2,
  target: EditTarget,
  next: AuthoredValue,
): EditableBodyV2 {
  if (target.kind !== 'row_cell') {
    return { ...body, authored: { ...body.authored, [target.field_id]: next } };
  }
  const current = body.authored[target.field_id];
  if (current !== undefined && current !== null && typeof current !== 'object') return body;
  const rows = current ?? { order: [], rows: {} };
  const hasRow = Object.hasOwn(rows.rows, target.row_id);
  return {
    ...body,
    authored: {
      ...body.authored,
      [target.field_id]: {
        order: hasRow ? rows.order : [...rows.order, target.row_id],
        rows: {
          ...rows.rows,
          [target.row_id]: { ...rows.rows[target.row_id], [target.cell_field_id]: next },
        },
      },
    },
  };
}

export function tablePatchFor(block: BoundBlock, body: EditableBodyV2): TablePatch {
  return (
    body.layout_patch.tables.find((table) => table.table_id === block.id) ?? {
      table_id: block.id,
      row_order: block.row_ids,
      column_order: block.columns.map((column) => column.id),
      added_row_ids: [],
      added_columns: [],
      custom_cells: [],
    }
  );
}

export function protectedTableColumns(
  block: BoundBlock,
  patch: TablePatch,
  definition?: TableDefinition,
): ReadonlySet<string> {
  if (definition) {
    const facts = definition.row_source.origin === 'facts';
    return new Set(
      definition.columns.filter((column) => facts && column.role === 'fact').map(({ id }) => id),
    );
  }
  // A template may still be loading, or a repeated table may only exist in the bound document.
  const addedRows = new Set(patch.added_row_ids);
  const writableColumns = new Set(patch.added_columns.map(({ id }) => id));
  for (const cell of block.cells) {
    if (!addedRows.has(cell.row_id) && cell.role !== 'fact') writableColumns.add(cell.column_id);
  }
  return new Set(block.columns.map(({ id }) => id).filter((id) => !writableColumns.has(id)));
}

export function protectedTableRows(
  block: BoundBlock,
  patch: TablePatch,
  definition?: TableDefinition,
): ReadonlySet<string> {
  const addedRows = new Set(patch.added_row_ids);
  const factRows = new Set(
    block.cells.filter((cell) => cell.role === 'fact').map((cell) => cell.row_id),
  );
  const factsTable = definition?.row_source.origin === 'facts';
  return new Set(
    patch.row_order.filter((rowId) => !addedRows.has(rowId) && (factsTable || factRows.has(rowId))),
  );
}

function setTablePatch(body: EditableBodyV2, table: TablePatch): EditableBodyV2 {
  return {
    ...body,
    layout_patch: {
      ...body.layout_patch,
      tables: [
        ...body.layout_patch.tables.filter((item) => item.table_id !== table.table_id),
        table,
      ],
    },
  };
}

export function addTableItem(
  body: EditableBodyV2,
  table: TablePatch,
  axis: 'row' | 'column',
  index: number,
  protectedColumns?: ReadonlySet<string>,
): EditableBodyV2 {
  const id = crypto.randomUUID();
  const rowOrder = [...table.row_order];
  const columnOrder = [...table.column_order];
  if (axis === 'row') rowOrder.splice(index, 0, id);
  else columnOrder.splice(index, 0, id);
  const remainingAxis = axis === 'row' ? columnOrder : rowOrder;
  const cells = remainingAxis
    .filter((id) => axis !== 'row' || !protectedColumns?.has(id))
    .map((existing) => ({
      row_id: axis === 'row' ? id : existing,
      column_id: axis === 'column' ? id : existing,
      authored_field_id: `cell:${crypto.randomUUID()}`,
    }));
  const authored = { ...body.authored };
  for (const cell of cells) authored[cell.authored_field_id] = '';
  return setTablePatch(
    { ...body, authored },
    {
      ...table,
      row_order: rowOrder,
      column_order: columnOrder,
      added_row_ids: axis === 'row' ? [...table.added_row_ids, id] : table.added_row_ids,
      added_columns:
        axis === 'column'
          ? [...table.added_columns, { id, title: '추가 항목' }]
          : table.added_columns,
      custom_cells: [...table.custom_cells, ...cells],
    },
  );
}

export function renameAddedColumn(
  body: EditableBodyV2,
  table: TablePatch,
  columnId: string,
  title: string,
): EditableBodyV2 {
  if (!table.added_columns.some((column) => column.id === columnId)) return body;
  return setTablePatch(body, {
    ...table,
    added_columns: table.added_columns.map((column) =>
      column.id === columnId ? { ...column, title } : column,
    ),
  });
}

export function removeTableItem(
  body: EditableBodyV2,
  table: TablePatch,
  axis: 'row' | 'column',
  id: string,
  authoredRowSetId?: string,
): EditableBodyV2 {
  const authored = { ...body.authored };
  const authoredEvidence = { ...body.authored_evidence };
  const cells = table.custom_cells.filter((cell) => {
    const removed = (axis === 'row' ? cell.row_id : cell.column_id) === id;
    if (removed) {
      delete authored[cell.authored_field_id];
      delete authoredEvidence[cell.authored_field_id];
    }
    return !removed;
  });
  if (axis === 'row' && authoredRowSetId) {
    const set = authored[authoredRowSetId];
    if (set && typeof set === 'object' && Object.hasOwn(set.rows, id)) {
      const rows = { ...set.rows };
      delete rows[id];
      authored[authoredRowSetId] = { order: set.order.filter((rowId) => rowId !== id), rows };
    }
  }
  const styles = body.layout_patch.styles.filter(({ target }) => {
    if (!('table_id' in target) || target.table_id !== table.table_id) return true;
    if (axis === 'row') return !('row_id' in target && target.row_id === id);
    return !('column_id' in target && target.column_id === id);
  });
  return setTablePatch(
    {
      ...body,
      authored,
      authored_evidence: authoredEvidence,
      layout_patch: { ...body.layout_patch, styles },
    },
    {
      ...table,
      row_order: axis === 'row' ? table.row_order.filter((rowId) => rowId !== id) : table.row_order,
      column_order:
        axis === 'column'
          ? table.column_order.filter((columnId) => columnId !== id)
          : table.column_order,
      added_row_ids: table.added_row_ids.filter((rowId) => axis !== 'row' || rowId !== id),
      added_columns: table.added_columns.filter((column) => axis !== 'column' || column.id !== id),
      custom_cells: cells,
    },
  );
}

export function setDocumentStyle(
  body: EditableBodyV2,
  target: StyleTarget,
  changes: Partial<Style>,
): EditableBodyV2 {
  const matches = (current: StyleTarget) =>
    current.kind === target.kind &&
    ('table_id' in current ? current.table_id : undefined) ===
      ('table_id' in target ? target.table_id : undefined) &&
    ('block_id' in current ? current.block_id : undefined) ===
      ('block_id' in target ? target.block_id : undefined) &&
    ('row_id' in current ? current.row_id : undefined) ===
      ('row_id' in target ? target.row_id : undefined) &&
    ('column_id' in current ? current.column_id : undefined) ===
      ('column_id' in target ? target.column_id : undefined);
  const { styles } = body.layout_patch;
  const previous = styles.find((item) => matches(item.target))?.style;
  return {
    ...body,
    layout_patch: {
      ...body.layout_patch,
      styles: [
        ...styles.filter((item) => !matches(item.target)),
        { target, style: { ...previous, ...changes } },
      ],
    },
  };
}
