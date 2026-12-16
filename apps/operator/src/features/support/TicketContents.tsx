import type { SupportReply, SupportTicket } from '@/shared/api/generated/types';

const deliveryLabels: Record<SupportReply['delivery_status'], string> = {
  pending: '이메일 발송 대기',
  sending: '이메일 발송 중',
  accepted: '메일 서비스 접수',
  failed: '이메일 발송 실패',
  unknown: '이메일 발송 결과 확인 필요',
};

export function TicketContents({ ticket }: { ticket: SupportTicket }) {
  return (
    <div>
      <p>
        {ticket.type} · {ticket.status === 'answered' ? '답변 완료' : '접수됨'}
      </p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{ticket.body}</p>
      {ticket.replies.map((reply) => (
        <section className="subtle" key={reply.id}>
          <h3>운영팀 답변</h3>
          <p style={{ whiteSpace: 'pre-wrap' }}>{reply.body}</p>
          <p className="muted">{deliveryLabels[reply.delivery_status]}</p>
        </section>
      ))}
    </div>
  );
}
