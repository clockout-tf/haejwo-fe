'use client';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import { type DeskCardId, isDeskCardId } from './preferences';

type MoveGesture = {
  pointerId: number;
  startX: number;
  startY: number;
  target: DeskCardId | null;
};

export function DeskCardMoveHandle({
  id,
  label,
  lockedCard,
  onTargetChange,
  onMove,
  onMoveByStep,
}: {
  id: DeskCardId;
  label: string;
  lockedCard: DeskCardId | null;
  onTargetChange: (target: DeskCardId | null) => void;
  onMove: (id: DeskCardId, target: DeskCardId) => void;
  onMoveByStep: (id: DeskCardId, direction: -1 | 1) => void;
}) {
  const gesture = useRef<MoveGesture | null>(null);

  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || id === lockedCard) return;
    event.preventDefault();
    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      target: null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) < 5) return;
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const target = element?.closest<HTMLElement>('[data-card]')?.dataset.card;
    active.target = isDeskCardId(target) && target !== id && target !== lockedCard ? target : null;
    onTargetChange(active.target);
  }

  function finish(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    gesture.current = null;
    onTargetChange(null);
    if (commit && active.target) onMove(id, active.target);
  }

  function moveByKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      onMoveByStep(id, -1);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      onMoveByStep(id, 1);
    }
  }

  return (
    <button
      type="button"
      className="desk-card-move-handle"
      aria-label={`${label} 카드 이동`}
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
      title={
        id === lockedCard ? '검토 대기 카드는 첫 위치에 고정됩니다.' : '드래그하거나 방향키로 이동'
      }
      disabled={id === lockedCard}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      onLostPointerCapture={(event) => finish(event, false)}
      onKeyDown={moveByKey}
    >
      <span aria-hidden="true">⠿</span>
      <span>이동</span>
    </button>
  );
}
