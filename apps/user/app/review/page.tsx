'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { FlowPracticeGuide, useFlowPracticeNavigation, useSession } from '@/features/auth';
import { ClassificationRequestsPanel } from '@/features/classification';
import { ReviewDetail } from '@/features/review';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, QueryState, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { DeskMascot } from '@/shared/ui/DeskMascot';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { listTitle, SubBanner } from '@/shared/ui/SubBanner';
import { MemberSessionGate } from '../member-session-gate';

function ReviewIcon() {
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
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 14l2 2 4-4" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      className="review-row-go"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

/** 대시보드는 대기 검토를 이 수까지만 준다. 이만큼 차면 뒤에 더 있을 수 있다. */
const dashboardReviewLimit = 20;

function AssignedReviews() {
  const dashboard = useApi('getDashboard');
  const user = useSession();
  const practice = useFlowPracticeNavigation();
  const requests = usePagedApi('listClassificationRequests', { query: { status: 'pending' } });
  const [selection, select] = useState<number | null>(null);
  const reviews = dashboard.data?.review_pending ?? [];
  const oldest = reviews.reduce<string>(
    (first, review) =>
      !first || Date.parse(review.requested_at) < Date.parse(first) ? review.requested_at : first,
    '',
  );
  const hasReviews = reviews.length > 0;
  const truncated = reviews.length >= dashboardReviewLimit;
  const active =
    selection ??
    (practice?.role !== 'reviewer' && dashboard.data && !hasReviews && requests.data?.items.length
      ? 1
      : 0);
  useEffect(() => {
    if (selection === null && dashboard.data && requests.data) select(active);
  }, [selection, dashboard.data, requests.data, active]);
  const tabs = [
    {
      label: '보고서 검토',
      count: dashboard.data && `${reviews.length}${truncated ? '+' : ''}`,
      failed: dashboard.isError,
    },
    {
      label: '기밀 등급 승인',
      count:
        requests.data &&
        String(requests.data.items.length) + (requests.data.next_cursor ? '+' : ''),
      failed: requests.isError,
    },
  ];
  const reviewSteps = useMemo(
    () =>
      hasReviews
        ? [
            {
              element: '#flow-practice-review-queue',
              popover: {
                title: '검토 요청이 도착했습니다',
                description:
                  '목록의 보고서 제목을 열어 본문, 원문 근거, 변경 내용과 전달 조건을 확인합니다.',
                side: 'bottom' as const,
              },
            },
            {
              element: '#flow-practice-review-open',
              advanceOn: 'click',
              popover: {
                title: '검토 화면 열기',
                description: '검토 상세에서 보고서를 읽고 승인 또는 반려를 선택합니다.',
                side: 'bottom' as const,
              },
            },
          ]
        : [
            {
              element: '#flow-practice-review-empty',
              popover: {
                title: '검토함이 비어 있는 이유',
                description:
                  '작성 화면에서 검토자를 지정하고 PDF를 준비한 뒤 요청을 보내야 이 목록에 실제 업무가 나타납니다.',
                side: 'bottom' as const,
              },
            },
            {
              element: '#flow-practice-continue-author',
              waitForElement: 3000,
              popover: {
                title: practice?.reviewerReady
                  ? '작성으로 돌아가 요청을 만듭니다'
                  : '검토 계정을 준비하고 있습니다',
                description: practice?.reviewerReady
                  ? '작성 역할로 돌아가 진행 중인 보고서를 엽니다. 검토 준비를 마치면 이 화면으로 다시 이어집니다.'
                  : '가상 검토자 검색 이름을 준비하는 중입니다. 버튼이 활성화되면 작성 역할로 돌아가 실제 요청을 만듭니다.',
                side: 'top' as const,
              },
            },
          ],
    [hasReviews, practice?.reviewerReady],
  );
  return (
    <>
      <div className="workspace-heading">
        <div>
          <h1>검토 대기함</h1>
          <p className="hz-pdesc">
            나에게 배정된 검토만 보여요. 승인하거나 반려하면 목록에서 빠져요.
          </p>
        </div>
      </div>
      <SubBanner
        title={listTitle(
          dashboard,
          '검토 요청을',
          hasReviews ? '검토 요청이 도착했어요' : '지금은 검토할 보고서가 없어요',
        )}
        text="보고서와 근거를 확인하고 승인하거나 반려해 주세요."
        mascot="cat-review"
      />
      <section className="panel review-inbox">
        <div className="report-editor-tabs" role="tablist" aria-label="검토 유형">
          {tabs.map(({ label, count, failed }, index) => (
            <button
              type="button"
              role="tab"
              key={label}
              id={`review-tab-${index}`}
              aria-controls={`review-panel-${index}`}
              tabIndex={index === active ? 0 : -1}
              aria-selected={index === active}
              onClick={() => select(index)}
              onKeyDown={(event) => {
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? 1
                      : ['ArrowLeft', 'ArrowRight'].includes(event.key)
                        ? 1 - index
                        : null;
                if (next === null) return;
                event.preventDefault();
                select(next);
                document.getElementById(`review-tab-${next}`)?.focus();
              }}
            >
              {label} <span>{failed ? '조회 실패' : count}</span>
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="review-panel-0"
          aria-labelledby="review-tab-0"
          hidden={active !== 0}
        >
          <QueryState query={dashboard}>
            <div className="hz-split">
              <section className="hz-list review-list" aria-label="검토할 보고서">
                <ul className="review-queue" id="flow-practice-review-queue">
                  {reviews.map((review, index) => (
                    <li key={review.id} className="hz-li review-row">
                      <span className="hz-li-ico">
                        <ReviewIcon />
                      </span>
                      <span className="hz-li-t">
                        <Link
                          id={index === 0 ? 'flow-practice-review-open' : undefined}
                          href={{ pathname: '/review', query: { id: review.id } }}
                        >
                          {review.title}
                        </Link>
                        <small>
                          검토 요청{' '}
                          <DateTime value={review.requested_at} timezone={user?.timezone} />
                        </small>
                      </span>
                      <Status value={review.editing ? 'editing' : review.status} />
                      <ChevronIcon />
                    </li>
                  ))}
                </ul>
                {!dashboard.data?.review_pending.length &&
                  (practice?.role === 'reviewer' ? (
                    <section className="flow-practice-review-empty" id="flow-practice-review-empty">
                      <h3>검토 요청이 아직 없습니다</h3>
                      <p>
                        이 목록은 작성자가 검토자를 지정하고 PDF와 함께 요청을 보낸 뒤 채워집니다.
                        지금은 대기 요청이 없어 작성 단계에서 실제 검토 요청을 만들어야 합니다.
                      </p>
                      <button
                        id="flow-practice-continue-author"
                        type="button"
                        disabled={!practice.reviewerReady}
                        aria-busy={!practice.reviewerReady}
                        onClick={() => void practice.switchRole('flow')}
                      >
                        {practice.reviewerReady ? '작성으로 돌아가기 →' : '검토 계정 준비 중…'}
                      </button>
                    </section>
                  ) : (
                    <div className="hz-pane-empty review-empty">
                      <DeskMascot name="cat-question" width={96} height={90} />
                      <Empty text="현재 배정된 검토가 없습니다." />
                    </div>
                  ))}
              </section>
              <aside className="hz-aside" aria-label="검토 요약">
                <section className="hz-pane">
                  <h2>남은 검토</h2>
                  <p className="hz-pane-big">
                    <b>{reviews.length}</b> 건{truncated && ' 이상'} 기다리고 있어요
                  </p>
                  {truncated && (
                    <p className="muted">
                      아래 요약은 현재 불러온 검토 {reviews.length}건 기준이에요.
                    </p>
                  )}
                  {reviews.length > 0 && (
                    <dl className="hz-kv">
                      <div>
                        <dt>작성자가 수정 중</dt>
                        <dd>{reviews.filter((review) => review.editing).length}건</dd>
                      </div>
                      <div>
                        <dt>가장 오래된 요청</dt>
                        <dd>
                          <DateTime value={oldest} timezone={user?.timezone} />
                        </dd>
                      </div>
                    </dl>
                  )}
                </section>
                <div className="hz-note">
                  <DeskMascot name="cat-review" width={54} height={50} />
                  <p>
                    제목을 열면 본문과 원문 근거를 보고 <b>승인 또는 반려</b>할 수 있어요.
                  </p>
                </div>
              </aside>
            </div>
            {active === 0 && practice?.role === 'reviewer' && (
              <FlowPracticeGuide
                enabled
                tourId={
                  hasReviews
                    ? 'review-queue'
                    : practice.reviewerReady
                      ? 'review-empty'
                      : 'review-empty-setup'
                }
                steps={reviewSteps}
                label="검토 실습 안내 다시 보기"
              />
            )}
          </QueryState>
        </div>
        <div
          role="tabpanel"
          id="review-panel-1"
          aria-labelledby="review-tab-1"
          hidden={active !== 1}
        >
          <ClassificationRequestsPanel query={requests} />
        </div>
      </section>
    </>
  );
}

function Reviews() {
  const reviewId = useSearchParams().get('id');
  const router = useRouter();
  return (
    <main className="workspace review-workspace">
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
      <Suspense
        fallback={
          <main>
            <LoadingSkeleton variant="page" label="검토 목록을 불러오는 중…" />
          </main>
        }
      >
        <Reviews />
      </Suspense>
    </MemberSessionGate>
  );
}
