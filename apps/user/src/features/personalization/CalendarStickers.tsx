import Image from 'next/image';
import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { type CalendarSticker, deskMascots } from './preferences';

type Gesture = {
  pointerId: number;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  original: CalendarSticker;
  current: CalendarSticker;
};

function constrainSticker(sticker: CalendarSticker, bounds: DOMRect): CalendarSticker {
  const halfWidth = Math.min(0.5, sticker.size / (2 * bounds.width));
  const halfHeight = Math.min(0.5, sticker.size / (2 * bounds.height));
  return {
    ...sticker,
    x: Math.max(halfWidth, Math.min(1 - halfWidth, sticker.x)),
    y: Math.max(halfHeight, Math.min(1 - halfHeight, sticker.y)),
  };
}

export function CalendarStickers({
  stickers,
  editable,
  selectedId,
  onSelect,
  onChange,
}: {
  stickers: CalendarSticker[];
  editable: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (sticker: CalendarSticker) => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<CalendarSticker | null>(null);

  function begin(
    event: PointerEvent<HTMLButtonElement>,
    sticker: CalendarSticker,
    mode: Gesture['mode'],
  ) {
    if (!editable || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(sticker.id);
    gesture.current = {
      pointerId: event.pointerId,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      original: sticker,
      current: sticker,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    const bounds = layer.current?.getBoundingClientRect();
    if (!active || active.pointerId !== event.pointerId || !bounds?.width || !bounds.height) return;
    const deltaX = event.clientX - active.startX;
    const deltaY = event.clientY - active.startY;
    const next =
      active.mode === 'move'
        ? {
            ...active.original,
            x: active.original.x + deltaX / bounds.width,
            y: active.original.y + deltaY / bounds.height,
          }
        : {
            ...active.original,
            size: Math.max(20, Math.min(100, active.original.size + (deltaX + deltaY) / 2)),
          };
    active.current = constrainSticker(next, bounds);
    setPreview(active.current);
  }

  function finish(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    gesture.current = null;
    setPreview(null);
    if (commit) onChange(active.current);
  }

  function moveByKey(event: KeyboardEvent<HTMLButtonElement>, sticker: CalendarSticker) {
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    const bounds = layer.current?.getBoundingClientRect();
    if (!direction || !bounds?.width || !bounds.height) return;
    event.preventDefault();
    onSelect(sticker.id);
    const step = event.shiftKey ? 20 : 4;
    onChange(
      constrainSticker(
        {
          ...sticker,
          x: sticker.x + (direction[0] * step) / bounds.width,
          y: sticker.y + (direction[1] * step) / bounds.height,
        },
        bounds,
      ),
    );
  }

  return (
    <div ref={layer} className={`calendar-sticker-layer${editable ? ' is-editing' : ''}`}>
      {stickers.map((item) => {
        const sticker = preview?.id === item.id ? preview : item;
        const mascot = deskMascots.find(({ id }) => id === sticker.mascot);
        if (!mascot) return null;
        return (
          <div
            key={sticker.id}
            className={`calendar-floating-sticker${selectedId === sticker.id ? ' is-selected' : ''}`}
            style={{
              left: `${sticker.x * 100}%`,
              top: `${sticker.y * 100}%`,
              width: sticker.size,
              height: sticker.size,
            }}
          >
            <button
              type="button"
              className="calendar-sticker-move"
              aria-label={`${mascot.label} 스티커 이동`}
              aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
              tabIndex={editable ? 0 : -1}
              onPointerDown={(event) => begin(event, sticker, 'move')}
              onPointerMove={move}
              onPointerUp={(event) => finish(event, true)}
              onPointerCancel={(event) => finish(event, false)}
              onLostPointerCapture={(event) => finish(event, false)}
              onKeyDown={(event) => moveByKey(event, sticker)}
            >
              <Image
                src={`/desk-assets/mascots/${mascot.image}`}
                alt={`${mascot.label} 스티커`}
                title={`${mascot.label} 스티커`}
                width={100}
                height={100}
                unoptimized
              />
            </button>
            {editable && selectedId === sticker.id && (
              <button
                type="button"
                className="calendar-sticker-resize"
                aria-label={`${mascot.label} 스티커 크기 조절`}
                onPointerDown={(event) => begin(event, sticker, 'resize')}
                onPointerMove={move}
                onPointerUp={(event) => finish(event, true)}
                onPointerCancel={(event) => finish(event, false)}
                onLostPointerCapture={(event) => finish(event, false)}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'].includes(event.key))
                    return;
                  const bounds = layer.current?.getBoundingClientRect();
                  if (!bounds?.width || !bounds.height) return;
                  event.preventDefault();
                  const change = ['ArrowRight', 'ArrowUp'].includes(event.key) ? 4 : -4;
                  onChange(
                    constrainSticker(
                      { ...sticker, size: Math.max(20, Math.min(100, sticker.size + change)) },
                      bounds,
                    ),
                  );
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
