'use client';
import Link from 'next/link';
import { type MouseEvent, type ReactNode, useRef } from 'react';
import { requestNames } from '@/features/reminder';
import { DeskPracticeGuide, NewWorkflow } from '@/features/workflow';
import type { Dashboard, Request, Run, StartInput } from '@/shared/api/generated/types';
import { DateTime } from '@/shared/ui/DateTime';
import { DeskMascot } from '@/shared/ui/DeskMascot';

/**
 * 회원 메인 · Editorial Cream 가운데 정렬 / 업무 데스크 / 1920.
 * 바이올렛 데스크와 같은 응답(getDashboard)과 같은 동작(검토 열기·업무 시작·확인할 일 열기)만 쓴다.
 * 시작(START) 칸은 실제 업무 시작 부품(NewWorkflow)을 그대로 두고 app/theme-cream.css가 세 칸 표로 꾸민다.
 */

/** 할 일 표의 TYPE 칸(시안의 영문 이름표) */
const kindTypes: Record<Request['kind'], string> = {
  review: 'Review',
  revision: 'Fix',
  receipt: 'Receipt',
  evidence: 'Evidence',
  input_recovery: 'Recovery',
  backup: 'Backup',
  deletion_warning: 'Delete',
};

/** 진행 중인 업무 상태의 화면 이름 */
const runStatusNames: Record<Run['status'], string> = {
  waiting_slot: '순서 기다리는 중',
  collecting: '자료 모으는 중',
  generating: '초안 만드는 중',
  checking: '초안 확인 중',
  editing: '작성 중',
  review_pending: '검토 대기',
  approved: '승인됨',
  blocked: '해결 필요',
  ended: '끝남',
  finalized: '전달 완료',
};

function sameDay(value: string, timeZone: string) {
  const day = (date: Date) => date.toLocaleDateString('en-CA', { timeZone });
  return day(new Date(value)) === day(new Date());
}

/** 칸 안 고양이 눈 위치(시안의 반짝임 자리, 그림 기준 %) */
const REVIEW_EYES = [
  ['41.1%', '44.4%'],
  ['63.8%', '44%'],
] as const;
const TYPING_EYES = [
  ['52.1%', '35.1%'],
  ['67.8%', '35.3%'],
] as const;

/** 칸 안 고양이: 몸은 그대로, 얼굴만 살짝 커졌다 작아지고 눈 위가 반짝인다 */
function CatFace({
  eyes,
  extra,
  children,
}: {
  eyes: readonly (readonly [string, string])[];
  /** sweat: 양옆 노란 표시가 벌어졌다 좁아짐, clock: 그림 속 시계 바늘이 돎 */
  extra?: 'sweat' | 'clock';
  children: ReactNode;
}) {
  return (
    <span className={extra ? `hz-cr-face has-${extra}` : 'hz-cr-face'}>
      {children}
      {extra === 'sweat' ? (
        <>
          <i className="hz-cr-sweat is-l" />
          <i className="hz-cr-sweat is-r" />
        </>
      ) : null}
      {extra === 'clock' ? (
        <i className="hz-cr-clock">
          <b className="is-h" />
          <b className="is-m" />
        </i>
      ) : null}
      {eyes.map(([left, top], index) => (
        <i
          key={left}
          className="hz-cr-gl"
          style={{ left, top, animationDelay: `${index * 0.2}s` }}
        />
      ))}
    </span>
  );
}

function Row({
  type,
  dot,
  work,
  detail,
  when,
  action,
}: {
  type: string;
  dot?: boolean;
  work: ReactNode;
  detail: ReactNode;
  when: ReactNode;
  action: ReactNode;
}) {
  return (
    <li className="hz-cr-row">
      <span className="hz-cr-type">
        {dot && <i className="hz-cr-dot" aria-hidden="true" />}
        {type}
      </span>
      <span className="hz-cr-work">{work}</span>
      <span className="hz-cr-detail">{detail}</span>
      <span className="hz-cr-when">{when}</span>
      <span className="hz-cr-act">{action}</span>
    </li>
  );
}

export function CreamDesk({
  dashboard: d,
  timezone,
  name,
  openView,
  onReview,
  onRun,
  onRequest,
  openingRequestId,
  onSchedule,
  onStart,
}: {
  dashboard: Dashboard;
  timezone: string;
  name?: string;
  openView: (event: MouseEvent<HTMLAnchorElement>) => void;
  onReview: (id: string) => void;
  onRun: (id: string) => void;
  onRequest: (request: Request) => void;
  openingRequestId: string | null;
  onSchedule: (templateId?: string) => void;
  onStart: (id: string, modes: StartInput['input_modes']) => void;
}) {
  const start = useRef<HTMLDivElement>(null);
  const todayLabel = new Date().toLocaleDateString('ko-KR', {
    timeZone: timezone,
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  const run = d.active_run;
  const reviews = d.review_pending.length;
  const due = d.checklist.filter(
    (item) => item.deadline_at && sameDay(item.deadline_at, timezone),
  ).length;

  /** 위쪽 바로 가기: 아래 시작 칸의 실제 단추를 대신 누른다(쓸 수 없으면 그 단추로 옮겨 간다) */
  const press = (selector: string) => {
    const button = start.current?.querySelector<HTMLButtonElement>(selector);
    if (!button) return;
    if (button.disabled) button.focus();
    else button.click();
  };

  return (
    <div className="hz-cr" data-testid="cream-desk">
      <section className="hz-cr-hero" aria-label="오늘 안내">
        <div className="hz-cr-hero-text">
          <p className="hz-cr-lead">
            {todayLabel}
            {name ? ` · ${name}님` : ''}, 오늘 검토 요청 {reviews}건과 마감 {due}건이 있어요.
          </p>
          <nav className="hz-cr-tags" aria-label="바로 가기">
            <button type="button" className="hz-cr-tag" onClick={() => press('.hz-primary')}>
              녹음으로 시작{' '}
              <span className="hz-cr-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <button type="button" className="hz-cr-tag" onClick={() => press('.hz-secondary')}>
              자료로 시작{' '}
              <span className="hz-cr-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <button type="button" className="hz-cr-tag" onClick={() => onSchedule()}>
              정기 보고 설정{' '}
              <span className="hz-cr-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </nav>
        </div>
        <div className="hz-cr-cat" aria-hidden="true">
          <span className="hz-cr-bubble">
            양식을 고르고 시작하면 <strong>초안</strong>은 해줘가 써 둘게요.
          </span>
          <span className="hz-cr-catbg">
            <DeskMascot name="pl-typing" width={104} height={84} />
          </span>
        </div>
      </section>

      <section className="hz-cr-blk" aria-labelledby="cr-today-t" data-card="recent">
        <div className="hz-cr-blk-l">
          <span className="hz-cr-mini" aria-hidden="true">
            <CatFace eyes={REVIEW_EYES} extra="sweat">
              <DeskMascot name="cat-review" width={60} height={56} />
            </CatFace>
          </span>
          <h2 id="cr-today-t" className="hz-cr-ttl">
            Today
          </h2>
          <span className="hz-cr-sub">오늘 한눈에</span>
          <Link className="hz-cr-btn" href="/review">
            검토 대기함
          </Link>
        </div>
        <div className="hz-cr-blk-r">
          <p className="hz-cr-say">
            {reviews
              ? `기다리는 검토가 ${reviews}건 있어요. 오늘 받은 것부터 확인하세요.`
              : '기다리는 검토가 없어요.'}
          </p>
          <div className="hz-cr-mets">
            <Link className="hz-cr-met" href="/review" data-card="reviews">
              <span className="hz-cr-k">Review</span>
              <span className="hz-cr-val">
                {reviews}
                <small>건</small>
              </span>
              <span className="hz-cr-sub">검토할 보고서</span>
            </Link>
            <div className="hz-cr-met" id="flow-practice-active-work">
              <DeskPracticeGuide />
              <a
                id="flow-practice-open-active-work"
                className="hz-cr-cover"
                href="/?view=active"
                onClick={openView}
              >
                <span className="hz-cr-k">In progress</span>
                <span className="hz-cr-val">
                  {run ? 1 : 0}
                  <small>건</small>
                </span>
                <span className="hz-cr-sub">
                  진행 중인 업무{run ? ` · ${runStatusNames[run.status]}` : ''}
                </span>
              </a>
            </div>
            <a className="hz-cr-met" href="/?view=checklist" onClick={openView}>
              <span className="hz-cr-k">Checklist</span>
              <span className="hz-cr-val">
                {d.checklist.length}
                <small>건</small>
              </span>
              <span className="hz-cr-sub">확인할 일 · 오늘 마감 {due}</span>
            </a>
          </div>
        </div>
      </section>

      <section className="hz-cr-blk" aria-labelledby="cr-start-t">
        <div className="hz-cr-blk-l">
          <span className="hz-cr-mini" aria-hidden="true">
            <CatFace eyes={TYPING_EYES} extra="clock">
              <DeskMascot name="cat-typing" width={60} height={61} />
            </CatFace>
          </span>
          <h2 id="cr-start-t" className="hz-cr-ttl">
            Start
          </h2>
          <span className="hz-cr-sub">새 업무</span>
          <Link className="hz-cr-btn" href="/mypage?section=report">
            기본값 바꾸기
          </Link>
        </div>
        <div className="hz-cr-blk-r hz-cr-start" ref={start}>
          <p className="hz-cr-say">양식을 고르고 녹음이나 자료로 시작하세요.</p>
          <NewWorkflow dashboard={d} onSchedule={onSchedule} onStart={onStart} />
        </div>
      </section>

      <section className="hz-cr-todo" aria-labelledby="cr-todo-t" data-card="checklist">
        <div className="hz-cr-todo-h">
          <h2 id="cr-todo-t">To do</h2>
          <span className="hz-cr-sub">할 일 · 검토와 진행 중인 업무</span>
          <span className="hz-cr-mini is-sm" aria-hidden="true">
            <CatFace eyes={[]}>
              <DeskMascot name="cat-clock" width={38} height={38} />
            </CatFace>
          </span>
          <a className="hz-cr-btn is-line" href="/?view=checklist" onClick={openView}>
            내 체크리스트
          </a>
        </div>
        <div className="hz-cr-thead" aria-hidden="true">
          <span>Type</span>
          <span>Work</span>
          <span>Detail</span>
          <span>When</span>
          <span>Action</span>
        </div>
        <ul className="hz-cr-rows">
          {d.review_pending.map((review) => (
            <Row
              key={review.id}
              type="Review"
              dot
              work={review.title}
              detail={review.editing ? '검토 요청 · 작성자 수정 중' : '검토 요청'}
              when={<DateTime value={review.requested_at} timezone={timezone} />}
              action={
                <button
                  type="button"
                  className="hz-cr-go review-summary"
                  aria-label={`${review.title} 검토하기`}
                  onClick={() => onReview(review.id)}
                >
                  검토 →
                </button>
              }
            />
          ))}
          {run && (
            <Row
              type="Drafting"
              work="진행 중인 업무"
              detail={runStatusNames[run.status]}
              when={
                run.deadline_at ? (
                  <DateTime value={run.deadline_at} timezone={timezone} />
                ) : (
                  '기한 없음'
                )
              }
              action={
                <button type="button" className="hz-cr-go" onClick={() => onRun(run.id)}>
                  이어서 →
                </button>
              }
            />
          )}
          {d.checklist.map((request) => (
            <Row
              key={request.id}
              type={kindTypes[request.kind]}
              dot={!!request.deadline_at && sameDay(request.deadline_at, timezone)}
              work={requestNames[request.kind]}
              detail={request.status === 'open' ? '확인 대기' : '처리 종료'}
              when={
                request.deadline_at
                  ? `${new Date(request.deadline_at).toLocaleDateString('ko-KR', { timeZone: timezone, month: 'long', day: 'numeric' })}까지`
                  : '기한 없음'
              }
              action={
                <button
                  type="button"
                  className="hz-cr-go"
                  aria-label={`${requestNames[request.kind]} 업무 열기`}
                  disabled={openingRequestId !== null}
                  aria-busy={openingRequestId === request.id}
                  onClick={() => onRequest(request)}
                >
                  {openingRequestId === request.id ? '여는 중…' : '열기 →'}
                </button>
              }
            />
          ))}
        </ul>
        {!reviews && !run && !d.checklist.length && (
          <p className="hz-cr-empty">지금 할 일이 없어요. 새 업무를 시작해 보세요.</p>
        )}
      </section>
    </div>
  );
}
