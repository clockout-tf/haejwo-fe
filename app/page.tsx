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
  DeskCardResizeHandle,
  deskMascots,
  Preferences,
  useDeskLayout,
  usePersonalizationPreferences,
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
  const [history, setHistory] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [library, setLibrary] = useState(false);
  const [focusCard, setFocusCard] = useState('');
  const [guideActive, setGuideActive] = useState(false);
  const [guideStep, setGuideStep] = useState(1);
  const userId = user?.id || '';
  const deskLayout = useDeskLayout(userId);
  const { preferences } = usePersonalizationPreferences(userId);
  const startWorkflow = useRef<() => void>(() => {});
  const registerStartWorkflow = useCallback((open: () => void) => {
    startWorkflow.current = open;
  }, []);
  function choose(next: Selection) {
    setSelection(next);
    if (next.kind === 'none') return;
    const url = new URL(window.location.href);
    url.searchParams.set('panel', next.kind);
    url.searchParams.set('id', next.id);
    if (next.kind === 'run') url.searchParams.set('modes', next.modes.join(','));
    else url.searchParams.delete('modes');
    window.history.pushState({ workdeskPanel: true }, '', url);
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
  // A notification link resolves only after SessionGate has authenticated this account.
  useEffect(() => {
    if (!user?.id) return;
    const requestId = new URLSearchParams(window.location.search).get('request_id');
    if (!requestId) return;
    window.history.replaceState(null, '', window.location.pathname);
    openNotification(requestId);
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    const url = new URL(window.location.href);
    const view = url.searchParams.get('view');
    if (view === 'history') setHistory(true);
    if (view === 'library') setLibrary(true);
    if (view === 'checklist') setFocusCard('checklist');
    if (url.searchParams.get('guide') !== '1' || !settings.data) return;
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
      const params = new URLSearchParams(window.location.search);
      const kind = params.get('panel');
      const id = params.get('id');
      if (!id || !kind || kind === 'none') {
        setSelection({ kind: 'none' });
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
        setSelection(
          restoredKind === 'run'
            ? {
                kind: 'run',
                id,
                modes: restoredModes.length
                  ? restoredModes
                  : dashboard.data?.defaults.input_modes || ['direct'],
              }
            : { kind: restoredKind, id },
        );
      }
    }
    window.addEventListener('popstate', restorePanel);
    return () => window.removeEventListener('popstate', restorePanel);
  }, [dashboard.data]);
  const close = () => {
    if (window.history.state?.workdeskPanel === true) {
      window.history.back();
      return;
    }
    setSelection({ kind: 'none' });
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
    const targetId =
      focusCard || (history ? 'workdesk-history' : library ? 'workdesk-library' : '');
    if (targetId) document.getElementById(targetId)?.scrollIntoView({ block: 'start' });
  }, [focusCard, history, library]);
  return (
    <main className="workspace workdesk">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">나의 작업 공간</p>
          <h1>내 업무</h1>
          <p className="muted">오늘의 보고와 확인할 업무를 한곳에서.</p>
        </div>
        <div className="workspace-heading-right">
          <span className="today">
            {new Intl.DateTimeFormat('ko-KR', {
              month: 'long',
              day: 'numeric',
              weekday: 'long',
              timeZone: settings.data?.timezone || user?.timezone || 'Asia/Seoul',
            }).format(new Date())}
          </span>
          <NotificationCard onOpen={openRequest} />
        </div>
      </div>
      <section className="workdesk-hero" aria-labelledby="workdesk-hero-title">
        <div className="workdesk-hero-copy">
          <p className="eyebrow">오늘 업무 공간</p>
          <h2 id="workdesk-hero-title">
            보고서 준비부터
            <br />
            확인까지 이어가세요
          </h2>
          <p>
            실제 업무와 검토 상태를 한곳에서 확인하고, 필요한 다음 단계로 바로 이동할 수 있습니다.
          </p>
          <div className="workdesk-hero-actions">
            <button
              type="button"
              className="primary-wide"
              disabled={!dashboard.data}
              onClick={() => {
                if (dashboard.data?.active_run) {
                  choose({
                    kind: 'run',
                    id: dashboard.data.active_run.id,
                    modes: dashboard.data.defaults.input_modes,
                  });
                } else {
                  startWorkflow.current();
                }
              }}
            >
              {dashboard.data?.active_run ? '진행 중인 업무 이어하기' : '새 업무 시작'}
              <span aria-hidden="true">→</span>
            </button>
            <button type="button" className="secondary" onClick={() => setHistory(true)}>
              업무 이력 보기
            </button>
          </div>
          <span className="workdesk-hero-status">
            {dashboard.data?.active_run
              ? '진행 중인 업무가 있습니다.'
              : '양식과 자료를 선택해 실제 업무를 시작할 수 있습니다.'}
          </span>
        </div>
        <img
          className="workdesk-hero-mascot"
          src={`/desk-assets/mascots/${deskMascots.find(({ id }) => id === preferences.mascot)?.image || 'coffee.webp'}`}
          alt=""
          width="150"
          height="150"
        />
      </section>
      <fieldset className="workdesk-appearance">
        <legend className="visually-hidden">작업 공간 꾸미기</legend>
        <DeskCalendar
          userId={userId}
          timezone={settings.data?.timezone || user?.timezone || 'Asia/Seoul'}
        />
        <Preferences userId={userId} />
      </fieldset>
      <PcAgent />
      <QueryState query={dashboard}>
        {d && (
          <>
            {(selection.kind !== 'review' || guideActive) && (
              <>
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
                <div className="dashboard-grid">
                  {cardOrder
                    .filter(
                      (id) =>
                        !deskLayout.hidden.includes(id) ||
                        id === 'work' ||
                        (id === 'reviews' && d.review_pending.length > 0) ||
                        guideActive ||
                        id === focusCard,
                    )
                    .map((id) => (
                      <section
                        className={`desk-card desk-card-${deskLayout.sizes[id]}${deskLayout.dimensions[id].width !== null ? ' desk-card-custom-width' : ''}${deskLayout.dimensions[id].height !== null ? ' desk-card-custom-height' : ''}${deskLayout.dimensions[id].anchor ? ` desk-card-custom-width-${deskLayout.dimensions[id].anchor}` : ''}`}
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
                          <Panel title="검토 대기 업무" sub={`${d.review_pending.length}건`}>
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
                            <p className="muted">본인에게 배정된 검토 요청만 표시합니다.</p>
                            <button
                              type="submit"
                              className="text-button"
                              onClick={() => setHistory((value) => !value)}
                            >
                              전체 이력 <span aria-hidden="true">→</span>
                            </button>
                          </Panel>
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
                        <DeskCardResizeHandle
                          id={id}
                          label={cardNames[id]}
                          dimensions={deskLayout.dimensions[id]}
                          onResize={deskLayout.setDimensions}
                          onReset={deskLayout.resetCardSize}
                        />
                      </section>
                    ))}
                </div>
                <div className="workspace-tools">
                  <button
                    type="submit"
                    className="secondary"
                    onClick={() => setLibrary((v) => !v)}
                    aria-expanded={library}
                  >
                    수신 보고서·증빙·원본 {library ? '접기' : '보기'}
                  </button>
                </div>
                {schedule && (
                  <Schedules
                    defaults={d.defaults}
                    timezone={settings.data?.timezone || user?.timezone || 'Asia/Seoul'}
                  />
                )}
              </>
            )}
            {selection.kind !== 'none' && (
              <div id="active-panel">
                {selection.kind === 'run' && (
                  <RunPanel
                    key={selection.id}
                    runId={selection.id}
                    initialModes={selection.modes}
                    onReport={(id) => choose({ kind: 'report', id })}
                    onClose={close}
                  />
                )}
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
            {selection.kind !== 'review' && history && (
              <div id="workdesk-history">
                <History
                  onRun={(id) => choose({ kind: 'run', id, modes: d.defaults.input_modes })}
                  onReport={(id) => choose({ kind: 'report', id })}
                />
              </div>
            )}
            {selection.kind !== 'review' && library && (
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
      <footer className="workspace-footer">
        <a href="/privacy">개인정보처리방침</a>
        <a href="/terms">서비스 이용약관</a>
        <a href="/support">고객 문의</a>
        <span>해줘 · 업무 보고 자동화</span>
      </footer>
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
