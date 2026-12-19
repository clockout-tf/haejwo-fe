import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { classificationPolicyGuidance } from './classification-policy';

const readingTimeMs = 30_000;

export function ClassificationHelp({
  scope,
  guidance = classificationPolicyGuidance,
}: {
  scope: string;
  guidance?: string;
}) {
  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
    setReading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) close();
    }
    function dismissEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      anchor.current?.querySelector('button')?.focus();
      close();
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissEscape);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open || reading) return;
    const timer = window.setTimeout(close, readingTimeMs);
    return () => window.clearTimeout(timer);
  }, [open, reading, close]);

  return (
    <div className="recording-help" ref={anchor}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className="text-button"
        onClick={() => (open ? close() : setOpen(true))}
      >
        기밀 등급별 처리 기준
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
          aria-hidden="true"
        >
          <use href="/desk-assets/icons.svg#Info" />
        </svg>
      </button>
      {open && (
        <section
          className="policy-bubble"
          id={id}
          aria-label="기밀 등급 안내"
          onFocus={() => setReading(true)}
          onBlur={() => setReading(false)}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setReading(true);
          }}
          onPointerLeave={(event) => setReading(event.currentTarget.matches(':focus-within'))}
        >
          <p>
            {scope} {guidance}
          </p>
        </section>
      )}
    </div>
  );
}
