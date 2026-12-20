'use client';

import {
  type CSSProperties,
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type {
  BoundBlock,
  BoundDocument,
  DocumentSpec,
  EditableBodyV2,
  EditTarget,
  Evidence,
  PrintLayout,
  Style,
  StyleTarget,
} from '@/shared/api/generated/types';
import { BoundChart } from './BoundChart';
import {
  addTableItem,
  commitTableEditorDraft,
  findTableDefinition,
  getAuthoredValue,
  protectedTableColumns,
  protectedTableRows,
  removeTableItem,
  renameAddedColumn,
  setAuthoredValue,
  setDocumentStyle,
  tablePatchFor,
} from './flow-document-edit';
import { LockedValue, LockedValueNotices } from './LockedValue';
import { ReportPrintLayout } from './ReportPrintLayout';
import { measureTableColumns } from './table-column-widths';
import './bound-document.css';

type FlowEditing = {
  body: EditableBodyV2;
  onChange: (body: EditableBodyV2) => void;
  spec?: DocumentSpec;
};

function cssStyle(style: Style): CSSProperties {
  return {
    textAlign: style.text_align,
    verticalAlign: style.vertical_align,
    fontSize: style.font_size_pt === undefined ? undefined : `${style.font_size_pt}pt`,
    lineHeight: style.line_height,
    padding: style.padding_pt === undefined ? undefined : `${style.padding_pt}pt`,
    marginBlockEnd: style.space_after_pt === undefined ? undefined : `${style.space_after_pt}pt`,
    color: style.foreground,
    backgroundColor: style.background,
    fontWeight: style.bold === undefined ? undefined : style.bold ? 'bold' : 'normal',
    fontStyle: style.italic === undefined ? undefined : style.italic ? 'italic' : 'normal',
    width: style.column_width_pct === undefined ? undefined : `${style.column_width_pct}%`,
    borderColor: style.border_color,
    borderWidth: style.border_width_pt === undefined ? undefined : `${style.border_width_pt}pt`,
    borderStyle: style.border_style,
    borderBottomColor: style.border_bottom_color,
    borderBottomWidth:
      style.border_bottom_width_pt === undefined ? undefined : `${style.border_bottom_width_pt}pt`,
    borderBottomStyle:
      style.border_bottom_color !== undefined && style.border_bottom_width_pt !== undefined
        ? 'solid'
        : undefined,
  };
}

function tableCellPadding(style: Style): CSSProperties {
  return {
    padding: style.padding_pt === undefined ? undefined : `${style.padding_pt}pt`,
    paddingInline: style.padding_x_pt === undefined ? undefined : `${style.padding_x_pt}pt`,
  };
}

function hasVisibleTableContinuation(
  tableId: string,
  layout: PrintLayout | undefined,
  visibleTableIds: ReadonlySet<string> | undefined,
): boolean {
  return Boolean(
    visibleTableIds?.has(tableId) &&
      Object.entries(layout?.tables ?? {}).some(
        ([id, policy]) => policy.continuation_of === tableId && visibleTableIds.has(id),
      ),
  );
}

const TRANSPOSE_REFERENCE_RATINGS = 6;
const TRANSPOSE_MOBILE_COLUMN_WIDTH_PX = 72;

export function tablePaddingChange(style: Style, value: number): Partial<Style> {
  return {
    padding_pt: value,
    ...(style.padding_x_pt === undefined ? {} : { padding_x_pt: value }),
  };
}

type EditorPanelRect = Pick<DOMRect, 'top' | 'right' | 'width' | 'height' | 'bottom'>;

export function getInlineTableEditorPosition(
  anchor: EditorPanelRect,
  panel: Pick<DOMRect, 'width' | 'height'>,
  viewport: { width: number; height: number },
): CSSProperties {
  const margin = 16;
  const gap = 8;
  const maxLeft = Math.max(margin, viewport.width - margin - panel.width);
  const left = Math.min(Math.max(margin, anchor.right - panel.width), maxLeft);
  const maxTop = Math.max(margin, viewport.height - margin - panel.height);
  const belowAnchor = anchor.bottom + gap;
  const fitsBelow = belowAnchor + panel.height <= viewport.height - margin;
  const aboveAnchor = anchor.top - gap - panel.height;
  const top = fitsBelow ? belowAnchor : Math.max(margin, Math.min(aboveAnchor, maxTop));

  return { position: 'fixed', left, right: 'auto', top, bottom: 'auto' };
}

function tableRowStyle(style: Style): CSSProperties {
  return {
    ...cssStyle(style),
    height: style.min_row_height_pt === undefined ? undefined : `${style.min_row_height_pt}pt`,
  };
}

type RepeatPresentation = NonNullable<PrintLayout['repeat_styles']>[string];
type RepeatPresentationRow = NonNullable<RepeatPresentation['rows']>[number];
type RepeatPresentationRegion = RepeatPresentationRow['regions'][number];
type RepeatPresentationStackRegion = NonNullable<RepeatPresentationRegion['stack_regions']>[number];
type RepeatPresentationRegionStyle = Omit<
  RepeatPresentationRegion,
  'block_ids' | 'stack_regions' | 'width_pct'
>;
type RepeatPresentationRenderedStackRegion = Omit<RepeatPresentationStackRegion, 'block_ids'> & {
  blocks: BoundBlock[];
};
type RepeatPresentationRenderedRegion = RepeatPresentationRegionStyle & {
  width_pct: RepeatPresentationRegion['width_pct'];
  blocks: BoundBlock[];
  stack_regions?: RepeatPresentationRenderedStackRegion[];
};

function repeatRegionStyle(region: RepeatPresentationRegionStyle): CSSProperties {
  const hasBorder =
    region.border_color !== undefined &&
    region.border_width_pt !== undefined &&
    region.border_width_pt > 0 &&
    region.border_style !== 'none';
  const hasLeftRule =
    region.left_rule_color !== undefined &&
    region.left_rule_width_pt !== undefined &&
    region.left_rule_width_pt > 0;
  const boundedLeftRule = hasLeftRule && region.left_rule_height_pt !== undefined;
  const fullHeightLeftRule = hasLeftRule && !boundedLeftRule;
  const declaredInlinePadding = region.padding_x_pt ?? region.padding_pt ?? 0;

  return {
    backgroundColor: region.background,
    borderColor: hasBorder ? region.border_color : undefined,
    borderStyle: hasBorder ? (region.border_style ?? 'solid') : undefined,
    borderWidth: hasBorder ? `${region.border_width_pt}pt` : undefined,
    borderRadius:
      region.corner_radius_pt === undefined ? undefined : `${region.corner_radius_pt}pt`,
    borderInlineStartColor: fullHeightLeftRule ? region.left_rule_color : undefined,
    borderInlineStartStyle: fullHeightLeftRule ? 'solid' : undefined,
    borderInlineStartWidth: fullHeightLeftRule ? `${region.left_rule_width_pt}pt` : undefined,
    paddingInlineStart: fullHeightLeftRule
      ? `max(0pt, calc(${declaredInlinePadding}pt - ${region.left_rule_width_pt}pt))`
      : undefined,
    '--flow-region-padding': region.padding_pt === undefined ? undefined : `${region.padding_pt}pt`,
    '--flow-region-padding-inline':
      region.padding_x_pt === undefined ? undefined : `${region.padding_x_pt}pt`,
    '--flow-region-min-height':
      region.min_height_pt === undefined ? undefined : `${region.min_height_pt}pt`,
    marginBlockEnd:
      region.flow === 'inline' && region.inline_space_after_pt !== undefined
        ? `${region.inline_space_after_pt}pt`
        : undefined,
  } as CSSProperties;
}

function repeatRegionHasBoundedLeftRule(
  region: RepeatPresentationRegionStyle | RepeatPresentationStackRegion,
): boolean {
  return Boolean(
    region.left_rule_color &&
      region.left_rule_width_pt !== undefined &&
      region.left_rule_width_pt > 0 &&
      region.left_rule_height_pt !== undefined,
  );
}

function repeatLeftRuleClipStyle(
  region: RepeatPresentationRegionStyle | RepeatPresentationStackRegion,
): CSSProperties {
  return { inlineSize: `${region.left_rule_width_pt}pt` };
}

function repeatLeftRuleDecorationStyle(
  region: RepeatPresentationRegionStyle | RepeatPresentationStackRegion,
): CSSProperties {
  return {
    insetInlineStart: 0,
    insetBlockStart: `${region.left_rule_top_pt ?? 0}pt`,
    inlineSize: '100%',
    blockSize: `${region.left_rule_height_pt}pt`,
    backgroundColor: region.left_rule_color,
  };
}

function repeatItemStyle(style: RepeatPresentation, separatorBefore: boolean): CSSProperties {
  const hasBorder =
    style.border_color !== undefined &&
    style.border_width_pt !== undefined &&
    style.border_width_pt > 0 &&
    style.border_style !== 'none';
  const hasLeftRule =
    style.left_rule_color !== undefined &&
    style.left_rule_width_pt !== undefined &&
    style.left_rule_width_pt > 0;
  const hasSeparator =
    separatorBefore &&
    style.separator_color !== undefined &&
    style.separator_width_pt !== undefined &&
    style.separator_width_pt > 0;

  return {
    backgroundColor: style.background,
    boxSizing: 'border-box',
    gap: style.gap_pt === undefined ? undefined : `${style.gap_pt}pt`,
    minHeight: style.min_height_pt === undefined ? undefined : `${style.min_height_pt}pt`,
    padding: style.padding_pt === undefined ? undefined : `${style.padding_pt}pt`,
    borderColor: hasBorder ? style.border_color : undefined,
    borderStyle: hasBorder ? (style.border_style ?? 'solid') : undefined,
    borderWidth: hasBorder ? `${style.border_width_pt}pt` : undefined,
    borderRadius: style.corner_radius_pt === undefined ? undefined : `${style.corner_radius_pt}pt`,
    borderInlineStartColor: hasLeftRule ? style.left_rule_color : undefined,
    borderInlineStartStyle: hasLeftRule ? 'solid' : undefined,
    borderInlineStartWidth: hasLeftRule ? `${style.left_rule_width_pt}pt` : undefined,
    borderBlockStartColor: hasSeparator ? style.separator_color : undefined,
    borderBlockStartStyle: hasSeparator ? 'solid' : undefined,
    borderBlockStartWidth: hasSeparator ? `${style.separator_width_pt}pt` : undefined,
  };
}

function EditableText({
  edit,
  target,
  text,
  label,
  heading,
  documentTitle,
  reservedHeight,
}: {
  edit: FlowEditing;
  target: EditTarget;
  text: string;
  label: string;
  heading?: boolean;
  documentTitle?: boolean;
  reservedHeight?: string;
}) {
  const value = getAuthoredValue(edit.body, target);
  if (typeof value === 'boolean') {
    return (
      <input
        aria-label={label}
        type="checkbox"
        checked={value}
        style={reservedHeight ? { minHeight: reservedHeight } : undefined}
        onChange={(event) =>
          edit.onChange(setAuthoredValue(edit.body, target, event.target.checked))
        }
      />
    );
  }
  if (typeof value === 'number') {
    return (
      <input
        aria-label={label}
        type="number"
        value={value}
        style={reservedHeight ? { minHeight: reservedHeight } : undefined}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (Number.isSafeInteger(next)) edit.onChange(setAuthoredValue(edit.body, target, next));
        }}
      />
    );
  }
  return (
    <textarea
      aria-label={label}
      className={
        heading
          ? documentTitle
            ? 'flow-heading-input flow-paper-title-input'
            : 'flow-heading-input'
          : undefined
      }
      style={reservedHeight ? { minHeight: reservedHeight } : undefined}
      rows={1}
      maxLength={20000}
      value={value ?? text}
      onChange={(event) => edit.onChange(setAuthoredValue(edit.body, target, event.target.value))}
    />
  );
}

function styleChange(edit: FlowEditing, target: StyleTarget, changes: Partial<Style>) {
  edit.onChange(setDocumentStyle(edit.body, target, changes));
}

type CellStyleSection = 'alignment' | 'font' | 'borders' | 'fill';

function StyleNumber({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const [input, setInput] = useState(String(value));
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={input}
        onChange={(event) => setInput(event.target.value)}
        onBlur={() => {
          const next = Number(input);
          if (input.trim() === '' || !Number.isFinite(next) || next < min || next > max) {
            setInput(String(value));
            return;
          }
          if (next !== value) onChange(next);
        }}
      />
    </label>
  );
}

function CellStyle({
  edit,
  target,
  style,
  section,
}: {
  edit: FlowEditing;
  target: StyleTarget;
  style: Style;
  section?: CellStyleSection;
}) {
  const fields = (
    <>
      {(!section || section === 'alignment') && (
        <>
          <label>
            가로 정렬
            <select
              value={style.text_align ?? 'left'}
              onChange={(event) => {
                const value = event.target.value;
                if (
                  value === 'left' ||
                  value === 'center' ||
                  value === 'right' ||
                  value === 'justify'
                )
                  styleChange(edit, target, { text_align: value });
              }}
            >
              <option value="left">왼쪽</option>
              <option value="center">가운데</option>
              <option value="right">오른쪽</option>
              <option value="justify">양쪽</option>
            </select>
          </label>
          <label>
            세로 정렬
            <select
              value={style.vertical_align ?? 'top'}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'top' || value === 'middle' || value === 'bottom')
                  styleChange(edit, target, { vertical_align: value });
              }}
            >
              <option value="top">위</option>
              <option value="middle">가운데</option>
              <option value="bottom">아래</option>
            </select>
          </label>
          <StyleNumber
            label="안쪽 여백"
            min={0}
            max={24}
            step={0.5}
            value={style.padding_pt ?? 3}
            onChange={(value) => styleChange(edit, target, tablePaddingChange(style, value))}
          />
        </>
      )}
      {(!section || section === 'font') && (
        <>
          <label>
            글자 색
            <input
              type="color"
              value={style.foreground ?? '#142b42'}
              onChange={(event) => styleChange(edit, target, { foreground: event.target.value })}
            />
          </label>
          <StyleNumber
            label="글자 크기"
            min={8}
            max={36}
            step={0.5}
            value={style.font_size_pt ?? 11}
            onChange={(value) => styleChange(edit, target, { font_size_pt: value })}
          />
          <StyleNumber
            label="행간"
            min={1}
            max={3}
            step={0.1}
            value={style.line_height ?? 1.4}
            onChange={(value) => styleChange(edit, target, { line_height: value })}
          />
          <label>
            <input
              type="checkbox"
              checked={style.bold ?? false}
              onChange={(event) => styleChange(edit, target, { bold: event.target.checked })}
            />
            굵게
          </label>
        </>
      )}
      {(!section || section === 'borders') && (
        <>
          <StyleNumber
            label="테두리 두께"
            min={0}
            max={4}
            step={0.25}
            value={style.border_width_pt ?? 1}
            onChange={(value) => styleChange(edit, target, { border_width_pt: value })}
          />
          <label>
            테두리 유형
            <select
              value={style.border_style === 'none' ? 'none' : 'solid'}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'solid' || value === 'none')
                  styleChange(edit, target, { border_style: value });
              }}
            >
              <option value="solid">실선</option>
              <option value="none">없음</option>
            </select>
          </label>
          <label>
            테두리 색
            <input
              type="color"
              value={style.border_color ?? '#c9d3dc'}
              onChange={(event) => styleChange(edit, target, { border_color: event.target.value })}
            />
          </label>
        </>
      )}
      {(!section || section === 'fill') && (
        <label>
          배경 색
          <input
            type="color"
            value={style.background ?? '#ffffff'}
            onChange={(event) => styleChange(edit, target, { background: event.target.value })}
          />
        </label>
      )}
    </>
  );
  if (section) return <div className="flow-cell-styles">{fields}</div>;
  return (
    <details>
      <summary>셀 스타일</summary>
      <div className="flow-cell-styles">{fields}</div>
    </details>
  );
}

type Provenance = Record<string, Evidence>;

type TableFormatTab = 'rows-columns' | 'alignment' | 'font' | 'borders' | 'fill';

const tableFormatTabs: Array<{ id: TableFormatTab; label: string }> = [
  { id: 'rows-columns', label: '행·열' },
  { id: 'alignment', label: '맞춤' },
  { id: 'font', label: '글자' },
  { id: 'borders', label: '테두리' },
  { id: 'fill', label: '채우기' },
];

function TableEditorHeader({ titleId, onClose }: { titleId: string; onClose: () => void }) {
  return (
    <header className="flow-table-editor-dialog-header">
      <h2 id={titleId}>표 서식 설정</h2>
      <button
        className="flow-table-editor-dialog-close"
        type="button"
        aria-label="서식 창 닫기"
        onClick={onClose}
      >
        ×
      </button>
    </header>
  );
}

function TableEditorFooter({
  onCancel,
  onApply,
  disabled,
}: {
  onCancel: () => void;
  onApply: () => void;
  disabled: boolean;
}) {
  return (
    <footer className="flow-table-editor-dialog-footer">
      <button type="button" onClick={onCancel}>
        취소
      </button>
      <button type="button" onClick={onApply} disabled={disabled}>
        적용
      </button>
    </footer>
  );
}

function TableEditorTools({
  block,
  edit,
  showCellStyle,
  presentation = 'inline',
  hiddenColumnIds = [],
  tableLayout,
}: {
  block: BoundBlock;
  edit: FlowEditing;
  showCellStyle?: boolean;
  presentation?: 'inline' | 'dialog';
  hiddenColumnIds?: readonly string[];
  tableLayout?: TablePrintLayout;
}) {
  const [rowPosition, setRowPosition] = useState(0);
  const [columnPosition, setColumnPosition] = useState(0);
  const [activeTab, setActiveTab] = useState<TableFormatTab>('rows-columns');
  const [pendingColumnIndex, setPendingColumnIndex] = useState<number | null>(null);
  const columnWarningRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (pendingColumnIndex === null) return;
    columnWarningRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    columnWarningRef.current?.focus({ preventScroll: true });
  }, [pendingColumnIndex]);
  const tabListId = useId();
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const patch = tablePatchFor(block, edit.body);
  const columnOrder = patch.column_order;
  const visibleColumnOrder = columnOrder.filter((id) => !hiddenColumnIds.includes(id));
  const rowOrder = patch.row_order;
  const columns = new Map([...block.columns, ...patch.added_columns].map((c) => [c.id, c]));
  function requestColumnAddition(index: number, button: HTMLButtonElement) {
    const candidate = addTableItem(edit.body, patch, 'column', index);
    const next = tablePatchFor(block, candidate);
    const nextColumns = new Map([...block.columns, ...next.added_columns].map((c) => [c.id, c]));
    const displayed = displayColumns(
      next.column_order.filter((id) => !hiddenColumnIds.includes(id)),
      nextColumns,
      tableLayout,
    );
    const widths = measureTableColumns(
      displayed.map(
        (column) =>
          candidate.layout_patch.styles.find(
            ({ target }) =>
              target.kind === 'column' &&
              target.table_id === block.id &&
              column.members.includes(target.column_id),
          )?.style.column_width_pct ??
          column.width ??
          100 / displayed.length,
      ),
    );
    const viewport = button
      .closest('.flow-block')
      ?.querySelector<HTMLElement>('[data-report-table-viewport]');
    const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (viewport && widths.minimumWidthRem * rootFontSize > viewport.clientWidth + 1) {
      setPendingColumnIndex(index);
      return;
    }
    edit.onChange(candidate);
  }
  const definition = findTableDefinition(edit.spec, block);
  const protectedColumns = new Set([
    ...protectedTableColumns(block, patch, definition),
    ...hiddenColumnIds,
  ]);
  const protectedRows = protectedTableRows(block, patch, definition);
  const authoredRowSetId =
    definition?.row_source.origin === 'authored' ? definition.row_source.field_id : undefined;
  const effectiveRow = Math.min(rowPosition, Math.max(rowOrder.length - 1, 0));
  const effectiveColumn = Math.min(columnPosition, Math.max(visibleColumnOrder.length - 1, 0));
  const rowId = rowOrder[effectiveRow];
  const columnId = visibleColumnOrder[effectiveColumn];
  const custom = patch.custom_cells.find(
    (cell) => cell.row_id === rowId && cell.column_id === columnId,
  );
  const selectedRowIsProtected = Boolean(rowId && protectedRows.has(rowId));
  const columnIndex = columnId ? columnOrder.indexOf(columnId) : columnOrder.length;
  const rowStyle = edit.body.layout_patch.styles.find(
    ({ target }) =>
      target.kind === 'row' && target.table_id === block.id && target.row_id === rowId,
  )?.style;
  const headerStyle = edit.body.layout_patch.styles.find(
    ({ target }) =>
      target.kind === 'column' && target.table_id === block.id && target.column_id === columnId,
  )?.style;

  const boundCell = block.cells.find(
    (cell) => cell.row_id === rowId && cell.column_id === columnId,
  );
  const cellOverride = edit.body.layout_patch.styles.find(
    ({ target }) =>
      target.kind === 'cell' &&
      target.table_id === block.id &&
      target.row_id === rowId &&
      target.column_id === columnId,
  )?.style;
  const cellStyle = { ...boundCell?.style, ...cellOverride };
  const selectedCellTarget: EditTarget | null =
    boundCell?.editable && boundCell.role === 'authored'
      ? boundCell.edit_target
      : !boundCell && custom
        ? { kind: 'custom_cell', field_id: custom.authored_field_id }
        : null;
  const selectedValue = selectedCellTarget
    ? getAuthoredValue(edit.body, selectedCellTarget)
    : boundCell?.text;
  const selectedFactPrefix = boundCell?.fact_prefix?.text;
  const previewText =
    selectedValue === undefined || selectedValue === null
      ? '빈 셀'
      : typeof selectedValue === 'boolean'
        ? selectedValue
          ? '☑'
          : '□'
        : String(selectedValue);
  const selectedColumnTitle = columnId ? columns.get(columnId)?.title || '열' : '열 없음';

  const rowSelector = (
    <label>
      편집할 행
      <select
        value={rowId ?? ''}
        onChange={(event) => setRowPosition(rowOrder.indexOf(event.target.value))}
      >
        {rowOrder.length === 0 && <option value="">행 없음</option>}
        {rowOrder.map((id, index) => (
          <option key={id} value={id}>
            {index + 1}행
          </option>
        ))}
      </select>
    </label>
  );
  const rowActions = (
    <div className="flow-table-axis-actions">
      <button
        type="button"
        disabled={rowOrder.length >= 1000}
        onClick={() =>
          edit.onChange(addTableItem(edit.body, patch, 'row', effectiveRow, protectedColumns))
        }
      >
        선택 행 앞에 추가
      </button>
      <button
        type="button"
        disabled={rowOrder.length >= 1000}
        onClick={() =>
          edit.onChange(addTableItem(edit.body, patch, 'row', effectiveRow + 1, protectedColumns))
        }
      >
        선택 행 뒤에 추가
      </button>
      <button
        type="button"
        disabled={!rowId || selectedRowIsProtected}
        onClick={() =>
          edit.onChange(removeTableItem(edit.body, patch, 'row', rowId, authoredRowSetId))
        }
      >
        선택 행 삭제
      </button>
    </div>
  );
  const columnSelector = (
    <label>
      편집할 열
      <select
        value={columnId ?? ''}
        onChange={(event) => setColumnPosition(visibleColumnOrder.indexOf(event.target.value))}
      >
        {visibleColumnOrder.length === 0 && <option value="">열 없음</option>}
        {visibleColumnOrder.map((id, index) => (
          <option key={id} value={id}>
            {columns.get(id)?.title || `열 ${index + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
  const columnTitle =
    columnId && patch.added_columns.some((column) => column.id === columnId) ? (
      <label>
        추가 열 제목
        <input
          value={columns.get(columnId)?.title ?? ''}
          maxLength={200}
          onChange={(event) =>
            edit.onChange(renameAddedColumn(edit.body, patch, columnId, event.target.value))
          }
        />
      </label>
    ) : null;
  const columnActions = (
    <div className="flow-table-axis-actions">
      <button
        type="button"
        disabled={columnOrder.length >= 32}
        onClick={(event) => requestColumnAddition(columnIndex, event.currentTarget)}
      >
        선택 열 앞에 추가
      </button>
      <button
        type="button"
        disabled={columnOrder.length >= 32}
        onClick={(event) => requestColumnAddition(columnIndex + 1, event.currentTarget)}
      >
        선택 열 뒤에 추가
      </button>
      <button
        type="button"
        disabled={!columnId || protectedColumns.has(columnId)}
        onClick={() => edit.onChange(removeTableItem(edit.body, patch, 'column', columnId))}
      >
        선택 열 삭제
      </button>
      {pendingColumnIndex !== null && (
        <section
          className="flow-table-column-warning"
          ref={columnWarningRef}
          tabIndex={-1}
          role="alert"
          aria-label="열 추가 시 지면 폭 경고"
        >
          <p>
            열을 추가하면 표가 지면 폭을 넘어 가로 스크롤이 필요할 수 있습니다. 보고서 폭은
            고정되며, PDF에서는 줄바꿈으로 페이지가 늘어날 수 있습니다.
          </p>
          <button
            type="button"
            onClick={() => {
              edit.onChange(
                addTableItem(
                  edit.body,
                  tablePatchFor(block, edit.body),
                  'column',
                  pendingColumnIndex,
                ),
              );
              setPendingColumnIndex(null);
            }}
          >
            계속 추가
          </button>
          <button type="button" onClick={() => setPendingColumnIndex(null)}>
            열 추가 취소
          </button>
        </section>
      )}
    </div>
  );
  const dimensionControls = (
    <div className="flow-table-dialog-settings">
      {rowId && (
        <StyleNumber
          key={`row-height:${rowId}:${rowStyle?.min_row_height_pt ?? 0}`}
          label="선택 행 최소 높이"
          min={0}
          max={200}
          step={1}
          value={rowStyle?.min_row_height_pt ?? 0}
          onChange={(value) =>
            styleChange(
              edit,
              { kind: 'row', table_id: block.id, row_id: rowId },
              { min_row_height_pt: value },
            )
          }
        />
      )}
      {columnId && (
        <StyleNumber
          key={`column-width:${columnId}:${headerStyle?.column_width_pct ?? 10}`}
          label="선택 열 너비(%)"
          min={1}
          max={100}
          step={1}
          value={headerStyle?.column_width_pct ?? 10}
          onChange={(value) =>
            styleChange(
              edit,
              { kind: 'column', table_id: block.id, column_id: columnId },
              { column_width_pct: value },
            )
          }
        />
      )}
    </div>
  );
  const styleTarget: StyleTarget | null =
    rowId && columnId
      ? { kind: 'cell', table_id: block.id, row_id: rowId, column_id: columnId }
      : null;

  if (presentation === 'dialog') {
    const activeIndex = tableFormatTabs.findIndex(({ id }) => id === activeTab);
    const styleSection: CellStyleSection | undefined =
      activeTab === 'rows-columns' ? undefined : activeTab;
    const tabPanelId = `${tabListId}-panel`;
    return (
      <div className="flow-table-dialog-workspace">
        <div
          className="flow-table-format-tabs"
          role="tablist"
          aria-label="표 서식 항목"
          onKeyDown={(event) => {
            let nextIndex = activeIndex;
            if (event.key === 'ArrowRight') nextIndex = (activeIndex + 1) % tableFormatTabs.length;
            else if (event.key === 'ArrowLeft')
              nextIndex = (activeIndex - 1 + tableFormatTabs.length) % tableFormatTabs.length;
            else if (event.key === 'Home') nextIndex = 0;
            else if (event.key === 'End') nextIndex = tableFormatTabs.length - 1;
            else return;
            event.preventDefault();
            setActiveTab(tableFormatTabs[nextIndex].id);
            tabButtonRefs.current[nextIndex]?.focus();
          }}
        >
          {tableFormatTabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(element) => {
                tabButtonRefs.current[index] = element;
              }}
              id={`${tabListId}-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={tabPanelId}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <aside className="flow-table-dialog-selection" aria-label="표 행과 열 선택">
          <h3 className="flow-table-dialog-selection-title">선택 영역</h3>
          {rowSelector}
          {rowActions}
          {columnSelector}
          {columnTitle}
          {columnActions}
        </aside>
        <div className="flow-table-dialog-main">
          <p className="flow-table-editor-context">
            {block.title || '보고서 표'} · {rowId ? `${effectiveRow + 1}행` : '행 없음'} ·{' '}
            {selectedColumnTitle}
          </p>
          <section className="flow-format-preview-card" aria-label="표 서식 미리 보기">
            <div className="flow-format-preview-heading">
              <strong>미리 보기</strong>
              <span>● 실시간 반영</span>
            </div>
            <output
              className={`flow-format-preview${selectedFactPrefix ? ' flow-format-preview-has-fact-prefix' : ''}`}
              style={cssStyle(cellStyle)}
              aria-live="polite"
            >
              {selectedFactPrefix && (
                <LockedValue
                  value={selectedFactPrefix}
                  label={`${selectedColumnTitle} 잠금 기준`}
                />
              )}
              <span>{previewText}</span>
            </output>
          </section>
          <section
            id={tabPanelId}
            className="flow-table-dialog-tab-panel"
            role="tabpanel"
            aria-labelledby={`${tabListId}-${activeTab}`}
          >
            {activeTab === 'rows-columns' ? (
              dimensionControls
            ) : styleTarget ? (
              <CellStyle
                edit={edit}
                target={styleTarget}
                style={cellStyle}
                section={styleSection}
              />
            ) : (
              <p>서식을 편집할 셀을 선택합니다.</p>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="flow-table-controls">
      {rowSelector}
      {rowActions}
      {columnSelector}
      {columnTitle}
      {columnActions}
      {dimensionControls}
      {showCellStyle && styleTarget && (
        <CellStyle edit={edit} target={styleTarget} style={cellStyle} />
      )}
    </div>
  );
}

type TableEditorMode = 'A' | 'B';

type TablePrintLayout = NonNullable<PrintLayout['tables']>[string];

function displayColumns(
  order: string[],
  columnTitles: ReadonlyMap<string, { title: string }>,
  layout?: TablePrintLayout,
) {
  const visible = new Set(order);
  const groupsByColumn = new Map(
    (layout?.column_groups ?? []).flatMap((group) =>
      group.column_ids.map((id) => [id, group] as const),
    ),
  );
  const displayedGroups = new Set<string>();
  return order.flatMap((id) => {
    const group = groupsByColumn.get(id);
    if (!group) {
      return [
        {
          key: `column:${id}`,
          title: columnTitles.get(id)?.title || `열 ${order.indexOf(id) + 1}`,
          width: layout?.column_widths_pct?.[id],
          members: [id],
        },
      ];
    }
    if (displayedGroups.has(group.id)) return [];
    displayedGroups.add(group.id);
    const members = group.column_ids.filter((member) => visible.has(member));
    if (members.length === 0) return [];
    return [
      {
        key: `group:${group.id}`,
        title: group.title,
        width: group.width_pct,
        members,
      },
    ];
  });
}

function BoundTable({
  block,
  edit,
  layout,
  legacyD04,
  blockStyle,
  editorMode,
  editorOpen,
  continuationHostVisible,
  suppressSpaceAfter,
  onToggleEditor,
  onCloseEditor,
}: {
  block: BoundBlock;
  edit?: FlowEditing;
  layout?: PrintLayout;
  legacyD04?: boolean;
  blockStyle: Style;
  editorMode?: TableEditorMode;
  editorOpen?: boolean;
  continuationHostVisible?: boolean;
  suppressSpaceAfter?: boolean;
  onToggleEditor?: () => void;
  onCloseEditor?: () => void;
}) {
  const triggerId = useId();
  const panelId = `${triggerId}-panel`;
  const dialogTitleId = `${triggerId}-dialog-title`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wasEditorOpen = useRef(false);
  const [editorDraft, setEditorDraft] = useState<EditableBodyV2 | null>(null);
  const [inlinePanelPosition, setInlinePanelPosition] = useState<CSSProperties>();
  const showInlineEditor = Boolean(edit && editorMode === 'A' && editorOpen);
  const showDialogEditor = Boolean(edit && editorMode === 'B' && editorOpen);
  const draftEdit: FlowEditing | undefined =
    edit && editorDraft ? { ...edit, body: editorDraft, onChange: setEditorDraft } : undefined;

  useLayoutEffect(() => {
    if (!showInlineEditor) {
      setInlinePanelPosition(undefined);
      return;
    }

    const updateInlinePanelPosition = () => {
      const anchor = triggerRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!anchor || !panel) return;
      setInlinePanelPosition(
        getInlineTableEditorPosition(anchor, panel, {
          width: window.innerWidth,
          height: window.innerHeight,
        }),
      );
    };

    updateInlinePanelPosition();
    const panelElement = panelRef.current;
    const resizeObserver =
      panelElement && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateInlinePanelPosition)
        : undefined;
    if (panelElement) resizeObserver?.observe(panelElement);
    window.addEventListener('resize', updateInlinePanelPosition);
    window.addEventListener('scroll', updateInlinePanelPosition, true);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateInlinePanelPosition);
      window.removeEventListener('scroll', updateInlinePanelPosition, true);
    };
  }, [showInlineEditor]);

  const closeTableEditor = useCallback(() => {
    setEditorDraft(null);
    onCloseEditor?.();
  }, [onCloseEditor]);

  function toggleTableEditor() {
    if (editorOpen) {
      closeTableEditor();
      return;
    }
    if (edit) setEditorDraft(structuredClone(edit.body));
    onToggleEditor?.();
  }

  function applyEditorDraft() {
    if (edit) commitTableEditorDraft(editorDraft, edit.onChange);
    closeTableEditor();
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showDialogEditor && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>('.flow-table-editor-dialog-close')?.focus();
    } else if (!showDialogEditor && dialog.open) {
      dialog.close();
    }
  }, [showDialogEditor]);

  useEffect(() => {
    if (showInlineEditor) {
      panelRef.current?.querySelector<HTMLElement>('select, button, input')?.focus();
    } else if (wasEditorOpen.current && !editorOpen) {
      triggerRef.current?.focus();
    }
    wasEditorOpen.current = Boolean(editorOpen);
  }, [editorOpen, showInlineEditor]);

  useEffect(() => {
    if (!showInlineEditor) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      closeTableEditor();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [closeTableEditor, showInlineEditor]);

  useEffect(() => {
    if (!editorOpen) setEditorDraft(null);
  }, [editorOpen]);

  const patch = edit ? tablePatchFor(block, edit.body) : undefined;
  const columnOrder = patch?.column_order ?? block.columns.map((column) => column.id);
  const rowOrder = patch?.row_order ?? block.row_ids;
  const columns = new Map(
    [...block.columns, ...(patch?.added_columns || [])].map((c) => [c.id, c]),
  );
  const cells = new Map(block.cells.map((cell) => [`${cell.row_id}\u0000${cell.column_id}`, cell]));
  const rowSeparators = new Map((block.row_separators ?? []).map((item) => [item.row_id, item]));
  const authoredCells = new Map(
    patch?.custom_cells.map((cell) => [`${cell.row_id}\u0000${cell.column_id}`, cell]),
  );
  const addedRows = new Set(patch?.added_row_ids);
  const definition = findTableDefinition(edit?.spec, block);
  const tableLayout = layout?.tables?.[block.id];
  const continuationLayout =
    tableLayout?.continuation_of && continuationHostVisible
      ? layout?.tables?.[tableLayout.continuation_of]
      : undefined;
  const suppressHeader = Boolean(
    tableLayout?.suppress_header &&
      (!tableLayout.continuation_of ||
        (continuationHostVisible && !continuationLayout?.suppress_header)),
  );
  const headerStyle = { ...continuationLayout?.header_style, ...tableLayout?.header_style };
  const displayTableLayout = continuationLayout
    ? {
        ...continuationLayout,
        ...tableLayout,
        column_groups: tableLayout?.column_groups ?? continuationLayout.column_groups,
        column_widths_pct: tableLayout?.column_widths_pct ?? continuationLayout.column_widths_pct,
      }
    : tableLayout;
  const tableOverride = edit?.body.layout_patch.styles.find(
    ({ target }) => target.kind === 'table' && target.table_id === block.id,
  )?.style;
  const tableCellOverride = { ...tableOverride };
  if (tableLayout?.space_after_pt !== undefined || suppressSpaceAfter)
    delete tableCellOverride.space_after_pt;
  const displayStyle = { ...blockStyle, ...tableOverride };
  const headerPadding =
    displayStyle.padding_x_pt === undefined ? {} : tableCellPadding(displayStyle);
  function sharedTransposeColumnBackground(column: string): string | undefined {
    if (!rowOrder.length) return undefined;

    const backgrounds = rowOrder.map((row) => cellStyle(row, column).background);
    const firstBackground = backgrounds[0];
    if (typeof firstBackground !== 'string' || !firstBackground.trim()) return undefined;

    const normalizedBackground = firstBackground.trim().toLowerCase();
    const allMatch = backgrounds.every(
      (background) =>
        typeof background === 'string' &&
        background.trim() !== '' &&
        background.trim().toLowerCase() === normalizedBackground,
    );
    return allMatch ? firstBackground : undefined;
  }
  function transposeRowLabelStyle(column: string): CSSProperties {
    const specified = tableLayout?.transpose_row_label_style;
    const sharedBackground =
      tableLayout?.transpose_inherit_column_background === true
        ? sharedTransposeColumnBackground(column)
        : undefined;
    const override = edit?.body.layout_patch.styles.find(
      ({ target }) =>
        target.kind === 'column' && target.table_id === block.id && target.column_id === column,
    )?.style;
    return {
      ...cssStyle({
        ...headerStyle,
        ...(sharedBackground ? { background: sharedBackground } : {}),
        ...specified,
        ...override,
      }),
      ...headerPadding,
      ...tableCellPadding({
        ...(displayStyle.padding_x_pt === undefined ? {} : displayStyle),
        ...specified,
        ...override,
      }),
    };
  }
  const hiddenColumnIds = new Set(tableLayout?.hidden_column_ids ?? []);
  if (legacyD04 && block.id === 'b_documents') hiddenColumnIds.add('doc_id');
  const protectedColumns = new Set([
    ...(patch ? protectedTableColumns(block, patch, definition) : []),
    ...hiddenColumnIds,
  ]);
  const displayOrder = columnOrder.filter((column) => !hiddenColumnIds.has(column));
  const transposeHeader = tableLayout?.transpose_header_column;
  const transposeMinimumWidth =
    transposeHeader && rowOrder.length > TRANSPOSE_REFERENCE_RATINGS
      ? `max(${((rowOrder.length + 1) / (TRANSPOSE_REFERENCE_RATINGS + 1)) * 100}%, ${(rowOrder.length + 1) * TRANSPOSE_MOBILE_COLUMN_WIDTH_PX}px)`
      : undefined;
  const visualColumns = displayColumns(displayOrder, columns, displayTableLayout);
  const hasCustomCells =
    Boolean(patch?.custom_cells.length) ||
    block.cells.some((cell) => cell.edit_target?.kind === 'custom_cell');
  const columnSizing = measureTableColumns(
    visualColumns.map(
      ({ width, members }) =>
        edit?.body.layout_patch.styles.find(
          ({ target }) =>
            target.kind === 'column' &&
            target.table_id === block.id &&
            members.includes(target.column_id),
        )?.style.column_width_pct ??
        block.cells.find(
          (cell) => members.includes(cell.column_id) && cell.style.column_width_pct !== undefined,
        )?.style.column_width_pct ??
        width ??
        100 / visualColumns.length,
    ),
  );
  const TableViewport = layout ? 'section' : 'div';
  const viewportStyle = {
    ...cssStyle(displayStyle),
    padding: undefined,
    ...(tableLayout?.space_after_pt === undefined && !suppressSpaceAfter
      ? {}
      : { marginBlockEnd: undefined }),
  };
  const tableStyle = displayTableLayout
    ? ({
        '--flow-table-head': displayTableLayout.header_background,
        '--flow-table-head-ink': displayTableLayout.header_foreground,
        '--flow-table-border': displayTableLayout.border_color,
        '--flow-table-border-width':
          displayTableLayout.border_width_pt === undefined
            ? undefined
            : `${displayTableLayout.border_width_pt}pt`,
        '--flow-table-alternate': displayTableLayout.alternate_background,
        ...viewportStyle,
      } as CSSProperties)
    : viewportStyle;
  function cellStyle(row: string, column: string): Style {
    const cell = cells.get(`${row}\u0000${column}`);
    const columnOverride = edit?.body.layout_patch.styles.find(
      ({ target }) =>
        target.kind === 'column' && target.table_id === block.id && target.column_id === column,
    )?.style;
    const rowOverride = edit?.body.layout_patch.styles.find(
      ({ target }) =>
        target.kind === 'row' && target.table_id === block.id && target.row_id === row,
    )?.style;
    const override = edit?.body.layout_patch.styles.find(
      ({ target }) =>
        target.kind === 'cell' &&
        target.table_id === block.id &&
        target.row_id === row &&
        target.column_id === column,
    )?.style;
    return {
      ...cell?.style,
      ...tableCellOverride,
      ...columnOverride,
      ...rowOverride,
      ...override,
    };
  }
  function renderCell(
    row: string,
    column: string,
    index: number,
    grouped = false,
    individualPadding = false,
  ) {
    const key = `${row}\u0000${column}`;
    const cell = cells.get(key);
    const custom = authoredCells.get(key);
    const protectedCell = protectedColumns.has(column) && (custom || !cell || addedRows.has(row));
    const target: EditTarget | null =
      cell?.editable && cell.role === 'authored'
        ? cell.edit_target
        : !cell && custom
          ? { kind: 'custom_cell', field_id: custom.authored_field_id }
          : null;
    const style = cellStyle(row, column);
    const rowSeparator = rowSeparators.get(row);
    const canWrite = edit && target && !protectedCell;
    const isLocked = edit && !canWrite && (cell?.role === 'fact' || protectedCell);
    const factPrefix = cell?.fact_prefix?.text;
    const prefixLabel = `${columns.get(column)?.title || '표'} 잠금 기준`;
    const Cell = grouped ? 'div' : 'td';
    return (
      <Cell
        key={column}
        style={{
          ...cssStyle(style),
          ...tableCellPadding(style),
          ...(!grouped && rowSeparator
            ? {
                borderBlockStart: `${rowSeparator.width_pt}pt solid ${rowSeparator.color}`,
              }
            : {}),
          ...(grouped && !individualPadding ? { padding: 0, paddingInline: 0 } : {}),
        }}
        role={grouped ? 'group' : undefined}
        className={grouped ? 'flow-grouped-value' : undefined}
        aria-label={
          cell?.role === 'fact'
            ? `계산값 ${[factPrefix, cell.text].filter(Boolean).join('')}${layout && isLocked ? ' · 잠금' : ''}`
            : undefined
        }
        data-edit-role={canWrite ? 'authored' : isLocked ? 'locked' : undefined}
        data-has-fact-prefix={factPrefix ? 'true' : undefined}
      >
        {factPrefix && <LockedValue value={factPrefix} label={prefixLabel} />}
        {canWrite ? (
          <EditableText
            edit={edit}
            target={target}
            text={cell?.text ?? ''}
            label={`${index + 1}행 ${columns.get(column)?.title || `열 ${columnOrder.indexOf(column) + 1}`}`}
          />
        ) : cell?.role === 'fact' || isLocked ? (
          <LockedValue
            value={cell?.text ?? ''}
            label={columns.get(column)?.title}
            showEmpty={Boolean(isLocked)}
          />
        ) : (
          <span>{cell?.text}</span>
        )}
      </Cell>
    );
  }

  return (
    <>
      {edit ? (
        <div className="flow-table-edit-anchor">
          <button
            ref={triggerRef}
            id={triggerId}
            className="flow-table-edit-trigger"
            type="button"
            aria-label={`${block.title || '보고서 표'} 표 편집`}
            aria-expanded={Boolean(editorOpen)}
            aria-controls={
              editorOpen ? (editorMode === 'B' ? `${panelId}-dialog` : panelId) : undefined
            }
            onClick={toggleTableEditor}
          >
            <span aria-hidden="true">✎</span>
          </button>
          {showInlineEditor && (
            <section
              ref={panelRef}
              id={panelId}
              className="flow-table-inline-panel"
              style={inlinePanelPosition}
              aria-labelledby={dialogTitleId}
            >
              <TableEditorHeader titleId={dialogTitleId} onClose={closeTableEditor} />
              {draftEdit && (
                <TableEditorTools
                  block={block}
                  edit={draftEdit}
                  presentation="dialog"
                  hiddenColumnIds={[...hiddenColumnIds]}
                  tableLayout={displayTableLayout}
                />
              )}
              <TableEditorFooter
                onCancel={closeTableEditor}
                onApply={applyEditorDraft}
                disabled={!editorDraft}
              />
            </section>
          )}
          <dialog
            ref={dialogRef}
            id={`${panelId}-dialog`}
            className="flow-table-editor-dialog"
            aria-labelledby={dialogTitleId}
            onCancel={(event) => {
              event.preventDefault();
              closeTableEditor();
            }}
            onClose={() => {
              if (editorOpen) closeTableEditor();
              triggerRef.current?.focus();
            }}
          >
            <TableEditorHeader titleId={dialogTitleId} onClose={closeTableEditor} />
            {draftEdit && (
              <TableEditorTools
                block={block}
                edit={draftEdit}
                presentation="dialog"
                hiddenColumnIds={[...hiddenColumnIds]}
                tableLayout={displayTableLayout}
              />
            )}
            <TableEditorFooter
              onCancel={closeTableEditor}
              onApply={applyEditorDraft}
              disabled={!editorDraft}
            />
          </dialog>
        </div>
      ) : null}
      {!edit && (rowOrder.length === 0 || visualColumns.length === 0) ? (
        <p className="muted">표시할 항목이 없습니다.</p>
      ) : (
        <TableViewport
          className="flow-table-scroll"
          role={layout ? 'region' : undefined}
          aria-label={layout ? `${block.title || '보고서 표'} 스크롤` : undefined}
          tabIndex={layout ? 0 : undefined}
          data-row-rule={displayTableLayout?.row_rule}
          data-top-rule={displayTableLayout?.top_rule === true ? 'true' : undefined}
          data-has-data-rows={rowOrder.length > 0 ? 'true' : undefined}
          data-precise-row-rule={
            displayStyle.padding_x_pt !== undefined &&
            displayTableLayout?.row_rule === 'horizontal' &&
            displayTableLayout.border_width_pt !== undefined
              ? 'true'
              : undefined
          }
          data-alternate-start={displayTableLayout?.alternate_start ?? 'even'}
          data-report-table-viewport="true"
          data-table-continuation-of={tableLayout?.continuation_of}
          data-suppress-header={suppressHeader || undefined}
          data-has-added-columns={hasCustomCells ? 'true' : undefined}
          style={
            hasCustomCells
              ? ({
                  ...tableStyle,
                  '--flow-table-min-width': `${columnSizing.minimumWidthRem}rem`,
                } as CSSProperties)
              : tableStyle
          }
        >
          <table
            aria-label={block.title || '보고서 표'}
            style={transposeMinimumWidth ? { minWidth: transposeMinimumWidth } : undefined}
          >
            {transposeHeader && !displayOrder.includes(transposeHeader) ? (
              <tbody>
                <tr>
                  <td>표의 전치 기준 열을 표시할 수 없습니다.</td>
                </tr>
              </tbody>
            ) : transposeHeader ? (
              <>
                <thead className={suppressHeader ? 'flow-table-accessible-header' : undefined}>
                  <tr>
                    <th scope="col" style={{ ...cssStyle(headerStyle), ...headerPadding }}>
                      {columns.get(transposeHeader)?.title}
                    </th>
                    {rowOrder.map((row, index) => (
                      <th
                        scope="col"
                        key={row}
                        style={{
                          ...cssStyle(headerStyle),
                          ...headerPadding,
                          textAlign:
                            cellStyle(row, transposeHeader).text_align ?? headerStyle.text_align,
                        }}
                      >
                        {renderCell(row, transposeHeader, index, true)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayOrder
                    .filter((column) => column !== transposeHeader)
                    .map((column) => (
                      <tr key={column}>
                        <th
                          scope="row"
                          className="flow-transpose-row-label"
                          style={transposeRowLabelStyle(column)}
                        >
                          {columns.get(column)?.title}
                        </th>
                        {rowOrder.map((row, index) => renderCell(row, column, index))}
                      </tr>
                    ))}
                </tbody>
              </>
            ) : (
              <>
                <colgroup>
                  {visualColumns.map(({ key }, columnIndex) => {
                    const columnStyle = edit?.body.layout_patch.styles.find(
                      ({ target }) =>
                        target.kind === 'column' &&
                        target.table_id === (tableLayout?.continuation_of ?? block.id) &&
                        visualColumns[columnIndex].members.includes(target.column_id),
                    )?.style;
                    return (
                      <col
                        key={key}
                        style={cssStyle({
                          ...columnStyle,
                          column_width_pct: hasCustomCells
                            ? columnSizing.percentages[columnIndex]
                            : (columnStyle?.column_width_pct ?? visualColumns[columnIndex].width),
                        })}
                      />
                    );
                  })}
                </colgroup>
                <thead className={suppressHeader ? 'flow-table-accessible-header' : undefined}>
                  <tr
                    style={{
                      height:
                        headerStyle.min_row_height_pt === undefined
                          ? undefined
                          : `${headerStyle.min_row_height_pt}pt`,
                    }}
                  >
                    {visualColumns.map(({ key, title, width, members }, columnIndex) => {
                      const columnStyle = edit?.body.layout_patch.styles.find(
                        ({ target }) =>
                          target.kind === 'column' &&
                          target.table_id === (tableLayout?.continuation_of ?? block.id) &&
                          members.includes(target.column_id),
                      )?.style;
                      const configuredAlignment =
                        displayTableLayout?.header_alignments?.[key.slice(key.indexOf(':') + 1)];
                      const columnAlignment =
                        configuredAlignment === undefined
                          ? columnStyle?.text_align
                          : edit?.body.layout_patch.styles.find(
                              ({ target, style }) =>
                                target.kind === 'column' &&
                                target.table_id === (tableLayout?.continuation_of ?? block.id) &&
                                members.includes(target.column_id) &&
                                style.text_align !== undefined,
                            )?.style.text_align;
                      return (
                        <th
                          key={key}
                          scope="col"
                          style={{
                            ...cssStyle({
                              vertical_align: headerStyle.vertical_align,
                              ...columnStyle,
                              text_align:
                                columnAlignment ?? configuredAlignment ?? headerStyle.text_align,
                              column_width_pct: hasCustomCells
                                ? columnSizing.percentages[columnIndex]
                                : (columnStyle?.column_width_pct ?? width),
                            }),
                            ...tableCellPadding(
                              displayStyle.padding_x_pt === undefined
                                ? (columnStyle ?? {})
                                : { ...displayStyle, ...columnStyle },
                            ),
                          }}
                        >
                          {title}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rowOrder.map((row, index) => {
                    const rowSeparator = rowSeparators.get(row);
                    const rowStyle: Style = {
                      ...(edit?.body.layout_patch.styles.find(
                        ({ target }) =>
                          target.kind === 'row' &&
                          target.table_id === block.id &&
                          target.row_id === row,
                      )?.style ?? {}),
                    };
                    rowStyle.min_row_height_pt ??= blockStyle.min_row_height_pt;
                    return (
                      <tr key={row} style={tableRowStyle(rowStyle)}>
                        {visualColumns.map(({ key, members }) => {
                          if (members.length === 1) return renderCell(row, members[0], index);
                          const individualPadding =
                            new Set(
                              members.map((member) =>
                                JSON.stringify([
                                  cellStyle(row, member).padding_pt,
                                  cellStyle(row, member).padding_x_pt,
                                ]),
                              ),
                            ).size > 1 ||
                            Boolean(
                              edit?.body.layout_patch.styles.some(
                                ({ target, style }) =>
                                  (style.padding_pt !== undefined ||
                                    style.padding_x_pt !== undefined) &&
                                  ((target.kind === 'cell' &&
                                    target.table_id === block.id &&
                                    target.row_id === row &&
                                    members.includes(target.column_id)) ||
                                    (target.kind === 'column' &&
                                      target.table_id === block.id &&
                                      members.includes(target.column_id))),
                              ),
                            );
                          const groupStyle = cellStyle(row, members[0]);
                          return (
                            <td
                              key={key}
                              className="flow-grouped-column"
                              style={{
                                padding: individualPadding ? 0 : cssStyle(groupStyle).padding,
                                ...(rowSeparator
                                  ? {
                                      borderBlockStart: `${rowSeparator.width_pt}pt solid ${rowSeparator.color}`,
                                    }
                                  : {}),
                                paddingInline: individualPadding
                                  ? 0
                                  : tableCellPadding(groupStyle).paddingInline,
                                verticalAlign: members
                                  .map((member) => cellStyle(row, member).vertical_align)
                                  .find((alignment) => alignment !== undefined),
                              }}
                            >
                              {members.map((member) =>
                                renderCell(row, member, index, true, individualPadding),
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </>
            )}
          </table>
        </TableViewport>
      )}
    </>
  );
}

function groupRepeatBlocks(blocks: BoundBlock[]) {
  const groups: Array<Array<{ block: BoundBlock; separator: string }>> = [];
  for (const block of blocks) {
    const separator = block.inline_separator;
    const previous = groups.at(-1)?.at(-1)?.block;
    if (separator !== undefined && block.kind === 'field' && previous?.kind === 'field') {
      groups[groups.length - 1].push({ block, separator });
    } else {
      groups.push([{ block, separator: '' }]);
    }
  }
  return groups;
}

function hideEmptyReadTable(block: BoundBlock, editing: boolean): boolean {
  return (
    !editing &&
    block.kind === 'table' &&
    block.empty_policy === 'hide' &&
    block.row_ids.length === 0
  );
}

function BoundBlockView({
  block,
  edit,
  layout,
  legacyD04,
  isDocumentTitle,
  editorMode,
  openEditorInstanceKey,
  onToggleEditor,
  onCloseEditor,
  editorInstancePath,
  visibleTableIds,
}: {
  block: BoundBlock;
  edit?: FlowEditing;
  layout?: PrintLayout;
  legacyD04?: boolean;
  isDocumentTitle?: boolean;
  editorMode?: TableEditorMode;
  openEditorInstanceKey?: string | null;
  onToggleEditor?: (instanceKey: string) => void;
  onCloseEditor?: () => void;
  editorInstancePath?: string;
  visibleTableIds?: ReadonlySet<string>;
}) {
  if (
    edit?.body.layout_patch.hidden_block_ids.includes(block.id) ||
    hideEmptyReadTable(block, Boolean(edit))
  )
    return null;
  const editorInstanceKey = editorInstancePath ? `${editorInstancePath}/${block.id}` : block.id;
  const target =
    block.kind === 'field' && block.content_role === 'authored' && block.editable
      ? block.edit_target
      : null;
  const heading = block.level === 'heading';
  const inlineLabel =
    block.kind === 'field' && 'label_placement' in block && block.label_placement === 'inline';
  const labelStyle = block.kind === 'field' ? layout?.label_styles?.[block.id] : undefined;
  const reservedHeightPt =
    block.kind === 'fixed' || block.kind === 'field'
      ? layout?.block_layouts?.[block.id]?.min_height_pt
      : undefined;
  const reservedHeight = reservedHeightPt === undefined ? undefined : `${reservedHeightPt}pt`;
  const editableField = edit && target;
  const lockedField = block.kind === 'field' && block.content_role === 'fact';
  const lockedRole = block.kind === 'fixed' || block.content_role === 'fixed' || lockedField;
  const editRole = editableField ? 'authored' : edit && lockedRole ? 'locked' : undefined;
  const blockOverride =
    layout &&
    edit?.body.layout_patch.styles.find(
      ({ target }) => target.kind === 'block' && target.block_id === block.id,
    )?.style;
  const blockStyle: Style = {
    ...block.style,
    ...layout?.block_styles?.[block.id],
    ...blockOverride,
  };
  const paragraphGap = blockStyle.paragraph_gap_pt;
  const separatedParagraphs =
    block.kind === 'field' && !heading && !isDocumentTitle && !inlineLabel && paragraphGap
      ? block.text.split(/\r?\n/)
      : undefined;
  const firstParagraphStyle = blockStyle.first_paragraph_style;
  const renderParagraphs = (locked: boolean) =>
    separatedParagraphs?.map((paragraph, index) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: 문단에는 독립 식별자가 없다.
        key={index}
        className="flow-paragraph"
        style={
          index === 0
            ? firstParagraphStyle
              ? cssStyle(firstParagraphStyle)
              : undefined
            : { marginBlockStart: `${paragraphGap}pt` }
        }
      >
        {locked && paragraph ? <LockedValue value={paragraph} label={block.title} /> : paragraph}
      </span>
    ));
  const documentTitleStyle: CSSProperties = {
    textAlign: blockStyle.text_align,
    fontSize: blockStyle.font_size_pt === undefined ? undefined : `${blockStyle.font_size_pt}pt`,
    lineHeight: blockStyle.line_height,
    color: blockStyle.foreground,
    fontWeight: blockStyle.bold === undefined ? undefined : blockStyle.bold ? 'bold' : 'normal',
    fontStyle:
      blockStyle.italic === undefined ? undefined : blockStyle.italic ? 'italic' : 'normal',
    marginBlockEnd: blockStyle.space_after_pt === undefined ? undefined : 0,
  };
  const editableText =
    edit && target ? (
      <EditableText
        edit={edit}
        target={target}
        text={block.text}
        label={block.title || (heading ? '문서 제목' : '작성 항목')}
        heading={heading || isDocumentTitle}
        documentTitle={isDocumentTitle}
        reservedHeight={reservedHeight}
      />
    ) : null;
  const blockPresentation =
    block.kind === 'table'
      ? layout?.tables?.[block.id]
      : block.kind === 'chart'
        ? layout?.charts?.[block.id]
        : undefined;
  const suppressTitle =
    (block.kind === 'table' && layout?.tables?.[block.id]?.suppress_title === true) ||
    (block.kind === 'chart' && layout?.charts?.[block.id]?.suppress_title === true);
  const repeatPresentation =
    block.kind === 'repeat' ? layout?.repeat_styles?.[block.id] : undefined;
  const suppressTableSpaceAfter =
    block.kind === 'table' && hasVisibleTableContinuation(block.id, layout, visibleTableIds);
  const blockPresentationStyle = {
    ...cssStyle(blockStyle),
    ...(block.kind === 'table' ? { padding: undefined } : {}),
    ...(block.kind === 'table' && layout?.tables?.[block.id]?.space_after_pt !== undefined
      ? {
          marginBlockEnd: `${
            blockOverride?.space_after_pt ??
            edit?.body.layout_patch.styles.find(
              ({ target }) => target.kind === 'table' && target.table_id === block.id,
            )?.style.space_after_pt ??
            layout.tables[block.id].space_after_pt
          }pt`,
        }
      : {}),
    ...(suppressTableSpaceAfter ? { marginBlockEnd: 0 } : {}),
    minHeight: reservedHeight,
  } satisfies CSSProperties;
  const renderRepeatBlocks = (blocks: BoundBlock[], itemId: string) =>
    groupRepeatBlocks(blocks).map((group) => {
      const children = group.map(({ block: child, separator }) => (
        <Fragment key={child.id}>
          {separator && <span className="flow-repeat-separator">{separator}</span>}
          <BoundBlockView
            block={child}
            edit={edit}
            layout={layout}
            legacyD04={legacyD04}
            editorMode={editorMode}
            openEditorInstanceKey={openEditorInstanceKey}
            onToggleEditor={onToggleEditor}
            onCloseEditor={onCloseEditor}
            editorInstancePath={`${editorInstanceKey}/item:${itemId}`}
            visibleTableIds={visibleTableIds}
          />
        </Fragment>
      ));
      return group.length > 1 ? (
        <div className="flow-repeat-inline" key={group[0].block.id}>
          {children}
        </div>
      ) : (
        children
      );
    });
  const renderRepeatItem = (item: NonNullable<BoundBlock['repeat_items']>[number]) => {
    const rows = repeatPresentation?.rows;
    if (!rows?.length) return renderRepeatBlocks(item.blocks, item.id);

    const placedBlockIds = new Set<string>();
    const placeBlocks = (sourceBlockIds: string[]) =>
      sourceBlockIds.flatMap((sourceBlockId) => {
        const child = item.blocks.find(
          (candidate) =>
            !placedBlockIds.has(candidate.id) &&
            (candidate.source_block_id ?? candidate.id) === sourceBlockId,
        );
        if (!child) return [];
        placedBlockIds.add(child.id);
        return [child];
      });

    const renderedRows = rows
      .map((row) => {
        const regions: RepeatPresentationRenderedRegion[] = row.regions
          .map((region) => {
            const { block_ids, stack_regions, ...regionStyle } = region;
            if (stack_regions) {
              const renderedStackRegions = stack_regions
                .map(({ block_ids: childBlockIds, ...childRegion }) => ({
                  ...childRegion,
                  blocks: placeBlocks(childBlockIds),
                }))
                .filter(({ blocks }) => blocks.length > 0);
              return renderedStackRegions.length > 0
                ? {
                    ...regionStyle,
                    width_pct: region.width_pct,
                    blocks: [],
                    stack_regions: renderedStackRegions,
                  }
                : undefined;
            }
            const blocks = placeBlocks(block_ids);
            return blocks.length > 0
              ? { ...regionStyle, width_pct: region.width_pct, blocks }
              : undefined;
          })
          .filter((region): region is RepeatPresentationRenderedRegion => region !== undefined);
        return { row, regions };
      })
      .filter(({ regions }) => regions.length > 0);
    const fallbackBlocks = item.blocks.filter((child) => !placedBlockIds.has(child.id));

    return (
      <>
        {renderedRows.map(({ row, regions }) => {
          const rowBlockIds = regions.flatMap((region) =>
            region.stack_regions?.length
              ? region.stack_regions.flatMap((stackRegion) =>
                  stackRegion.blocks.map((child) => child.id),
                )
              : region.blocks.map((child) => child.id),
          );
          return (
            <div
              key={`${item.id}:row:${rowBlockIds.join(':')}`}
              className="flow-print-row"
              style={
                {
                  '--flow-region-tracks': regions
                    .map(({ width_pct }) => `minmax(0, ${width_pct}fr)`)
                    .join(' '),
                  '--flow-region-gap': row.gap_pt === undefined ? undefined : `${row.gap_pt}pt`,
                  marginBlockStart:
                    row.space_before_pt === undefined ? undefined : `${row.space_before_pt}pt`,
                } as CSSProperties
              }
            >
              {regions.map((region, regionIndex) => (
                <section
                  key={region.blocks[0]?.id ?? `${item.id}:${rowBlockIds.join(':')}:${regionIndex}`}
                  className="flow-print-region"
                  data-band={region.band || undefined}
                  data-flow={region.flow ?? 'stack'}
                  data-bounded-left-rule={
                    repeatRegionHasBoundedLeftRule(region) ? 'true' : undefined
                  }
                  aria-label={region.label}
                  style={repeatRegionStyle(region)}
                >
                  {repeatRegionHasBoundedLeftRule(region) && (
                    <span
                      aria-hidden="true"
                      className="flow-region-left-rule-clip"
                      style={repeatLeftRuleClipStyle(region)}
                    >
                      <span
                        className="flow-region-left-rule"
                        style={repeatLeftRuleDecorationStyle(region)}
                      />
                    </span>
                  )}
                  {region.label && (
                    <p className="flow-region-label" style={cssStyle(region.label_style ?? {})}>
                      {region.label}
                    </p>
                  )}
                  {region.stack_regions?.length ? (
                    <div
                      className="flow-print-region-stack"
                      style={{ gap: `${region.stack_gap_pt ?? 0}pt` }}
                    >
                      {region.stack_regions.map((stackRegion) => (
                        <section
                          key={stackRegion.blocks[0].id}
                          className="flow-print-region flow-print-stack-child"
                          data-band={stackRegion.band || undefined}
                          data-bounded-left-rule={
                            repeatRegionHasBoundedLeftRule(stackRegion) ? 'true' : undefined
                          }
                          aria-label={stackRegion.label}
                          style={repeatRegionStyle(stackRegion)}
                        >
                          {stackRegion.label && (
                            <p
                              className="flow-region-label"
                              style={cssStyle(stackRegion.label_style ?? {})}
                            >
                              {stackRegion.label}
                            </p>
                          )}
                          {renderRepeatBlocks(stackRegion.blocks, item.id)}
                        </section>
                      ))}
                    </div>
                  ) : (
                    renderRepeatBlocks(region.blocks, item.id)
                  )}
                </section>
              ))}
            </div>
          );
        })}
        {renderRepeatBlocks(fallbackBlocks, item.id)}
      </>
    );
  };
  return (
    <section
      className="flow-block"
      data-block-id={block.id}
      style={blockPresentationStyle}
      aria-label={block.title || undefined}
      data-edit-role={editRole}
      data-document-title={isDocumentTitle || undefined}
      data-label-placement={inlineLabel ? 'inline' : undefined}
    >
      {inlineLabel && block.title && (
        <span className="flow-inline-label" style={cssStyle(labelStyle ?? {})}>
          {block.title}{' '}
        </span>
      )}
      {block.kind !== 'repeat' &&
        !inlineLabel &&
        block.title &&
        !isDocumentTitle &&
        !suppressTitle &&
        (!heading || !block.text || (edit && target)) && (
          <h3 style={cssStyle(labelStyle ?? blockPresentation?.title_style ?? {})}>
            {block.title}
          </h3>
        )}
      {block.kind === 'repeat' ? (
        <div className="flow-repeat-items" data-styled={repeatPresentation ? 'true' : undefined}>
          {(block.repeat_items ?? []).map((item, itemIndex) => (
            <section
              key={item.id}
              className="flow-repeat-item"
              aria-label={`${block.title || '반복 항목'} ${itemIndex + 1}번`}
              data-separator-before={
                repeatPresentation?.separator_color &&
                repeatPresentation.separator_width_pt !== undefined &&
                repeatPresentation.separator_width_pt > 0 &&
                itemIndex > 0
                  ? 'true'
                  : undefined
              }
              style={
                repeatPresentation ? repeatItemStyle(repeatPresentation, itemIndex > 0) : undefined
              }
            >
              {renderRepeatItem(item)}
            </section>
          ))}
        </div>
      ) : block.kind === 'table' ? (
        <BoundTable
          block={block}
          edit={edit}
          layout={layout}
          legacyD04={legacyD04}
          blockStyle={blockStyle}
          editorMode={editorMode}
          editorOpen={openEditorInstanceKey === editorInstanceKey}
          continuationHostVisible={visibleTableIds?.has(
            layout?.tables?.[block.id]?.continuation_of ?? '',
          )}
          suppressSpaceAfter={suppressTableSpaceAfter}
          onToggleEditor={() => onToggleEditor?.(editorInstanceKey)}
          onCloseEditor={onCloseEditor}
        />
      ) : block.kind === 'chart' ? (
        <BoundChart block={block} layout={layout?.charts?.[block.id]} />
      ) : block.kind === 'image' ? (
        <p className="muted">이미지는 서버에서 만든 PDF에서 확인합니다.</p>
      ) : editableField ? (
        isDocumentTitle ? (
          <h1 className="flow-paper-title flow-text" style={documentTitleStyle}>
            {editableText}
          </h1>
        ) : (
          editableText
        )
      ) : lockedField && block.text ? (
        isDocumentTitle ? (
          <h1 className="flow-paper-title flow-text" style={documentTitleStyle}>
            <LockedValue value={block.text} label={block.title} />
          </h1>
        ) : heading ? (
          <h3 className="flow-text">
            <LockedValue value={block.text} label={block.title} />
          </h3>
        ) : (
          <p className="flow-text">
            {separatedParagraphs ? (
              renderParagraphs(true)
            ) : (
              <LockedValue value={block.text} label={block.title} />
            )}
          </p>
        )
      ) : isDocumentTitle && block.text ? (
        <h1 className="flow-paper-title flow-text" style={documentTitleStyle}>
          {block.text}
        </h1>
      ) : heading && block.text ? (
        <h3 className="flow-text">{block.text}</h3>
      ) : block.text ? (
        <p className="flow-text">{separatedParagraphs ? renderParagraphs(false) : block.text}</p>
      ) : null}
      {block.kind !== 'repeat' &&
        block.children.map((child) => (
          <BoundBlockView
            key={child.id}
            block={child}
            edit={edit}
            layout={layout}
            legacyD04={legacyD04}
            editorMode={editorMode}
            openEditorInstanceKey={openEditorInstanceKey}
            onToggleEditor={onToggleEditor}
            onCloseEditor={onCloseEditor}
            editorInstancePath={editorInstanceKey}
            visibleTableIds={visibleTableIds}
          />
        ))}
    </section>
  );
}

function documentTables(blocks: BoundBlock[], hidden: ReadonlySet<string>): BoundBlock[] {
  return blocks.flatMap((block) => {
    if (hidden.has(block.id)) return [];
    if (block.kind === 'table') return [block];
    const children =
      block.kind === 'repeat'
        ? (block.repeat_items?.flatMap((item) => item.blocks) ?? [])
        : block.children;
    return documentTables(children, hidden);
  });
}

export function BoundDocumentView({
  document,
  edit,
  title,
}: {
  document: BoundDocument;
  edit?: FlowEditing;
  title?: string;
  provenance?: Provenance;
}) {
  const tableEditorMode: TableEditorMode = 'B';
  const [openEditorInstanceKey, setOpenEditorInstanceKey] = useState<string | null>(null);
  const layout = document.print_layout;
  const hidden = new Set(edit?.body.layout_patch.hidden_block_ids ?? []);
  const blocks = document.blocks.filter(
    (block) => !hidden.has(block.id) && !hideEmptyReadTable(block, Boolean(edit)),
  );
  const projectedTables = documentTables(blocks, hidden);
  const visibleTableIds = new Set(
    projectedTables.flatMap((table) => {
      const patch = edit ? tablePatchFor(table, edit.body) : undefined;
      const rowOrder = patch?.row_order ?? table.row_ids;
      const columnOrder = patch?.column_order ?? table.columns.map(({ id }) => id);
      const hiddenColumnIds = new Set(layout?.tables?.[table.id]?.hidden_column_ids ?? []);
      return rowOrder.length > 0 && columnOrder.some((id) => !hiddenColumnIds.has(id))
        ? [table.id]
        : [];
    }),
  );
  const weeklyInvestmentReview = isWeeklyInvestmentReview(document);
  useEffect(() => {
    if (window.document.querySelector('link[data-report-font="noto-sans-kr"]')) return;
    const stylesheet = window.document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = '/theme-fonts/pixel.css';
    stylesheet.dataset.reportFont = 'noto-sans-kr';
    window.document.head.append(stylesheet);
  }, []);
  const onToggleTableEditor = (instanceKey: string) =>
    setOpenEditorInstanceKey((current) => (current === instanceKey ? null : instanceKey));
  const closeTableEditor = () => setOpenEditorInstanceKey(null);
  if (!layout) {
    const width = document.page.orientation === 'landscape' ? 842 : 595;
    const height = document.page.orientation === 'landscape' ? 595 : 842;
    const fallbackStyle = {
      '--flow-paper-width': `${width}pt`,
      '--flow-paper-height': `${height}pt`,
      '--flow-paper-top': `${document.page.margin_pt}pt`,
      '--flow-paper-right': `${document.page.margin_pt}pt`,
      '--flow-paper-bottom': `${document.page.margin_pt}pt`,
      '--flow-paper-left': `${document.page.margin_pt}pt`,
    } as CSSProperties;
    return (
      <LockedValueNotices>
        <article
          className="flow-document flow-report-paper flow-report-fallback"
          style={fallbackStyle}
          aria-label="보고서 문서"
        >
          {document.page.header && (
            <header className="flow-paper-header">{document.page.header}</header>
          )}
          <div className="flow-paper-content">
            {blocks.map((block) => (
              <BoundBlockView
                key={block.id}
                block={block}
                edit={edit}
                editorMode={tableEditorMode}
                openEditorInstanceKey={openEditorInstanceKey}
                onToggleEditor={onToggleTableEditor}
                onCloseEditor={closeTableEditor}
                visibleTableIds={visibleTableIds}
              />
            ))}
          </div>
          {document.page.footer && (
            <footer className="flow-paper-footer">{document.page.footer}</footer>
          )}
        </article>
      </LockedValueNotices>
    );
  }
  return (
    <ReportPrintLayout
      page={document.page}
      title={title}
      layout={layout}
      blocks={blocks}
      displayProfile={weeklyInvestmentReview ? 'weekly-investment-review' : undefined}
      resolveBlockSpaceAfter={(block) => {
        if (
          block.kind === 'table' &&
          hasVisibleTableContinuation(block.id, layout, visibleTableIds)
        )
          return 0;
        const override = edit?.body.layout_patch.styles.find(
          ({ target }) => target.kind === 'block' && target.block_id === block.id,
        )?.style;
        return (
          override?.space_after_pt ??
          (block.kind === 'table' && layout.tables?.[block.id]?.space_after_pt !== undefined
            ? (edit?.body.layout_patch.styles.find(
                ({ target }) => target.kind === 'table' && target.table_id === block.id,
              )?.style.space_after_pt ?? layout.tables[block.id].space_after_pt)
            : undefined) ??
          layout.block_styles?.[block.id]?.space_after_pt ??
          block.style.space_after_pt
        );
      }}
      renderBlock={(block, isDocumentTitle) => (
        <BoundBlockView
          key={block.id}
          block={block}
          edit={edit}
          layout={layout}
          legacyD04={weeklyInvestmentReview}
          isDocumentTitle={isDocumentTitle}
          editorMode={tableEditorMode}
          openEditorInstanceKey={openEditorInstanceKey}
          onToggleEditor={onToggleTableEditor}
          onCloseEditor={closeTableEditor}
          visibleTableIds={visibleTableIds}
        />
      )}
    />
  );
}

function isWeeklyInvestmentReview(document: BoundDocument) {
  const layout = document.print_layout;
  const hasReviewRail = layout?.rows?.some(({ regions }) =>
    regions.some(
      ({ label, block_ids }) =>
        label === 'WEEK IN REVIEW' && block_ids.includes('b_document_count'),
    ),
  );
  const hasDocumentsTable = document.blocks.some(
    ({ id, kind }) => id === 'b_documents' && kind === 'table',
  );

  return (
    document.page.header === '주간 투자 이슈' &&
    layout?.version === 1 &&
    hasReviewRail &&
    hasDocumentsTable
  );
}
