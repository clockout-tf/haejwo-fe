import { useEffect, useRef } from 'react';

export function CompletionToast({ label }: { label: string }) {
  const toast = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = toast.current;
    if (!element) return;
    element.showPopover();
    const timer = window.setTimeout(() => element.hidePopover(), 4000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div
      ref={toast}
      popover="manual"
      className="toast selection-toast completion-toast"
      role="status"
      aria-atomic="true"
    >
      {label}
    </div>
  );
}
