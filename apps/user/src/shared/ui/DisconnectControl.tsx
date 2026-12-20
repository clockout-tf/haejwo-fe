'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ApiError, call } from '@/shared/api/client';
import type { DeleteImpact, DisconnectInput } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { type MutationIdentity, mutationIdentity } from '@/shared/api/mutation-identity';
import { DeletionImpactList } from '@/shared/ui/DeletionImpactList';
import { ConnectionButton } from './ConnectionButton';
import { QueryState, Result, Status } from './index';

type Props = {
  kind: 'source' | 'integration';
  id: string;
  name: string;
  status: string;
  deleteSlot?: HTMLElement | null;
  onDisconnected?: () => Promise<void>;
};

export function DisconnectControl({ kind, id, name, status, onDisconnected, deleteSlot }: Props) {
  const action = useAction();
  const request = useRef<MutationIdentity | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  useEffect(() => {
    if (editing) dialog.current?.showModal();
  }, [editing]);
  const [scope, setScope] = useState<'source_only' | 'include_derived'>('source_only');
  const [impact, setImpact] = useState<DeleteImpact>();
  const [deletionId, setDeletionId] = useState('');
  const deletion = useApi('getDeletion', { path: { deletion_id: deletionId } }, !!deletionId);
  const awaiting =
    deletion.data?.status === 'pending' ||
    deletion.data?.status === 'running' ||
    deletion.data?.provider_revocation === 'pending';
  const { refetch } = deletion;
  useEffect(() => {
    if (!awaiting || deletion.isError) return;
    const timer = window.setInterval(() => void refetch(), 5000);
    return () => window.clearInterval(timer);
  }, [awaiting, deletion.isError, refetch]);
  const busy = action.busy || status === 'disconnected' || !!deletionId;

  function disconnectSource(body: DisconnectInput, key: string) {
    return kind === 'source'
      ? call('disconnectSource', { path: { source_id: id }, body, key })
      : call('disconnectIntegration', { path: { integration_id: id }, body, key });
  }

  async function disconnect(body: DisconnectInput) {
    const identity = mutationIdentity({ kind, id, body }, request.current);
    request.current = identity;
    let result: Awaited<ReturnType<typeof disconnectSource>>;
    try {
      result = await disconnectSource(body, identity.key);
    } catch (error) {
      if (error instanceof ApiError && error.info?.code === 'DELETE_IMPACT_CHANGED') {
        setImpact(undefined);
        request.current = null;
      }
      throw error;
    }
    request.current = null;
    dialog.current?.close();
    setDeletionId(result.id);
    setImpact(undefined);
    await onDisconnected?.();
  }

  async function preview() {
    setImpact(undefined);
    setPreviewing(true);
    setImpact(await call('previewDeletion', { body: { target_kind: kind, target_id: id, scope } }));
  }

  const deleteButton = (
    <button
      type="button"
      className="quiet delete-collected"
      title="수집 자료 삭제"
      aria-label={`${name} 수집 자료 삭제`}
      disabled={busy}
      onClick={() => {
        setScope('source_only');
        setPreviewing(false);
        setEditing(true);
      }}
    >
      <svg
        aria-hidden="true"
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
      </svg>
    </button>
  );
  return (
    <div className="disconnect-actions" data-testid={`disconnect-${kind}-${id}`}>
      <div className="connection-buttons">
        <ConnectionButton
          label={`${name} 연결만 해제`}
          connected={status === 'active'}
          disabled={busy}
          onClick={() => {
            setPreviewing(false);
            if (confirm(`${name} 연결만 해제합니다. 서버 수집본은 삭제하지 않습니다.`)) {
              void action.run(
                () => disconnect({ delete_collected_data: false }),
                '연동 해제를 접수했습니다.',
              );
            }
          }}
        />
        {deleteSlot ? createPortal(deleteButton, deleteSlot) : deleteButton}
      </div>
      <dialog
        ref={dialog}
        aria-label={`${name} 수집 자료 삭제`}
        className="personalization-dialog deletion-dialog"
        onCancel={(e) => {
          if (action.busy) e.preventDefault();
        }}
        onClose={() => {
          setEditing(false);
          setImpact(undefined);
        }}
      >
        {editing && (
          <>
            <div className="personalization-dialog-head">
              <h2>수집 자료 삭제</h2>
              <button
                type="button"
                className="quiet"
                disabled={action.busy}
                aria-label="삭제 창 닫기"
                onClick={() => dialog.current?.close()}
              >
                ×
              </button>
            </div>
            <p>
              <strong>{name}</strong>
            </p>
            <p className="muted">삭제하면 연결도 해제됩니다. 원래 위치의 파일은 그대로 남습니다.</p>
            <label>
              함께 삭제할 범위
              <select
                value={scope}
                disabled={busy}
                onChange={(event) => {
                  setScope(
                    event.target.value === 'include_derived' ? 'include_derived' : 'source_only',
                  );
                  setImpact(undefined);
                }}
              >
                <option value="source_only">서버 수집 원본만</option>
                <option value="include_derived">수집한 원본과 관련 보고서 모두</option>
              </select>
            </label>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void action.run(preview, '', { invalidateQueries: false })}
            >
              삭제 영향 확인
            </button>
            {impact && (
              <div className="error">
                <p>
                  영향받는 항목 {impact.affected_resources.length}건 · 외부 원본은 삭제하지
                  않습니다.
                </p>
                <DeletionImpactList items={impact.affected_resources} />
                <div className="row connection-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => setImpact(undefined)}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => {
                      if (confirm('표시된 연동과 수집 자료에 대한 삭제를 접수합니다.')) {
                        void action.run(
                          () =>
                            disconnect({
                              delete_collected_data: true,
                              impact_id: impact.id,
                              impact_digest: impact.impact_digest,
                            }),
                          '연동 해제와 삭제를 접수했습니다. 최종 처리 상태를 확인합니다.',
                        );
                      }
                    }}
                  >
                    연동 해제 및 삭제 접수
                  </button>
                </div>
              </div>
            )}
            {previewing && <Result error={action.error} notice="" />}
          </>
        )}
      </dialog>
      {deletionId && (
        <QueryState query={deletion}>
          {deletion.data && (
            <div aria-live="polite">
              <p>
                서버 정리 <Status value={deletion.data.status} />
              </p>
              {deletion.data.provider_revocation && (
                <p>
                  제공자 토큰:{' '}
                  {
                    {
                      pending: '폐기 대기',
                      revoked: '폐기 확인',
                      unconfirmed: '외부 폐기 미확인 — 제공자 설정 확인 필요',
                      not_supported: '외부 폐기 미지원 또는 공유 연결 — 제공자 설정 확인 필요',
                    }[deletion.data.provider_revocation]
                  }
                </p>
              )}
            </div>
          )}
          <button type="button" className="secondary" onClick={() => void refetch()}>
            처리 상태 새로 확인
          </button>
        </QueryState>
      )}
      {!editing && <Result error={previewing ? null : action.error} notice={action.notice} />}
    </div>
  );
}
