'use client';

import { useVisitedSection } from '@/shared/ui/useVisitedSection';
import { TeamAbsencePanel } from './TeamAbsencePanel';
import { TeamConfirmations } from './TeamConfirmations';
import { TeamDictionaries } from './TeamDictionaries';
import { useTeamMembers } from './useTeamMembers';

const sections = ['단어집', '업무 확인 현황', '구성원·부재'] as const;

export function TeamWorkspace({ orgId }: { orgId: string }) {
  const { active, visited, select } = useVisitedSection<(typeof sections)[number]>('단어집');
  const members = useTeamMembers(visited.length > 1 ? orgId : '');
  return (
    <div className="team-workspace">
      <fieldset className="admin-sections" aria-label="팀 관리 업무">
        {sections.map((section) => (
          <button
            key={section}
            type="button"
            aria-pressed={active === section}
            onClick={() => select(section)}
          >
            {section}
          </button>
        ))}
      </fieldset>
      <div hidden={active !== '단어집'}>
        <TeamDictionaries orgId={orgId} />
      </div>
      <div hidden={active !== '업무 확인 현황'}>
        {visited.includes('업무 확인 현황') && (
          <TeamConfirmations orgId={orgId} members={members} />
        )}
      </div>
      <div hidden={active !== '구성원·부재'}>
        {visited.includes('구성원·부재') && <TeamAbsencePanel orgId={orgId} members={members} />}
      </div>
    </div>
  );
}
