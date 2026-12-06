import { type PointerEvent, useRef, useState } from 'react';
import type { CalendarDecorations } from './preferences';

type Stroke = CalendarDecorations['months'][string][number];

function calendarPoint(event: PointerEvent<SVGSVGElement>): string {
  const bounds = event.currentTarget.getBoundingClientRect();
  const coordinate = (value: number, length: number) =>
    Math.round(Math.max(0, Math.min(1, value / length)) * 1000);
  return `${coordinate(event.clientX - bounds.left, bounds.width)},${coordinate(event.clientY - bounds.top, bounds.height)}`;
}

export function CalendarDrawing({
  strokes,
  enabled,
  erasing,
  ink,
  width,
  onStroke,
  onErase,
}: {
  strokes: Stroke[];
  enabled: boolean;
  erasing: boolean;
  ink: string;
  width: number;
  onStroke: (stroke: Stroke) => void;
  onErase: (id: string) => void;
}) {
  const active = useRef<{ pointerId: number; points: string } | null>(null);
  const eraserPointer = useRef<number | null>(null);
  const [preview, setPreview] = useState('');
  function erase(event: PointerEvent<SVGSVGElement>) {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const strokeId = target?.getAttribute('data-eraser-hit');
    if (strokeId) onErase(strokeId);
  }
  function begin(event: PointerEvent<SVGSVGElement>) {
    if (erasing && event.isPrimary && event.button === 0) {
      event.preventDefault();
      eraserPointer.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      erase(event);
      return;
    }
    if (!enabled || !event.isPrimary || event.button !== 0) return;
    const point = calendarPoint(event);
    active.current = { pointerId: event.pointerId, points: point };
    setPreview(point);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (erasing && eraserPointer.current === event.pointerId) {
      erase(event);
      return;
    }
    const stroke = active.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return;
    stroke.points += ` ${calendarPoint(event)}`;
    setPreview(stroke.points);
  }
  function finish(event: PointerEvent<SVGSVGElement>, commit: boolean) {
    if (eraserPointer.current === event.pointerId) {
      eraserPointer.current = null;
      return;
    }
    if (active.current?.pointerId !== event.pointerId) return;
    const { points } = active.current;
    active.current = null;
    setPreview('');
    if (commit)
      onStroke({
        id: crypto.randomUUID(),
        ink,
        width,
        points: `${points} ${calendarPoint(event)}`,
      });
  }
  return (
    <svg
      className="desk-calendar-ink"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
      fill="none"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      onLostPointerCapture={(event) => finish(event, false)}
    >
      {strokes.map((stroke) => (
        <polyline
          key={stroke.id}
          points={stroke.points}
          stroke={stroke.ink}
          strokeWidth={stroke.width}
        />
      ))}
      {erasing &&
        strokes.map((stroke) => (
          <polyline
            key={`erase-${stroke.id}`}
            data-eraser-hit={stroke.id}
            points={stroke.points}
            stroke="transparent"
            strokeWidth={Math.max(24, stroke.width + 18)}
            style={{ pointerEvents: 'stroke' }}
          />
        ))}
      {preview && <polyline points={preview} stroke={ink} strokeWidth={width} />}
    </svg>
  );
}
