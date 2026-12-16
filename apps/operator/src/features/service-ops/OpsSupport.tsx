'use client';

import { useRef, useState } from 'react';
import { TicketContents } from '@/features/support/TicketContents';
import { call } from '@/shared/api/client';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, Result } from '@/shared/ui';
import { OpsQueryState } from './OpsAccess';

function TicketDetail({ ticketId }: { ticketId: string }) {
  const detail = useApi('getOpsSupportTicket', { path: { ticket_id: ticketId } });
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const reply = useAction();
  return (
    <OpsQueryState query={detail}>
      {detail.data && (
        <>
          <TicketContents ticket={detail.data} />
          {detail.data.status === 'open' && (
            <form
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
                }, '답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인하세요.');
              }}
            >
              <label>
                답변 내용
                <textarea
                  required
                  rows={4}
                  disabled={reply.busy}
                  value={body}
                  onChange={(event) => {
                    requestKey.current = null;
                    setBody(event.target.value);
                  }}
                />
              </label>
              <button type="submit" disabled={reply.busy || !body.trim()}>
                답변 등록
              </button>
            </form>
          )}
          <Result error={reply.error} notice={reply.notice} />
        </>
      )}
    </OpsQueryState>
  );
}

export function OpsSupport() {
  const tickets = usePagedApi('listOpsSupportTickets');
  const [selected, setSelected] = useState('');
  return (
    <Panel title="고객 문의">
      <OpsQueryState query={tickets}>
        {tickets.data?.items.length === 0 && <Empty text="접수된 문의가 없습니다." />}
        {tickets.data?.items.map((ticket) => (
          <button
            type="button"
            className="secondary"
            key={ticket.id}
            aria-pressed={selected === ticket.id}
            onClick={() => setSelected(ticket.id)}
          >
            {ticket.status === 'answered' ? '답변 완료' : '접수됨'} · {ticket.body.slice(0, 60)}
          </button>
        ))}
        <PageMore query={tickets} />
      </OpsQueryState>
      {selected && <TicketDetail key={selected} ticketId={selected} />}
    </Panel>
  );
}
