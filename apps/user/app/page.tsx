'use client';
import { useQueryClient } from '@tanstack/react-query';
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { SessionGate, useSession } from '@/features/auth';
import { workspaceView } from '@/features/auth/workspace-navigation';
import { prefetchWorkspace } from '@/features/auth/workspace-prefetch';
import { DeliveryOverview, ReceivedReports } from '@/features/delivery';
import { PcAgent } from '@/features/document';
import { EvidenceTasks } from '@/features/evidence';
import { Backups } from '@/features/lifecycle';
import {
  DeskCalendar,
  type DeskCardId,
  DeskCardMoveHandle,
  DeskCardResizeHandle,
  Preferences,
  useDeskLayout,
} from '@/features/personalization';
import { NotificationCard, RequestList } from '@/features/reminder';
import { Checklist } from '@/features/reminder/Checklist';
import { ReportPanel, type ReportPanelStage } from '@/features/report';
import { ReviewDetail } from '@/features/review';
import { Absences, Confirmations, Guide } from '@/features/settings';
import { History, NewWorkflow, RecentWork, RunPanel, ScheduleDialog } from '@/features/workflow';
import { ActiveWork } from '@/features/workflow/ActiveWork';
import { call } from '@/shared/api/client';
import type { Request, StartInput } from '@/shared/api/generated/types';
import { useAction, useApi, useCompleteList } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result, Status } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';

import { EvidenceManagement, ReportInbox } from './ReportInbox';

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
      kind: 'report';
      id: string;
      modes?: StartInput['input_modes'];
    }
  | {
      kind: 'review' | 'receipt' | 'evidence' | 'backup' | 'request';
      id: string;
    };
type WorkdeskView =
  | 'active'
  | 'absences'
  | 'confirmations'
  | 'desk'
  | 'checklist'
  | 'history'
  | 'library'
  | 'evidence'
  | 'calendar';
type WorkflowStage = 'inputs' | ReportPanelStage;
type RunSelection = Extract<Selection, { kind: 'run' }>;

const workflowStageTitles: Record<WorkflowStage, string> = {
  inputs: '자료 준비',
  draft: '보고서 작성',
  'review-request': '검토자 지정',
  review: '독립 검토',
  delivery: '전달·확인',
};

const workflowStageDescriptions: Record<WorkflowStage, string> = {
  inputs: '선택한 입력의 수집과 생성 작업 상태를 확인합니다.',
  draft: '보고서 본문과 AI 검수 후보, 버전 이력을 함께 확인합니다.',
  'review-request': '검토자를 지정한 뒤 검토 요청을 보냅니다.',
  review: '승인과 반려는 작성자가 아닌 배정된 검토자가 진행합니다.',
  delivery: '발송 접수, 수신 확인, 외부 저장 결과를 확인합니다.',
};

function defaultWorkflowStage(kind: Exclude<Selection['kind'], 'none'>): WorkflowStage {
  if (kind === 'run' || kind === 'request') return 'inputs';
  if (kind === 'review') return 'review';
  if (kind === 'receipt' || kind === 'evidence' || kind === 'backup') return 'delivery';
  return 'draft';
}

function isWorkflowStage(value: string | null): value is WorkflowStage {
  return (
    value === 'inputs' ||
    value === 'draft' ||
    value === 'review-request' ||
    value === 'review' ||
    value === 'delivery'
  );
}

function workdeskView(): WorkdeskView {
  const view = workspaceView(new URLSearchParams(window.location.search), window.location.hash);
  return view === 'active' ||
    view === 'absences' ||
    view === 'confirmations' ||
    view === 'checklist' ||
    view === 'history' ||
    view === 'library' ||
    view === 'evidence' ||
    view === 'calendar'
    ? view
    : 'desk';
}

function parseInputModes(value: string | null): StartInput['input_modes'] {
  const supportedModes: StartInput['input_modes'][number][] = ['recording', 'automatic', 'direct'];
  return (value || '')
    .split(',')
    .filter((mode): mode is StartInput['input_modes'][number] =>
      supportedModes.includes(mode as StartInput['input_modes'][number]),
    );
}

const cardNames = {
  work: '새 업무',
  recent: '최근 업무',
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
  const [workflowStage, setWorkflowStage] = useState<WorkflowStage | null>(null);
  const [retainedRun, setRetainedRun] = useState<RunSelection | null>(null);
  const [retainedReportId, setRetainedReportId] = useState<string | null>(null);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const recordingRunId = useRef<string | null>(null);
  const inputModesByRun = useRef(new Map<string, StartInput['input_modes']>());
  const preferReportOnOpen = useRef(false);
  const [view, setView] = useState<WorkdeskView | null>(() =>
    typeof window === 'undefined' ? null : workdeskView(),
  );
  const client = useQueryClient();
  useLayoutEffect(() => {
    // Start the selected list before background effects compete for connections.
    if (user?.id && !new URLSearchParams(window.location.search).has('panel')) {
      const destination = workdeskView();
      // The dashboard must start before secondary source lookups on a fresh load.
      if (destination !== 'desk') prefetchWorkspace(client, destination);
    }
  }, [client, user?.id]);
  const [deliveryNav, setDeliveryNav] = useState<HTMLElement | null>(null);
  const [schedule, setSchedule] = useState<string | null>(null);
  const [scheduleSaved, setScheduleSaved] = useState(false);
  useEffect(() => {
    if (!scheduleSaved) return;
    const timer = setTimeout(() => setScheduleSaved(false), 3500);
    return () => clearTimeout(timer);
  }, [scheduleSaved]);
  const [openingRequestId, setOpeningRequestId] = useState<string | null>(null);
  const [guideActive, setGuideActive] = useState(false);
  const [guideStep, setGuideStep] = useState(1);
  const [editingLayout, setEditingLayout] = useState(false);
  const [cardDropTarget, setCardDropTarget] = useState<DeskCardId | null>(null);
  const openingRequestIdRef = useRef<string | null>(null);
  const userId = user?.id || '';
  const deskLayout = useDeskLayout(userId);
  const selectedRunId = selection.kind === 'run' ? selection.id : '';
  const selectedRun = useApi('getRun', { path: { run_id: selectedRunId } }, !!selectedRunId);
  const selectedRunWorkflow = useApi(
    'getWorkflow',
    { path: { workflow_id: selectedRun.data?.workflow_id || '' } },
    !!selectedRun.data?.workflow_id,
  );
  const selectedReportId = selection.kind === 'report' ? selection.id : '';
  const selectedReport = useApi(
    'getReport',
    { path: { report_id: selectedReportId } },
    !!selectedReportId,
  );
  const selectedReportWorkflow = useApi(
    'getWorkflow',
    { path: { workflow_id: selectedReport.data?.workflow_id || '' } },
    !!selectedReport.data?.workflow_id,
  );
  const selectedReportRunId =
    selection.kind === 'report' ? selectedReportWorkflow.data?.active_run_id || '' : '';
  const selectedReportRun = useApi(
    'getRun',
    { path: { run_id: selectedReportRunId } },
    !!selectedReportRunId,
  );
  function handleRecordingChange(runId: string, active: boolean) {
    if (active) recordingRunId.current = runId;
    else if (recordingRunId.current === runId) recordingRunId.current = null;
    setRecordingId(recordingRunId.current);
  }
  const rememberInputModes = useCallback((runId: string, modes: StartInput['input_modes']) => {
    inputModesByRun.current.set(runId, modes);
    setSelection((current) =>
      current.kind === 'run' && current.id === runId && current.modes.join(',') !== modes.join(',')
        ? { ...current, modes }
        : current,
    );
    setRetainedRun((current) =>
      current?.id === runId && current.modes.join(',') !== modes.join(',')
        ? { ...current, modes }
        : current,
    );
    const url = new URL(window.location.href);
    if (
      url.searchParams.get('panel') === 'run' &&
      url.searchParams.get('id') === runId &&
      url.searchParams.get('modes') !== modes.join(',')
    ) {
      url.searchParams.set('modes', modes.join(','));
      window.history.replaceState(window.history.state, '', url);
    }
  }, []);
  const replaceWorkflowRoute = useCallback(
    (next: RunSelection | Extract<Selection, { kind: 'report' }>, stage: WorkflowStage) => {
      const url = new URL(window.location.href);
      url.searchParams.set('panel', next.kind);
      url.searchParams.set('id', next.id);
      url.searchParams.set('stage', stage);
      url.searchParams.delete('view');
      if (next.kind === 'run') {
        url.searchParams.set('modes', next.modes.join(','));
        inputModesByRun.current.set(next.id, next.modes);
        setRetainedRun((current) =>
          current && recordingRunId.current === current.id && current.id !== next.id
            ? current
            : next,
        );
      } else {
        if (next.modes?.length) url.searchParams.set('modes', next.modes.join(','));
        else url.searchParams.delete('modes');
        if (!recordingRunId.current) setRetainedRun(null);
      }
      window.history.replaceState({ workdeskPanel: true, workdeskStage: true }, '', url);
      setView('desk');
      setSelection(next);
      setWorkflowStage(stage);
    },
    [],
  );
  function choose(next: Selection, runTarget: 'latest' | 'inputs' = 'latest') {
    if (next.kind === 'none') {
      setSelection(next);
      setWorkflowStage(null);
      setRetainedReportId(null);
      return;
    }
    setRetainedReportId(null);
    const stage = defaultWorkflowStage(next.kind);
    preferReportOnOpen.current = next.kind === 'run' && runTarget === 'latest';
    setSelection(next);
    setWorkflowStage(stage);
    if (next.kind === 'run') {
      inputModesByRun.current.set(next.id, next.modes);
      setRetainedRun((current) =>
        current && recordingRunId.current === current.id && current.id !== next.id ? current : next,
      );
    } else if (!recordingRunId.current) {
      setRetainedRun(null);
    }
    setView('desk');
    const url = new URL(window.location.href);
    url.searchParams.set('panel', next.kind);
    url.searchParams.set('id', next.id);
    url.searchParams.set('stage', stage);
    url.searchParams.delete('view');
    if (next.kind === 'run') {
      url.searchParams.set('modes', next.modes.join(','));
    } else if (next.kind === 'report' && next.modes?.length) {
      url.searchParams.set('modes', next.modes.join(','));
    } else url.searchParams.delete('modes');
    window.history.pushState({ workdeskPanel: true }, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  function openCalendar() {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'calendar');
    if (selection.kind !== 'run') {
      url.searchParams.delete('panel');
      url.searchParams.delete('id');
      url.searchParams.delete('modes');
      url.searchParams.delete('stage');
    }
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  const navigationVersion = useRef(0);
  function trackRequestNavigation() {
    const version = ++navigationVersion.current;
    const href = window.location.href;
    return () => navigationVersion.current === version && window.location.href === href;
  }
  async function showRequest(r: Request, isCurrent: () => boolean) {
    if (!isCurrent()) return;
    switch (r.kind) {
      case 'review':
        choose({ kind: 'review', id: r.subject_id });
        return;
      case 'receipt':
        choose({ kind: 'receipt', id: r.subject_id });
        return;
      case 'evidence':
        choose({ kind: 'evidence', id: r.subject_id });
        return;
      case 'input_recovery': {
        const run = await call('getRun', { path: { run_id: r.subject_id } });
        if (isCurrent()) choose({ kind: 'run', id: run.id, modes: run.input_modes }, 'inputs');
        return;
      }
      case 'revision': {
        if (!r.workflow_id) {
          choose({ kind: 'request', id: r.id });
          return;
        }
        const workflow = await call('getWorkflow', { path: { workflow_id: r.workflow_id } });
        if (!isCurrent()) return;
        if (workflow.latest_report_id) choose({ kind: 'report', id: workflow.latest_report_id });
        else choose({ kind: 'request', id: r.id });
        return;
      }
      case 'backup':
      case 'deletion_warning':
        choose({ kind: 'backup', id: r.subject_id });
        return;
    }
  }
  function openRequest(r: Request, openEvidence?: () => void) {
    if (openingRequestIdRef.current) return;
    const isCurrent = trackRequestNavigation();
    openingRequestIdRef.current = r.id;
    setOpeningRequestId(r.id);
    void action
      .run(
        async () => {
          const verified = await call('getRequest', { path: { request_id: r.id } });
          if (!isCurrent()) return;
          if (openEvidence) {
            if (
              verified.kind !== 'evidence' ||
              verified.id !== r.id ||
              verified.subject_id !== r.subject_id ||
              verified.status !== 'open'
            ) {
              throw new Error('증빙 요청이 변경되었습니다. 최신 상태를 확인합니다.');
            }
            openEvidence();
            return;
          }
          await showRequest(verified, isCurrent);
        },
        openEvidence ? '' : undefined,
      )
      .finally(() => {
        openingRequestIdRef.current = null;
        setOpeningRequestId(null);
      });
  }
  const openNotification = useEffectEvent((requestId: string) => {
    const isCurrent = trackRequestNavigation();
    void call('getRequest', { path: { request_id: requestId } })
      .then((request) => showRequest(request, isCurrent))
      .catch((error) => {
        if (!isCurrent()) return;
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
    if (
      progress.completed ||
      progress.skipped ||
      dashboard.data.active_run ||
      selection.kind !== 'none'
    )
      return;
    setGuideStep(progress.step);
    setGuideActive(true);
  }, [user?.id, settings.data, dashboard.data, view, selection.kind]);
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
        setWorkflowStage(null);
        setRetainedReportId(null);
        preferReportOnOpen.current = false;
        if (!recordingRunId.current) setRetainedRun(null);
      } else if (
        ['run', 'report', 'review', 'receipt', 'evidence', 'backup', 'request'].includes(kind)
      ) {
        const restoredKind = kind as Exclude<Selection['kind'], 'none'>;
        if (restoredKind !== 'run') setRetainedReportId(null);
        const stageFromUrl = params.get('stage');
        const requestedStage: WorkflowStage = isWorkflowStage(stageFromUrl)
          ? stageFromUrl
          : defaultWorkflowStage(restoredKind);
        let restoredStage = requestedStage;
        if (restoredKind === 'run' || restoredKind === 'request') restoredStage = 'inputs';
        else if (restoredKind === 'review') restoredStage = 'review';
        else if (
          (restoredKind === 'report' && restoredStage === 'review') ||
          restoredKind === 'receipt' ||
          restoredKind === 'evidence' ||
          restoredKind === 'backup'
        ) {
          restoredStage = 'delivery';
        } else if (restoredKind === 'report' && restoredStage === 'inputs') {
          restoredStage = 'draft';
        }
        const restoredModes = parseInputModes(params.get('modes'));
        if (restoredKind === 'run') {
          const restoredRun = {
            kind: 'run' as const,
            id,
            modes: restoredModes.length ? restoredModes : (inputModesByRun.current.get(id) ?? []),
          };
          inputModesByRun.current.set(id, restoredRun.modes);
          setSelection(restoredRun);
          setWorkflowStage(restoredStage);
          setRetainedRun((current) =>
            current && recordingRunId.current === current.id && current.id !== id
              ? current
              : restoredRun,
          );
        } else {
          setSelection(
            restoredKind === 'report' && restoredModes.length
              ? { kind: 'report', id, modes: restoredModes }
              : { kind: restoredKind, id },
          );
          setWorkflowStage(restoredStage);
          if (!recordingRunId.current) setRetainedRun(null);
        }
      }
    }
    restorePanel();
    window.addEventListener('popstate', restorePanel);
    return () => window.removeEventListener('popstate', restorePanel);
  }, []);
  useEffect(() => {
    if (!preferReportOnOpen.current || selection.kind !== 'run' || !selectedRunWorkflow.data) {
      return;
    }
    preferReportOnOpen.current = false;
    const reportId = selectedRunWorkflow.data.latest_report_id;
    if (reportId) {
      replaceWorkflowRoute({ kind: 'report', id: reportId, modes: selection.modes }, 'draft');
    }
  }, [selection, selectedRunWorkflow.data, replaceWorkflowRoute]);
  useEffect(() => {
    if (selection.kind !== 'report' || !selectedReportWorkflow.data?.active_run_id) return;
    const runId = selectedReportWorkflow.data.active_run_id;
    const routeModes = parseInputModes(new URLSearchParams(window.location.search).get('modes'));
    const modes =
      selectedReportRun.data?.id === runId
        ? selectedReportRun.data.input_modes
        : selection.modes?.length
          ? selection.modes
          : routeModes.length > 0
            ? routeModes
            : inputModesByRun.current.get(runId);
    if (!modes?.length) return;

    inputModesByRun.current.set(runId, modes);
    if (selection.modes?.join(',') !== modes.join(',')) {
      setSelection({ ...selection, modes });
    }
    const url = new URL(window.location.href);
    if (url.searchParams.get('modes') !== modes.join(',')) {
      url.searchParams.set('modes', modes.join(','));
      window.history.replaceState(window.history.state, '', url);
    }
  }, [selection, selectedReportWorkflow.data, selectedReportRun.data]);
  function moveWorkflowStage(stage: WorkflowStage) {
    if (selection.kind === 'run' && stage === 'draft') {
      const reportId = selectedRunWorkflow.data?.latest_report_id;
      if (reportId) {
        setRetainedReportId(null);
        replaceWorkflowRoute({ kind: 'report', id: reportId, modes: selection.modes }, stage);
      }
      return;
    }
    if (selection.kind === 'report' && stage === 'inputs') {
      const runId = selectedReportWorkflow.data?.active_run_id;
      if (runId) {
        const routeModes = parseInputModes(
          new URLSearchParams(window.location.search).get('modes'),
        );
        const modes =
          selectedReportRun.data?.id === runId
            ? selectedReportRun.data.input_modes
            : selection.modes?.length
              ? selection.modes
              : routeModes.length
                ? routeModes
                : inputModesByRun.current.get(runId);
        if (!modes?.length) return;
        setRetainedReportId(selection.id);
        replaceWorkflowRoute(
          {
            kind: 'run',
            id: runId,
            modes,
          },
          stage,
        );
      }
      return;
    }
    if (selection.kind === 'report' && stage !== 'inputs') {
      replaceWorkflowRoute(
        {
          kind: 'report',
          id: selection.id,
          ...(selection.modes ? { modes: selection.modes } : {}),
        },
        stage,
      );
    }
  }
  function returnToDesk() {
    const url = new URL(window.location.href);
    for (const key of ['view', 'panel', 'id', 'stage', 'modes']) url.searchParams.delete(key);
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  const close = () => {
    if (window.history.state?.workdeskPanel === true) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('panel');
    url.searchParams.delete('id');
    url.searchParams.delete('modes');
    url.searchParams.delete('stage');
    window.history.replaceState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  const d = dashboard.data;
  const sources = useCompleteList('listSources', { query: { limit: 100 } }, view === 'desk');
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
  const activeStageLocation =
    selection.kind === 'none' || !workflowStage
      ? null
      : `${selection.kind}:${selection.id}:${workflowStage}`;
  const reportPanelId = selection.kind === 'report' ? selection.id : retainedReportId;
  const reportPanelVisible = selection.kind === 'report';
  const reportPanelStage: ReportPanelStage =
    reportPanelVisible &&
    (workflowStage === 'review-request' ||
      workflowStage === 'review' ||
      workflowStage === 'delivery')
      ? workflowStage
      : 'draft';
  useEffect(() => {
    if (!activeStageLocation) return;
    const panel = document.getElementById('active-panel');
    panel?.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (selection.kind === 'receipt' || selection.kind === 'evidence')
      panel?.focus({ preventScroll: true });
  }, [activeStageLocation, selection.kind]);
  if (!view)
    return (
      <main>
        <LoadingSkeleton variant="page" label="화면을 불러오는 중…" />
      </main>
    );

  const viewTitle = {
    desk: '업무 데스크',
    active: '진행 중인 업무',
    absences: '휴가 관리',
    confirmations: '알림함',
    checklist: '내 체크리스트',
    history: '업무 이력',
    library: '보고서 보관함',
    evidence: '증빙 관리',
    calendar: '내 일정 달력',
  }[view];
  const calendarWorkspace = view === 'calendar';
  const privateReport =
    selectedReport.data?.current_revision?.completion_policy === 'private_finalize';
  const reportScope =
    selectedReport.data?.current_revision?.actor_scope ?? selectedReportWorkflow.data?.actor_scope;
  const reportOwner = reportScope?.owner;
  const reportReadOnly =
    reportOwner?.kind === 'company' &&
    (reportScope?.assignee_user_id !== userId ||
      !d?.company_contexts?.some(
        ({ company, membership }) =>
          company.id === reportOwner.company_id && company.status === 'active' && membership.active,
      ));
  const stageTitle = (stage: WorkflowStage) =>
    privateReport && stage !== 'inputs' && stage !== 'draft'
      ? '개인 보고서 완료'
      : workflowStageTitles[stage];
  const runSelectedInDesk = selection.kind === 'run' && view === 'desk';
  const showBackgroundView =
    selection.kind === 'none' || (selection.kind === 'run' && !runSelectedInDesk);
  const pageTitle = !showBackgroundView && workflowStage ? stageTitle(workflowStage) : viewTitle;
  const showWorkflowDescription =
    selection.kind !== 'none' && selection.kind !== 'run' && workflowStage !== null;
  const previousStages: Record<WorkflowStage, WorkflowStage | null> = {
    inputs: null,
    draft: 'inputs',
    'review-request': 'draft',
    review: 'review-request',
    delivery: 'review-request',
  };
  const nextStages: Record<WorkflowStage, WorkflowStage | null> = {
    inputs: 'draft',
    draft: 'review-request',
    'review-request': 'delivery',
    review: 'delivery',
    delivery: null,
  };
  const previousStage = workflowStage ? previousStages[workflowStage] : null;
  const nextStage =
    workflowStage && (!privateReport || workflowStage === 'inputs' || workflowStage === 'draft')
      ? nextStages[workflowStage]
      : null;
  const showWorkflowNavigation =
    (runSelectedInDesk && workflowStage === 'inputs') ||
    (selection.kind === 'report' && workflowStage !== null);
  const canMovePrevious =
    previousStage !== 'inputs' ||
    (selection.kind === 'report' &&
      !!selectedReportRunId &&
      Boolean(
        selection.modes?.length ||
          (selectedReportRun.data?.id === selectedReportRunId &&
            selectedReportRun.data.input_modes.length > 0),
      ));
  const canMoveNext =
    nextStage !== 'draft' ||
    (selection.kind === 'run' && !!selectedRunWorkflow.data?.latest_report_id);
  const runSelectionIsRetained = selection.kind === 'run' && retainedRun?.id === selection.id;
  const activeRunVisible = runSelectionIsRetained && view === 'desk';
  const showDesk = view === 'desk' && selection.kind === 'none';
  const showActivePanel =
    selection.kind !== 'none' && selection.kind !== 'run' && selection.kind !== 'report';
  return (
    <main className="workspace workdesk" data-view={view || 'desk'}>
      {recordingId && !activeRunVisible && (
        <div className="processing-banner row">
          <strong>녹음 또는 저장 진행 중</strong>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              choose(
                {
                  kind: 'run',
                  id: recordingId,
                  modes: inputModesByRun.current.get(recordingId) ?? ['recording'],
                },
                'inputs',
              )
            }
          >
            녹음 화면으로 돌아가기
          </button>
        </div>
      )}
      <NotificationCard onOpen={openRequest} showControls={false} showReviewNotices />
      <div
        className={calendarWorkspace ? 'calendar-status' : 'workspace-heading'}
        hidden={activeRunVisible}
      >
        {!calendarWorkspace && (
          <div>
            <h1>{pageTitle}</h1>
            {showWorkflowDescription && workflowStage && (
              <p className="workflow-stage-description">
                {privateReport && workflowStage !== 'draft' && workflowStage !== 'inputs'
                  ? '정식 버전을 확인하고 개인 보고서를 완료합니다. PDF는 필요할 때 만들 수 있습니다.'
                  : workflowStageDescriptions[workflowStage]}
              </p>
            )}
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
            <Preferences
              userId={userId}
              layout={deskLayout}
              editing={editingLayout}
              pendingReviews={d?.review_pending.length ?? 0}
              onEdit={(editing) => {
                setEditingLayout(editing);
                setCardDropTarget(null);
              }}
            />
          )}
        </div>
      </div>
      <div data-testid="pc-agent-runtime" hidden={activeRunVisible || view === 'confirmations'}>
        <PcAgent />
      </div>
      <QueryState query={dashboard}>
        {d && (
          <>
            {view === 'checklist' && showBackgroundView && (
              <Checklist
                items={d.checklist}
                onOpen={openRequest}
                openingRequestId={openingRequestId}
                reviews={d.review_pending}
              />
            )}
            {view === 'calendar' && showBackgroundView && (
              <DeskCalendar
                userId={userId}
                timezone={settings.data?.timezone || user?.timezone || 'Asia/Seoul'}
                checklist={
                  <RequestList
                    items={d.checklist}
                    onOpen={openRequest}
                    openingRequestId={openingRequestId}
                  />
                }
              />
            )}
            {showDesk && (
              <>
                <div className={`dashboard-grid${editingLayout ? ' is-layout-editing' : ''}`}>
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
                        className={`desk-card desk-card-${deskLayout.sizes[id]}${editingLayout ? ' is-editing' : ''}${cardDropTarget === id ? ' is-drop-target' : ''}${deskLayout.dimensions[id].width !== null ? ' desk-card-custom-width' : ''}${deskLayout.dimensions[id].width !== null && deskLayout.dimensions[id].width < 50 ? ' desk-card-custom-width-narrow' : ''}${deskLayout.dimensions[id].width !== null && deskLayout.dimensions[id].width > 50 ? ' desk-card-custom-width-wide' : ''}${deskLayout.dimensions[id].height !== null ? ' desk-card-custom-height' : ''}${deskLayout.dimensions[id].anchor ? ` desk-card-custom-width-${deskLayout.dimensions[id].anchor}` : ''}`}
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
                            onSchedule={(id) => setSchedule(id ?? '')}
                            onStart={(id, modes) => choose({ kind: 'run', id, modes })}
                          />
                        )}
                        {id === 'recent' && (
                          <RecentWork
                            onOpen={(id) => choose({ kind: 'run', id, modes: [] }, 'inputs')}
                          />
                        )}
                        {id === 'checklist' && (
                          <RequestList
                            items={d.checklist}
                            onOpen={openRequest}
                            openingRequestId={openingRequestId}
                          />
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
                                설정 변경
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
                {scheduleSaved && (
                  <div className="toast selection-toast" role="status">
                    정기 보고 일정을 등록했습니다.
                  </div>
                )}
                {schedule !== null && (
                  <ScheduleDialog
                    onClose={(saved) => {
                      setSchedule(null);
                      setScheduleSaved(saved);
                    }}
                    defaults={schedule ? { ...d.defaults, template_id: schedule } : d.defaults}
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
                  hasDraftNavigation={
                    showWorkflowNavigation &&
                    nextStage === 'draft' &&
                    canMoveNext &&
                    !reportReadOnly
                  }
                  onInputModesChange={rememberInputModes}
                  onReport={(id, modes) => choose({ kind: 'report', id, modes })}
                  onClose={returnToDesk}
                  onRecordingChange={(active) => handleRecordingChange(retainedRun.id, active)}
                />
              </div>
            )}
            {reportPanelId && (
              <div
                id={reportPanelVisible ? 'active-panel' : 'retained-report-panel'}
                hidden={!reportPanelVisible}
              >
                <ReportPanel
                  key={reportPanelId}
                  reportId={reportPanelId}
                  readOnly={reportReadOnly}
                  stage={reportPanelStage}
                  onStageChange={moveWorkflowStage}
                  onClose={close}
                  extras={(r) => (
                    <>
                      <DeliveryOverview report={r} key={r.latest_revision_id} />
                      {r.latest_revision_id && (
                        <Backups
                          key={r.latest_revision_id}
                          revisionId={r.latest_revision_id}
                          inDialog
                          navigation={deliveryNav}
                        />
                      )}
                    </>
                  )}
                />
              </div>
            )}
            {showActivePanel && (
              <div
                id="active-panel"
                tabIndex={
                  selection.kind === 'receipt' || selection.kind === 'evidence' ? -1 : undefined
                }
              >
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
                    <p>활성 업무의 자료 및 실패 단계 상태를 확인합니다.</p>
                    {d.active_run && (
                      <button
                        type="submit"
                        onClick={() =>
                          choose({
                            kind: 'run',
                            id: d.active_run?.id || '',
                            modes: d.active_run?.input_modes ?? [],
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
                  otherRecording={!!recordingId && recordingId !== selection.id}
                  hasDraftNavigation={
                    showWorkflowNavigation &&
                    nextStage === 'draft' &&
                    canMoveNext &&
                    !reportReadOnly
                  }
                  onInputModesChange={rememberInputModes}
                  onReport={(id, modes) => choose({ kind: 'report', id, modes })}
                  onClose={returnToDesk}
                  onRecordingChange={(active) => handleRecordingChange(selection.id, active)}
                />
              </div>
            )}
            {showWorkflowNavigation && workflowStage && !reportReadOnly && (
              <nav
                ref={workflowStage === 'delivery' ? setDeliveryNav : undefined}
                className="workflow-stage-navigation"
                aria-label="업무 단계 이동"
              >
                {previousStage ? (
                  <button
                    type="button"
                    className="secondary"
                    disabled={!canMovePrevious}
                    onClick={() => moveWorkflowStage(previousStage)}
                  >
                    ← 이전: {stageTitle(previousStage)}
                  </button>
                ) : (
                  <span aria-hidden="true" />
                )}
                {nextStage &&
                  (workflowStage !== 'review-request' ||
                    selectedReportRun.data?.status !== 'editing' ||
                    !!selectedReport.data?.reviewer_assignment?.pending_review_id) && (
                    <button
                      type="button"
                      id={nextStage === 'review-request' ? 'flow-practice-next-stage' : undefined}
                      data-open-draft={nextStage === 'draft' || undefined}
                      disabled={!canMoveNext}
                      onClick={() => moveWorkflowStage(nextStage)}
                    >
                      다음: {stageTitle(nextStage)} →
                    </button>
                  )}
              </nav>
            )}
            {view === 'confirmations' && (
              <Confirmations
                reviews={d.review_pending}
                timezone={settings.data?.timezone || user?.timezone}
                onOpen={openRequest}
                openingRequestId={openingRequestId}
              />
            )}
            {view === 'absences' && <Absences />}
            {view === 'active' && (
              <ActiveWork onOpen={(id) => choose({ kind: 'run', id, modes: [] }, 'inputs')} />
            )}
            {view === 'history' && showBackgroundView && (
              <div id="workdesk-history">
                <History onReport={(id) => choose({ kind: 'report', id })} />
              </div>
            )}
            {selection.kind !== 'review' && view === 'library' && <ReportInbox />}
            {selection.kind !== 'review' && view === 'evidence' && <EvidenceManagement />}
          </>
        )}
      </QueryState>
      {guideActive && (
        <Guide mode="tour" initial={guideStep} onClose={() => setGuideActive(false)} />
      )}
      <Result error={action.error || selectedReportRun.error} notice={action.notice} />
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
