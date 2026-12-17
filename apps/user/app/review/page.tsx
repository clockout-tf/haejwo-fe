'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useSession } from '@/features/auth';
import { ClassificationRequestsPanel } from '@/features/classification';
import { ReviewDetail } from '@/features/review';
import { useApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { MemberSessionGate } from '../member-session-gate';

function AssignedReviews() {
  const dashboard = useApi('getDashboard');
  const user = useSession();
  return (
    <>
      <div className="workspace-heading">
        <h1>검토 대기 업무</h1>
      </div>
      <Panel
        title="내게 배정된 검토"
        sub={dashboard.data && `${dashboard.data.review_pending.length}건`}
      >
        <QueryState query={dashboard}>
          <ul className="review-queue">
            {dashboard.data?.review_pending.map((review) => (
              <li key={review.id}>
                <div>
                  <Link href={{ pathname: '/review', query: { id: review.id } }}>
                    {review.title}
                  </Link>
                  <small>
                    검토 요청 <DateTime value={review.requested_at} timezone={user?.timezone} />
                  </small>
                </div>
                <Status value={review.editing ? 'editing' : review.status} />
              </li>
            ))}
          </ul>
          {!dashboard.data?.review_pending.length && <Empty text="현재 배정된 검토가 없습니다." />}
        </QueryState>
      </Panel>
      <ClassificationRequestsPanel />
    </>
  );
}

function Reviews() {
  const reviewId = useSearchParams().get('id');
  const router = useRouter();
  return (
    <main className="workspace">
      {reviewId ? (
        <ReviewDetail key={reviewId} id={reviewId} onDone={() => router.replace('/review')} />
      ) : (
        <AssignedReviews />
      )}
    </main>
  );
}

export default function Page() {
  return (
    <MemberSessionGate>
      <Suspense fallback={<main role="status">검토 목록을 불러오는 중…</main>}>
        <Reviews />
      </Suspense>
    </MemberSessionGate>
  );
}
