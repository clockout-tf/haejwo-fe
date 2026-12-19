import { useId, useState } from 'react';
import { classificationPolicyGuidance } from '@/shared/ui/classification-policy';

export function GradeHelp() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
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
      <span id={id} role="tooltip" hidden={!open}>
        {classificationPolicyGuidance}
      </span>
    </span>
  );
}
