'use client';

import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import type { OpsUserLookupResult } from '@/shared/api/generated/types';
import { lookupOpsUser } from './api';
import { useOpsReportError } from './OpsAccess';
import styles from './service-ops.module.css';

export function ExactEmailLookup({
  label,
  orgId,
  onResolved,
  onInputChanged,
}: {
  label: string;
  orgId?: string;
  onResolved: (result: OpsUserLookupResult) => void;
  onInputChanged?: () => void;
}) {
  const inputId = useId();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reportError = useOpsReportError();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    onInputChanged?.();
    setBusy(true);
    try {
      const result = await lookupOpsUser(email, orgId);
      if (mounted.current) onResolved(result);
    } catch (requestError) {
      if (!mounted.current) return;
      reportError(requestError);
      setError(
        requestError instanceof Error ? requestError.message : '사용자 조회를 완료하지 못했습니다.',
      );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className={styles.exactLookup}>
      <form className={styles.lookupForm} onSubmit={(event) => void submit(event)}>
        <label htmlFor={inputId}>
          {label}
          <input
            id={inputId}
            type="email"
            value={email}
            maxLength={254}
            required
            disabled={busy}
            autoComplete="off"
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
              onInputChanged?.();
            }}
          />
        </label>
        <button className={styles.secondaryButton} type="submit" disabled={busy || !email.trim()}>
          {busy ? '조회 중…' : '정확히 조회'}
        </button>
      </form>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
