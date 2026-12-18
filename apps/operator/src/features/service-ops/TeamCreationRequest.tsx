'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type { OpsTeam } from '@/shared/api/generated/types';
import { useOpsReportError } from './OpsAccess';
import styles from './service-ops.module.css';

/** 회원 문의하기의 문의 유형과 같은 글자. 이 유형의 문의에서만 작성자 계정을 조회한다. */
export const TEAM_CREATION_TYPE = '팀 생성 신청';

export type TicketKind = 'all' | 'team_creation';

export function isTeamCreationTicket(ticket: { type: string }): boolean {
  return ticket.type.trim() === TEAM_CREATION_TYPE;
}

/** 불러온 문의 중에서 고른 종류만 남긴다. 서버 목록에는 종류 필터가 없다. */
export function filterTickets<T extends { type: string }>(items: T[], kind: TicketKind): T[] {
  return kind === 'all' ? items : items.filter(isTeamCreationTicket);
}

export function teamCreatedReply(teamName: string): string {
  return `요청하신 “${teamName}” 팀을 만들었습니다. 신청하신 계정이 첫 팀 관리자로 지정되었습니다. 팀 관리 화면에서 팀원을 추가할 수 있습니다.`;
}

export const TEAM_HELD_REPLY =
  '팀 생성 신청을 확인했지만 신청하신 계정이 활성 가입 상태인지 확인할 수 없어 등록을 보류했습니다. 로그인 상태를 확인한 뒤 다시 문의해 주세요.';

type Outcome =
  | { kind: 'created'; team: OpsTeam }
  | { kind: 'held' }
  | { kind: 'error'; message: string };

/** 테마별 화면이 자기 모양을 쓰고 싶을 때 바꿔 끼우는 이름표 */
export type TeamCreationClasses = Partial<{
  root: string;
  title: string;
  field: string;
  input: string;
  primary: string;
  secondary: string;
  success: string;
  error: string;
  muted: string;
}>;

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * 팀 생성 신청 처리: 작성자 계정 확인(감사 기록) → 작성자를 첫 관리자로 팀 등록 → 결과 답변 문구 넣기.
 * 답변 저장은 기존 답변 등록 칸에서 운영자가 직접 한다(문의 상태만으로 팀 생성 성공을 판단하지 않음).
 */
export function TeamCreationRequest({
  ticketId,
  onDraft,
  classes = {},
}: {
  ticketId: string;
  onDraft: (text: string) => void;
  classes?: TeamCreationClasses;
}) {
  const cls = {
    root: styles.teamCreation,
    title: styles.teamCreationTitle,
    field: styles.teamCreationField,
    input: styles.teamCreationInput,
    primary: styles.primaryButton,
    secondary: styles.secondaryButton,
    success: styles.success,
    error: styles.error,
    muted: styles.muted,
    ...classes,
  };
  const queryClient = useQueryClient();
  const reportError = useOpsReportError();
  const [requesterId, setRequesterId] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [teamName, setTeamName] = useState('');
  const [checkedDuplicate, setCheckedDuplicate] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const requestKey = useRef<string | null>(null);

  async function lookupRequester() {
    setBusy(true);
    setLookupError('');
    try {
      const ticket = await call('getOpsSupportTicket', {
        path: { ticket_id: ticketId },
        query: { purpose: 'team_creation' },
      });
      if (ticket.requester_id) setRequesterId(ticket.requester_id);
      else setLookupError('작성자 계정을 확인하지 못했습니다. 문의 목록을 새로 불러오세요.');
    } catch (error) {
      reportError(error);
      setLookupError(messageOf(error, '작성자 계정을 확인하지 못했습니다.'));
    } finally {
      setBusy(false);
    }
  }

  async function createTeam() {
    if (!requesterId) return;
    setBusy(true);
    setOutcome(null);
    try {
      requestKey.current ??= crypto.randomUUID();
      const team = await call('createOpsTeam', {
        key: requestKey.current,
        body: { name: teamName.trim(), initial_admin_user_id: requesterId },
      });
      requestKey.current = null;
      setOutcome({ kind: 'created', team });
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeams'] });
    } catch (error) {
      reportError(error);
      if (error instanceof ApiError && error.status === 404) {
        setOutcome({ kind: 'held' });
      } else if (error instanceof ApiError && error.status === 409) {
        setOutcome({
          kind: 'error',
          message: '본인 계정은 첫 팀 관리자로 지정할 수 없습니다.',
        });
      } else {
        setOutcome({ kind: 'error', message: messageOf(error, '팀 등록을 완료하지 못했습니다.') });
      }
    } finally {
      setBusy(false);
    }
  }

  const done = outcome?.kind === 'created' || outcome?.kind === 'held';

  return (
    <section className={cls.root} aria-label="팀 생성 신청 처리">
      <h3 className={cls.title}>팀 생성 신청 처리</h3>

      {!requesterId ? (
        <div className={cls.field}>
          <p className={cls.muted}>① 작성자 계정을 확인해요. 이 조회는 운영 감사 기록에 남아요.</p>
          <button
            type="button"
            className={cls.secondary}
            disabled={busy}
            onClick={() => void lookupRequester()}
          >
            {busy ? '확인 중…' : '작성자 계정 확인'}
          </button>
          {lookupError && (
            <p className={cls.error} role="alert">
              {lookupError}
            </p>
          )}
        </div>
      ) : (
        <p className={cls.muted} role="status">
          ① 작성자 계정 <code>{requesterId}</code>
        </p>
      )}

      {requesterId && !done && (
        <form
          className={cls.field}
          onSubmit={(event) => {
            event.preventDefault();
            void createTeam();
          }}
        >
          <label>
            ② 팀 이름 <small>(문의에 적힌 희망 팀 이름)</small>
            <input
              className={cls.input}
              value={teamName}
              maxLength={100}
              required
              disabled={busy}
              onChange={(event) => {
                requestKey.current = null;
                setTeamName(event.target.value);
              }}
            />
          </label>
          <label className={styles.teamCreationCheck}>
            <input
              type="checkbox"
              checked={checkedDuplicate}
              disabled={busy}
              onChange={(event) => setCheckedDuplicate(event.target.checked)}
            />
            팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했어요
          </label>
          <button
            type="submit"
            className={cls.primary}
            disabled={busy || !teamName.trim() || !checkedDuplicate}
          >
            {busy ? '등록 중…' : '작성자를 첫 관리자로 팀 등록'}
          </button>
        </form>
      )}

      {outcome?.kind === 'created' && (
        <div className={cls.field}>
          <p className={cls.success} role="status">
            ③ “{outcome.team.name}” 팀 등록을 서버에서 확인했어요 · 팀 ID{' '}
            {outcome.team.id.slice(0, 8)}
          </p>
          <button
            type="button"
            className={cls.secondary}
            onClick={() => onDraft(teamCreatedReply(outcome.team.name))}
          >
            결과 답변 문구 넣기
          </button>
        </div>
      )}
      {outcome?.kind === 'held' && (
        <div className={cls.field}>
          <p className={cls.error} role="alert">
            ③ 등록 보류: 작성자 계정이 활성 가입 상태가 아니거나 확인할 수 없어요.
          </p>
          <button type="button" className={cls.secondary} onClick={() => onDraft(TEAM_HELD_REPLY)}>
            보류 안내 문구 넣기
          </button>
        </div>
      )}
      {outcome?.kind === 'error' && (
        <p className={cls.error} role="alert">
          {outcome.message}
        </p>
      )}

      <p className={cls.muted}>
        답변을 보내도 팀이 저절로 만들어지지 않아요. 등록 결과를 확인한 뒤 아래 답변으로 알려
        주세요.
      </p>
    </section>
  );
}
