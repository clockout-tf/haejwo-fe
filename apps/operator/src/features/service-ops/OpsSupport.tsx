'use client';

import { useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type { SupportReply } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, Result } from '@/shared/ui';
import { OpsQueryState } from './OpsAccess';
import styles from './service-ops.module.css';
import {
  filterTickets,
  isTeamCreationTicket,
  TEAM_CREATION_TYPE,
  TeamCreationRequest,
  type TicketKind,
} from './TeamCreationRequest';

/** 답변 이메일 발송 상태 글자(회원 화면 TicketContents와 같은 말) */
export const deliveryLabels: Record<SupportReply['delivery_status'], string> = {
  pending: '이메일 발송 대기',
  sending: '이메일 발송 중',
  accepted: '메일 서비스 접수',
  failed: '이메일 발송 실패',
  unknown: '이메일 발송 결과 확인 필요',
};

function StatusBadge({ status }: { status: 'open' | 'answered' }) {
  return (
    <span className={status === 'answered' ? styles.ticketAnswered : styles.ticketOpen}>
      {status === 'answered' ? '답변 완료' : '접수됨'}
    </span>
  );
}

/** 문의 상세(시안 10 오른쪽 칸): 문의 내용 · 운영팀 답변과 이메일 상태 · 답변 등록 */
function TicketDetail({ ticketId }: { ticketId: string }) {
  const detail = useApi('getOpsSupportTicket', { path: { ticket_id: ticketId } });
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const reply = useAction();
  const ticket = detail.data;
  return (
    <OpsQueryState query={detail}>
      {ticket && (
        <div className={styles.ticketDetail}>
          <p className={styles.ticketBadges}>
            <span className={styles.ticketType}>{ticket.type}</span>
            <StatusBadge status={ticket.status} />
          </p>
          <p className={styles.ticketBody}>{ticket.body}</p>
          {isTeamCreationTicket(ticket) && ticket.status === 'open' && (
            <TeamCreationRequest
              ticketId={ticketId}
              onDraft={(text) => {
                requestKey.current = null;
                setBody(text);
              }}
            />
          )}

          <h3 className={styles.ticketHeading}>운영팀 답변 및 이메일 발송 상태</h3>
          <div className={styles.ticketReplies}>
            {ticket.replies.length ? (
              ticket.replies.map((item) => (
                <div className={styles.ticketReply} key={item.id}>
                  <p>{item.body}</p>
                  <span className={styles.ticketDelivery} data-status={item.delivery_status}>
                    {deliveryLabels[item.delivery_status]}
                  </span>
                </div>
              ))
            ) : (
              <p className={styles.muted}>아직 등록된 답변이 없습니다.</p>
            )}
            <small className={styles.ticketDeliveryHelp}>
              이메일 상태: 발송 대기 / 발송 중 / 메일 서비스 접수 / 발송 실패 / 결과 확인 필요
            </small>
          </div>

          {ticket.status === 'open' && (
            <form
              className={styles.ticketForm}
              onSubmit={(event) => {
                event.preventDefault();
                void reply.run(async () => {
                  requestKey.current ??= crypto.randomUUID();
                  await call('createOpsSupportReply', {
                    key: requestKey.current,
                    path: { ticket_id: ticketId },
                    body: { body: body.trim() },
                  });
                  requestKey.current = null;
                  setBody('');
                }, '답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인합니다.');
              }}
            >
              <label>
                <span className={styles.ticketFormTitle}>
                  답변 등록 <small>(&quot;접수됨&quot; 문의에만 표시 · 중복 저장 방지)</small>
                </span>
                <textarea
                  required
                  rows={4}
                  aria-label="답변 내용"
                  placeholder="회원에게 전달할 답변"
                  disabled={reply.busy}
                  value={body}
                  onChange={(event) => {
                    requestKey.current = null;
                    setBody(event.target.value);
                  }}
                />
              </label>
              <div className={styles.ticketFormFoot}>
                <span className={styles.muted}>
                  저장하면 회원에게 이메일이 가고, 발송 상태는 위 답변 칸에 표시됩니다.
                </span>
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={reply.busy || !body.trim()}
                >
                  {reply.busy ? '저장 중…' : '답변 등록'}
                </button>
              </div>
            </form>
          )}
          <Result error={reply.error} notice={reply.notice} />
        </div>
      )}
    </OpsQueryState>
  );
}

export function OpsSupport() {
  const tickets = usePagedApi('listOpsSupportTickets');
  const [selected, setSelected] = useState('');
  const [kind, setKind] = useState<TicketKind>('all');
  const items = filterTickets(tickets.data?.items ?? [], kind);
  return (
    <section className={styles.supportLayout} aria-label="고객 문의 처리">
      <Panel title="문의 목록">
        {/* biome-ignore lint/a11y/useSemanticElements: 버튼 두 개의 필터라 fieldset 기본 테두리 없이 role=group으로 묶는다 */}
        <div className={styles.ticketKind} role="group" aria-label="문의 종류">
          <button
            type="button"
            className={styles.secondaryButton}
            aria-pressed={kind === 'all'}
            onClick={() => {
              setKind('all');
              setSelected('');
            }}
          >
            전체 문의
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            aria-pressed={kind === 'team_creation'}
            onClick={() => {
              setKind('team_creation');
              setSelected('');
            }}
          >
            {TEAM_CREATION_TYPE}
          </button>
        </div>
        <OpsQueryState query={tickets}>
          {tickets.data && items.length === 0 && (
            <Empty
              text={
                kind === 'all'
                  ? '접수된 문의가 없습니다.'
                  : '불러온 문의 중 팀 생성 신청이 없습니다.'
              }
            />
          )}
          {items.length > 0 && (
            <div className={styles.ticketList}>
              {items.map((ticket) => (
                <button
                  type="button"
                  className={styles.ticketRow}
                  key={ticket.id}
                  aria-pressed={selected === ticket.id}
                  onClick={() => setSelected(ticket.id)}
                >
                  <span className={styles.ticketRowHead}>
                    <StatusBadge status={ticket.status} />
                    <span>{ticket.type}</span>
                  </span>
                  <span className={styles.ticketRowBody}>{ticket.body}</span>
                </button>
              ))}
            </div>
          )}
          <div className={styles.ticketListFoot}>
            <PageMore query={tickets} />
          </div>
        </OpsQueryState>
      </Panel>
      <Panel title="문의 상세">
        {selected ? (
          <TicketDetail key={selected} ticketId={selected} />
        ) : (
          <p className={styles.muted}>
            왼쪽 목록에서 문의를 고르면 내용과 답변이 여기에 표시됩니다.
          </p>
        )}
      </Panel>
    </section>
  );
}
