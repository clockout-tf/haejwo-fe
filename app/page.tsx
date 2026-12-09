'use client';
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { SessionGate, useSession } from '@/features/auth';
import { DeliveryHistory, ReceivedReports } from '@/features/delivery';
import { Documents, PcAgent } from '@/features/document';
import { EvidenceTasks } from '@/features/evidence';
import { Backups } from '@/features/lifecycle';
import {
  DeskCalendar,
  type DeskCardId,
  DeskCardMoveHandle,
  DeskCardResizeHandle,
  useDeskLayout,
} from '@/features/personalization';
import { NotificationCard, RequestList } from '@/features/reminder';
import { ReportPanel } from '@/features/report';
import { ReviewDetail } from '@/features/review';
import { Guide } from '@/features/settings';
import { History, NewWorkflow, RunPanel, Schedules, WorkflowOverview } from '@/features/workflow';
import { call } from '@/shared/api/client';
import type { Request, StartInput } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result, Status } from '@/shared/ui';

type Selection =
  | {
      kind: 'none';
    }
  | {
      kind: 'run';
      id: string;
      modes: StartInput['input_modes'];
    }
  | {
      kind: 'report' | 'review' | 'receipt' | 'evidence' | 'backup' | 'request';
      id: string;
    };
type WorkdeskView = 'desk' | 'checklist' | 'history' | 'library' | 'calendar';
type RunSelection = Extract<Selection, { kind: 'run' }>;

function workdeskView(): WorkdeskView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'checklist' || view === 'history' || view === 'library' || view === 'calendar'
    ? view
    : 'desk';
}

const cardNames = {
  work: '새 업무',
  checklist: '내 체크리스트',
  reviews: '검토 대기 업무',
  defaults: '현재 기본값',
} as const;
function Main() {
  const user = useSession();
  const dashboard = useApi('getDashboard');
  const settings = useApi('getSettings');
  const action = useAction();
  const [selection, setSelection] = useState<Selection>({ kind: 'none' });
  const [retainedRun, setRetainedRun] = useState<RunSelection | null>(null);
  const recordingRunId = useRef<string | null>(null);
  const [view, setView] = useState<WorkdeskView | null>(null);
  const [schedule, setSchedule] = useState(false);
  const [library, setLibrary] = useState(false);
  const [guideActive, setGuideActive] = useState(false);
  const [guideStep, setGuideStep] = useState(1);
  const [editingLayout, setEditingLayout] = useState(false);
  const [cardDropTarget, setCardDropTarget] = useState<DeskCardId | null>(null);
  const userId = user?.id || '';
  const deskLayout = useDeskLayout(userId);
  const startWorkflow = useRef<() => void>(() => {});
  const registerStartWorkflow = useCallback((open: () => void) => {
    startWorkflow.current = open;
  }, []);
  function handleRecordingChange(runId: string, active: boolean) {
    if (active) recordingRunId.current = runId;
    else if (recordingRunId.current === runId) recordingRunId.current = null;
  }
  function choose(next: Selection) {
    setSelection(next);
    if (next.kind === 'run') {
      setRetainedRun((current) =>
        current && recordingRunId.current === current.id && current.id !== next.id ? current : next,
      );
      setView('desk');
    } else if (!recordingRunId.current) {
      setRetainedRun(null);
    }
    if (next.kind === 'none') return;
    const url = new URL(window.location.href);
    url.searchParams.set('panel', next.kind);
    url.searchParams.set('id', next.id);
    if (next.kind === 'run') {
      url.searchParams.set('modes', next.modes.join(','));
      url.searchParams.delete('view');
    } else url.searchParams.delete('modes');
    window.history.pushState({ workdeskPanel: true }, '', url);
    if (next.kind === 'run') window.dispatchEvent(new PopStateEvent('popstate'));
  }
  function openCalendar() {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'calendar');
    if (selection.kind !== 'run') {
      url.searchParams.delete('panel');
      url.searchParams.delete('id');
      url.searchParams.delete('modes');
    }
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  function showRequest(r: Request) {
    if (r.kind === 'review') choose({ kind: 'review', id: r.subject_id });
    else if (r.kind === 'receipt') choose({ kind: 'receipt', id: r.subject_id });
    else if (r.kind === 'evidence') choose({ kind: 'evidence', id: r.subject_id });
    else if (r.kind === 'revision') {
      const workflowId = r.workflow_id;
      if (workflowId)
        void action.run(async () => {
          const w = await call('getWorkflow', { path: { workflow_id: workflowId } });
          if (w.latest_report_id) choose({ kind: 'report', id: w.latest_report_id });
          else choose({ kind: 'request', id: r.id });
        });
      else choose({ kind: 'request', id: r.id });
    } else if (r.kind === 'backup' || r.kind === 'deletion_warning')
      choose({ kind: 'backup', id: r.subject_id });
    else choose({ kind: 'request', id: r.id });
  }
  function openRequest(r: Request) {
    void action.run(async () => {
      const verified = await call('getRequest', { path: { request_id: r.id } });
      showRequest(verified);
    });
  }
  const openNotification = useEffectEvent((requestId: string) => {
    void call('getRequest', { path: { request_id: requestId } })
      .then(showRequest)
      .catch((error) => {
        void action.run(async () => {
          throw error;
        });
      });
  });
  // AT-21: remember how this page was entered before any effect rewrites the URL below.
  const initialGuideIntent = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    if (initialGuideIntent.current !== undefined) return;
    const params = new URLSearchParams(window.location.search);
    initialGuideIntent.current =
      params.get('guide') !== '1' &&
      !params.has('panel') &&
      !params.has('request_id') &&
      !params.has('view');
  }, []);
  // A notification link resolves only after SessionGate has authenticated this account.
  useEffect(() => {
    if (!user?.id) return;
    const requestId = new URLSearchParams(window.location.search).get('request_id');
    if (!requestId) return;
    window.history.replaceState(null, '', window.location.pathname);
    openNotification(requestId);
  }, [user?.id]);
  // AT-21: a first visit with no saved completed/skipped progress opens the tour once per load.
  const guideAutoOpened = useRef(false);
  useEffect(() => {
    if (
      initialGuideIntent.current !== true ||
      !user?.id ||
      !settings.data ||
      !dashboard.data ||
      view !== 'desk' ||
      guideAutoOpened.current
    )
      return;
    const progress = settings.data.guide_progress;
    guideAutoOpened.current = true;
    if (progress.completed || progress.skipped) return;
    setGuideStep(progress.step);
    setGuideActive(true);
  }, [user?.id, settings.data, dashboard.data, view]);
  useEffect(() => {
    if (!user?.id) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('guide') !== '1' || !settings.data) return;
    guideAutoOpened.current = true;
    const requestedStep = Number(url.searchParams.get('step'));
    setGuideStep(
      Number.isInteger(requestedStep) && requestedStep > 0 && requestedStep <= 5
        ? requestedStep
        : settings.data.guide_progress.step,
    );
    setGuideActive(true);
    url.searchParams.delete('guide');
    url.searchParams.delete('step');
    window.history.replaceState({}, '', url);
  }, [user?.id, settings.data]);
  useEffect(() => {
    function restorePanel() {
      setView(workdeskView());
      const params = new URLSearchParams(window.location.search);
      const kind = params.get('panel');
      const id = params.get('id');
      if (!id || !kind || kind === 'none') {
        setSelection({ kind: 'none' });
        if (!recordingRunId.current) setRetainedRun(null);
      } else if (
        ['run', 'report', 'review', 'receipt', 'evidence', 'backup', 'request'].includes(kind)
      ) {
        const restoredKind = kind as Exclude<Selection['kind'], 'none'>;
        const supportedModes: StartInput['input_modes'][number][] = [
          'recording',
          'automatic',
          'direct',
        ];
        const restoredModes = (params.get('modes') || '')
          .split(',')
          .filter((mode): mode is StartInput['input_modes'][number] =>
            supportedModes.includes(mode as StartInput['input_modes'][number]),
          );
        if (restoredKind === 'run') {
          const restoredRun = {
            kind: 'run' as const,
            id,
            modes: restoredModes.length
              ? restoredModes
              : dashboard.data?.defaults.input_modes || ['direct'],
          };
          setSelection(restoredRun);
          setRetainedRun((current) =>
            current && recordingRunId.current === current.id && current.id !== id
              ? current
              : restoredRun,
          );
        } else {
          setSelection({ kind: restoredKind, id });
          if (!recordingRunId.current) setRetainedRun(null);
        }
      }
    }
    restorePanel();
    window.addEventListener('popstate', restorePanel);
    return () => window.removeEventListener('popstate', restorePanel);
  }, [dashboard.data]);
  const close = () => {
    if (window.history.state?.workdeskPanel === true) {
      window.history.back();
      return;
    }
    setSelection({ kind: 'none' });
    if (!recordingRunId.current) setRetainedRun(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('panel');
    url.searchParams.delete('id');
    url.searchParams.delete('modes');
    window.history.replaceState({}, '', url);
  };
  const d = dashboard.data;
  const sources = useApi('listSources', { query: { limit: 100 } });
  const inputNames =
    sources.data?.items
      .filter(
        (source) => d?.defaults.input_source_ids.includes(source.id) && source.status === 'active',
      )
      .map((source) => (source.kind === 'drive' ? 'Google Drive' : 'PC 폴더')) || [];
  const modesLabel = d?.defaults.input_modes
    .map((mode) => ({ recording: '녹음', automatic: '자동 수집', direct: '직접 입력' })[mode])
    .join(' · ');
  const cardOrder = d?.review_pending.length
    ? (['reviews', ...deskLayout.order.filter((id) => id !== 'reviews')] as typeof deskLayout.order)
    : deskLayout.order;
  useEffect(() => {
    if (selection.kind !== 'none')
      document.getElementById('active-panel')?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [selection]);
  useEffect(() => {
    if (view === 'desk' && library) {
      document.getElementById('workdesk-library')?.scrollIntoView({ block: 'start' });
    }
  }, [library, view]);
  if (!view) return <main role="status">화면을 불러오는 중…</main>;

  const viewTitle = {
    desk: '업무 데스크',
    checklist: '내 체크리스트',
    history: '업무 이력',
    library: '받은 보고서·증빙',
    calendar: '내 일정 달력',
  }[view];
  const calendarWorkspace = view === 'calendar';
  const runSelectionIsRetained = selection.kind === 'run' && retainedRun?.id === selection.id;
  const runSelectedInDesk = selection.kind === 'run' && view === 'desk';
  const activeRunVisible = runSelectionIsRetained && view === 'desk';
  const showBackgroundView =
    selection.kind === 'none' || (selection.kind === 'run' && !runSelectedInDesk);
  const showDesk =
    view === 'desk' && !runSelectedInDesk && (selection.kind !== 'review' || guideActive);
  return (
    <main className="workspace workdesk">
      <NotificationCard onOpen={openRequest} showControls={false} showReviewNotices />
      <div
        className={calendarWorkspace ? 'calendar-status' : 'workspace-heading'}
        hidden={activeRunVisible}
      >
        {!calendarWorkspace && (
          <div>
            <h1>{viewTitle}</h1>
          </div>
        )}
        <div
          className={calendarWorkspace ? 'calendar-status' : 'workspace-heading-right'}
          data-testid="notification-runtime"
        >
          {!calendarWorkspace && (
            <button type="button" className="today" onClick={openCalendar} aria-label="달력 열기">
              {new Intl.DateTimeFormat('ko-KR', {
                month: 'long',
                day: 'numeric',
                weekday: 'long',
                year: 'numeric',
                timeZone: settings.data?.timezone || user?.timezone || 'Asia/Seoul',
              }).format(new Date())}
            </button>
          )}
          {view === 'desk' && (
            <button
              type="button"
              className="personalization-trigger"
              aria-pressed={editingLayout}
              aria-label={editingLayout ? '배치 편집 완료' : '배치 편집'}
              title={editingLayout ? '편집 완료' : '배치 편집'}
              onClick={() => {
                setEditingLayout((editing) => !editing);
                setCardDropTarget(null);
              }}
            >
              <span aria-hidden="true">{editingLayout ? '✓' : '✎'}</span>
            </button>
          )}
        </div>
      </div>
      <div data-testid="pc-agent-runtime" hidden={activeRunVisible}>
        <PcAgent />
      </div>
      <QueryState query={dashboard}>
        {d && (
          <>
            {view === 'checklist' && showBackgroundView && (
              <RequestList items={d.checklist} onOpen={openRequest} showAll />
            )}
            {view === 'calendar' && showBackgroundView && (
              <DeskCalendar
                userId={userId}
                timezone={settings.data?.timezone || user?.timezone || 'Asia/Seoul'}
                checklist={
                  <RequestList
                    items={d.checklist}
                    onOpen={openRequest}
                    showAll
                    title="내 체크리스트"
                  />
                }
              />
            )}
            {showDesk && (
              <>
                <div className="dashboard-grid">
                  {cardOrder
                    .filter(
                      (id) =>
                        !deskLayout.hidden.includes(id) ||
                        id === 'work' ||
                        (id === 'reviews' && d.review_pending.length > 0) ||
                        guideActive,
                    )
                    .map((id, index) => (
                      <section
                        className={`desk-card desk-card-${deskLayout.sizes[id]}${editingLayout ? ' is-editing' : ''}${cardDropTarget === id ? ' is-drop-target' : ''}${deskLayout.dimensions[id].width !== null ? ' desk-card-custom-width' : ''}${deskLayout.dimensions[id].height !== null ? ' desk-card-custom-height' : ''}${deskLayout.dimensions[id].anchor ? ` desk-card-custom-width-${deskLayout.dimensions[id].anchor}` : ''}`}
                        data-card={id}
                        aria-label={cardNames[id]}
                        key={id}
                        style={
                          {
                            '--desk-card-width': deskLayout.dimensions[id].width
                              ? `${deskLayout.dimensions[id].width}%`
                              : undefined,
                            '--desk-card-height': deskLayout.dimensions[id].height
                              ? `${deskLayout.dimensions[id].height}px`
                              : undefined,
                          } as CSSProperties
                        }
                      >
                        {id === 'work' && (
                          <NewWorkflow
                            dashboard={d}
                            onSchedule={() => setSchedule((value) => !value)}
                            onStart={(id, modes) => choose({ kind: 'run', id, modes })}
                            onRegisterStart={registerStartWorkflow}
                          />
                        )}
                        {id === 'checklist' && (
                          <RequestList items={d.checklist} onOpen={openRequest} />
                        )}
                        {id === 'reviews' && (
                          <section className="panel">
                            <div className="panel-head">
                              <h2>
                                검토 대기 업무 <small>{d.review_pending.length}건</small>
                              </h2>
                              <a className="text-button" href="/review">
                                검토함
                              </a>
                            </div>
                            {d.review_pending.map((r) => (
                              <div key={r.id} className="review-summary item">
                                <div>
                                  <strong>{r.title}</strong>
                                  <p className="muted">
                                    <Status value={r.editing ? 'editing' : r.status} />
                                  </p>
                                </div>
                                <button
                                  type="submit"
                                  className="outline-accent"
                                  onClick={() => choose({ kind: 'review', id: r.id })}
                                >
                                  검토하기 →
                                </button>
                              </div>
                            ))}
                            {!d.review_pending.length && (
                              <Empty text="배정된 검토 업무가 없습니다." />
                            )}
                          </section>
                        )}
                        {id === 'defaults' && (
                          <Panel
                            title="현재 기본값"
                            action={
                              <a className="text-button" href="/mypage">
                                설정 변경 →
                              </a>
                            }
                          >
                            <dl className="defaults-list">
                              <div>
                                <dt>기본 양식</dt>
                                <dd>
                                  {d.templates.find((t) => t.id === d.defaults.template_id)
                                    ?.title || '미지정'}
                                </dd>
                              </div>
                              <div>
                                <dt>자료 수집</dt>
                                <dd>{modesLabel || '미지정'}</dd>
                              </div>
                              <div>
                                <dt>자료 출처</dt>
                                <dd>
                                  {[...new Set(inputNames)].join(' · ') ||
                                    (d.defaults.input_source_ids.length
                                      ? `등록 위치 ${d.defaults.input_source_ids.length}개`
                                      : '미등록')}
                                </dd>
                              </div>
                              <div>
                                <dt>검토자</dt>
                                <dd>{d.defaults.reviewer_id ? '지정됨' : '미지정'}</dd>
                              </div>
                              <div>
                                <dt>수신자</dt>
                                <dd>{d.defaults.recipients.length}명</dd>
                              </div>
                              <div>
                                <dt>시간대</dt>
                                <dd>{settings.data?.timezone || user?.timezone || '미지정'}</dd>
                              </div>
                            </dl>
                          </Panel>
                        )}
                        {editingLayout && (
                          <>
                            <DeskCardMoveHandle
                              id={id}
                              label={cardNames[id]}
                              lockedCard={d.review_pending.length ? 'reviews' : null}
                              onTargetChange={setCardDropTarget}
                              onMove={deskLayout.moveCardTo}
                              onMoveByStep={deskLayout.moveCard}
                            />
                            <DeskCardResizeHandle
                              id={id}
                              label={cardNames[id]}
                              orderIndex={index}
                              dimensions={deskLayout.dimensions[id]}
                              onResize={deskLayout.setDimensions}
                              onReset={deskLayout.resetCardSize}
                            />
                          </>
                        )}
                      </section>
                    ))}
                </div>
                <WorkflowOverview
                  onStart={() => {
                    if (d.active_run)
                      choose({
                        kind: 'run',
                        id: d.active_run.id,
                        modes: d.defaults.input_modes,
                      });
                    else startWorkflow.current();
                  }}
                  onContinue={() => {
                    if (d.active_run)
                      choose({
                        kind: 'run',
                        id: d.active_run.id,
                        modes: d.defaults.input_modes,
                      });
                    else startWorkflow.current();
                  }}
                  onReview={() => {
                    window.location.href = '/review';
                  }}
                  onFollowUp={() => setLibrary(true)}
                />
                {schedule && (
                  <Schedules
                    defaults={d.defaults}
                    timezone={settings.data?.timezone || user?.timezone || 'Asia/Seoul'}
                  />
                )}
              </>
            )}
            {retainedRun && (
              <div
                id={activeRunVisible ? 'active-panel' : 'retained-run-panel'}
                data-testid="retained-run-panel"
                hidden={!activeRunVisible}
              >
                <RunPanel
                  key={retainedRun.id}
                  runId={retainedRun.id}
                  initialModes={retainedRun.modes}
                  onReport={(id) => choose({ kind: 'report', id })}
                  onClose={close}
                  onRecordingChange={(active) => handleRecordingChange(retainedRun.id, active)}
                />
              </div>
            )}
            {selection.kind !== 'none' && selection.kind !== 'run' && (
              <div id="active-panel">
                {selection.kind === 'report' && (
                  <ReportPanel
                    key={selection.id}
                    reportId={selection.id}
                    onClose={close}
                    extras={(r) => (
                      <>
                        <DeliveryHistory reportId={r.id} />
                        {r.latest_revision_id && <Backups revisionId={r.latest_revision_id} />}
                      </>
                    )}
                  />
                )}
                {selection.kind === 'review' && (
                  <ReviewDetail key={selection.id} id={selection.id} onDone={close} />
                )}
                {selection.kind === 'receipt' && (
                  <ReceivedReports key={selection.id} initialId={selection.id} />
                )}
                {selection.kind === 'evidence' && (
                  <EvidenceTasks key={selection.id} initialId={selection.id} />
                )}
                {selection.kind === 'backup' && (
                  <Panel title="백업 및 삭제 예정">
                    <Backups revisionId={selection.id} />
                    <button type="submit" className="secondary" onClick={close}>
                      닫기
                    </button>
                  </Panel>
                )}
                {selection.kind === 'request' && (
                  <Panel title="자료·연동 복구">
                    <p>활성 업무의 자료 및 실패 단계 상태를 확인하세요.</p>
                    {d.active_run && (
                      <button
                        type="submit"
                        onClick={() =>
                          choose({
                            kind: 'run',
                            id: d.active_run?.id || '',
                            modes: d.defaults.input_modes,
                          })
                        }
                      >
                        활성 업무 열기
                      </button>
                    )}
                    <a href="/mypage">연동 설정</a>
                  </Panel>
                )}
              </div>
            )}
            {selection.kind === 'run' && !runSelectionIsRetained && (
              <div id="active-panel" hidden={view !== 'desk'}>
                <RunPanel
                  key={selection.id}
                  runId={selection.id}
                  initialModes={selection.modes}
                  onReport={(id) => choose({ kind: 'report', id })}
                  onClose={close}
                  onRecordingChange={(active) => handleRecordingChange(selection.id, active)}
                />
              </div>
            )}
            {view === 'history' && showBackgroundView && (
              <div id="workdesk-history">
                <History
                  onRun={(id) => choose({ kind: 'run', id, modes: d.defaults.input_modes })}
                  onReport={(id) => choose({ kind: 'report', id })}
                />
              </div>
            )}
            {selection.kind !== 'review' &&
              (view === 'library' || (view === 'desk' && library)) && (
                <div className="grid library-grid" id="workdesk-library">
                  <ReceivedReports />
                  <EvidenceTasks />
                  <div className="full">
                    <Documents onReport={(id) => choose({ kind: 'report', id })} />
                  </div>
                </div>
              )}
          </>
        )}
      </QueryState>
      {guideActive && (
        <Guide mode="tour" initial={guideStep} onClose={() => setGuideActive(false)} />
      )}
      <Result error={action.error} notice={action.notice} />
    </main>
  );
}
export default function Page() {
  return (
    <SessionGate>
      <Main />
    </SessionGate>
  );
}
