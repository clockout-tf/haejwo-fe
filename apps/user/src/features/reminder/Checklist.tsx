import { useState } from 'react';
import { useSession } from '@/features/auth';
import type { Request, ReviewSummary } from '@/shared/api/generated/types';
import { useCompleteList } from '@/shared/api/hooks';
import { DeskMascot } from '@/shared/ui/DeskMascot';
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

type FilterId = 'all' | 'report' | 'evidence' | 'storage';
const filters: { id: FilterId; label: string; kinds?: Request['kind'][] }[] = [
  { id: 'all', label: '전체' },
  { id: 'report', label: '보고서', kinds: ['review', 'revision', 'receipt', 'input_recovery'] },
  { id: 'evidence', label: '증빙', kinds: ['evidence'] },
  { id: 'storage', label: '보관·백업', kinds: ['backup', 'deletion_warning'] },
];

type BucketId = 'overdue' | 'today' | 'week' | 'later' | 'none';
const bucketNames: Record<BucketId, string> = {
  overdue: '기한 지남',
  today: '오늘까지',
  week: '이번 주',
  later: '다음 주 이후',
  none: '기한 없음',
};
const bucketOrder: BucketId[] = ['overdue', 'today', 'week', 'later', 'none'];

/** 시간대 기준 날짜(YYYY-MM-DD)에 n일 더하기 */
function addDays(day: string, n: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** 마감 묶음: 사용자의 시간대 기준 오늘·이번 주(일요일까지)·그 뒤·기한 없음 */
export function deadlineBucket(deadlineAt: string | null, timeZone: string, now = new Date()) {
  if (!deadlineAt) return 'none' as const;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone });
  const today = day.format(now);
  const due = day.format(new Date(deadlineAt));
  if (Date.parse(deadlineAt) < now.getTime() && due < today) return 'overdue' as const;
  if (due <= today) return 'today' as const;
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(now);
  const index = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
  if (due <= addDays(today, (7 - index) % 7)) return 'week' as const;
  return 'later' as const;
}

function dueText(request: Request, bucket: BucketId, timeZone: string) {
  if (!request.deadline_at) return '기한 없음';
  const value = new Date(request.deadline_at);
  if (bucket === 'today')
    return `오늘 ${new Intl.DateTimeFormat('ko-KR', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(value)}`;
  const date = new Intl.DateTimeFormat('ko-KR', { timeZone, month: 'long', day: 'numeric' }).format(
    value,
  );
  return bucket === 'overdue' ? `${date} 지남` : date;
}

function KindIcon({ kind }: { kind: Request['kind'] }) {
  const path =
    kind === 'evidence'
      ? 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 15l2 2 4-4'
      : kind === 'backup' || kind === 'deletion_warning'
        ? 'M3 7h18v4H3zM5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8M10 15h4'
        : kind === 'revision'
          ? 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5'
          : 'M4 6l8 6 8-6M4 6h16v12H4z';
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

/**
 * 내 체크리스트(시안 1): 종류별 보기 단추, 기한 묶음 목록, 오른쪽 남은 건수 요약.
 * 기한 묶음은 사용자 시간대 기준이며, 처리는 각 줄의 단추로 해당 업무 화면을 연다.
 */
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
  const timeZone = user?.timezone || 'Asia/Seoul';
  const [filter, setFilter] = useState<FilterId>('all');
  const describeRequest = useRequestDetails(items, reviews);
  const rows = [...items]
    .sort((a, b) => deadline(a) - deadline(b))
    .map((request) => ({
      ...describeRequest(request),
      bucket: deadlineBucket(request.deadline_at, timeZone) as BucketId,
    }));
  const countOf = (id: FilterId) => {
    const kinds = filters.find((item) => item.id === id)?.kinds;
    return kinds ? rows.filter((row) => kinds.includes(row.request.kind)).length : rows.length;
  };
  const kinds = filters.find((item) => item.id === filter)?.kinds;
  const shown = kinds ? rows.filter((row) => kinds.includes(row.request.kind)) : rows;
  const groups = bucketOrder
    .map((bucket) => ({ bucket, rows: shown.filter((row) => row.bucket === bucket) }))
    .filter((group) => group.rows.length);
  const totals = bucketOrder
    .map((bucket) => ({ bucket, count: rows.filter((row) => row.bucket === bucket).length }))
    .filter((total) => total.count);
  const firstId = shown[0]?.request.id;
  return (
    <div className="hz-checklist">
      <fieldset className="hz-seg">
        <legend className="visually-hidden">종류별 보기</legend>
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label} <em>{countOf(item.id)}</em>
          </button>
        ))}
      </fieldset>
      <div className="hz-split">
        <section className="panel task-checklist hz-list" aria-label="확인할 요청">
          {groups.map((group) => (
            <div key={group.bucket} className="hz-list-group">
              <h2 className="hz-gh">
                {bucketNames[group.bucket]}
                <span>{group.rows.length}건</span>
              </h2>
              <ul>
                {group.rows.map(({ request, title, label, bucket }) => (
                  <li key={request.id} className="hz-li" data-request-id={request.id}>
                    <span className="hz-li-ico">
                      <KindIcon kind={request.kind} />
                    </span>
                    <span className="hz-li-t">
                      <strong>{title}</strong>
                      {title !== requestNames[request.kind] && (
                        <small>{requestNames[request.kind]}</small>
                      )}
                    </span>
                    <span
                      className={`hz-due${bucket === 'overdue' || bucket === 'today' ? ' is-hot' : ''}${bucket === 'none' ? ' is-mute' : ''}`}
                    >
                      {dueText(request, bucket, timeZone)}
                    </span>
                    <button
                      type="button"
                      className={`hz-ob${request.id === firstId ? ' is-primary' : ''}`}
                      disabled={openingRequestId !== null}
                      aria-busy={openingRequestId === request.id}
                      onClick={() => onOpen(request)}
                    >
                      {openingRequestId === request.id ? '여는 중…' : label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {!shown.length && (
            <p className="hz-empty">
              {rows.length ? '이 종류의 확인 요청이 없습니다.' : '현재 확인할 요청이 없습니다.'}
            </p>
          )}
        </section>
        <aside className="hz-aside" aria-label="확인할 요청 요약">
          <section className="hz-pane">
            <h2>남은 확인 요청</h2>
            <p className="hz-pane-big">
              <b>{rows.length}</b> 건 남았어요
            </p>
            {totals.length > 0 && (
              <dl className="hz-kv">
                {totals.map((total) => (
                  <div key={total.bucket}>
                    <dt>{bucketNames[total.bucket]}</dt>
                    <dd>{total.count}건</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
          <div className="hz-note">
            <DeskMascot name="cat-clock" width={54} height={50} />
            <p>
              <b>기한이 가까운 것부터</b> 처리하면 놓치는 일이 없어요.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
