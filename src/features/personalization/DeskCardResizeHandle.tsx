'use client';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { DeskCardDimensions, DeskCardId } from './preferences';

type ResizeEdge = 'top' | 'right' | 'bottom' | 'left';
type ResizeAnchor = 'start' | 'end';
type CardDrag = {
  pointerId: number;
  card: HTMLElement;
  edge: ResizeEdge;
  anchor: ResizeAnchor;
  startX: number;
  startY: number;
  gridWidth: number;
  cardWidth: number;
  width: number;
  height: number;
  moved: boolean;
  originalWidth: string;
  originalHeight: string;
  originalPreviewWidth: string;
  hadCustomWidth: boolean;
  hadNarrowCustomWidth: boolean;
  hadWideCustomWidth: boolean;
  hadCustomHeight: boolean;
  originalAnchor: ResizeAnchor | null;
  preserveGridCell: boolean;
};

function getGridElement(card: HTMLElement) {
  return card.closest<HTMLElement>('.dashboard-grid') ?? card.parentElement;
}

function getGridWidth(card: HTMLElement) {
  return getGridElement(card)?.getBoundingClientRect().width || card.offsetWidth;
}

function measuredDimensions(card: HTMLElement, dimensions: DeskCardDimensions) {
  const gridWidth = getGridWidth(card);
  return {
    width: dimensions.width ?? Math.round((card.getBoundingClientRect().width / gridWidth) * 100),
    height: dimensions.height ?? Math.round(card.getBoundingClientRect().height),
  };
}

function resizeWidth(startWidth: number, deltaX: number, gridWidth: number, anchor: ResizeAnchor) {
  const direction = anchor === 'end' ? -1 : 1;
  const pixels = Math.min(gridWidth, Math.max(gridWidth * 0.3, startWidth + deltaX * direction));
  return (pixels / gridWidth) * 100;
}

function resizeHeight(startHeight: number, deltaY: number, edge: ResizeEdge) {
  const direction = edge === 'top' ? -1 : 1;
  return Math.min(1000, Math.max(128, Math.round(startHeight + deltaY * direction)));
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
  preview?: { width: number; cardWidth: number },
) {
  if (width !== null) {
    card.style.setProperty('--desk-card-width', `${width}%`);
    card.classList.add('desk-card-custom-width');
    card.classList.remove('desk-card-custom-width-start', 'desk-card-custom-width-end');
    card.classList.add(`desk-card-custom-width-${anchor}`);
    card.classList.toggle('desk-card-custom-width-narrow', width < 50);
    card.classList.toggle('desk-card-custom-width-wide', width > 50);
  }
  if (height !== null) {
    card.style.setProperty('--desk-card-height', `${height}px`);
    card.classList.add('desk-card-custom-height');
  }
  if (preview) {
    card.style.setProperty(
      '--desk-card-preview-width',
      `${(preview.width / preview.cardWidth) * 100}%`,
    );
    card.classList.add('desk-card-resizing');
    card.classList.toggle(
      'desk-card-resize-in-cell',
      !card.classList.contains('desk-card-wide') && width !== null && width <= 50,
    );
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
  drag.card.classList.toggle('desk-card-custom-width-narrow', drag.hadNarrowCustomWidth);
  drag.card.classList.toggle('desk-card-custom-width-wide', drag.hadWideCustomWidth);
  drag.card.classList.toggle('desk-card-custom-height', drag.hadCustomHeight);
  drag.card.classList.remove('desk-card-custom-width-start', 'desk-card-custom-width-end');
  if (drag.originalAnchor) drag.card.classList.add(`desk-card-custom-width-${drag.originalAnchor}`);
  delete drag.card.dataset.resizeEdge;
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
  const keyboardControl = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<ResizeAnchor>(dimensions.anchor ?? 'start');
  const [valueText, setValueText] = useState(() =>
    describeSize(dimensions.width, dimensions.height),
  );
  const current = useRef({ dimensions, onResize, onReset, anchor });
  current.current = { dimensions, onResize, onReset, anchor };

  // The card can move when its saved order changes; recalculate which side keyboard width keys use.
  // biome-ignore lint/correctness/useExhaustiveDependencies: orderIndex affects the card's position.
  useEffect(() => {
    const card = keyboardControl.current?.closest<HTMLElement>('.desk-card');
    const grid = card && getGridElement(card);
    if (!card || !grid) return;
    function syncAnchor() {
      if (drag.current || !card || !grid) return;
      const savedAnchor = current.current.dimensions.anchor;
      if (savedAnchor) {
        setAnchor(savedAnchor);
        return;
      }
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

  function beginDrag(event: PointerEvent<HTMLButtonElement>, edge: ResizeEdge) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const card = event.currentTarget.closest<HTMLElement>('.desk-card');
    if (!card) return;
    event.preventDefault();
    const { dimensions: latestDimensions } = current.current;
    const measured = measuredDimensions(card, latestDimensions);
    const nextAnchor = edge === 'left' ? 'end' : edge === 'right' ? 'start' : anchor;
    const cardRect = card.getBoundingClientRect();
    drag.current = {
      pointerId: event.pointerId,
      card,
      edge,
      anchor: nextAnchor,
      startX: event.clientX,
      startY: event.clientY,
      gridWidth: getGridWidth(card),
      cardWidth: cardRect.width,
      width: measured.width,
      height: measured.height,
      moved: false,
      originalWidth: card.style.getPropertyValue('--desk-card-width'),
      originalHeight: card.style.getPropertyValue('--desk-card-height'),
      originalPreviewWidth: card.style.getPropertyValue('--desk-card-preview-width'),
      hadCustomWidth: card.classList.contains('desk-card-custom-width'),
      hadNarrowCustomWidth: card.classList.contains('desk-card-custom-width-narrow'),
      hadWideCustomWidth: card.classList.contains('desk-card-custom-width-wide'),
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
    card.dataset.resizeEdge = edge;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - active.startX;
    const deltaY = event.clientY - active.startY;
    if (!active.moved && Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 3) return;
    active.moved = true;
    const resizingWidth = active.edge === 'left' || active.edge === 'right';
    const width = resizingWidth
      ? resizeWidth(active.cardWidth, deltaX, active.gridWidth, active.anchor)
      : null;
    const height = resizingWidth
      ? active.height
      : resizeHeight(active.height, deltaY, active.edge);
    applyCardPreview(
      active.card,
      width,
      height,
      active.anchor,
      width !== null && active.preserveGridCell
        ? {
            width: (width / 100) * active.gridWidth,
            cardWidth: active.cardWidth,
          }
        : undefined,
    );
    setValueText(describeSize(width ?? active.width, height ?? active.height));
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    const resizingWidth = active.edge === 'left' || active.edge === 'right';
    const changes: Partial<DeskCardDimensions> = {};
    if (commit && active.moved && resizingWidth) {
      changes.width = resizeWidth(
        active.cardWidth,
        event.clientX - active.startX,
        active.gridWidth,
        active.anchor,
      );
      changes.anchor = active.anchor;
      if (current.current.dimensions.height === null) changes.height = active.height;
    } else if (commit && active.moved) {
      changes.height = resizeHeight(active.height, event.clientY - active.startY, active.edge);
    }
    restoreCardPreview(active);
    if (Object.keys(changes).length) {
      setAnchor(active.anchor);
      current.current.onResize(id, changes);
      setValueText(
        describeSize(
          changes.width ?? current.current.dimensions.width,
          changes.height ?? current.current.dimensions.height,
        ),
      );
    }
  }

  function resizeByKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const card = event.currentTarget.closest<HTMLElement>('.desk-card');
    if (!card) return;
    if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      current.current.onReset(id);
      return;
    }
    const widthDirection = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const heightDirection = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!widthDirection && !heightDirection) return;
    event.preventDefault();
    const size = measuredDimensions(card, current.current.dimensions);
    const direction = current.current.anchor === 'end' ? -1 : 1;
    const width = widthDirection
      ? Math.min(
          100,
          Math.max(30, size.width + widthDirection * (event.shiftKey ? 10 : 2) * direction),
        )
      : null;
    let height: number | null = null;
    if (heightDirection !== 0) {
      height = Math.min(
        1000,
        Math.max(128, size.height + heightDirection * (event.shiftKey ? 64 : 16)),
      );
    } else if (width !== null && current.current.dimensions.height === null) {
      height = size.height;
    }
    const changes: Partial<DeskCardDimensions> = {};
    if (width !== null) {
      changes.width = width;
      changes.anchor = current.current.anchor;
    }
    if (height !== null) changes.height = height;
    applyCardPreview(card, width, height, current.current.anchor);
    current.current.onResize(id, changes);
    setValueText(describeSize(width ?? size.width, height ?? size.height));
  }

  const edges: ResizeEdge[] = ['top', 'right', 'bottom', 'left'];
  return (
    <>
      {edges.map((edge) => (
        <button
          key={edge}
          type="button"
          className={`desk-card-resize-edge desk-card-resize-edge-${edge}`}
          aria-hidden="true"
          tabIndex={-1}
          onPointerDown={(event) => beginDrag(event, edge)}
          onPointerMove={moveDrag}
          onPointerUp={(event) => endDrag(event, true)}
          onPointerCancel={(event) => endDrag(event, false)}
          onLostPointerCapture={(event) => endDrag(event, false)}
        />
      ))}
      <button
        ref={keyboardControl}
        type="button"
        className="desk-card-resize-keyboard visually-hidden"
        aria-label={`${label} 크기 조절`}
        aria-describedby={`desk-resize-help-${id} desk-resize-value-${id}`}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown R"
        title="좌우 가장자리는 너비, 상하 가장자리는 높이를 조절합니다. R로 자동 크기로 초기화합니다."
        onKeyDown={resizeByKeyboard}
      >
        <span className="visually-hidden" id={`desk-resize-help-${id}`}>
          좌우 가장자리로 너비를, 상하 가장자리로 높이를 조절합니다. 방향키로 크기를 바꾸고 Shift와
          방향키를 함께 누르면 크게 변경합니다. R을 누르면 자동 크기로 돌아갑니다.
        </span>
        <span className="visually-hidden" id={`desk-resize-value-${id}`}>
          {valueText}
        </span>
      </button>
    </>
  );
}
