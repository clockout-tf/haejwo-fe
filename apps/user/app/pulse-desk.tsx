'use client';
import Link from 'next/link';
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useId,
  useState,
} from 'react';
import { RequestList } from '@/features/reminder';
import { DeskPracticeGuide, DeskRun, NewWorkflow } from '@/features/workflow';
import type { Dashboard, Request, Run, StartInput } from '@/shared/api/generated/types';
import { useCompleteList } from '@/shared/api/hooks';
import { DateTime } from '@/shared/ui/DateTime';
import { DeskMascot } from '@/shared/ui/DeskMascot';

/**
 * 회원 메인 · 시안 12 Pulse 라이트 · 기능 중심(실제 API 기준) / 업무 데스크 / 1920.
 * 바이올렛 데스크와 같은 응답(getDashboard)과 같은 동작(검토 열기·업무 시작·확인할 일 열기)만 쓴다.
 * 시안의 '검토 결과 도착' 알림 카드는 알림 목록 API가 없어 넣지 않았다.
 * 꾸밈은 app/theme-pulse.css, 시안 13 블랙(midnight)은 같은 배치에 app/theme-midnight.css 색을 덮어쓴다.
 */

/** 확인할 일 종류(Request.kind)의 화면 이름 */
const kindLabels: Record<Request['kind'], string> = {
  review: '검토',
  revision: '반려 수정',
  receipt: '수신 확인',
  evidence: '후속 증빙',
  input_recovery: '자료 복구',
  backup: '백업',
  deletion_warning: '삭제 알림',
};
const kindOrder: Request['kind'][] = [
  'revision',
  'receipt',
  'evidence',
  'input_recovery',
  'review',
  'backup',
  'deletion_warning',
];

/** 업무 진행 단계: 실행 상태(Run.status)를 자료 → 초안 → 검토 → 전달 네 칸에 놓는다 */
const steps = ['자료', '초안', '검토', '전달'] as const;
function runStep(status: Run['status']) {
  if (status === 'waiting_slot' || status === 'collecting' || status === 'blocked') return 0;
  if (status === 'generating' || status === 'checking' || status === 'editing') return 1;
  if (status === 'review_pending') return 2;
  return 3;
}

/** 사용자 시간대 기준 이번 주(월~일) 날짜 */
function thisWeek(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = parts.split('-').map(Number);
  const today = new Date(Date.UTC(y, m - 1, d));
  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  const weekday = new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'UTC' });
  const full = new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'UTC',
  });
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + index);
    return {
      key: day.toISOString().slice(0, 10),
      day: day.getUTCDate(),
      weekday: weekday.format(day),
      label: full.format(day),
      isToday: day.getTime() === today.getTime(),
      isPast: day.getTime() < today.getTime(),
    };
  });
}

function sameDay(value: string, timeZone: string) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone });
  return day.format(new Date(value)) === day.format(new Date());
}

/* 시안 12·13 캐릭터 꾸밈: 고양이 둘레를 도는 별 세 개와 몸 위 반짝이 */
type Glint = { left: string; top: string; delay: string };
const READ_GLINTS: Glint[] = [
  { left: '30%', top: '40%', delay: '0s' },
  { left: '70%', top: '38%', delay: '0.9s' },
];
const TYPE_GLINTS: Glint[] = [
  { left: '36%', top: '36%', delay: '0.3s' },
  { left: '62%', top: '34%', delay: '1.2s' },
];

const CHEER_GLINTS: Glint[] = [
  { left: '28%', top: '44%', delay: '0s' },
  { left: '56%', top: '44%', delay: '0.5s' },
  { left: '84%', top: '12%', delay: '1s' },
  { left: '12%', top: '20%', delay: '1.5s' },
];

function CatStars({ kind }: { kind: 'o-rev' | 'o-run' | 'o-due' }) {
  return (
    <span className={`hz-pl-orb ${kind}`}>
      <i />
      <i />
      <i />
    </span>
  );
}

function CatGlints({ spots }: { spots: Glint[] }) {
  return spots.map((g) => (
    <i
      key={`${g.left}-${g.top}`}
      className="hz-pl-gl"
      style={{ left: g.left, top: g.top, animationDelay: g.delay }}
    />
  ));
}

function Arrow() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

export function PulseDesk({
  dashboard: d,
  timezone,
  name,
  openView,
  onCalendar,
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
  onCalendar: () => void;
  onReview: (id: string) => void;
  onRun: (id: string) => void;
  onRequest: (request: Request) => void;
  openingRequestId: string | null;
  onSchedule: (templateId?: string) => void;
  onStart: (id: string, modes: StartInput['input_modes']) => void;
}) {
  const week = thisWeek(timezone);
  const todayLabel = week.find((day) => day.isToday)?.label;
  const due = d.checklist.filter(
    (item) => item.deadline_at && sameDay(item.deadline_at, timezone),
  ).length;
  const run = d.active_run;
  const now = run ? runStep(run.status) : -1;
  const receipts = d.checklist.filter((item) => item.kind === 'receipt');
  const evidence = d.checklist.filter((item) => item.kind === 'evidence');
  const nextEvidence = evidence
    .map((item) => item.deadline_at)
    .filter((value): value is string => !!value)
    .sort()[0];
  const sources = useCompleteList('listSources', { query: { limit: 100 } });
  const folders =
    sources.data?.items.filter((s) => s.purpose === 'input' && s.status === 'active').length ?? 0;

  return (
    <div className="hz-pl" data-testid="pulse-desk">
      <div className="hz-pl-hello">
        <p className="hz-pl-greet">
          <b>안녕하세요{name ? `, ${name}님` : ''}</b>
          <span>
            {todayLabel} · 검토 요청 {d.review_pending.length}건과 오늘 마감 {due}건이 있어요.
          </span>
        </p>
        <fieldset className="hz-pl-week">
          <legend className="visually-hidden">이번 주 · 날짜를 누르면 달력이 열려요</legend>
          {week.map((day) => (
            <button
              key={day.key}
              type="button"
              className="hz-pl-day"
              data-past={day.isPast || undefined}
              aria-current={day.isToday ? 'date' : undefined}
              aria-label={`${day.label}, 달력 열기`}
              onClick={onCalendar}
            >
              <small>{day.weekday}</small>
              {day.day}
            </button>
          ))}
        </fieldset>
      </div>

      <div className="hz-pl-top">
        <section className="hz-pl-card hz-pl-k" data-card="reviews" aria-labelledby="pl-rev-t">
          <div className="hz-pl-kh">
            <h2 id="pl-rev-t">검토 요청</h2>
            <Link className="hz-pl-mini" href="/review" aria-label="검토 대기함 열기">
              <Arrow />
            </Link>
          </div>
          <p className="hz-pl-num">
            <b>{d.review_pending.length}</b>
            <span>건 기다리는 중</span>
          </p>
          <div className="hz-pl-lines">
            {d.review_pending.slice(0, 2).map((review) => (
              <button
                key={review.id}
                type="button"
                className="hz-pl-line review-summary"
                aria-label={`${review.title} 검토하기`}
                onClick={() => onReview(review.id)}
              >
                <span className="hz-pl-bar" aria-hidden="true" />
                <span className="hz-pl-line-text">
                  <b>{review.title}</b>
                  <small>
                    <DateTime value={review.requested_at} timezone={timezone} /> 요청
                    {review.editing && <em> · 작성자 수정 중</em>}
                  </small>
                </span>
                <span className="hz-pl-tag is-pink">검토하기</span>
              </button>
            ))}
            {d.review_pending.length > 2 && (
              <Link className="hz-pl-more" href="/review">
                나머지 {d.review_pending.length - 2}건 더 보기
              </Link>
            )}
            {!d.review_pending.length && <p className="hz-pl-empty">기다리는 검토가 없어요.</p>}
          </div>
          <span className="hz-pl-cat is-read" aria-hidden="true">
            <CatStars kind="o-rev" />
            <DeskMascot name="pl-review" width={108} height={86} />
            <CatGlints spots={READ_GLINTS} />
          </span>
        </section>

        <section
          className="hz-pl-card hz-pl-k"
          id="flow-practice-active-work"
          data-card="recent"
          aria-labelledby="pl-run-t"
        >
          <DeskPracticeGuide />
          <div className="hz-pl-kh">
            <h2 id="pl-run-t">진행 중인 업무</h2>
          </div>
          <p className="hz-pl-num">
            <b>{run ? 1 : 0}</b>
            <span>건 진행 중</span>
          </p>
          {run ? (
            <div className="hz-pl-run">
              <DeskRun run={run} onOpen={onRun} />
              {run.deadline_at && (
                <small className="hz-pl-run-due">
                  마감 <DateTime value={run.deadline_at} timezone={timezone} />
                </small>
              )}
              <ol className="hz-pl-steps" aria-label="진행 단계">
                {steps.map((step, index) => (
                  <li
                    key={step}
                    className={index < now ? 'is-done' : index === now ? 'is-now' : undefined}
                    aria-current={index === now ? 'step' : undefined}
                  >
                    <i aria-hidden="true" />
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p className="hz-pl-empty">진행 중인 업무가 없어요. 새 업무를 시작해 보세요.</p>
          )}
          <a
            id="flow-practice-open-active-work"
            className="hz-pl-pill is-dark"
            href="/?view=active"
            onClick={openView}
          >
            전체 보기
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </a>
          <span className="hz-pl-cat is-type" aria-hidden="true">
            <CatStars kind="o-run" />
            <DeskMascot name="pl-typing" width={112} height={90} />
            <CatGlints spots={TYPE_GLINTS} />
          </span>
        </section>

        <div className="hz-pl-new">
          <NewWorkflow dashboard={d} onSchedule={onSchedule} onStart={onStart} />
          {/* 시안 12·13: 머리띠 고양이가 뛰어오르며 GO! (꾸밈, 원래 그림 칸은 CSS로 숨김) */}
          <span className="hz-pl-cat is-cheer" aria-hidden="true">
            <span className="hz-pl-orb o-new">
              <i />
              <i />
              <i />
            </span>
            <span className="hz-pl-orb o-new2">
              <i />
              <i />
            </span>
            <DeskMascot name="pl-cheer" width={168} height={135} />
            <CatGlints spots={CHEER_GLINTS} />
            <span className="hz-pl-pop">GO!</span>
          </span>
          {/* 시안 13 블랙: 카드 둘레를 도는 흰 빛(꾸밈, 다른 테마에서는 숨김) */}
          <span className="hz-pl-flare" aria-hidden="true">
            <span className="hz-pl-soft" style={{ '--b': '3.5px' } as CSSProperties}>
              <span
                className="hz-pl-ring"
                style={{ '--t': '6.5px', '--w': '2.75deg', '--a': 0.55 } as CSSProperties}
              />
            </span>
            <span className="hz-pl-soft" style={{ '--b': '1.75px' } as CSSProperties}>
              <span
                className="hz-pl-ring"
                style={{ '--t': '3px', '--w': '5.5deg', '--a': 0.68 } as CSSProperties}
              />
            </span>
            <span className="hz-pl-soft" style={{ '--b': '0.75px' } as CSSProperties}>
              <span
                className="hz-pl-ring"
                style={{ '--t': '1px', '--w': '10.5deg', '--a': 0.8 } as CSSProperties}
              />
            </span>
          </span>
        </div>
      </div>

      <div className="hz-pl-bottom">
        <CheckTabs
          items={d.checklist}
          due={due}
          timezone={timezone}
          openView={openView}
          onRequest={onRequest}
          openingRequestId={openingRequestId}
        />

        <div className="hz-pl-side">
          <div className="hz-pl-tiles">
            <PulseTile
              href="/?view=library"
              openView={openView}
              title="보고서 보관함"
              count={receipts.length}
              note={receipts.length ? '열어 보면 수신 확인돼요' : '수신 확인할 보고서가 없어요'}
              icon={<path d="M3 7h18v13H3zM3 7l2-3h14l2 3M9 12h6" />}
            />
            <PulseTile
              href="/?view=evidence"
              openView={openView}
              title="증빙 관리"
              count={evidence.length}
              note={
                nextEvidence ? (
                  <>
                    가장 가까운 기한 · <DateTime value={nextEvidence} timezone={timezone} />
                  </>
                ) : (
                  '제출할 증빙이 없어요'
                )
              }
              icon={
                <>
                  <path d="M14 3H6v18h12V7z" />
                  <path d="M14 3v4h4M9 13l2 2 4-4" />
                </>
              }
            />
          </div>

          <div className="hz-pl-card hz-pl-pc">
            <span className="hz-pl-ico">
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              </svg>
            </span>
            <span className="hz-pl-line-text">
              <b>
                {sources.isError
                  ? '자료 폴더를 확인하지 못했어요'
                  : !sources.data
                    ? '자료 폴더 확인 중…'
                    : folders
                      ? '자료 폴더 연결됨'
                      : '연결된 자료 폴더가 없어요'}
              </b>
              <small>자동 수집 폴더 {folders}개</small>
            </span>
            <Link href="/mypage?section=sources">폴더 관리</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function PulseTile({
  href,
  openView,
  title,
  count,
  note,
  icon,
}: {
  href: string;
  openView: (event: MouseEvent<HTMLAnchorElement>) => void;
  title: string;
  count: number;
  note: ReactNode;
  icon: ReactNode;
}) {
  return (
    <a className="hz-pl-tile" href={href} onClick={openView}>
      <span className="hz-pl-tile-t">
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
        {title}
      </span>
      <b className="hz-pl-tile-n">
        {count}
        <small>건</small>
      </b>
      <small className="hz-pl-tile-s">{note}</small>
    </a>
  );
}

/** 확인할 일: 종류별 탭(있는 종류만) + 목록. 탭은 왼쪽·오른쪽 화살표로 옮긴다. */
function CheckTabs({
  items,
  due,
  timezone,
  openView,
  onRequest,
  openingRequestId,
}: {
  items: Request[];
  due: number;
  timezone: string;
  openView: (event: MouseEvent<HTMLAnchorElement>) => void;
  onRequest: (request: Request) => void;
  openingRequestId: string | null;
}) {
  const base = useId();
  const kinds = kindOrder.filter((kind) => items.some((item) => item.kind === kind));
  const tabs: ('all' | Request['kind'])[] = ['all', ...kinds];
  const [picked, setPicked] = useState<'all' | Request['kind']>('all');
  const current = tabs.includes(picked) ? picked : 'all';
  const shown = current === 'all' ? items : items.filter((item) => item.kind === current);
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(tabs.indexOf(current) + step + tabs.length) % tabs.length];
    setPicked(next);
    document.getElementById(`${base}-tab-${next}`)?.focus();
  }
  return (
    <div className="hz-pl-check">
      {/* biome-ignore lint/a11y/useSemanticElements: 탭 목록(WAI-ARIA tablist)은 대응하는 HTML 요소가 없다 */}
      <div className="hz-pl-tabs" role="tablist" aria-label="확인할 일 보기" onKeyDown={move}>
        {tabs.map((tab) => (
          <button
            key={tab}
            id={`${base}-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={tab === current}
            aria-controls={`${base}-panel`}
            tabIndex={tab === current ? 0 : -1}
            onClick={() => setPicked(tab)}
          >
            {tab === 'all' ? '전체' : kindLabels[tab]}{' '}
            {tab === 'all' ? items.length : items.filter((item) => item.kind === tab).length}
          </button>
        ))}
      </div>
      <section
        className="hz-pl-card hz-pl-list"
        id={`${base}-panel`}
        role="tabpanel"
        data-card="checklist"
        aria-labelledby="pl-chk-t"
      >
        <div className="hz-pl-lh">
          <span className="hz-pl-cat is-panic" aria-hidden="true">
            <CatStars kind="o-due" />
            <DeskMascot name="pl-alarm" width={64} height={50} />
          </span>
          <h2 id="pl-chk-t">확인할 일</h2>
          {due > 0 && (
            <span className="hz-pl-today">
              <i aria-hidden="true" />
              오늘 마감 {due}건 · 먼저 끝내면 검토가 빨라져요
            </span>
          )}
          <a href="/?view=checklist" onClick={openView}>
            내 체크리스트 →
          </a>
        </div>
        <RequestList
          items={shown}
          onOpen={onRequest}
          openingRequestId={openingRequestId}
          presentation="desk"
          timezone={timezone}
        />
      </section>
    </div>
  );
}
