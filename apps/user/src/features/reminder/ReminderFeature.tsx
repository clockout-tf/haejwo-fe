'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDevice, useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import type { AbsenceList, Request, Settings, SyncState, User } from '@/shared/api/generated/types';
import { useAction, useApi, useCompleteList } from '@/shared/api/hooks';
import { collectPages } from '@/shared/api/pagination';
import {
  acquireLease,
  claimReviewNotice,
  commitReviewNoticeClaim,
  isAccountWithdrawn,
  openOptionalChannel,
  releaseLease,
  releaseReviewNoticeClaim,
} from '@/shared/browser/storage';
import { ThemeIcon, ThemeMascot } from '@/shared/theme/ThemeProvider';
import { Empty, Panel, Result, Status } from '@/shared/ui';
import { dueWarningCount, nextActiveWarning } from './policy';

export const requestNames: Record<Request['kind'], string> = {
  review: '보고서 검토',
  revision: '반려 수정',
  receipt: '수신 확인',
  evidence: '후속 업무 증빙',
  input_recovery: '자료·연동 복구',
  backup: '백업',
  deletion_warning: '삭제 예정',
};

export function RequestList({
  items,
  onOpen,
  openingRequestId = null,
  showAll = false,
  title,
  presentation = 'default',
  timezone,
}: {
  items: Request[];
  onOpen: (r: Request) => void;
  openingRequestId?: string | null;
  showAll?: boolean;
  title?: string;
  /** desk: 업무 데스크 '확인할 일' 칸 안에 줄만 그린다(칸 제목은 데스크가 그린다) */
  presentation?: 'default' | 'inbox' | 'desk';
  /** 마감일을 보여 줄 사용자 시간대. 없으면 기기 시간대를 쓴다. */
  timezone?: string;
}) {
  const openCount = items.filter((r) => r.status === 'open').length;
  const [expanded, setExpanded] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const previewRef = useRef<HTMLElement>(null);
  const displayed = expanded || showAll ? items : items.slice(0, 3);
  const selected =
    displayed.find((request) => request.id === selectedRequestId) ??
    displayed.find((request) => request.status === 'open') ??
    displayed[0];
  const selectedIndex = selected
    ? displayed.findIndex((request) => request.id === selected.id)
    : -1;
  useEffect(() => {
    if (!selectedRequestId || !previewRef.current) return;
    previewRef.current.focus({ preventScroll: true });
    previewRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedRequestId]);
  const renderEntry = (request: Request) => (
    <div
      key={request.id}
      className={`checklist-entry${presentation === 'inbox' && request.id === selected?.id ? ' is-selected' : ''}`}
      data-request-id={request.id}
    >
      <span className="check-symbol" aria-hidden="true">
        {request.status === 'completed' ? '✓' : request.status === 'closed' ? '−' : ''}
      </span>
      <div className="checklist-content">
        <strong>{requestNames[request.kind]}</strong>
        {!showAll && presentation === 'default' ? (
          <small>
            {request.status === 'open' ? '확인 대기' : <Status value={request.status} />}
          </small>
        ) : (
          <small>
            {request.status === 'open'
              ? request.deadline_at
                ? `마감 ${new Date(request.deadline_at).toLocaleString('ko-KR')}`
                : '확인 대기'
              : '처리 종료'}{' '}
            · <Status value={request.status} />
          </small>
        )}
      </div>
      {presentation === 'inbox' && (
        <button
          type="button"
          className="text-button request-preview-button"
          aria-label={`${requestNames[request.kind]} 미리 보기`}
          aria-pressed={request.id === selected?.id}
          aria-controls="selected-request-preview"
          onClick={() => setSelectedRequestId(request.id)}
        >
          미리 보기
        </button>
      )}
      <button
        type="button"
        className="text-button"
        disabled={openingRequestId !== null}
        aria-busy={openingRequestId === request.id}
        onClick={() => onOpen(request)}
      >
        {openingRequestId === request.id ? '업무 여는 중…' : '업무 열기 →'}
      </button>
    </div>
  );
  if (presentation === 'desk')
    return (
      <div className="request-list request-list-desk">
        {displayed.map((request) => (
          <div key={request.id} className="hz-row" data-request-id={request.id}>
            <span className="hz-row-text">
              <b>{requestNames[request.kind]}</b>
              <small>
                {request.status === 'open'
                  ? request.deadline_at
                    ? `${new Date(request.deadline_at).toLocaleDateString('ko-KR', { timeZone: timezone, month: 'long', day: 'numeric' })}까지`
                    : '확인 대기'
                  : '처리 종료'}
              </small>
            </span>
            <button
              type="button"
              className="hz-row-action"
              aria-label={`${requestNames[request.kind]} 업무 열기`}
              disabled={openingRequestId !== null}
              aria-busy={openingRequestId === request.id}
              onClick={() => onOpen(request)}
            >
              {openingRequestId === request.id ? '여는 중…' : '업무 열기'}
            </button>
          </div>
        ))}
        {items.length > 3 && (
          <button
            type="button"
            className="hz-row hz-row-more"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? '접기' : `나머지 ${items.length - 3}건 보기`}
          </button>
        )}
        {!items.length && <p className="hz-empty">현재 확인할 요청이 없습니다.</p>}
      </div>
    );
  return (
    <div className={`request-list request-list-${presentation}`}>
      <Panel
        title={
          showAll ? (
            (title ?? '확인할 요청')
          ) : (
            <>
              {title ?? '내 체크리스트'} <small>{openCount}건</small>
            </>
          )
        }
        sub={showAll ? (title ? `미처리 ${openCount}건` : `${items.length}건`) : undefined}
        action={showAll ? undefined : <a href="/?view=checklist">전체 보기</a>}
      >
        {displayed.length > 0 && (
          <div className="request-list-rows">{displayed.map(renderEntry)}</div>
        )}
        {presentation === 'inbox' && selected && (
          <aside
            ref={previewRef}
            id="selected-request-preview"
            className="request-inbox-preview"
            aria-label="선택한 업무 미리보기"
            aria-live="polite"
            tabIndex={-1}
          >
            <p className="eyebrow">
              선택한 업무 · {selectedIndex + 1}/{displayed.length}
            </p>
            <h3>{requestNames[selected.kind]}</h3>
            <p>
              <Status value={selected.status} />
            </p>
            <p className="muted">
              {selected.deadline_at
                ? `기한 ${new Date(selected.deadline_at).toLocaleString('ko-KR')}`
                : selected.status === 'open'
                  ? '기한 미지정 · 확인 대기'
                  : '처리 종료'}
            </p>
            <button
              type="button"
              disabled={openingRequestId !== null}
              aria-busy={openingRequestId === selected.id}
              onClick={() => onOpen(selected)}
            >
              {openingRequestId === selected.id ? '업무 여는 중…' : '업무 열기 →'}
            </button>
          </aside>
        )}
        {!showAll && items.length > 3 && (
          <button
            type="button"
            className="text-button"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? '접기' : `나머지 ${items.length - 3}건 보기`}
          </button>
        )}
        {!items.length && <Empty text="현재 확인할 요청이 없습니다." />}
      </Panel>
    </div>
  );
}
function isOpenPendingReview(sync: SyncState | undefined, requestId: string) {
  const request = sync?.requests.find(
    (item) =>
      item.id === requestId &&
      item.kind === 'review' &&
      item.status === 'open' &&
      sync.review_pending.some(
        (review) => review.id === item.subject_id && review.status === 'pending',
      ),
  );
  return request;
}

function hasActiveAbsence(absences: AbsenceList | undefined, now: number) {
  return (
    absences?.items.some(
      (item) => Date.parse(item.start_at) <= now && now < Date.parse(item.end_at),
    ) ?? false
  );
}

function waitForVisibleAlertFrame(requestId: string) {
  return new Promise<boolean>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const alert = [
          ...document.querySelectorAll<HTMLElement>('[data-notification-request-id]'),
        ].find((element) => element.dataset.notificationRequestId === requestId);
        resolve(!document.hidden && !!alert?.getClientRects().length);
      });
    });
  });
}

export function NotificationCard({
  onOpen,
  showControls = true,
  showReviewNotices = false,
}: {
  onOpen: (r: Request) => void;
  showControls?: boolean;
  showReviewNotices?: boolean;
}) {
  const user = useSession();
  const device = useDevice();
  const sync = useApi('getSync');
  const settings = useApi('getSettings');
  const absences = useCompleteList('listAbsences', { query: { limit: 100 } });
  const [shown, setShown] = useState<Request>();
  const [enabled, setEnabled] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  const tone = useRef<OscillatorNode | null>(null);
  const seen = useRef(new Map<string, string>());
  const current = useRef<Request | undefined>(undefined);
  const offset = useRef(0);
  const action = useAction();
  const latest = useRef({ sync, settings, absences, enabled, user });
  latest.current = { sync, settings, absences, enabled, user };
  const userId = user?.id;
  useEffect(() => {
    if (sync.data) offset.current = Date.parse(sync.data.server_time) - Date.now();
  }, [sync.data]);
  useEffect(() => {
    if (!userId || !settings.data?.sound_enabled || settings.data.all_alerts_excluded) {
      setEnabled(false);
      return;
    }
    const unlock = () => {
      try {
        ctx.current ??= new AudioContext();
        void ctx.current
          .resume()
          .then(() => setEnabled(ctx.current?.state === 'running'))
          .catch(() => setEnabled(false));
      } catch {
        setEnabled(false);
      }
    };
    document.addEventListener('pointerdown', unlock, { once: true });
    document.addEventListener('keydown', unlock, { once: true });
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, [userId, settings.data?.sound_enabled, settings.data?.all_alerts_excluded]);
  const stop = useCallback(() => {
    if (tone.current) {
      try {
        tone.current.stop();
      } catch {}
      tone.current = null;
    }
  }, []);
  const playTone = useCallback(
    (audio: AudioContext) => {
      stop();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      gain.gain.value = 0.07;
      oscillator.frequency.value = 660;
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.3);
      tone.current = oscillator;
    },
    [stop],
  );
  const show = useCallback(
    (r?: Request, notificationCount = 0) => {
      current.current = r;
      setShown(r);
      if (r && userId && notificationCount > 0) {
        document.dispatchEvent(
          new CustomEvent('haejwo:due-reminder', {
            detail: {
              userId,
              notificationCount,
              requestId: r.id,
              deadline: r.deadline_at,
              now: Date.now() + offset.current,
            },
          }),
        );
      }
    },
    [userId],
  );
  const dueRequests = (sync.data?.requests || []).filter(
    (request) =>
      request.status === 'open' &&
      request.next_notify_at !== null &&
      Date.parse(request.next_notify_at) <= Date.now() + offset.current,
  );
  useEffect(() => {
    if (!userId || !device) {
      show();
      stop();
      return;
    }
    const tabId = crypto.randomUUID();
    seen.current.clear();
    show();
    let alive = true,
      leader = false,
      checking = false,
      lastRenew = 0,
      nextReviewAttempt = 0;
    const channel = openOptionalChannel(`haejwo-lease-${userId}`);
    const hide = () => {
      const wasLeader = leader;
      leader = false;
      stop();
      show();
      // Other tabs may try to acquire the IndexedDB lease sooner, but never
      // trust a broadcast as proof of leadership.
      void releaseLease(userId, device, tabId)
        .then(() => {
          if (alive && wasLeader) channel?.postMessage({ released: true });
        })
        .catch(() => undefined);
    };
    const showFirstOpenReviewNotice = async () => {
      const currentSync = latest.current.sync.data;
      if (!currentSync) return false;
      const requests = currentSync.requests
        .filter((item) => item.kind === 'review' && item.status === 'open')
        .filter((item) => !!isOpenPendingReview(currentSync, item.id))
        .sort((a, b) => {
          const aReview = currentSync.review_pending.find((review) => review.id === a.subject_id);
          const bReview = currentSync.review_pending.find((review) => review.id === b.subject_id);
          return Date.parse(bReview?.requested_at || '') - Date.parse(aReview?.requested_at || '');
        });
      for (const request of requests) {
        const isCurrentContextEligible = () => {
          const local = latest.current;
          const now = Date.now() + offset.current;
          return (
            alive &&
            !document.hidden &&
            !isAccountWithdrawn(userId) &&
            local.user?.id === userId &&
            local.user.status === 'active' &&
            !local.sync.isFetching &&
            !local.settings.isFetching &&
            !local.absences.isFetching &&
            !local.sync.error &&
            !local.settings.error &&
            !local.absences.error &&
            !!local.settings.data &&
            !local.settings.data.all_alerts_excluded &&
            !!local.absences.data &&
            !hasActiveAbsence(local.absences.data, now)
          );
        };
        const isCurrentEligible = () =>
          isCurrentContextEligible() && !!isOpenPendingReview(latest.current.sync.data, request.id);
        let claimed = false;
        try {
          claimed = await claimReviewNotice(userId, device, tabId, request.id);
          if (!isCurrentContextEligible()) {
            if (claimed) await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            return false;
          }
          const requestStillEligible = isCurrentEligible();
          if (!claimed || !requestStillEligible) {
            if (claimed) await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            continue;
          }
          const [session, freshSync, freshSettings, freshAbsences]: [
            User,
            SyncState,
            Settings,
            AbsenceList,
          ] = await Promise.all([
            call('getMe', { expectedUserId: userId }),
            call('getSync', { expectedUserId: userId }),
            call('getSettings', { expectedUserId: userId }),
            collectPages('listAbsences', { query: { limit: 100 }, expectedUserId: userId }),
          ]);
          const now = Date.parse(freshSync.server_time);
          const freshRequest = isOpenPendingReview(freshSync, request.id);
          const freshContextEligible =
            session.id === userId &&
            session.status === 'active' &&
            !freshSettings.all_alerts_excluded &&
            Number.isFinite(now) &&
            !hasActiveAbsence(freshAbsences, now);
          if (!freshContextEligible || !isCurrentContextEligible()) {
            await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            return false;
          }
          if (!freshRequest || !isCurrentEligible()) {
            await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            continue;
          }
          if (!(await acquireLease(userId, device, tabId)) || !isCurrentEligible()) {
            await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            return false;
          }
          show(freshRequest);
          if (!(await waitForVisibleAlertFrame(request.id)) || !isCurrentEligible()) {
            show();
            await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            return false;
          }
          if (
            !(await acquireLease(userId, device, tabId)) ||
            !isCurrentEligible() ||
            !(await commitReviewNoticeClaim(userId, device, tabId, request.id)) ||
            !isCurrentEligible()
          ) {
            show();
            await releaseReviewNoticeClaim(userId, device, tabId, request.id);
            return false;
          }
          show(freshRequest, 1);
          if (
            freshSettings.sound_enabled &&
            latest.current.enabled &&
            latest.current.settings.data?.sound_enabled &&
            !document.hidden &&
            ctx.current?.state === 'running' &&
            (await acquireLease(userId, device, tabId))
          ) {
            if (
              current.current?.id !== request.id ||
              !isCurrentEligible() ||
              !latest.current.enabled ||
              !latest.current.settings.data?.sound_enabled ||
              document.hidden
            ) {
              await releaseLease(userId, device, tabId);
              return true;
            }
            if (ctx.current?.state === 'running') playTone(ctx.current);
          }
          return true;
        } catch (error) {
          if (claimed)
            await releaseReviewNoticeClaim(userId, device, tabId, request.id).catch(
              () => undefined,
            );
          throw error;
        }
      }
      return false;
    };
    const eligibleSnapshot = () => {
      const { sync, settings, absences, user } = latest.current;
      if (
        !alive ||
        document.hidden ||
        isAccountWithdrawn(userId) ||
        user?.id !== userId ||
        user.status !== 'active' ||
        !sync.data ||
        !settings.data ||
        !absences.data ||
        sync.error ||
        settings.error ||
        absences.error ||
        settings.data.all_alerts_excluded ||
        hasActiveAbsence(absences.data, Date.now() + offset.current)
      )
        return null;
      return latest.current;
    };
    const tick = async () => {
      if (!alive || checking) return;
      checking = true;
      try {
        const snapshot = eligibleSnapshot();
        if (!snapshot) {
          hide();
          return;
        }
        // 백그라운드 갱신 자체로 이미 표시한 알림을 닫지 않는다.
        if (
          snapshot.settings.isFetching ||
          snapshot.absences.isFetching ||
          snapshot.sync.isFetching
        )
          return;
        if (!leader || Date.now() - lastRenew >= 2000) {
          leader = await acquireLease(userId, device, tabId);
          lastRenew = Date.now();
        }
        if (!eligibleSnapshot()) {
          leader = false;
          await releaseLease(userId, device, tabId);
          return;
        }
        if (!leader) {
          stop();
          show();
          return;
        }
        let reviewNoticeUnavailable = false;
        if (showReviewNotices && Date.now() >= nextReviewAttempt) {
          try {
            if (await showFirstOpenReviewNotice()) return;
          } catch {
            // A failed review claim must not block unrelated reminders.
            show();
            nextReviewAttempt = Date.now() + 30_000;
            reviewNoticeUnavailable = true;
          }
        } else if (showReviewNotices) {
          reviewNoticeUnavailable = true;
        }
        const next = eligibleSnapshot();
        if (
          !next ||
          !leader ||
          !next.sync.data ||
          !next.settings.data ||
          next.settings.isFetching ||
          next.absences.isFetching ||
          next.sync.isFetching
        )
          return;
        const { enabled } = next;
        const now = Date.now() + offset.current;
        const requests = reviewNoticeUnavailable
          ? next.sync.data.requests.filter((request) => request.kind !== 'review')
          : next.sync.data.requests;
        for (const id of seen.current.keys()) {
          if (!requests.some((r) => r.id === id && r.status === 'open')) seen.current.delete(id);
        }
        if (
          current.current &&
          !requests.some((r) => r.id === current.current?.id && r.status === 'open')
        ) {
          stop();
          show();
        }
        const req = nextActiveWarning<Request>(requests, now, seen.current);
        if (!req) return;
        const marker = req.next_notify_at;
        if (!marker) return;
        seen.current.set(req.id, marker);
        show(req, dueWarningCount(requests, now));
        if (
          enabled &&
          next.settings.data.sound_enabled &&
          !document.hidden &&
          ctx.current?.state === 'running' &&
          (await acquireLease(userId, device, tabId))
        ) {
          const latestAlert = eligibleSnapshot();
          if (
            !latestAlert?.enabled ||
            !latestAlert.settings.data?.sound_enabled ||
            current.current?.id !== req.id ||
            !latestAlert.sync.data?.requests.some(
              (item) =>
                item.id === req.id && item.status === 'open' && item.next_notify_at === marker,
            )
          ) {
            leader = false;
            await releaseLease(userId, device, tabId);
            return;
          }
          if (ctx.current?.state === 'running') playTone(ctx.current);
        }
      } catch {
        stop();
        leader = false;
        show();
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(() => void tick(), 1000);
    const visible = () => {
      if (document.hidden) hide();
      else void tick();
    };
    const onRelease = (event: MessageEvent) => {
      if (event.data?.released === true && !document.hidden) void tick();
    };
    document.addEventListener('visibilitychange', visible);
    channel?.addEventListener('message', onRelease);
    void tick();
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
      hide();
      channel?.removeEventListener('message', onRelease);
      channel?.close();
    };
  }, [userId, device, playTone, stop, show, showReviewNotices]);
  useEffect(
    () => () => {
      void ctx.current?.close();
    },
    [],
  );
  return (
    <>
      {showControls && (
        <>
          <button
            type="button"
            className="secondary"
            aria-label={`알림 보기, 실제 미처리 알림 ${dueRequests.length}건`}
            disabled={dueRequests.length === 0}
            onClick={() =>
              document.dispatchEvent(
                new CustomEvent('haejwo:due-reminder', {
                  detail: { userId, notificationCount: dueRequests.length },
                }),
              )
            }
          >
            🔔 알림 보기 {dueRequests.length > 0 && `(${dueRequests.length})`}
          </button>
        </>
      )}
      {shown && (
        <div
          className="overlay"
          role="alertdialog"
          aria-label="업무 리마인드"
          data-notification-request-id={shown.id}
        >
          <section className="panel">
            <ThemeMascot />
            <h2>
              <ThemeIcon />
              {requestNames[shown.kind]} · 확인 필요
            </h2>
            <p>
              마감 {shown.deadline_at || '미지정'} ·{' '}
              {shown.warning_kind === 'pdf'
                ? 'PDF 보존 확인'
                : shown.warning_kind === 'recovery'
                  ? '복구 백업 확인'
                  : ''}
            </p>
            <p>이번 알림을 닫아도 미완료 요청은 유지됩니다.</p>
            <div className="row">
              <button
                type="submit"
                onClick={() => {
                  stop();
                  onOpen(shown);
                  show();
                }}
              >
                업무 열기
              </button>
              <button
                type="submit"
                className="secondary"
                onClick={() => {
                  stop();
                  show();
                }}
              >
                이번 알림 닫기
              </button>
              <button type="submit" className="secondary" onClick={stop}>
                이번 소리 끄기
              </button>
            </div>
            {shown.kind === 'deletion_warning' && (
              <button
                type="submit"
                onClick={() =>
                  void action.run(async () => {
                    await call('acknowledgeDeletion', { path: { request_id: shown.id }, body: {} });
                    if (current.current?.id === shown.id) {
                      stop();
                      show();
                    }
                  })
                }
              >
                예정 삭제 확인
              </button>
            )}
            <Result error={action.error} notice={action.notice} />
          </section>
        </div>
      )}
    </>
  );
}
