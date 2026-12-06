'use client';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { DeskCardDimensions, DeskCardId } from './preferences';

type ResizeAnchor = 'start' | 'end';
type ResizeAxis = 'width' | 'height' | 'both';
type ResizedDimensions = { width: number; height: number; anchor: ResizeAnchor };
type ResizedWidth = { percent: number; pixels: number };
type CardDrag = {
  pointerId: number;
  card: HTMLElement;
  axis: ResizeAxis;
  anchor: ResizeAnchor;
  startX: number;
  startY: number;
  gridWidth: number;
  cellWidth: number;
  width: number;
  height: number;
  moved: boolean;
  originalWidth: string;
  originalHeight: string;
  originalPreviewWidth: string;
  hadCustomWidth: boolean;
  hadCustomHeight: boolean;
  originalAnchor: ResizeAnchor | null;
  preserveGridCell: boolean;
};

function measuredDimensions(card: HTMLElement, dimensions: DeskCardDimensions) {
  const gridWidth = card.parentElement?.getBoundingClientRect().width || card.offsetWidth;
  return {
    width: dimensions.width ?? Math.round((card.getBoundingClientRect().width / gridWidth) * 100),
    height: dimensions.height ?? Math.round(card.getBoundingClientRect().height),
  };
}

function resizeDimensions(
  width: number,
  height: number,
  deltaX: number,
  deltaY: number,
  gridWidth: number,
  anchor: ResizeAnchor,
  widthPercent?: number,
): ResizedDimensions {
  const direction = anchor === 'end' ? -1 : 1;
  return {
    width:
      widthPercent ??
      Math.min(100, Math.max(30, Math.round(width + (deltaX / gridWidth) * 100 * direction))),
    height: Math.min(1000, Math.max(128, Math.round(height + deltaY))),
    anchor,
  };
}

function resizeWidth(
  startWidthPx: number,
  deltaX: number,
  gridWidth: number,
  anchor: ResizeAnchor,
): ResizedWidth {
  const direction = anchor === 'end' ? -1 : 1;
  const pixels = Math.min(gridWidth, Math.max(gridWidth * 0.3, startWidthPx + deltaX * direction));
  return { percent: (pixels / gridWidth) * 100, pixels };
}

function describeSize(width: number | null, height: number | null) {
  if (width === null && height === null) return '현재 크기: 자동';
  return `현재 크기: 가로 ${width === null ? '자동' : `${Math.round(width)}%`}, 세로 ${height === null ? '자동' : `${height}px`}`;
}

function applyCardPreview(
  card: HTMLElement,
  width: number | null,
  height: number | null,
  anchor: ResizeAnchor,
  preview?: { width: number; cellWidth: number },
) {
  if (width !== null) {
    card.style.setProperty('--desk-card-width', `${width}%`);
    card.classList.add('desk-card-custom-width');
    card.classList.remove('desk-card-custom-width-start', 'desk-card-custom-width-end');
    card.classList.add(`desk-card-custom-width-${anchor}`);
  }
  if (height !== null) {
    card.style.setProperty('--desk-card-height', `${height}px`);
    card.classList.add('desk-card-custom-height');
  }
  if (preview) {
    const cellPercent = (preview.width / preview.cellWidth) * 100;
    card.style.setProperty('--desk-card-preview-width', `${cellPercent}%`);
    card.classList.add('desk-card-resizing');
    card.classList.toggle('desk-card-resize-in-cell', !card.classList.contains('desk-card-wide'));
  }
}

function restoreCardPreview(drag: CardDrag) {
  if (drag.originalWidth) drag.card.style.setProperty('--desk-card-width', drag.originalWidth);
  else drag.card.style.removeProperty('--desk-card-width');
  if (drag.originalHeight) drag.card.style.setProperty('--desk-card-height', drag.originalHeight);
  else drag.card.style.removeProperty('--desk-card-height');
  if (drag.originalPreviewWidth)
    drag.card.style.setProperty('--desk-card-preview-width', drag.originalPreviewWidth);
  else drag.card.style.removeProperty('--desk-card-preview-width');
  drag.card.classList.remove('desk-card-resizing', 'desk-card-resize-in-cell');
  drag.card.classList.toggle('desk-card-custom-width', drag.hadCustomWidth);
  drag.card.classList.toggle('desk-card-custom-height', drag.hadCustomHeight);
  drag.card.classList.remove('desk-card-custom-width-start', 'desk-card-custom-width-end');
  if (drag.originalAnchor) drag.card.classList.add(`desk-card-custom-width-${drag.originalAnchor}`);
}

export function DeskCardResizeHandle({
  id,
  label,
  orderIndex,
  dimensions,
  onResize,
  onReset,
}: {
  id: DeskCardId;
  label: string;
  orderIndex: number;
  dimensions: DeskCardDimensions;
  onResize: (id: DeskCardId, value: Partial<DeskCardDimensions>) => void;
  onReset: (id: DeskCardId) => void;
}) {
  const drag = useRef<CardDrag | null>(null);
  const [anchor, setAnchor] = useState<ResizeAnchor>(dimensions.anchor ?? 'start');
  const [valueText, setValueText] = useState(() =>
    describeSize(dimensions.width, dimensions.height),
  );

  // Recompute DOM geometry when the card moves to another grid position.
  // biome-ignore lint/correctness/useExhaustiveDependencies: orderIndex affects the card's position.
  useEffect(() => {
    function syncAnchor() {
      if (drag.current) return;
      if (dimensions.anchor) {
        setAnchor(dimensions.anchor);
        return;
      }
      const handle = document.querySelector<HTMLElement>(`[data-resize-handle="${id}"]`);
      const card = handle?.closest<HTMLElement>('.desk-card');
      const grid = card?.parentElement;
      if (!card || !grid) return;
      const cardRect = card.getBoundingClientRect();
      const gridRect = grid.getBoundingClientRect();
      setAnchor(
        cardRect.left + cardRect.width / 2 > gridRect.left + gridRect.width / 2 + 2
          ? 'end'
          : 'start',
      );
    }
    syncAnchor();
    window.addEventListener('resize', syncAnchor);
    return () => window.removeEventListener('resize', syncAnchor);
  }, [dimensions.anchor, id, orderIndex]);

  useEffect(() => {
    setValueText(describeSize(dimensions.width, dimensions.height));
  }, [dimensions.width, dimensions.height]);

  function resizeByKeyboard(event: KeyboardEvent<HTMLButtonElement>, axis: ResizeAxis) {
    if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      onReset(id);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const card = event.currentTarget.closest<HTMLElement>('.desk-card');
    if (!card) return;
    event.preventDefault();
    const current = measuredDimensions(card, dimensions);
    const step = event.shiftKey ? 10 : 2;
    const pixelStep = event.shiftKey ? 64 : 16;
    const widthDirection = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const heightDirection = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if ((axis === 'width' && !widthDirection) || (axis === 'height' && !heightDirection)) return;
    const next = {
      ...resizeDimensions(
        current.width,
        current.height,
        (widthDirection *
          step *
          (card.parentElement?.getBoundingClientRect().width || card.offsetWidth)) /
          100,
        heightDirection * pixelStep,
        card.parentElement?.getBoundingClientRect().width || card.offsetWidth,
        anchor,
      ),
    };
    applyCardPreview(card, axis === 'height' ? null : next.width, next.height, anchor);
    setValueText(describeSize(next.width, next.height));
    onResize(id, axis === 'height' ? { height: next.height } : next);
  }

  function beginDrag(event: PointerEvent<HTMLButtonElement>, axis: ResizeAxis) {
    if (!event.isPrimary || event.button !== 0) return;
    const card = event.currentTarget.closest<HTMLElement>('.desk-card');
    if (!card) return;
    event.preventDefault();
    const current = measuredDimensions(card, dimensions);
    drag.current = {
      pointerId: event.pointerId,
      card,
      axis,
      anchor,
      startX: event.clientX,
      startY: event.clientY,
      gridWidth: card.parentElement?.getBoundingClientRect().width || card.offsetWidth,
      cellWidth: card.getBoundingClientRect().width,
      width: current.width,
      height: current.height,
      moved: false,
      originalWidth: card.style.getPropertyValue('--desk-card-width'),
      originalHeight: card.style.getPropertyValue('--desk-card-height'),
      originalPreviewWidth: card.style.getPropertyValue('--desk-card-preview-width'),
      hadCustomWidth: card.classList.contains('desk-card-custom-width'),
      hadCustomHeight: card.classList.contains('desk-card-custom-height'),
      originalAnchor: card.classList.contains('desk-card-custom-width-end')
        ? 'end'
        : card.classList.contains('desk-card-custom-width-start')
          ? 'start'
          : null,
      preserveGridCell:
        !card.classList.contains('desk-card-custom-width') &&
        !card.classList.contains('desk-card-wide'),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const deltaX = active.axis === 'height' ? 0 : event.clientX - active.startX;
    const deltaY = active.axis === 'width' ? 0 : event.clientY - active.startY;
    if (!active.moved && Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 3) return;
    active.moved = true;
    const width = resizeWidth(active.cellWidth, deltaX, active.gridWidth, active.anchor);
    const next = resizeDimensions(
      active.width,
      active.height,
      0,
      deltaY,
      active.gridWidth,
      active.anchor,
      width.percent,
    );
    applyCardPreview(
      active.card,
      active.axis === 'height' ? null : next.width,
      next.height,
      active.anchor,
      active.axis !== 'height' && active.preserveGridCell
        ? { width: width.pixels, cellWidth: active.cellWidth }
        : undefined,
    );
    setValueText(describeSize(next.width, next.height));
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    if (commit && active.moved) {
      const width = resizeWidth(
        active.cellWidth,
        event.clientX - active.startX,
        active.gridWidth,
        active.anchor,
      );
      const deltaY = active.axis === 'width' ? 0 : event.clientY - active.startY;
      restoreCardPreview(active);
      const next = resizeDimensions(
        active.width,
        active.height,
        0,
        deltaY,
        active.gridWidth,
        active.anchor,
        width.percent,
      );
      onResize(id, active.axis === 'height' ? { height: next.height } : next);
    } else {
      restoreCardPreview(active);
    }
  }

  return (
    <>
      {(['width', 'height', 'both'] as const).map((axis) => (
        <button
          key={axis}
          type="button"
          className={`desk-card-resize-handle desk-card-resize-${axis}${anchor === 'end' && axis !== 'height' ? ' desk-card-resize-handle-left' : ''}`}
          data-resize-handle={axis === 'both' ? id : undefined}
          data-resize-axis={axis}
          aria-label={`${label} ${axis === 'width' ? '가로' : axis === 'height' ? '세로' : '가로와 세로'} 크기 조절`}
          aria-describedby={`desk-resize-help-${id}-${axis} desk-resize-value-${id}-${axis}`}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown R"
          title="드래그로 크기 조절 · 방향키로 변경 · R로 자동 크기"
          onPointerDown={(event) => beginDrag(event, axis)}
          onPointerMove={moveDrag}
          onPointerUp={(event) => endDrag(event, true)}
          onPointerCancel={(event) => endDrag(event, false)}
          onLostPointerCapture={(event) => endDrag(event, false)}
          onKeyDown={(event) => resizeByKeyboard(event, axis)}
        >
          <span aria-hidden="true" />
          <span className="visually-hidden" id={`desk-resize-help-${id}-${axis}`}>
            드래그하거나 방향키를 눌러 크기를 조절합니다. Shift와 방향키를 함께 누르면 크게
            변경합니다. R을 누르면 자동 크기로 돌아갑니다.
          </span>
          <span className="visually-hidden" id={`desk-resize-value-${id}-${axis}`}>
            {valueText}
          </span>
        </button>
      ))}
    </>
  );
}
