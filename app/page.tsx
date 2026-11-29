'use client';
import { useEffect, useEffectEvent, useState } from 'react';
import { SessionGate, useSession } from '@/features/auth';
import { DeliveryHistory, ReceivedReports } from '@/features/delivery';
import { Documents, PcAgent } from '@/features/document';
import { EvidenceTasks } from '@/features/evidence';
import { Backups } from '@/features/lifecycle';
import { NotificationCard, RequestList } from '@/features/reminder';
import { ReportPanel } from '@/features/report';
import { ReviewDetail } from '@/features/review';
import { Guide } from '@/features/settings';
import { History, NewWorkflow, RunPanel, Schedules } from '@/features/workflow';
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
function Main() {
  const user = useSession();
  const dashboard = useApi('getDashboard');
  const settings = useApi('getSettings');
  const action = useAction();
  const [selection, choose] = useState<Selection>({ kind: 'none' });
  const [history, setHistory] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [library, setLibrary] = useState(false);
  const [guide, setGuide] = useState(false);
  const [guideShown, setGuideShown] = useState(false);
  useEffect(() => {
    if (
      settings.data &&
      !guideShown &&
      !settings.data.guide_progress.completed &&
      !settings.data.guide_progress.skipped
    ) {
      setGuide(true);
      setGuideShown(true);
    }
  }, [settings.data, guideShown]);
  function showRequest(r: Request) {
    if (r.kind === 'review') choose({ kind: 'review', id: r.subject_id });
    else if (r.kind === 'receipt') choose({ kind: 'receipt', id: r.subject_id });
    else if (r.kind === 'evidence') choose({ kind: 'evidence', id: r.subject_id });
    else if (r.kind === 'revision') {
      if (r.workflow_id)
        void action.run(async () => {
          const w = await call('getWorkflow', { path: { workflow_id: r.workflow_id! } });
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
  const close = () => choose({ kind: 'none' });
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
  useEffect(() => {
    if (selection.kind !== 'none')
      document.getElementById('active-panel')?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [selection]);
  return (
    <main className="workspace">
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
      <PcAgent />
      {guide && (
        <div className="guide-container">
          <Guide initial={settings.data?.guide_progress.step} onClose={() => setGuide(false)} />
        </div>
      )}
      <QueryState query={dashboard}>
        {d && (
          <>
            {selection.kind !== 'review' && (
              <>
                <div className="dashboard-grid">
                  <NewWorkflow
                    dashboard={d}
                    onSchedule={() => {
                      setSchedule((v) => !v);
                    }}
                    onStart={(id, modes) => choose({ kind: 'run', id, modes })}
                  />
                  <RequestList items={d.checklist} onOpen={openRequest} />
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
                    {!d.review_pending.length && <Empty text="배정된 검토 업무가 없습니다." />}
                    <p className="muted">본인에게 배정된 검토 요청만 표시합니다.</p>
                    <button
                      type="submit"
                      className="text-button"
                      onClick={() => setHistory((v) => !v)}
                    >
                      전체 이력 <span aria-hidden="true">→</span>
                    </button>
                  </Panel>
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
                          {d.templates.find((t) => t.id === d.defaults.template_id)?.title ||
                            '미지정'}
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
                  <button type="submit" className="quiet" onClick={() => setGuide(true)}>
                    사용 가이드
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
              <History
                onRun={(id) => choose({ kind: 'run', id, modes: d.defaults.input_modes })}
                onReport={(id) => choose({ kind: 'report', id })}
              />
            )}
            {selection.kind !== 'review' && library && (
              <div className="grid library-grid">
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
      <Result error={action.error} notice={action.notice} />
      <footer className="workspace-footer">
        <a href="/privacy">개인정보처리방침</a>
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
