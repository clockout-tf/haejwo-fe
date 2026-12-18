'use client';

import { useRef, useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type { SensitiveWarningAcknowledgement } from '@/shared/api/generated/types';

const SAFE_WARNING_LABELS: Record<string, string> = {
  resident_id: '주민등록번호',
  foreigner_id: '외국인등록번호',
  passport: '여권번호',
  driver_license: '운전면허번호',
  card_number: '카드번호',
  account_number: '계좌번호',
  password: '비밀번호',
  api_key: 'API 키',
  scan_limit: '검사 한도 초과',
  phone: '전화번호',
  email: '이메일 주소',
  address_detail: '상세 주소',
};

type Props = {
  reviewId: string;
  acknowledgement: SensitiveWarningAcknowledgement;
  refreshReview: () => Promise<unknown>;
};

export function SensitiveWarningAcknowledgementPanel({
  reviewId,
  acknowledgement,
  refreshReview,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [conflictIdentity, setConflictIdentity] = useState('');
  const [submittedIdentity, setSubmittedIdentity] = useState('');
  const identity = `${acknowledgement.revision_id}:${acknowledgement.warning_set_digest ?? ''}`;
  const idempotency = useRef<{ identity: string; key: string } | null>(null);
  const running = useRef(false);
  const conflict = conflictIdentity === identity;

  const eligible =
    acknowledgement.status === 'required' &&
    acknowledgement.can_acknowledge &&
    acknowledgement.warning_set_digest !== null;
  const showPanel =
    acknowledgement.warning_summary.length > 0 || acknowledgement.status !== 'not_required';
  if (!showPanel) return null;

  async function refresh(): Promise<boolean> {
    setRefreshFailed(false);
    try {
      await refreshReview();
      return true;
    } catch {
      setRefreshFailed(true);
      return false;
    }
  }

  async function acknowledge() {
    if (!eligible || running.current || submittedIdentity === identity) return;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    setRefreshFailed(false);
    if (!idempotency.current || idempotency.current.identity !== identity) {
      idempotency.current = { identity, key: crypto.randomUUID() };
    }

    try {
      await call('acknowledgeSensitiveWarnings', {
        path: { review_id: reviewId },
        body: {
          expected_revision_id: acknowledgement.revision_id,
          expected_warning_set_digest: acknowledgement.warning_set_digest as string,
        },
        key: idempotency.current.key,
      });
      setSubmittedIdentity(identity);
      setNotice('현재 버전의 경고 확인만 기록했습니다. 승인·전송·재시도는 실행하지 않았습니다.');
      await refresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setConflictIdentity(identity);
        setError(
          '검토 버전 또는 경고 상태가 변경되었습니다. 최신 내용을 확인합니다. 전송은 시작되지 않았습니다.',
        );
        if (await refresh()) {
          setError('');
          setNotice('최신 검토 상세를 불러왔습니다. 새 버전의 경고를 확인하세요.');
        }
      } else if (cause instanceof ApiError && cause.status === 403) {
        setError(
          '현재 배정된 검토자에게만 경고 확인 권한이 있습니다. 확인 요청은 기록되지 않았습니다.',
        );
      } else if (cause instanceof ApiError && cause.status === 503) {
        setError('보호 정보 확인을 완료하지 못해 보류했습니다. 자동으로 다시 시도하지 않았습니다.');
      } else {
        setError('경고 확인을 기록하지 못했습니다. 최신 검토 상태를 확인하세요.');
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="review-check" aria-label="보호 정보 경고 확인" aria-busy={busy}>
      <h3>보호 정보 경고</h3>
      <p>
        서버가 허용한 경고 종류와 건수만 표시합니다. 이 확인은 보고서 승인과 별개이며, 이메일·Drive
        전송이나 재시도를 시작하지 않습니다.
      </p>
      <ul>
        {acknowledgement.warning_summary.map(({ kind, count }) => (
          <li key={kind}>
            {SAFE_WARNING_LABELS[kind] ?? '보호 정보 경고'} {count}건
          </li>
        ))}
      </ul>
      <p>
        확인 상태: {acknowledgement.status === 'acknowledged' ? '확인됨' : '확인 필요'} · 검사 규칙{' '}
        {acknowledgement.rule_version}
      </p>
      {acknowledgement.status === 'acknowledged' && acknowledgement.acknowledged_at && (
        <p>현재 버전의 확인 시각: {acknowledgement.acknowledged_at}</p>
      )}
      {acknowledgement.status === 'required' &&
        (acknowledgement.can_acknowledge ? (
          <>
            <button
              type="button"
              disabled={busy || submittedIdentity === identity || conflict}
              onClick={acknowledge}
            >
              {busy
                ? '확인 기록 중'
                : submittedIdentity === identity
                  ? '확인 기록됨 · 최신 상태 조회 필요'
                  : '현재 버전의 경고 확인'}
            </button>
            {submittedIdentity === identity && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => void refresh()}
              >
                최신 검토 상태 다시 조회
              </button>
            )}
          </>
        ) : (
          <p role="note">현재 배정과 권한 상태에서는 이 경고를 확인할 수 없습니다.</p>
        ))}
      {conflict && !refreshFailed && (
        <p role="status">최신 검토 정보를 다시 불러왔습니다. 새로 표시된 경고를 확인하세요.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {refreshFailed && (
        <p role="alert">
          최신 확인 상태를 불러오지 못했습니다. 확인 요청은 자동 반복하지 않았습니다.
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => void refresh()}
          >
            최신 검토 상태 다시 조회
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
