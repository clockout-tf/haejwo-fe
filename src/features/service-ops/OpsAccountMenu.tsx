'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './service-ops.module.css';

/**
 * 보드 테마(시안 5) 왼쪽 메뉴 아래 계정 버튼. 사람 아이콘을 누르면 로그인한 계정과 로그아웃을 보여 준다.
 * 왼쪽 메뉴 아래의 로그인 정보 대신 쓴다.
 */
export function OpsAccountMenu({
  name,
  signingOut,
  onSignOut,
}: {
  name: string;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    // 초점이 아이콘 버튼에 있어도 Esc로 닫히게 문서 전체에서 듣는다.
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={styles.accountMenu} ref={rootRef}>
      <button
        ref={buttonRef}
        className={styles.accountButton}
        type="button"
        aria-label={`로그인 계정 ${name}`}
        title={`로그인 계정 · ${name}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
        </svg>
      </button>

      {open && (
        <div id={id} className={styles.accountPop} role="dialog" aria-label="로그인 계정">
          <span className={styles.accountPopLabel}>로그인 계정</span>
          <strong className={styles.accountPopName}>{name}</strong>
          <span className={styles.accountPopRole}>서비스 관리자</span>
          <button
            className={styles.accountPopOut}
            type="button"
            disabled={signingOut}
            onClick={onSignOut}
          >
            {signingOut ? '로그아웃 중…' : '로그아웃'}
          </button>
        </div>
      )}
    </div>
  );
}
