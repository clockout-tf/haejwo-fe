'use client';

import { useState } from 'react';
import type { User } from '@/shared/api/generated/types';
import { OpsAccessBoundary } from './OpsAccess';
import { OpsCompanyManagement } from './OpsCompanyManagement';
import { OpsOverview } from './OpsOverview';
import { OpsSupport } from './OpsSupport';
import { OpsTeamManagement } from './OpsTeamManagement';
import { OpsUsageReports } from './OpsUsageReports';
import styles from './service-ops.module.css';

type OpsTab = 'overview' | 'teams' | 'companies' | 'usage' | 'support';

export function ServiceOps({ user, onSignOut }: { user: User | null; onSignOut: () => void }) {
  const [tab, setTab] = useState<OpsTab>('overview');

  return (
    <OpsAccessBoundary user={user} onSignOut={onSignOut}>
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>해줘 · 제한된 서비스 운영</p>
            <h1>서비스 운영</h1>
            <p>서버가 허용한 팀 관리와 집계만 조회합니다. 개인 업무 내용은 표시하지 않습니다.</p>
          </div>
          <span className={styles.accessBadge}>서비스 운영 권한 확인됨</span>
        </header>

        <div className={styles.tabs} role="tablist" aria-label="서비스 운영 메뉴">
          {(
            [
              ['overview', '개요'],
              ['teams', '팀과 소속'],
              ['companies', '회사'],
              ['usage', 'AI·저장량'],
              ['support', '고객 문의'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              aria-controls={`ops-panel-${value}`}
              className={tab === value ? styles.activeTab : ''}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div id={`ops-panel-${tab}`} role="tabpanel" aria-label="선택한 서비스 운영 화면">
          {tab === 'overview' && <OpsOverview onManageTeams={() => setTab('teams')} />}
          {tab === 'support' && <OpsSupport />}
          {tab === 'teams' && <OpsTeamManagement />}
          {tab === 'companies' && <OpsCompanyManagement />}
          {tab === 'usage' && <OpsUsageReports />}
        </div>
      </main>
    </OpsAccessBoundary>
  );
}
