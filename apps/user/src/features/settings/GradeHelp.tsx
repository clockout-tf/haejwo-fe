import { useId, useLayoutEffect, useRef, useState } from 'react';
import { classificationPolicyGuidance } from '@/shared/ui/classification-policy';

/** 설명 상자를 자를 수 있는 가장 가까운 스크롤 칸(없으면 null = 화면). */
function clippingParent(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node && node !== document.body) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY !== 'visible') return node;
    node = node.parentElement;
  }
  return null;
}

export function GradeHelp() {
  const id = useId();
  const tipRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [above, setAbove] = useState(false);

  // 아래 자리가 모자라 스크롤 칸 끝에서 잘리면 ⓘ 위로 연다.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!open || !tip) {
      setAbove(false);
      return;
    }
    // 설명 상자는 위치 기준 칸(제목 줄) 바로 아래·위에 붙는다.
    const anchor = (tip.offsetParent as HTMLElement | null)?.getBoundingClientRect();
    if (!anchor) return;
    const box = clippingParent(tip)?.getBoundingClientRect();
    const bottomEdge = Math.min(box?.bottom ?? window.innerHeight, window.innerHeight);
    const topEdge = Math.max(box?.top ?? 0, 0);
    const need = tip.offsetHeight + 4;
    setAbove(anchor.bottom + need > bottomEdge && anchor.top - need >= topEdge);
  }, [open]);
  function close() {
    setPinned(false);
    setOpen(false);
  }
  return (
    <span
      className="grade-help"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setOpen(true);
      }}
      onPointerLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        type="button"
        className="quiet"
        aria-label="기본 등급 안내"
        aria-describedby={id}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onClick={() => {
          if (pinned) close();
          else {
            setOpen(true);
            setPinned(true);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close();
        }}
      >
        <svg
          aria-hidden="true"
          width="17"
          height="17"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <circle cx="10" cy="10" r="8.2" />
          <path d="M10 9v5M10 6v.3" />
        </svg>
      </button>
      <span
        id={id}
        ref={tipRef}
        role="tooltip"
        hidden={!open}
        data-place={above ? 'top' : undefined}
      >
        {classificationPolicyGuidance}
      </span>
    </span>
  );
}
