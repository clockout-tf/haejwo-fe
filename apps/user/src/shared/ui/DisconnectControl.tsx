'use client';

import { useEffect, useState } from 'react';
import { call } from '@/shared/api/client';
import type { DeleteImpact, DisconnectInput } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { QueryState, Result, Status } from './index';

type Props = {
  kind: 'source' | 'integration';
  id: string;
  disabled?: boolean;
  onDisconnected?: () => Promise<void>;
};

export function DisconnectControl({ kind, id, disabled, onDisconnected }: Props) {
  const action = useAction();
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
  const busy = action.busy || disabled;

  async function disconnect(body: DisconnectInput) {
    const result =
      kind === 'source'
        ? await call('disconnectSource', { path: { source_id: id }, body })
        : await call('disconnectIntegration', { path: { integration_id: id }, body });
    setDeletionId(result.id);
    setImpact(undefined);
    await onDisconnected?.();
  }

  async function preview() {
    setImpact(undefined);
    setImpact(await call('previewDeletion', { body: { target_kind: kind, target_id: id, scope } }));
  }

  return (
    <div className="stack" data-testid={`disconnect-${kind}-${id}`}>
      <button
        type="submit"
        className="secondary"
        disabled={busy}
        onClick={() => {
          if (confirm('연결만 해제합니다. 서버 수집본은 삭제하지 않습니다.')) {
            void action.run(
              () => disconnect({ delete_collected_data: false }),
              '연동 해제를 접수했습니다.',
            );
          }
        }}
      >
        연결만 해제
      </button>
      <label>
        함께 삭제할 범위
        <select
          value={scope}
          disabled={busy}
          onChange={(event) => {
            setScope(event.target.value === 'include_derived' ? 'include_derived' : 'source_only');
            setImpact(undefined);
          }}
        >
          <option value="source_only">서버 수집 원본만</option>
          <option value="include_derived">관련 파생 보고서 포함</option>
        </select>
      </label>
      <button
        type="submit"
        className="secondary"
        disabled={busy}
        onClick={() => void action.run(preview)}
      >
        삭제 영향 확인
      </button>
      {impact && (
        <div className="error">
          <p>영향받는 자원 {impact.affected_resources.length}건 · 외부 원본은 삭제하지 않습니다.</p>
          <ul>
            {impact.affected_resources.map((resource) => (
              <li key={`${resource.kind}:${resource.id}`}>
                {resource.kind} · {resource.id} ·{' '}
                {resource.access_effect === 'retained_source_unavailable'
                  ? '보고서 유지 / 원본 접근 차단'
                  : resource.access_effect === 'disconnect'
                    ? '연동 해제'
                    : '서버 접근 차단 및 삭제 대상'}
              </li>
            ))}
          </ul>
          <button
            type="submit"
            className="secondary"
            disabled={busy}
            onClick={() => setImpact(undefined)}
          >
            취소
          </button>
          <button
            type="submit"
            className="danger"
            disabled={busy}
            onClick={() => {
              if (confirm('표시된 연동과 수집 자료에 대한 삭제를 접수할까요?')) {
                void action.run(
                  () =>
                    disconnect({
                      delete_collected_data: true,
                      impact_id: impact.id,
                      impact_digest: impact.impact_digest,
                    }),
                  '연동 해제와 삭제를 접수했습니다. 최종 처리 상태를 확인하세요.',
                );
              }
            }}
          >
            연동 해제 및 삭제 접수
          </button>
        </div>
      )}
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
          <button type="submit" className="secondary" onClick={() => void refetch()}>
            처리 상태 새로 확인
          </button>
        </QueryState>
      )}
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}
