'use client';

import { useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { ServiceStatus } from './ServiceStatus';
import { TicketContents } from './TicketContents';

export function MemberSupport() {
  const [type, setType] = useState('이용 문의');
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const [selected, setSelected] = useState('');
  const tickets = usePagedApi('listSupportTickets');
  const detail = useApi('getSupportTicket', { path: { ticket_id: selected } }, Boolean(selected));
  const create = useAction();
  return (
    <main className="workspace">
      <h1>고객 문의</h1>
      <ServiceStatus />
      <Panel title="문의 남기기">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void create.run(async () => {
              requestKey.current ??= crypto.randomUUID();
              const ticket = await call('createSupportTicket', {
                key: requestKey.current,
                body: { type, body: body.trim() },
              });
              setSelected(ticket.id);
              requestKey.current = null;
              setBody('');
            }, '문의를 접수했습니다.');
          }}
        >
          <label>
            문의 유형
            <select
              value={type}
              onChange={(event) => {
                requestKey.current = null;
                setType(event.target.value);
              }}
            >
              <option>이용 문의</option>
              <option>오류 신고</option>
              <option>개인정보 문의</option>
              <option>기타</option>
            </select>
          </label>
          <label>
            문의 내용
            <textarea
              required
              rows={5}
              value={body}
              disabled={create.busy}
              onChange={(event) => {
                requestKey.current = null;
                setBody(event.target.value);
              }}
            />
          </label>
          <button type="submit" disabled={!body.trim() || create.busy}>
            문의 등록
          </button>
        </form>
        <Result error={create.error} notice={create.notice} />
      </Panel>
      <Panel title="내 문의">
        <QueryState query={tickets}>
          {tickets.data?.items.length === 0 && <Empty text="등록한 문의가 없습니다." />}
          {tickets.data?.items.map((ticket) => (
            <button
              type="button"
              className="secondary"
              key={ticket.id}
              aria-pressed={ticket.id === selected}
              onClick={() => setSelected(ticket.id)}
            >
              {ticket.status === 'answered' ? '답변 완료' : '접수됨'} · {ticket.body.slice(0, 60)}
            </button>
          ))}
          <PageMore query={tickets} />
        </QueryState>
        {selected && (
          <QueryState query={detail}>
            {detail.data && <TicketContents ticket={detail.data} />}
          </QueryState>
        )}
      </Panel>
    </main>
  );
}
