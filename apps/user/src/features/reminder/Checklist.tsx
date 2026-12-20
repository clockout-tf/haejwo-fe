import { useSession } from '@/features/auth';
import type { Request, ReviewSummary } from '@/shared/api/generated/types';
import { useCompleteList } from '@/shared/api/hooks';
import { Empty } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { requestNames } from './ReminderFeature';

const actions: Partial<Record<Request['kind'], string>> = {
  receipt: '보고서 확인',
  review: '보고서 검토',
  revision: '보고서 수정',
  input_recovery: '자료 복구',
  backup: '백업 확인',
  deletion_warning: '삭제 예정 확인',
};

function deadline(request: Request) {
  return request.deadline_at ? Date.parse(request.deadline_at) : Infinity;
}

export function useRequestDetails(items: Request[], reviews: ReviewSummary[]) {
  const user = useSession();
  const reports = useCompleteList(
    'listReceivedReports',
    { query: { limit: 100 } },
    items.some((item) => item.kind === 'receipt'),
  );
  const tasks = useCompleteList(
    'listEvidence',
    { query: { limit: 100 } },
    items.some((item) => item.kind === 'evidence'),
  );
  return (request: Request) => {
    const task =
      request.kind === 'evidence'
        ? tasks.data?.items.find((item) => item.id === request.subject_id)
        : undefined;
    const title =
      task?.conditions.description ||
      (request.kind === 'receipt' &&
        reports.data?.items.find((item) => item.recipient_id === request.subject_id)?.title) ||
      (request.kind === 'review' &&
        reviews.find((item) => item.id === request.subject_id)?.title) ||
      requestNames[request.kind];
    const label =
      request.kind === 'evidence'
        ? !task || !user
          ? '증빙 열기'
          : task.assignee_id === user.id
            ? '증빙 작성'
            : '증빙 확인'
        : (actions[request.kind] ?? '업무 열기');
    return { request, title, label };
  };
}

export function Checklist({
  items,
  reviews,
  onOpen,
  openingRequestId,
}: {
  items: Request[];
  reviews: ReviewSummary[];
  onOpen: (request: Request) => void;
  openingRequestId: string | null;
}) {
  const user = useSession();
  const describeRequest = useRequestDetails(items, reviews);
  const rows = [...items].sort((a, b) => deadline(a) - deadline(b)).map(describeRequest);
  return (
    <section className="panel task-checklist" aria-label="확인할 요청">
      <header>
        <h2>
          확인할 요청 <span>{rows.length}건</span>
        </h2>
      </header>
      <ul>
        {rows.map(({ request, title, label }) => (
          <li key={request.id} data-request-id={request.id}>
            <div>
              <strong>{title}</strong>
              <div className="task-checklist-meta">
                {title !== requestNames[request.kind] && <span>{requestNames[request.kind]}</span>}
                {request.deadline_at && (
                  <span>
                    마감 <DateTime value={request.deadline_at} timezone={user?.timezone} />
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={openingRequestId !== null}
              aria-busy={openingRequestId === request.id}
              onClick={() => onOpen(request)}
            >
              {openingRequestId === request.id ? '여는 중…' : label}
            </button>
          </li>
        ))}
      </ul>
      {!rows.length && <Empty text="현재 확인할 요청이 없습니다." />}
    </section>
  );
}
