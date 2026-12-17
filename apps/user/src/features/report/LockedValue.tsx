'use client';

import { createContext, type ReactNode, useContext, useEffect, useId, useState } from 'react';

const NoticeContext = createContext<{
  activeId: string | null;
  toggle: (id: string) => void;
} | null>(null);

export function LockedValueNotices({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeId) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveId(null);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [activeId]);

  return (
    <NoticeContext
      value={{ activeId, toggle: (id) => setActiveId((current) => (current === id ? null : id)) }}
    >
      {children}
    </NoticeContext>
  );
}

export function LockedValue({
  value,
  label,
  showEmpty = false,
}: {
  value: string;
  label?: string;
  showEmpty?: boolean;
}) {
  const notice = useContext(NoticeContext);
  const id = useId();
  if (!notice || (!value && !showEmpty)) return <span>{value}</span>;
  const expanded = notice.activeId === id;

  return (
    <span className={`flow-locked-anchor${value ? '' : ' flow-locked-anchor-empty'}`}>
      <button
        type="button"
        className={`flow-locked-button${value ? '' : ' flow-locked-button-empty'}`}
        aria-label={[label, value || '빈 잠금 항목'].filter(Boolean).join(' ')}
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        aria-describedby={expanded ? id : undefined}
        onClick={() => notice.toggle(id)}
      >
        {value}
      </button>
      {expanded && (
        <span id={id} className="flow-locked-notice" role="status">
          고칠 수 없는 항목입니다
        </span>
      )}
    </span>
  );
}
