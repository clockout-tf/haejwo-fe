'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type { OpsTeam } from '@/shared/api/generated/types';
import { useOpsReportError } from './OpsAccess';
import styles from './service-ops.module.css';
import {
  classifyCreateFailure,
  clearPending,
  type PendingTeamCreation,
  readPending,
  savePending,
  teamCreationKey,
} from './team-creation-state';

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
  '팀 생성 신청을 확인했지만 신청하신 계정이 활성 가입 상태인지 확인할 수 없어 등록을 보류했습니다. 로그인 상태를 확인한 뒤 다시 문의하시기 바랍니다.';

type Outcome =
  | { kind: 'created'; team: OpsTeam }
  | { kind: 'held' }
  | { kind: 'rejected'; message: string }
  | { kind: 'unknown'; message: string }
  | { kind: 'conflict' };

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
  // 결과를 확인하지 못한 요청. 있으면 이름·키를 바꾸지 않고 같은 요청으로만 다시 보낸다.
  const [pending, setPending] = useState<PendingTeamCreation | null>(null);
  // 브라우저 저장소 문제. 잠금 기록을 읽거나 남기지 못해도 고정 키 덕분에 서버가 중복 생성을 막는다.
  const [storageIssue, setStorageIssue] = useState<'unreadable' | 'unsaved' | null>(null);

  useEffect(() => {
    const read = readPending(ticketId);
    setPending(read.status === 'pending' ? read.pending : null);
    setStorageIssue(read.status === 'unreadable' ? 'unreadable' : null);
  }, [ticketId]);

  async function lookupRequester() {
    setBusy(true);
    setLookupError('');
    try {
      const ticket = await call('getOpsSupportTicket', {
        path: { ticket_id: ticketId },
        query: { purpose: 'team_creation' },
      });
      if (ticket.requester_id) setRequesterId(ticket.requester_id);
      else setLookupError('작성자 계정을 확인하지 못했습니다. 문의 목록을 새로 불러옵니다.');
    } catch (error) {
      reportError(error);
      setLookupError(messageOf(error, '작성자 계정을 확인하지 못했습니다.'));
    } finally {
      setBusy(false);
    }
  }

  async function createTeam() {
    if (!requesterId) return;
    // 키는 문의마다 고정이다. 결과 불명확 요청이 있으면 같은 이름까지 그대로 다시 보낸다.
    const request = pending ?? { key: teamCreationKey(ticketId), name: teamName.trim() };
    setBusy(true);
    setOutcome(null);
    setPending(request);
    if (!savePending(ticketId, request)) setStorageIssue('unsaved');
    try {
      const team = await call('createOpsTeam', {
        key: request.key,
        body: { name: request.name, initial_admin_user_id: requesterId },
      });
      clearPending(ticketId);
      setPending(null);
      setOutcome({ kind: 'created', team });
      await queryClient.invalidateQueries({ queryKey: ['listOpsTeams'] });
    } catch (error) {
      reportError(error);
      const failure = classifyCreateFailure(error);
      if (failure === 'unknown') {
        setOutcome({
          kind: 'unknown',
          message: messageOf(error, '서버 응답을 받지 못했습니다.'),
        });
        return;
      }
      clearPending(ticketId);
      setPending(null);
      if (failure === 'conflict') {
        setOutcome({ kind: 'conflict' });
      } else if (failure === 'held') {
        setOutcome({ kind: 'held' });
      } else {
        setOutcome({
          kind: 'rejected',
          message:
            error instanceof ApiError && error.status === 409
              ? '본인 계정은 첫 팀 관리자로 지정할 수 없습니다.'
              : messageOf(error, '팀 등록을 완료하지 못했습니다.'),
        });
      }
    } finally {
      setBusy(false);
    }
  }

  const done =
    outcome?.kind === 'created' || outcome?.kind === 'held' || outcome?.kind === 'conflict';

  return (
    <section className={cls.root} aria-label="팀 생성 신청 처리">
      <h3 className={cls.title}>팀 생성 신청 처리</h3>

      {!requesterId ? (
        <div className={cls.field}>
          <p className={cls.muted}>
            ① 작성자 계정을 확인합니다. 이 조회는 운영 감사 기록에 남습니다.
          </p>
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

      {pending && !busy && (
        <div className={cls.field}>
          <p className={cls.error} role="alert">
            “{pending.name}” 팀 등록 결과를 아직 확인하지 못했습니다. 팀이 이미 만들어졌을 수
            있습니다. 이름을 바꾸거나 새로 등록하지 말고 같은 요청으로 결과를 확인하시기 바랍니다.
          </p>
          {!requesterId && (
            <p className={cls.muted}>
              작성자 계정을 확인한 뒤 같은 요청으로 결과를 확인할 수 있습니다.
            </p>
          )}
        </div>
      )}

      {storageIssue && !done && (
        <p className={cls.muted} role="status">
          {storageIssue === 'unreadable'
            ? '이 브라우저에 남긴 팀 등록 기록을 읽지 못했습니다.'
            : '이 브라우저에 팀 등록 기록을 남기지 못했습니다.'}{' '}
          같은 문의는 늘 같은 요청 키로 보내므로 서버가 팀을 두 번 만들지 않습니다. 이전에 등록을
          시도했다면 같은 이름으로 다시 등록해 결과를 확인합니다.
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
              value={pending ? pending.name : teamName}
              maxLength={100}
              required
              disabled={busy || Boolean(pending)}
              onChange={(event) => setTeamName(event.target.value)}
            />
          </label>
          <label className={styles.teamCreationCheck}>
            <input
              type="checkbox"
              checked={checkedDuplicate || Boolean(pending)}
              disabled={busy || Boolean(pending)}
              onChange={(event) => setCheckedDuplicate(event.target.checked)}
            />
            팀 관리에서 이 신청으로 이미 만든 팀이 없는지 확인했습니다
          </label>
          <button
            type="submit"
            className={cls.primary}
            disabled={busy || (!pending && (!teamName.trim() || !checkedDuplicate))}
          >
            {busy
              ? '등록 중…'
              : pending
                ? '같은 요청으로 결과 확인'
                : '작성자를 첫 관리자로 팀 등록'}
          </button>
        </form>
      )}

      {outcome?.kind === 'created' && (
        <div className={cls.field}>
          <p className={cls.success} role="status">
            ③ “{outcome.team.name}” 팀 등록을 서버에서 확인했습니다 · 팀 ID{' '}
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
            ③ 등록 보류: 작성자 계정이 활성 가입 상태가 아니거나 확인할 수 없습니다.
          </p>
          <button type="button" className={cls.secondary} onClick={() => onDraft(TEAM_HELD_REPLY)}>
            보류 안내 문구 넣기
          </button>
        </div>
      )}
      {outcome?.kind === 'conflict' && (
        <p className={cls.error} role="alert">
          ③ 이 문의로 이미 다른 이름의 팀이 등록되었습니다. 새로 등록하지 말고 팀 관리에서 확인한 뒤
          결과를 답변합니다.
        </p>
      )}
      {(outcome?.kind === 'rejected' || outcome?.kind === 'unknown') && (
        <p className={cls.error} role="alert">
          {outcome.kind === 'unknown' ? `결과 불명확: ${outcome.message}` : outcome.message}
        </p>
      )}

      <p className={cls.muted}>
        답변을 보내도 팀이 저절로 만들어지지 않습니다. 등록 결과를 확인한 뒤 아래 답변으로 알려
        주시기 바랍니다.
      </p>
    </section>
  );
}
