'use client';

import { useEffect, useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result } from '@/shared/ui';
import { TicketContents } from './TicketContents';

const pageSize = 5;

export function MemberSupport() {
  const [type, setType] = useState('이용 문의');
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const [selected, setSelected] = useState('');
  const tickets = usePagedApi('listSupportTickets');
  const detail = useApi('getSupportTicket', { path: { ticket_id: selected } }, Boolean(selected));
  const create = useAction();
  const { refetch: refetchDetail } = detail;
  const awaitingDelivery = detail.data?.replies.some(
    (reply) => reply.delivery_status === 'pending' || reply.delivery_status === 'sending',
  );
  useEffect(() => {
    if (!selected || !awaitingDelivery) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refetchDetail();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [selected, awaitingDelivery, refetchDetail]);
  const items = tickets.data?.items ?? [];
  const [page, setPage] = useState(1);
  const loadedPages = Math.ceil(items.length / pageSize);
  const current = Math.min(page, loadedPages || 1);
  const last = loadedPages + Number(tickets.hasNextPage);
  const first = Math.max(1, Math.min(current - 2, last - 4));
  const visible = items.slice((current - 1) * pageSize, current * pageSize);

  async function goToPage(target: number) {
    if (target > loadedPages) {
      const next = await tickets.fetchNextPage();
      if (next.isError) return;
    }
    setPage(target);
  }
  return (
    <>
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
              disabled={create.busy}
              onChange={(event) => {
                requestKey.current = null;
                setType(event.target.value);
              }}
            >
              <option>이용 문의</option>
              <option>오류 신고</option>
              <option>개인정보 문의</option>
              <option>팀 생성 신청</option>
              <option>기타</option>
            </select>
          </label>
          {type === '팀 생성 신청' && (
            <p className="muted" id="team-creation-help">
              희망 팀 이름을 적어 주시기 바랍니다. 운영팀이 이 계정을 첫 팀 관리자로 팀을 만들고,
              결과를 답변으로 알려 드립니다.
            </p>
          )}
          <label>
            문의 내용
            <textarea
              required
              rows={5}
              aria-describedby={type === '팀 생성 신청' ? 'team-creation-help' : undefined}
              placeholder={type === '팀 생성 신청' ? '희망 팀 이름: ' : undefined}
              value={body}
              disabled={create.busy}
              onChange={(event) => {
                requestKey.current = null;
                setBody(event.target.value);
              }}
            />
          </label>
          <button type="submit" disabled={!body.trim() || create.busy}>
            {create.busy ? '등록 중…' : '문의 등록'}
          </button>
        </form>
        <Result error={create.error} notice={create.notice} />
      </Panel>
      <Panel
        title="내 문의"
        action={
          selected && (
            <button type="button" className="text-button" onClick={() => setSelected('')}>
              목록으로
            </button>
          )
        }
      >
        {selected ? (
          <section className="ticket-detail" aria-label="문의 상세">
            <QueryState query={detail}>
              {detail.data && <TicketContents ticket={detail.data} />}
            </QueryState>
            <button
              type="button"
              className="secondary"
              disabled={detail.isFetching}
              onClick={() => void refetchDetail()}
            >
              문의 상태 다시 확인
            </button>
          </section>
        ) : (
          <QueryState
            query={
              tickets.isFetchNextPageError && tickets.data ? { ...tickets, error: null } : tickets
            }
          >
            {tickets.isFetchNextPageError && (
              <>
                <Result error={tickets.error} notice="" />
                <button type="button" onClick={() => void tickets.fetchNextPage()}>
                  다음 페이지 다시 불러오기
                </button>
              </>
            )}
            {items.length === 0 ? (
              <Empty text="등록한 문의가 없습니다." />
            ) : (
              <div className="ticket-board">
                <table aria-label="내 문의 목록">
                  <thead>
                    <tr>
                      <th scope="col">문의 유형</th>
                      <th scope="col">문의 내용</th>
                      <th scope="col">처리 상태</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((ticket) => (
                      <tr className="ticket-row" key={ticket.id} data-status={ticket.status}>
                        <td>{ticket.type}</td>
                        <td>
                          <button type="button" onClick={() => setSelected(ticket.id)}>
                            {ticket.body}
                          </button>
                        </td>
                        <td>{ticket.status === 'answered' ? '답변 완료' : '접수됨'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {last > 1 && (
                  <nav aria-label="문의 페이지" className="ticket-pages">
                    <button
                      type="button"
                      aria-label="이전 페이지"
                      disabled={current === 1 || tickets.isFetchingNextPage}
                      onClick={() => void goToPage(current - 1)}
                    >
                      ‹
                    </button>
                    {Array.from({ length: Math.min(5, last) }, (_, i) => first + i).map(
                      (number) => (
                        <button
                          type="button"
                          key={number}
                          aria-current={number === current ? 'page' : undefined}
                          disabled={tickets.isFetchingNextPage}
                          onClick={() => void goToPage(number)}
                        >
                          {number}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      aria-label="다음 페이지"
                      disabled={current === last || tickets.isFetchingNextPage}
                      onClick={() => void goToPage(current + 1)}
                    >
                      ›
                    </button>
                  </nav>
                )}
              </div>
            )}
          </QueryState>
        )}
      </Panel>
    </>
  );
}
