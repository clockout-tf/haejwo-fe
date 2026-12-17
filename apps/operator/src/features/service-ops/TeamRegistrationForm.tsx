'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { call } from '@/shared/api/client';
import type { OpsTeam, OpsUserLookupResult } from '@/shared/api/generated/types';
import { ExactEmailLookup } from './ExactEmailLookup';
import { useOpsReportError } from './OpsAccess';
import { GradLight } from './OpsGradLight';
import { isPulseTheme, useOpsThemeValue } from './OpsTheme';
import { OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';

export function TeamRegistrationForm({ onCreated }: { onCreated: (team: OpsTeam) => void }) {
  const queryClient = useQueryClient();
  const reportError = useOpsReportError();
  const theme = useOpsThemeValue();
  const [teamName, setTeamName] = useState('');
  const [initialAdmin, setInitialAdmin] = useState<OpsUserLookupResult | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function createTeam() {
    if (!initialAdmin?.user_id) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const team = await call('createOpsTeam', {
        body: { name: teamName.trim(), initial_admin_user_id: initialAdmin.user_id },
      });
      setTeamName('');
      setInitialAdmin(null);
      setNotice(`“${team.name}” 팀 등록 결과를 서버에서 확인했습니다.`);
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeams', 'service-ops'] });
      onCreated(team);
    } catch (requestError) {
      reportError(requestError);
      setError(
        requestError instanceof Error ? requestError.message : '팀 등록을 완료하지 못했습니다.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <OpsPanel title="팀 등록" sub="초기 팀 관리자는 정확한 이메일로 활성 가입 여부를 확인합니다.">
      {isPulseTheme(theme) && theme !== '3' && <GradLight />}
      <div className={styles.form}>
        <label>
          팀 이름
          <input
            value={teamName}
            maxLength={100}
            required
            disabled={busy}
            onChange={(event) => setTeamName(event.target.value)}
          />
        </label>
        <ExactEmailLookup
          label="초기 팀 관리자 이메일"
          onResolved={setInitialAdmin}
          onInputChanged={() => setInitialAdmin(null)}
        />
        {initialAdmin && (
          <p className={initialAdmin.user_id ? styles.success : styles.muted} role="status">
            {initialAdmin.user_id
              ? `가입 사용자를 확인했습니다 · ${initialAdmin.user_id}`
              : '활성 가입 계정이 없습니다.'}
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className={styles.success} role="status">
            {notice}
          </p>
        )}
        <button
          className={styles.primaryButton}
          type="button"
          onClick={() => void createTeam()}
          disabled={busy || !teamName.trim() || !initialAdmin?.user_id}
        >
          {busy ? '등록 중…' : '팀 등록'}
        </button>
      </div>
    </OpsPanel>
  );
}
