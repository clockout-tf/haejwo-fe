'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { call } from '@/shared/api/client';
import type { OpsTeam } from '@/shared/api/generated/types';
import { teamListData, useOpsTeams } from './api';
import { OpsError, OpsQueryState, useOpsReportError } from './OpsAccess';
import { OpsEmpty, OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';
import { TeamMembersPanel } from './TeamMembersPanel';
import { TeamRegistrationForm } from './TeamRegistrationForm';

export function OpsTeamManagement() {
  const teams = useOpsTeams(true);
  const { items, totalCount } = teamListData(teams);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [createdTeam, setCreatedTeam] = useState<OpsTeam | null>(null);
  const selectedTeam =
    items.find((team) => team.id === selectedTeamId) ??
    (createdTeam?.id === selectedTeamId ? createdTeam : null);

  useEffect(() => {
    if (!selectedTeamId && items.length) {
      setSelectedTeamId(items.find((team) => team.status === 'active')?.id ?? items[0].id);
    }
  }, [items, selectedTeamId]);

  return (
    <section className={styles.content} aria-label="팀과 소속 관리">
      <div className={styles.grid}>
        <TeamRegistrationForm
          onCreated={(team) => {
            setCreatedTeam(team);
            setSelectedTeamId(team.id);
          }}
        />
        <OpsPanel
          title="팀 목록"
          sub={
            totalCount === undefined
              ? '팀 목록을 불러오는 중입니다.'
              : `전체 ${totalCount.toLocaleString('ko-KR')}개 팀`
          }
        >
          <OpsQueryState query={teams}>
            {items.length ? (
              <div className={styles.teamList}>
                {items.map((team) => (
                  <button
                    className={selectedTeamId === team.id ? styles.teamSelected : styles.teamRow}
                    key={team.id}
                    type="button"
                    aria-pressed={selectedTeamId === team.id}
                    onClick={() => setSelectedTeamId(team.id)}
                  >
                    <span>
                      <strong>{team.name}</strong>
                      <small>{team.id}</small>
                    </span>
                    <span
                      className={
                        team.status === 'active' ? styles.activeState : styles.retiredState
                      }
                    >
                      {team.status === 'active' ? '활성' : '삭제 대기'}
                    </span>
                    <span>
                      {team.active_member_count}명 · 관리자 {team.active_admin_count}명
                    </span>
                  </button>
                ))}
                {teams.hasNextPage && (
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    disabled={teams.isFetchingNextPage}
                    onClick={() => void teams.fetchNextPage()}
                  >
                    {teams.isFetchingNextPage ? '불러오는 중…' : '다음 팀 페이지'}
                  </button>
                )}
              </div>
            ) : (
              <OpsEmpty text="등록된 팀이 없습니다." />
            )}
          </OpsQueryState>
        </OpsPanel>
      </div>

      {selectedTeam && <TeamOperations team={selectedTeam} onUpdated={setCreatedTeam} />}
    </section>
  );
}

function TeamOperations({
  team,
  onUpdated,
}: {
  team: OpsTeam;
  onUpdated: (team: OpsTeam) => void;
}) {
  const queryClient = useQueryClient();
  const reportError = useOpsReportError();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');

  async function retire() {
    if (
      !window.confirm(
        `“${team.name}” 팀을 제거하시겠습니까? 팀 접근이 종료되고 삭제 대기 상태로 전환됩니다.`,
      )
    )
      return;
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const updatedTeam = await call('retireOpsTeam', {
        path: { org_id: team.id },
        body: { expected_revision: team.revision },
      });
      onUpdated(updatedTeam);
      setNotice('팀 제거 결과를 서버에서 확인했습니다.');
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeams', 'service-ops'] });
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeamMembers', team.id] });
    } catch (requestError) {
      reportError(requestError);
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <OpsPanel title={`${team.name} · 운영 상태`}>
        <div className={styles.teamInfo}>
          <span className={team.status === 'active' ? styles.activeState : styles.retiredState}>
            {team.status === 'active' ? '활성 팀' : '삭제 대기'}
          </span>
          {team.purge_due_at && (
            <span>
              삭제 예정 {new Date(team.purge_due_at).toLocaleString('ko-KR', { timeZone: 'UTC' })}{' '}
              UTC
            </span>
          )}
          <span>revision {team.revision}</span>
          {team.status === 'active' && (
            <button
              className={styles.dangerButton}
              type="button"
              disabled={busy}
              onClick={() => void retire()}
            >
              {busy ? '처리 중…' : '팀 제거'}
            </button>
          )}
        </div>
        <p className={styles.muted}>
          팀 소속 변경은 개인 소유 자료와 독립 업무 역할을 바꾸지 않습니다.
        </p>
        <OpsError error={error} />
        {notice && (
          <p className={styles.success} role="status">
            {notice}
          </p>
        )}
      </OpsPanel>
      <TeamMembersPanel key={team.id} team={team} />
    </>
  );
}
