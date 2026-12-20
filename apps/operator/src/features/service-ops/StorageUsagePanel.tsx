'use client';

import { useState } from 'react';
import type { OpsUserLookupResult } from '@/shared/api/generated/types';
import { useApi } from '@/shared/api/hooks';
import { teamListData, useOpsTeams } from './api';
import { ExactEmailLookup } from './ExactEmailLookup';
import { OpsQueryState } from './OpsAccess';
import { OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';
import { StorageSummary } from './UsageSummary';

type StorageRequest =
  | { scope: 'service' }
  | { scope: 'user'; userId: string }
  | { scope: 'team'; orgId: string };

export function StorageUsagePanel() {
  const [draft, setDraft] = useState<StorageRequest>({ scope: 'service' });
  const [request, setRequest] = useState<StorageRequest>({ scope: 'service' });
  const [lookup, setLookup] = useState<OpsUserLookupResult | null>(null);
  const teams = useOpsTeams(true);
  const { items: teamItems } = teamListData(teams);
  const usage = useApi('getOpsUsage', {
    query:
      request.scope === 'service'
        ? { scope: 'service' }
        : request.scope === 'user'
          ? { scope: 'user', user_id: request.userId }
          : { scope: 'team', org_id: request.orgId },
  });

  function refresh() {
    if (draft.scope === 'team' && !draft.orgId) return;
    if (draft.scope === 'user' && !draft.userId) return;
    if (JSON.stringify(draft) === JSON.stringify(request)) void usage.refetch();
    else setRequest(draft);
  }

  return (
    <OpsPanel
      title="저장량 조회"
      sub="화면을 열면 서비스 집계를 조회합니다. 조건을 바꾼 뒤에는 새로고침을 선택합니다."
    >
      <div className={styles.usageControls}>
        <label>
          저장량 범위
          <select
            value={draft.scope}
            onChange={(event) => {
              const scope = event.target.value as StorageRequest['scope'];
              setDraft(
                scope === 'service'
                  ? { scope }
                  : scope === 'user'
                    ? { scope, userId: lookup?.user_id ?? '' }
                    : { scope, orgId: '' },
              );
            }}
          >
            <option value="service">서비스 전체</option>
            <option value="user">정확 조회한 개인</option>
            <option value="team">활성 팀 필터</option>
          </select>
        </label>
        {draft.scope === 'team' && (
          <label>
            활성 팀
            <select
              value={draft.orgId}
              onChange={(event) => setDraft({ scope: 'team', orgId: event.target.value })}
            >
              <option value="">팀 선택</option>
              {teamItems
                .filter((team) => team.status === 'active')
                .map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {draft.scope === 'user' && (
          <span className={styles.muted}>
            {lookup?.user_id ? `조회 대상 ${lookup.user_id}` : '아래에서 이메일을 정확 조회합니다.'}
          </span>
        )}
        <button
          className={styles.primaryButton}
          type="button"
          disabled={
            draft.scope === 'team' ? !draft.orgId : draft.scope === 'user' ? !draft.userId : false
          }
          onClick={refresh}
        >
          저장량 새로고침
        </button>
      </div>
      {draft.scope === 'user' && (
        <ExactEmailLookup
          label="조회할 개인의 가입 이메일"
          onResolved={(result) => {
            setLookup(result);
            setDraft({ scope: 'user', userId: result.user_id ?? '' });
          }}
          onInputChanged={() => {
            setLookup(null);
            setDraft((current) =>
              current.scope === 'user' ? { scope: 'user', userId: '' } : current,
            );
          }}
        />
      )}
      {lookup && draft.scope === 'user' && (
        <p className={styles.muted} role="status">
          {lookup.user_id ? `가입 사용자 확인 · ${lookup.user_id}` : '활성 가입 계정이 없습니다.'}
        </p>
      )}
      <OpsQueryState query={teams}>
        {teams.hasNextPage && (
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={teams.isFetchingNextPage}
            onClick={() => void teams.fetchNextPage()}
          >
            {teams.isFetchingNextPage ? '팀 목록 불러오는 중…' : '팀 목록 더 불러오기'}
          </button>
        )}
      </OpsQueryState>
      {JSON.stringify(draft) === JSON.stringify(request) && (
        <OpsQueryState query={usage}>
          {usage.data && <StorageSummary value={usage.data} />}
        </OpsQueryState>
      )}
    </OpsPanel>
  );
}
