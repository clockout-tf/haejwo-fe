import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { connected: boolean; label: string };

export function ConnectionButton({ connected, label, children, ...props }: Props) {
  return (
    <button
      type="button"
      className="secondary link-control"
      data-connected={connected}
      title={label}
      aria-label={label}
      {...props}
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {connected ? (
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        ) : (
          <path d="M12 5l1.5-1.5a5 5 0 0 1 7 7L19 12M5 12l-1.5 1.5a5 5 0 0 0 7 7L12 19M2 7h4M7 2v4M17 18v4M18 17h4" />
        )}
      </svg>
      {children}
    </button>
  );
}
