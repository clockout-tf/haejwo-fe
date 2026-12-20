'use client';

import { useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import { Modal } from '@/features/personalization';
import { AbsenceForm } from '@/features/settings';
import { call } from '@/shared/api/client';
import type { Absence, AdminTeamMember } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { absenceTypeLabels } from '@/shared/ui/absence';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import type { TeamMembersQuery } from './useTeamMembers';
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
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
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
        <button
          type="button"
          className="secondary"
          aria-haspopup="dialog"
          onClick={() => {
            setSaved(false);
            setEditing(true);
          }}
        >
          부재 기간 정정
        </button>
      </div>
      {saved && <CompletionToast label="부재 기간을 정정했습니다." />}
      <Modal
        title="부재 기간 정정"
        open={editing}
        iconClose
        onClose={() => {
          if (!saving) setEditing(false);
        }}
      >
        {editing && (
          <>
            <p className="muted">입력 시간대 · {absence.timezone}</p>
            <AbsenceForm
              key={absenceFormKey(absence)}
              timezone={absence.timezone}
              absence={absence}
              submitLabel="부재 정정 저장"
              confirmation="선택한 구성원의 부재 기간을 정정하시겠습니까?"
              onSave={async (body) => {
                setSaving(true);
                try {
                  return await call('adminCorrectAbsence', {
                    path: { org_id: orgId, user_id: userId, absence_id: absence.id },
                    body,
                  });
                } finally {
                  setSaving(false);
                }
              }}
              onDone={() => {
                setEditing(false);
                setSaved(true);
              }}
            />
          </>
        )}
      </Modal>
    </article>
  );
}

function MemberAlerts({
  orgId,
  member,
  onSaved,
}: {
  orgId: string;
  member: AdminTeamMember;
  onSaved: () => void;
}) {
  const [excluded, setExcluded] = useState(member.all_alerts_excluded);
  const [reason, setReason] = useState('');
  const action = useAction();
  const changed = excluded !== member.all_alerts_excluded;
  async function save() {
    if (
      !changed ||
      !reason.trim() ||
      !window.confirm(
        `${member.display_name} 님의 전체 알림을 ${excluded ? '제외' : '허용'}하시겠습니까?`,
      )
    )
      return;
    const result = await action.run(
      () =>
        call('adminExclude', {
          path: { org_id: orgId },
          body: { user_id: member.user_id, excluded, reason: reason.trim() },
        }),
      '',
    );
    if (result !== undefined) onSaved();
  }
  return (
    <form
      className="team-member-alerts"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="team-line">
        <h3>전체 알림</h3>
        <label className="row">
          <input
            type="checkbox"
            disabled={action.busy}
            checked={excluded}
            onChange={(event) => setExcluded(event.target.checked)}
          />
          알림 제외
        </label>
      </div>
      <p className="muted">
        직급에 따라 자동으로 제외되지 않습니다. 업무 마감과 삭제 시한은 유지됩니다.
      </p>
      <div className="team-alert-change">
        <label>
          변경 사유
          <input
            value={reason}
            required
            disabled={action.busy}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <button type="submit" disabled={!changed || !reason.trim() || action.busy}>
          설정 저장
        </button>
      </div>
      <Result error={action.error} notice="" />
    </form>
  );
}

function MemberDetail({ orgId, member }: { orgId: string; member: AdminTeamMember }) {
  const [saveCount, setSaveCount] = useState(0);
  const user = useSession();
  const email = member.email ?? (user?.id === member.user_id ? user.email : undefined);
  const absences = usePagedApi('adminListTeamAbsences', {
    path: { org_id: orgId, user_id: member.user_id },
    query: { limit: 50 },
  });
  return (
    <>
      <h3>{member.display_name}</h3>
      {email && <small>{email}</small>}
      {saveCount > 0 && <CompletionToast key={saveCount} label="알림 설정을 저장했습니다." />}
      <MemberAlerts
        onSaved={() => setSaveCount((count) => count + 1)}
        key={String(member.all_alerts_excluded)}
        orgId={orgId}
        member={member}
      />
      <h3>부재 기간</h3>
      <QueryState query={absences}>
        {absences.data?.items.length ? (
          <ul>
            {absences.data.items.map((absence) => (
              <li key={absence.id}>
                <AbsenceEntry orgId={orgId} userId={member.user_id} absence={absence} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="등록된 부재 기간이 없습니다." />
        )}
        <PageMore query={absences} />
      </QueryState>
    </>
  );
}

export function TeamAbsencePanel({ orgId, members }: { orgId: string; members: TeamMembersQuery }) {
  const [selectedId, setSelectedId] = useState('');
  const [showDetail, setShowDetail] = useState(false);
  const list = members.data?.items ?? [];
  const selected = selectedId ? list.find((member) => member.user_id === selectedId) : list[0];
  const detail = useRef<HTMLElement>(null);
  const selection = useRef<HTMLButtonElement>(null);
  function select(userId: string) {
    setSelectedId(userId);
    setShowDetail(true);
    requestAnimationFrame(() => {
      const target = detail.current;
      if (target && !selection.current?.offsetWidth) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start' });
      }
    });
  }
  return (
    <Panel title="팀 구성원·부재 관리">
      <QueryState query={members}>
        {list.length ? (
          <div className="team-absence-workspace" data-detail={showDetail && !!selected}>
            <section className="team-absence-member-list" aria-label="활성 팀 구성원">
              <h3>활성 구성원</h3>
              <ul>
                {list.map((member) => {
                  const current = member.user_id === selected?.user_id;
                  return (
                    <li key={member.user_id}>
                      <button
                        type="button"
                        ref={current ? selection : null}
                        className="team-absence-member"
                        aria-pressed={current}
                        aria-label={`${member.display_name} · ${member.email ?? member.user_id} · ${member.all_alerts_excluded ? '전체 알림 제외 중' : '전체 알림 허용'}`}
                        onClick={() => select(member.user_id)}
                      >
                        <strong>
                          {member.display_name}
                          {list.some(
                            (other) =>
                              other !== member && other.display_name === member.display_name,
                          ) && ` · ${member.email ?? member.user_id.slice(0, 8)}`}
                        </strong>
                        <small>{member.all_alerts_excluded ? '알림 제외' : '알림 허용'}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <PageMore query={members} />
            </section>
            {selected ? (
              <section
                ref={detail}
                tabIndex={-1}
                className="team-absence-periods"
                aria-label={`${selected.display_name} 부재 기간`}
              >
                <button
                  className="secondary team-back"
                  type="button"
                  onClick={() => {
                    setShowDetail(false);
                    requestAnimationFrame(() => selection.current?.focus());
                  }}
                >
                  목록으로
                </button>
                <MemberDetail key={selected.user_id} member={selected} orgId={orgId} />
              </section>
            ) : (
              <p role="status">선택한 구성원이 목록에서 변경되었습니다. 다시 선택합니다.</p>
            )}
          </div>
        ) : (
          <Empty text="현재 관리할 활성 구성원이 없습니다." />
        )}
      </QueryState>
    </Panel>
  );
}
