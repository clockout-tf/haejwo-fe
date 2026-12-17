'use client';

import { useEffect, useState } from 'react';
import type { Absence, AdminTeamMember } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState } from '@/shared/ui';
import { absenceTypeLabels } from '@/shared/ui/absence';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import type { TeamMembersQuery } from './useTeamMembers';
import { useTeamMembers } from './useTeamMembers';
import './team-absence.css';

function formatDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(new Date(value));
}

function absenceFormKey(absence: Absence) {
  return [
    absence.id,
    absence.start_at,
    absence.end_at,
    absence.timezone,
    absence.absence_type,
  ].join(':');
}

function AbsenceEntry({
  orgId,
  userId,
  absence,
}: {
  orgId: string;
  userId: string;
  absence: Absence;
}) {
  return (
    <article className="team-absence-entry">
      <div className="team-absence-entry-heading">
        <div>
          <strong>{absenceTypeLabels[absence.absence_type || 'unspecified']}</strong>
          <p>
            {formatDateTime(absence.start_at, absence.timezone)} –{' '}
            {formatDateTime(absence.end_at, absence.timezone)}
          </p>
          <small>{absence.timezone}</small>
        </div>
      </div>
      <details>
        <summary>부재 기간 정정</summary>
        <p className="muted">
          부재 시간과 시간대를 확인해 정정합니다. 사유나 건강 정보는 표시하거나 수집하지 않습니다.
        </p>
        <SchemaForm
          key={absenceFormKey(absence)}
          op="adminCorrectAbsence"
          path={{ org_id: orgId, user_id: userId, absence_id: absence.id }}
          initial={{
            start_at: absence.start_at,
            end_at: absence.end_at,
            timezone: absence.timezone,
            absence_type: absence.absence_type,
          }}
          label="부재 정정 저장"
          confirm
        />
      </details>
    </article>
  );
}

function MemberChoice({
  member,
  selected,
  onSelect,
}: {
  member: AdminTeamMember;
  selected: boolean;
  onSelect: (userId: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className={`team-absence-member${selected ? ' is-selected' : ''}`}
        aria-pressed={selected}
        onClick={() => onSelect(member.user_id)}
      >
        <span className="team-absence-member-name">{member.display_name}</span>
        <small>{member.user_id}</small>
        <span
          className={`team-absence-exclusion${member.all_alerts_excluded ? ' is-excluded' : ''}`}
        >
          {member.all_alerts_excluded ? '전체 알림 제외 중' : '전체 알림 허용'}
        </span>
      </button>
    </li>
  );
}

export function TeamAbsencePanel({
  orgId,
  members: providedMembers,
}: {
  orgId: string;
  members?: TeamMembersQuery;
}) {
  const queriedMembers = useTeamMembers(orgId, !providedMembers);
  const members = providedMembers || queriedMembers;
  const [selectedUserId, setSelectedUserId] = useState('');
  const memberList = members.data?.items || [];
  const selectedMember = memberList.find((member) => member.user_id === selectedUserId);
  const activeMemberId = selectedMember?.user_id || memberList[0]?.user_id || '';
  const absences = usePagedApi(
    'adminListTeamAbsences',
    {
      path: { org_id: orgId, user_id: activeMemberId },
      query: { limit: 50 },
    },
    Boolean(orgId && activeMemberId),
  );

  useEffect(() => {
    if (activeMemberId && activeMemberId !== selectedUserId) setSelectedUserId(activeMemberId);
  }, [activeMemberId, selectedUserId]);

  const memberContent = memberList.length ? (
    <>
      <ul>
        {memberList.map((member) => (
          <MemberChoice
            key={member.user_id}
            member={member}
            selected={member.user_id === activeMemberId}
            onSelect={setSelectedUserId}
          />
        ))}
      </ul>
      <PageMore query={members} />
    </>
  ) : (
    <Empty text="현재 관리할 활성 구성원이 없습니다." />
  );

  return (
    <Panel
      title="팀 구성원·부재 관리"
      sub="활성 구성원의 전체 알림 제외 상태와 부재 기간을 확인하고, 필요한 기간을 정정합니다."
    >
      <div className="team-absence-workspace">
        <section className="team-absence-member-list" aria-label="활성 팀 구성원">
          <h3>활성 구성원</h3>
          {providedMembers ? (
            members.data ? (
              memberContent
            ) : null
          ) : (
            <QueryState query={members}>{memberContent}</QueryState>
          )}
        </section>

        <section
          className="team-absence-periods"
          aria-label={
            selectedMember ? `${selectedMember.display_name} 부재 기간` : '구성원 부재 기간'
          }
        >
          <h3>{selectedMember ? `${selectedMember.display_name} 부재 기간` : '부재 기간'}</h3>
          {selectedMember ? (
            <QueryState query={absences}>
              {absences.data?.items.length ? (
                <>
                  <ul>
                    {absences.data.items.map((absence) => (
                      <li key={absence.id}>
                        <AbsenceEntry
                          orgId={orgId}
                          userId={selectedMember.user_id}
                          absence={absence}
                        />
                      </li>
                    ))}
                  </ul>
                  <PageMore query={absences} />
                </>
              ) : (
                <Empty text="등록된 부재 기간이 없습니다." />
              )}
            </QueryState>
          ) : (
            <Empty text="구성원을 선택하면 부재 기간을 확인할 수 있습니다." />
          )}
        </section>
      </div>
    </Panel>
  );
}
