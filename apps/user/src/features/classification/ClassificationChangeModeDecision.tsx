'use client';

import { useState } from 'react';
import {
  type ClassificationChangeMode,
  classificationChangePresentation,
} from './change-mode-presentation';

export function ClassificationChangeModeDecision({
  mode,
  disabled = false,
  onOwnerConfirm,
  onIndependentReview,
}: {
  mode: ClassificationChangeMode;
  disabled?: boolean;
  onOwnerConfirm: () => Promise<void>;
  onIndependentReview: () => Promise<void>;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const presentation = classificationChangePresentation(mode);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '요청 결과를 확인하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grade-mode" aria-label="등급 변경 방식">
      {mode === 'unavailable' && (
        <>
          <h3>{presentation.title}</h3>
          <p>{presentation.description}</p>
        </>
      )}
      {mode === 'owner_confirmation' && (
        <label>
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy || disabled}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          이 자료의 기밀 등급만 변경합니다.
        </label>
      )}
      {mode === 'owner_confirmation' && (
        <button
          type="button"
          disabled={!confirmed || busy || disabled}
          onClick={() => void run(onOwnerConfirm)}
        >
          {busy ? '확인 중…' : presentation.actionLabel}
        </button>
      )}
      {mode === 'independent_review' && (
        <button
          type="button"
          disabled={busy || disabled}
          onClick={() => void run(onIndependentReview)}
        >
          {busy ? '요청 중…' : presentation.actionLabel}
        </button>
      )}
      {mode === 'unavailable' && <p role="status">서버 판정에 따라 요청을 제출할 수 없습니다.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
