'use client';

import { useState } from 'react';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type { Confirmation } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import { exclusionReason, statusNames } from '@/shared/ui/confirmation';
import type { TeamMembersQuery } from './useTeamMembers';

type RecordProps = {
  orgId: string;
  item: Confirmation;
  name: string;
};

function CorrectionDialog({
  orgId,
  item,
  name,
  onClose,
  onSaved,
}: RecordProps & { onClose: () => void; onSaved: () => void }) {
  const action = useAction();
  const [decision, setDecision] = useState<Confirmation['classification']>();
  const classification = decision ?? item.classification;
  const [reason, setReason] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  async function copyRequest() {
    try {
      await navigator.clipboard.writeText(item.request_id);
      setCopyStatus('요청 ID를 복사했습니다.');
    } catch {
      setCopyStatus('자동 복사가 차단됐습니다. 요청 ID를 직접 선택해 복사할 수 있습니다.');
    }
  }
  async function save() {
    if (
      !reason.trim() ||
      !window.confirm(
        `${name} · ${statusNames[item.classification]}에서 ${statusNames[classification]} 상태로 정정하시겠습니까?\n사유 · ${reason.trim()}`,
      )
    )
      return;
    const result = await action.run(
      () =>
        call('adminCorrectConfirmation', {
          path: { org_id: orgId, confirmation_id: item.id },
          body: { classification, reason: reason.trim() },
        }),
      '정정 기록을 저장했습니다.',
    );
    if (result) onSaved();
  }

  function close() {
    if (!action.busy) onClose();
  }
  return (
    <Modal open iconClose title="업무 확인 기록 정정" onClose={close}>
      <p>
        <strong>{name}</strong> · {statusNames[item.classification]}
      </p>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {item.opportunity_at && (
          <small>
            확인 가능 시각{' '}
            <time dateTime={item.opportunity_at}>
              {new Date(item.opportunity_at).toLocaleString('ko-KR')}
            </time>
          </small>
        )}
        <div className="team-line">
          <small>요청 ID {item.request_id}</small>
          <button className="secondary" type="button" onClick={copyRequest}>
            ID 복사
          </button>
        </div>
        {copyStatus && <small role="status">{copyStatus}</small>}
        <label>
          변경할 상태
          <select
            disabled={action.busy}
            value={classification}
            onChange={(event) => setDecision(event.target.value as Confirmation['classification'])}
          >
            {Object.entries(statusNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          정정 사유
          <textarea
            required
            rows={2}
            disabled={action.busy}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <Result error={action.error} notice="" />
        <div className="team-correction-actions">
          <button type="button" className="secondary" disabled={action.busy} onClick={close}>
            취소
          </button>
          <button type="submit" className="primary" disabled={action.busy || !reason.trim()}>
            정정 기록 저장
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ConfirmationRecord({ orgId, item, name }: RecordProps) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <li className="team-record">
      <div className="team-record-info">
        <strong>{name}</strong>
        {item.confirmed_at && (
          <small>
            확인 시각{' '}
            <time dateTime={item.confirmed_at}>
              {new Date(item.confirmed_at).toLocaleString('ko-KR')}
            </time>
          </small>
        )}
        {item.exclusion_reason && <small>제외 사유 · {exclusionReason(item)}</small>}
      </div>
      <span data-classification={item.classification}>{statusNames[item.classification]}</span>
      <button
        className="secondary team-correct"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setSaved(false);
          setEditing(true);
        }}
      >
        정정
      </button>
      {editing && (
        <CorrectionDialog
          orgId={orgId}
          item={item}
          name={name}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setSaved(true);
          }}
        />
      )}
      {saved && <CompletionToast label="정정 기록을 저장했습니다." />}
    </li>
  );
}

export function TeamConfirmations({
  orgId,
  members,
}: {
  orgId: string;
  members: TeamMembersQuery;
}) {
  const records = usePagedApi('adminConfirmations', {
    path: { org_id: orgId },
    query: { limit: 100 },
  });
  const names = new Map(members.data?.items.map((member) => [member.user_id, member.display_name]));
  return (
    <Panel title="구성원별 업무 확인 기록">
      <p className="muted">
        미확인은 업무 미수행을 뜻하지 않습니다. 전송 실패·부재·전체 알림 제외는 미확인 평가에서
        제외됩니다.
      </p>
      <QueryState query={records}>
        {records.data?.items.length ? (
          <>
            <div className="team-record team-record-head" aria-hidden="true">
              <span>구성원 · 확인 기록</span>
              <span>확인 상태</span>
              <span>관리</span>
            </div>
            <ul aria-label="알림 확인 기록">
              {records.data.items.map((item) => (
                <ConfirmationRecord
                  key={item.id}
                  item={item}
                  orgId={orgId}
                  name={names.get(item.user_id) || `구성원 ${item.user_id.slice(0, 8)}`}
                />
              ))}
            </ul>
          </>
        ) : (
          <Empty text="조회된 알림 확인 기록이 없습니다." />
        )}
        <PageMore query={records} />
      </QueryState>
    </Panel>
  );
}
