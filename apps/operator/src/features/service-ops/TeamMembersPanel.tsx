'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { call } from '@/shared/api/client';
import type { OpsTeamMember, OpsUserLookupResult } from '@/shared/api/generated/types';
import { teamMemberData, useOpsTeamMembers } from './api';
import { ExactEmailLookup } from './ExactEmailLookup';
import { OpsError, OpsQueryState, useOpsReportError } from './OpsAccess';
import { OpsEmpty, OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';

type MembershipState = OpsTeamMember['state'];

export function TeamMembersPanel({
  team,
}: {
  team: {
    id: string;
    name: string;
    status: 'active' | 'retired';
    purge_due_at: string | null;
    revision: number;
  };
}) {
  const queryClient = useQueryClient();
  const reportError = useOpsReportError();
  const members = useOpsTeamMembers(team.id, true);
  const { items, revision } = teamMemberData(members);
  const [lookup, setLookup] = useState<OpsUserLookupResult | null>(null);
  const [drafts, setDrafts] = useState<Record<string, MembershipState>>({});
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');

  async function saveMembership(userId: string, expectedState: 'absent' | MembershipState) {
    if (revision === undefined || busyId) return;
    const state = drafts[userId] ?? (expectedState === 'absent' ? 'member' : expectedState);
    setBusyId(userId);
    setError(null);
    setNotice('');
    try {
      await call('setOpsMembership', {
        path: { org_id: team.id, user_id: userId },
        body: {
          expected_revision: revision,
          expected_state: expectedState,
          state,
        },
      });
      setNotice('소속 변경 결과를 서버에서 확인했습니다.');
      setLookup(null);
      setDrafts((current) => {
        const next = { ...current };
        delete next[userId];
        return next;
      });
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeamMembers', team.id] });
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeams', 'service-ops'] });
    } catch (requestError) {
      reportError(requestError);
      setError(requestError);
    } finally {
      setBusyId('');
    }
  }

  return (
    <OpsPanel
      title={`${team.name} · 팀 소속`}
      sub="기존 소속과 서버가 반환한 현재 상태만 표시합니다."
    >
      <div className={styles.teamInfo}>
        <span className={team.status === 'active' ? styles.activeState : styles.retiredState}>
          {team.status === 'active' ? '활성 팀' : '삭제 대기'}
        </span>
        {team.purge_due_at && (
          <span>
            삭제 예정 {new Date(team.purge_due_at).toLocaleString('ko-KR', { timeZone: 'UTC' })} UTC
          </span>
        )}
        <span>revision {revision ?? team.revision}</span>
      </div>
      <p className={styles.muted}>
        마지막 활성 팀 관리자의 강등·비활성화는 서버에서 차단됩니다. 소속 변경은 개인 소유 자료나
        독립 업무 역할을 바꾸지 않습니다.
      </p>

      {team.status === 'active' && (
        <div className={styles.lookupBox}>
          <ExactEmailLookup
            label="가입 이메일 정확 조회"
            orgId={team.id}
            onResolved={setLookup}
            onInputChanged={() => setLookup(null)}
          />
          {lookup?.user_id && lookup.membership && (
            <div className={styles.lookupResult}>
              <span>가입 사용자 확인 · {lookup.user_id}</span>
              <span>현재 소속: {lookup.membership.state}</span>
              {lookup.membership.state === 'absent' && (
                <MembershipEditor
                  userId={lookup.user_id}
                  currentState="absent"
                  state={drafts[lookup.user_id] ?? 'member'}
                  busy={Boolean(busyId)}
                  onState={(state) =>
                    setDrafts((current) => ({ ...current, [lookup.user_id as string]: state }))
                  }
                  onSave={() => void saveMembership(lookup.user_id as string, 'absent')}
                />
              )}
            </div>
          )}
          {lookup && !lookup.user_id && (
            <p className={styles.muted} role="status">
              활성 가입 계정이 없습니다.
            </p>
          )}
        </div>
      )}

      <OpsError error={error} />
      {notice && (
        <p className={styles.success} role="status">
          {notice}
        </p>
      )}
      <OpsQueryState query={members}>
        {items.length ? (
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th scope="col">사용자 ID</th>
                  <th scope="col">현재 소속</th>
                  <th scope="col">변경</th>
                </tr>
              </thead>
              <tbody>
                {items.map((member) => (
                  <tr key={member.user_id}>
                    <td>
                      <code title={member.user_id}>{member.user_id}</code>
                    </td>
                    <td>{membershipLabel(member.state)}</td>
                    <td>
                      <MembershipEditor
                        userId={member.user_id}
                        currentState={member.state}
                        state={drafts[member.user_id] ?? member.state}
                        busy={Boolean(busyId)}
                        disabled={team.status !== 'active'}
                        onState={(state) =>
                          setDrafts((current) => ({ ...current, [member.user_id]: state }))
                        }
                        onSave={() => void saveMembership(member.user_id, member.state)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <OpsEmpty
            text={
              team.status === 'active'
                ? '현재 불러온 소속이 없습니다.'
                : '제거 대기 팀은 소속을 변경할 수 없습니다.'
            }
          />
        )}
        {members.hasNextPage && (
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={members.isFetchingNextPage}
            onClick={() => void members.fetchNextPage()}
          >
            {members.isFetchingNextPage ? '불러오는 중…' : '소속 목록 더 불러오기'}
          </button>
        )}
      </OpsQueryState>
    </OpsPanel>
  );
}

function membershipLabel(state: MembershipState): string {
  if (state === 'admin') return '팀 관리자';
  if (state === 'member') return '구성원';
  return '비활성';
}

function MembershipEditor({
  userId,
  currentState,
  state,
  busy,
  disabled = false,
  onState,
  onSave,
}: {
  userId: string;
  currentState: 'absent' | MembershipState;
  state: MembershipState;
  busy: boolean;
  disabled?: boolean;
  onState: (state: MembershipState) => void;
  onSave: () => void;
}) {
  return (
    <div className={styles.membershipEditor}>
      <select
        aria-label={`사용자 ${userId} 소속 상태`}
        value={state}
        disabled={disabled || busy}
        onChange={(event) => onState(event.target.value as MembershipState)}
      >
        <option value="member">구성원</option>
        <option value="admin">팀 관리자</option>
        <option value="inactive">비활성</option>
      </select>
      <button
        type="button"
        className={styles.secondaryButton}
        disabled={disabled || busy || (currentState !== 'absent' && currentState === state)}
        onClick={onSave}
      >
        {busy ? '저장 중…' : currentState === 'absent' ? '소속 등록' : '소속 변경'}
      </button>
    </div>
  );
}
