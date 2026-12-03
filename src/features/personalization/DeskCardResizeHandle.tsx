'use client';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { DeskCardDimensions, DeskCardId } from './preferences';

type ResizeAnchor = 'start' | 'end';
type ResizedDimensions = { width: number; height: number; anchor: ResizeAnchor };
type CardDrag = {
  pointerId: number;
  card: HTMLElement;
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
): ResizedDimensions {
  const direction = anchor === 'end' ? -1 : 1;
  return {
    width: Math.min(100, Math.max(30, Math.round(width + (deltaX / gridWidth) * 100 * direction))),
    height: Math.min(1000, Math.max(128, Math.round(height + deltaY))),
    anchor,
  };
}

function describeSize(width: number | null, height: number | null) {
  if (width === null && height === null) return '현재 크기: 자동';
  return `현재 크기: 가로 ${width === null ? '자동' : `${width}%`}, 세로 ${height === null ? '자동' : `${height}px`}`;
}

function applyCardPreview(
  card: HTMLElement,
  width: number,
  height: number,
  anchor: ResizeAnchor,
  preview?: { gridWidth: number; cellWidth: number },
) {
  card.style.setProperty('--desk-card-width', `${width}%`);
  card.style.setProperty('--desk-card-height', `${height}px`);
  card.classList.add('desk-card-custom-width', 'desk-card-custom-height');
  card.classList.remove('desk-card-custom-width-start', 'desk-card-custom-width-end');
  card.classList.add(`desk-card-custom-width-${anchor}`);
  if (preview) {
    const cellPercent = (preview.gridWidth * (width / 100) * 100) / preview.cellWidth;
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
  dimensions,
  onResize,
  onReset,
}: {
  id: DeskCardId;
  label: string;
  dimensions: DeskCardDimensions;
  onResize: (id: DeskCardId, value: Partial<DeskCardDimensions>) => void;
  onReset: (id: DeskCardId) => void;
}) {
  const drag = useRef<CardDrag | null>(null);
  const [anchor, setAnchor] = useState<ResizeAnchor>('start');
  const [valueText, setValueText] = useState(() =>
    describeSize(dimensions.width, dimensions.height),
  );

  useEffect(() => {
    const handle = document.querySelector<HTMLElement>(`[data-resize-handle="${id}"]`);
    const card = handle?.closest<HTMLElement>('.desk-card');
    const grid = card?.parentElement;
    if (dimensions.anchor) {
      setAnchor(dimensions.anchor);
      return;
    }
    if (!card || !grid) return;
    const cardRect = card.getBoundingClientRect();
    const gridRect = grid.getBoundingClientRect();
    setAnchor(
      cardRect.left + cardRect.width / 2 > gridRect.left + gridRect.width / 2 ? 'end' : 'start',
    );
  }, [dimensions.anchor, id]);

  function resizeByKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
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
    applyCardPreview(card, next.width, next.height, anchor);
    setValueText(describeSize(next.width, next.height));
    onResize(id, next);
  }

  function beginDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const card = event.currentTarget.closest<HTMLElement>('.desk-card');
    if (!card) return;
    event.preventDefault();
    const current = measuredDimensions(card, dimensions);
    drag.current = {
      pointerId: event.pointerId,
      card,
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
    const deltaX = event.clientX - active.startX;
    const deltaY = event.clientY - active.startY;
    if (!active.moved && Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 3) return;
    active.moved = true;
    const next = resizeDimensions(
      active.width,
      active.height,
      deltaX,
      deltaY,
      active.gridWidth,
      active.anchor,
    );
    applyCardPreview(
      active.card,
      next.width,
      next.height,
      active.anchor,
      active.preserveGridCell
        ? { gridWidth: active.gridWidth, cellWidth: active.cellWidth }
        : undefined,
    );
    setValueText(describeSize(next.width, next.height));
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    if (commit && active.moved) {
      const deltaX = event.clientX - active.startX;
      const deltaY = event.clientY - active.startY;
      restoreCardPreview(active);
      onResize(
        id,
        resizeDimensions(
          active.width,
          active.height,
          deltaX,
          deltaY,
          active.gridWidth,
          active.anchor,
        ),
      );
    } else {
      restoreCardPreview(active);
    }
  }

  return (
    <button
      type="button"
      className={`desk-card-resize-handle${anchor === 'end' ? ' desk-card-resize-handle-left' : ''}`}
      data-resize-handle={id}
      aria-label={`${label} 크기 조절`}
      aria-describedby={`desk-resize-help-${id} desk-resize-value-${id}`}
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown R"
      title="드래그로 크기 조절 · 방향키로 변경 · R로 자동 크기"
      onPointerDown={beginDrag}
      onPointerMove={moveDrag}
      onPointerUp={(event) => endDrag(event, true)}
      onPointerCancel={(event) => endDrag(event, false)}
      onLostPointerCapture={(event) => endDrag(event, false)}
      onKeyDown={resizeByKeyboard}
    >
      <span aria-hidden="true" />
      <span className="visually-hidden" id={`desk-resize-help-${id}`}>
        모서리를 드래그해 가로와 세로를 함께 조절합니다. 방향키로 조절하고 Shift와 방향키를 함께
        누르면 크게 변경합니다. R을 누르면 자동 크기로 돌아갑니다.
      </span>
      <span className="visually-hidden" id={`desk-resize-value-${id}`}>
        {valueText}
      </span>
    </button>
  );
}
