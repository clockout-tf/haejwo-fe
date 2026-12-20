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
    <section className={`${styles.content} ${styles.teamsLayout}`} aria-label="팀과 소속 관리">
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
                    // 관리자가 0명인 활성 팀 표시(테마별 CSS가 강조 여부를 정한다)
                    data-attention={
                      team.status === 'active' && team.active_admin_count === 0 ? '' : undefined
                    }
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
          <p className={styles.muted}>
            100개씩 불러옵니다. 줄을 선택하면 아래에 운영 상태와 소속이 열립니다.
          </p>
        </OpsPanel>
      </div>

      {selectedTeam && (
        <TeamOperations key={selectedTeam.id} team={selectedTeam} onUpdated={setCreatedTeam} />
      )}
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
  // 팀 제거 2단계: ① 영향 안내를 읽고 ② 팀 이름을 똑같이 입력해야 제거 단추가 켜진다
  const [confirmName, setConfirmName] = useState('');
  const nameMatches = confirmName.trim() === team.name;

  async function retire() {
    if (!nameMatches) return;
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const updatedTeam = await call('retireOpsTeam', {
        path: { org_id: team.id },
        body: { expected_revision: team.revision },
      });
      onUpdated(updatedTeam);
      setConfirmName('');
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
        <dl className={styles.teamFacts}>
          <div>
            <dt>상태</dt>
            <dd>
              <span className={team.status === 'active' ? styles.activeState : styles.retiredState}>
                {team.status === 'active' ? '활성 팀' : '삭제 대기'}
              </span>
            </dd>
          </div>
          <div>
            <dt>삭제 예정 시각</dt>
            <dd>
              {team.purge_due_at
                ? `${new Date(team.purge_due_at).toLocaleString('ko-KR', { timeZone: 'UTC' })} UTC`
                : '해당 없음'}
            </dd>
          </div>
          <div>
            <dt>revision</dt>
            <dd>rev. {team.revision}</dd>
          </div>
        </dl>
        {team.status === 'active' && (
          <div className={styles.retireBox}>
            <p className={styles.retireTitle}>팀 제거 시 영향 안내 (2단계 확인)</p>
            <ul className={styles.retireList}>
              <li>팀 접근은 바로 막힙니다.</li>
              <li>팀 데이터는 90일 뒤 삭제됩니다.</li>
              <li>구성원의 개인 업무와 자료는 그대로 남습니다.</li>
              <li>
                영향받는 활성 구성원 {team.active_member_count}명 · 팀 관리자{' '}
                {team.active_admin_count}명
              </li>
            </ul>
            <label className={styles.retireConfirm}>
              <span>확인을 위해 팀 이름 “{team.name}”을 그대로 입력합니다</span>
              <input
                value={confirmName}
                autoComplete="off"
                placeholder="팀 이름 직접 입력"
                disabled={busy}
                onChange={(event) => setConfirmName(event.target.value)}
              />
            </label>
            <button
              className={styles.dangerButton}
              type="button"
              disabled={busy || !nameMatches}
              onClick={() => void retire()}
            >
              {busy ? '처리 중…' : '팀 제거'}
            </button>
          </div>
        )}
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
