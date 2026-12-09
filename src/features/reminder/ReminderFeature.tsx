'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDevice, useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import type { AbsenceList, Request, Settings, SyncState, User } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import {
  acquireLease,
  claimReviewNotice,
  commitReviewNoticeClaim,
  isAccountWithdrawn,
  releaseLease,
  releaseReviewNoticeClaim,
} from '@/shared/browser/storage';
import { ThemeIcon, ThemeMascot } from '@/shared/theme/ThemeProvider';
import { Empty, Panel, Result, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { dueWarningCount, nextActiveWarning } from './policy';

const names: Record<Request['kind'], string> = {
  review: '보고서 검토',
  revision: '반려 수정',
  receipt: '수신 확인',
  evidence: '후속 업무 증빙',
  input_recovery: '자료·연동 복구',
  backup: '백업',
  deletion_warning: '삭제 예정',
};

function soundPermissionKey(userId: string) {
  return `haejwo.reminder.sound:${userId}`;
}

function hasSoundPermission(userId: string) {
  try {
    return sessionStorage.getItem(soundPermissionKey(userId)) === 'enabled';
  } catch {
    return false;
  }
}

export function ReminderSoundSettings() {
  const user = useSession();
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState('');
  const userId = user?.id;
  useEffect(() => setEnabled(Boolean(userId && hasSoundPermission(userId))), [userId]);

  async function toggleSound() {
    if (!userId) return;
    setError('');
    try {
      if (enabled) {
        sessionStorage.removeItem(soundPermissionKey(userId));
        setEnabled(false);
        return;
      }
      const audio = new AudioContext();
      try {
        await audio.resume();
        if (audio.state !== 'running') throw new Error('audio unavailable');
        sessionStorage.setItem(soundPermissionKey(userId), 'enabled');
        setEnabled(true);
      } finally {
        await audio.close();
      }
    } catch {
      setError('알림음을 설정하지 못했습니다. 브라우저의 소리 설정을 확인해 주세요.');
    }
  }

  return (
    <section aria-label="이 탭의 알림음">
      <button type="button" className="secondary" onClick={() => void toggleSound()}>
        {enabled ? '알림음 이 탭에서 끄기' : '알림음 사용 허용'}
      </button>
      <p className="muted">화면을 이동한 뒤 첫 조작부터 이 탭의 알림음을 사용할 수 있습니다.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
export function RequestList({
  items,
  onOpen,
  showAll = false,
  title,
}: {
  items: Request[];
  onOpen: (r: Request) => void;
  showAll?: boolean;
  title?: string;
}) {
  const action = useAction();
  const openCount = items.filter((r) => r.status === 'open').length;
  const [expanded, setExpanded] = useState(false);
  const displayed = expanded || showAll ? items : items.slice(0, 3);
  return (
    <Panel
      title={title ?? (showAll ? '확인할 요청' : '내 체크리스트')}
      sub={`미처리 ${openCount}건`}
      action={showAll ? undefined : <a href="/?view=checklist">전체 보기</a>}
    >
      {displayed.map((r) => (
        <div key={r.id} className="checklist-entry" data-request-id={r.id}>
          <span className="check-symbol" aria-hidden="true">
            {r.status === 'completed' ? '✓' : r.status === 'closed' ? '−' : ''}
          </span>
          <div className="checklist-content">
            <strong>{names[r.kind]}</strong>
            <small>
              {r.status === 'open'
                ? r.deadline_at
                  ? `마감 ${new Date(r.deadline_at).toLocaleString('ko-KR')}`
                  : '확인 대기'
                : '처리 종료'}{' '}
              · <Status value={r.status} />
            </small>
            {(r.status === 'open' || r.workflow_id) && (
              <details className="checklist-settings">
                <summary>확인 및 알림 설정</summary>
                {r.status === 'open' && (
                  <button
                    type="submit"
                    className="secondary"
                    disabled={action.busy || !!r.acknowledged_at}
                    onClick={() =>
                      void action.run(
                        () => call('acknowledgeRequest', { path: { request_id: r.id }, body: {} }),
                        '확인 기록을 저장했습니다. 실제 요청 완료와는 별개입니다.',
                      )
                    }
                  >
                    일반 확인
                  </button>
                )}
                {r.workflow_id && <Preference id={r.workflow_id} />}
              </details>
            )}
          </div>
          <button type="submit" className="text-button" onClick={() => onOpen(r)}>
            업무 열기 →
          </button>
        </div>
      ))}
      {!showAll && items.length > 3 && (
        <button
          type="submit"
          className="text-button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? '접기' : `나머지 ${items.length - 3}건 보기`}
        </button>
      )}
      {!items.length && <Empty text="현재 확인할 요청이 없습니다." />}
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
function Preference({ id }: { id: string }) {
  const q = useApi('getWorkflowNotificationPreference', { path: { workflow_id: id } });
  return q.data ? (
    <>
      <p>현재 {q.data.effective_interval_min}분</p>
      <SchemaForm
        op="updateWorkflowNotificationPreference"
        path={{ workflow_id: id }}
        initial={{ interval_min: q.data.interval_min }}
        label="업무별 간격 저장"
      />
    </>
  ) : (
    <p>간격 조회 중</p>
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
  const absences = useApi('listAbsences');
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
    if (!userId || !hasSoundPermission(userId)) return;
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
  }, [userId]);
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
      lastRenew = 0;
    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(`haejwo-lease-${userId}`)
        : null;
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
            call('listAbsences', { expectedUserId: userId }),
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
            latest.current.enabled &&
            latest.current.settings.data?.sound_enabled &&
            !document.hidden &&
            ctx.current?.state === 'running' &&
            (await acquireLease(userId, device, tabId))
          ) {
            if (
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
    const tick = async () => {
      if (!alive || checking) return;
      checking = true;
      try {
        const { sync, settings, absences, enabled } = latest.current;
        const now = Date.now() + offset.current;
        const absent = absences.data?.items.some(
          (a) => Date.parse(a.start_at) <= now && now < Date.parse(a.end_at),
        );
        if (
          document.hidden ||
          !settings.data ||
          !absences.data ||
          !sync.data ||
          settings.isFetching ||
          absences.isFetching ||
          sync.isFetching ||
          sync.error ||
          settings.error ||
          absences.error ||
          settings.data.all_alerts_excluded ||
          absent
        ) {
          hide();
          return;
        }
        if (!leader || Date.now() - lastRenew >= 2000) {
          leader = await acquireLease(userId, device, tabId);
          lastRenew = Date.now();
        }
        if (!alive) {
          await releaseLease(userId, device, tabId);
          return;
        }
        if (!leader) {
          stop();
          show();
          return;
        }
        if (showReviewNotices && (await showFirstOpenReviewNotice())) return;
        const requests = sync.data.requests;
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
          settings.data.sound_enabled &&
          !document.hidden &&
          ctx.current?.state === 'running' &&
          (await acquireLease(userId, device, tabId))
        ) {
          if (!alive || document.hidden) {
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
          <button
            type="submit"
            className="secondary"
            onClick={() => {
              if (!enabled) {
                try {
                  ctx.current ??= new AudioContext();
                  void ctx.current
                    .resume()
                    .then(() => setEnabled(true))
                    .catch(() => setEnabled(false));
                } catch {
                  setEnabled(false);
                }
              } else {
                stop();
                setEnabled(false);
              }
            }}
          >
            {enabled ? '알림음 이 탭에서 끄기' : '알림음 사용 허용'}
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
              {names[shown.kind]} · 확인 필요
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
                    show();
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
