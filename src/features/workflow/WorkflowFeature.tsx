'use client';
import { useEffect, useRef, useState } from 'react';
import { DirectUpload, InputList } from '@/features/document';
import { RecordingPanel } from '@/features/recording';
import { call } from '@/shared/api/client';
import type {
  Dashboard,
  ReportDefaults,
  Run,
  Schedule,
  StartInput,
  Workflow,
} from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { scheduleTemplateChange } from './scheduleTemplate';

const modes: { id: StartInput['input_modes'][number]; label: string; hint: string }[] = [
  { id: 'recording', label: '녹음', hint: '개인·회의 음성' },
  { id: 'automatic', label: '자동 수집', hint: '등록 Drive·PC 폴더' },
  { id: 'direct', label: '직접 파일 입력', hint: 'PDF·DOCX·TXT' },
];
export function NewWorkflow({
  dashboard,
  onStart,
  onSchedule,
  onRegisterStart,
}: {
  dashboard: Dashboard;
  onStart: (id: string, modes: StartInput['input_modes']) => void;
  onSchedule: () => void;
  onRegisterStart?: (open: () => void) => void;
}) {
  const action = useAction();
  const sources = useApi('listSources', { query: { limit: 100 } });
  const [template, setTemplate] = useState(
    dashboard.defaults.template_id || dashboard.templates[0]?.id || '',
  );
  const [chosen, setChosen] = useState<StartInput['input_modes']>(
    dashboard.defaults.input_modes.length ? dashboard.defaults.input_modes : ['direct'],
  );
  const [ids, setIds] = useState(dashboard.defaults.input_source_ids);
  const [titleQuery, setTitleQuery] = useState(dashboard.defaults.title_query || '');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [deadline, setDeadline] = useState('');
  const [selecting, setSelecting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const launchButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    onRegisterStart?.(() => setSelecting(true));
  }, [onRegisterStart]);
  const automatic = chosen.includes('automatic');
  const active = dashboard.active_run;
  const templates = dashboard.templates;
  const selected = templates.find((t) => t.id === template);
  const available =
    sources.data?.items.filter((s) => s.purpose === 'input' && s.status === 'active') || [];
  const sourceIds = ids.filter((id) => available.some((s) => s.id === id));
  useEffect(() => {
    if (selecting && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selecting]);
  function cancelSelection() {
    if (action.busy) return;
    dialog.current?.close();
    setSelecting(false);
    launchButton.current?.focus();
  }
  function openInputSelection(mode: 'recording' | 'materials', button: HTMLButtonElement) {
    launchButton.current = button;
    setChosen((current) => {
      if (mode === 'recording') return ['recording'];
      const materials = current.filter((item) => item !== 'recording');
      return materials.length ? materials : ['direct'];
    });
    setSelecting(true);
  }
  async function startWorkflow() {
    if (!selected) return;
    const result = await call('startWorkflow', {
      body: {
        template_id: selected.id,
        input_modes: chosen,
        source_ids: automatic ? sourceIds : [],
        ...(automatic ? { title_query: titleQuery } : {}),
        ...(start ? { period_start: new Date(start).toISOString() } : {}),
        ...(end ? { period_end: new Date(end).toISOString() } : {}),
        ...(deadline ? { deadline_at: new Date(deadline).toISOString() } : {}),
      },
    });
    setSelecting(false);
    onStart(result.run.id, chosen);
  }
  const invalidPeriod = !!start !== !!end || (!!start && !!end && start >= end);
  return (
    <Panel
      title="새 업무"
      action={
        <img
          className="desk-work-mascot"
          src="/desk-assets/mascots/kickoff.webp"
          alt=""
          width="74"
          height="74"
        />
      }
    >
      {active ? (
        <div className="active-work">
          <div className="row">
            <Status value={active.status} />
            <small>승인 전 활성 업무 1/1</small>
          </div>
          <h3>진행 중인 업무가 있어요.</h3>
          <p className="muted">
            기존 업무를 계속 작성하거나 종료한 뒤 새 업무를 시작할 수 있습니다.
          </p>
          <button
            type="submit"
            className="primary-wide"
            onClick={() => onStart(active.id, dashboard.defaults.input_modes)}
          >
            진행 중인 업무 열기 →
          </button>
        </div>
      ) : (
        <>
          <label className="desk-template-select">
            <span>보고 양식</span>
            <select
              name="report-template"
              value={template}
              disabled={!templates.length}
              onChange={(event) => setTemplate(event.target.value)}
            >
              {!templates.length && <option value="">사용 가능한 양식 없음</option>}
              {templates.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.title} · v{item.version}
                </option>
              ))}
            </select>
          </label>
          <div className="desk-start-actions">
            <button
              type="button"
              className="secondary"
              disabled={!selected}
              onClick={(event) => openInputSelection('recording', event.currentTarget)}
            >
              녹음으로 시작
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!selected}
              onClick={(event) => openInputSelection('materials', event.currentTarget)}
            >
              자료로 시작
            </button>
          </div>
          <div className="desk-start-links">
            <a href="/mypage?section=report&focus=templates">양식 둘러보기</a>
            <button type="button" className="text-button" onClick={onSchedule}>
              정기 보고 설정
            </button>
          </div>
          <p className="muted slot-caption">
            승인 전 활성 업무 0/1 · 다음 단계에서 입력 방식을 선택합니다.
          </p>
        </>
      )}
      {selecting && (
        <dialog
          className="flow-dialog"
          ref={dialog}
          aria-labelledby="input-step-title"
          onCancel={(e) => {
            e.preventDefault();
            cancelSelection();
          }}
        >
          <div className="dialog-heading">
            <div>
              <p className="eyebrow">새 업무 · 2/2</p>
              <h2 id="input-step-title">입력 방식 선택</h2>
              <p className="muted">{selected?.title} · 녹음과 자료를 함께 사용할 수 있어요.</p>
            </div>
            <button
              type="submit"
              className="quiet"
              aria-label="닫기"
              disabled={action.busy}
              onClick={cancelSelection}
            >
              ×
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(startWorkflow);
            }}
          >
            <fieldset className="mode-fieldset">
              <legend>녹음</legend>
              <label className="mode-option">
                <input
                  type="checkbox"
                  checked={chosen.includes('recording')}
                  onChange={(e) =>
                    setChosen((old) =>
                      e.target.checked
                        ? [...old, 'recording']
                        : old.filter((v) => v !== 'recording'),
                    )
                  }
                />
                <span>
                  <strong>녹음</strong>
                  <small>개인·회의 음성으로 보고서 만들기</small>
                </span>
              </label>
            </fieldset>
            <fieldset className="mode-fieldset">
              <legend>자료 입력</legend>
              <div className="mode-grid">
                {modes
                  .filter((m) => m.id !== 'recording')
                  .map((m) => (
                    <label className="mode-option" key={m.id}>
                      <input
                        type="checkbox"
                        checked={chosen.includes(m.id)}
                        onChange={(e) =>
                          setChosen((old) =>
                            e.target.checked ? [...old, m.id] : old.filter((v) => v !== m.id),
                          )
                        }
                      />
                      <span>
                        <strong>{m.label}</strong>
                        <small>{m.hint}</small>
                      </span>
                    </label>
                  ))}
              </div>
            </fieldset>
            {automatic && (
              <QueryState query={sources}>
                <div className="subtle">
                  <h3>자동 수집 폴더</h3>
                  <label>
                    제목 검색 조건
                    <input
                      maxLength={200}
                      value={titleQuery}
                      onChange={(e) => setTitleQuery(e.target.value)}
                      placeholder="전체 제목"
                    />
                  </label>
                  <p className="muted">선택한 폴더와 제목·기간 조건으로 자료를 수집합니다.</p>
                  {available.map((s) => (
                    <label key={s.id}>
                      <input
                        type="checkbox"
                        checked={ids.includes(s.id)}
                        onChange={(e) =>
                          setIds((old) =>
                            e.target.checked ? [...old, s.id] : old.filter((x) => x !== s.id),
                          )
                        }
                      />
                      {s.kind === 'drive' ? 'Google Drive' : 'PC 폴더'} ·{' '}
                      {s.kind === 'drive' ? s.locator : '등록된 폴더'}
                    </label>
                  ))}
                  {!available.length && <Empty text="연결된 입력 폴더가 없습니다." />}
                  <a href="/mypage?section=sources">폴더 등록 및 권한 확인 →</a>
                </div>
              </QueryState>
            )}
            <details className="subtle">
              <summary>보고 기간 및 마감 설정</summary>
              <div className="field-row">
                <label>
                  보고 시작
                  <input
                    type="datetime-local"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                <label>
                  보고 종료
                  <input
                    type="datetime-local"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
              </div>
              <label>
                업무 마감
                <input
                  type="datetime-local"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </label>
              <small>브라우저 현지 시간 기준으로 입력합니다.</small>
              {invalidPeriod && <p className="error">보고 시작과 종료 시각을 확인하세요.</p>}
            </details>
            <Result error={action.error} notice={action.notice} />
            <div className="dialog-actions">
              <button
                className="secondary"
                type="button"
                disabled={action.busy}
                onClick={cancelSelection}
              >
                취소
              </button>
              <button
                type="submit"
                disabled={
                  !selected ||
                  !chosen.length ||
                  action.busy ||
                  (automatic && (!sourceIds.length || sources.isPending || !!sources.error)) ||
                  invalidPeriod
                }
              >
                {action.busy ? '업무 준비 중…' : '선택한 업무 시작'}
              </button>
            </div>
          </form>
        </dialog>
      )}
      {!selecting && <Result error={action.error} notice={action.notice} />}
    </Panel>
  );
}
export function WorkflowOverview({
  onStart,
  onContinue,
  onReview,
  onFollowUp,
}: {
  onStart: () => void;
  onContinue: () => void;
  onReview: () => void;
  onFollowUp: () => void;
}) {
  const stages = [
    { title: '자료 준비', detail: '녹음·Drive·PC 폴더·직접 파일', action: onStart },
    { title: '초안 작성', detail: '자료를 모아 보고서를 작성', action: onContinue },
    { title: '독립 검토', detail: '검토자가 버전과 공개 범위를 확인', action: onReview },
    { title: '전달·확인', detail: '전달 기록과 후속 증빙을 관리', action: onFollowUp },
  ];
  return (
    <section className="flow-overview" aria-labelledby="flow-overview-title">
      <div className="flow-overview-heading">
        <div>
          <h2 id="flow-overview-title">보고 업무 흐름</h2>
        </div>
      </div>
      <ol className="flow-stages">
        {stages.map((stage, index) => (
          <li key={stage.title}>
            <button type="button" className="flow-stage" onClick={stage.action}>
              <span className="flow-stage-number">{index + 1}</span>
              <span className="flow-stage-copy">
                <strong>{stage.title}</strong>
                <small>{stage.detail}</small>
              </span>
              <span className="flow-stage-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
export function RunPanel({
  runId,
  initialModes,
  onInputModesChange,
  onReport,
  onClose,
  onRecordingChange,
}: {
  runId: string;
  initialModes: StartInput['input_modes'];
  onInputModesChange: (runId: string, modes: StartInput['input_modes']) => void;
  onReport: (id: string, modes: StartInput['input_modes']) => void;
  onClose: () => void;
  onRecordingChange: (active: boolean) => void;
}) {
  const q = useApi('getRun', { path: { run_id: runId } });
  const workflow = useApi(
    'getWorkflow',
    { path: { workflow_id: q.data?.workflow_id || '' } },
    !!q.data?.workflow_id,
  );
  const inputs = useApi('listInputs', { path: { run_id: runId }, query: { limit: 100 } });
  const jobs = useApi('listRunJobs', { path: { run_id: runId }, query: { limit: 100 } });
  const action = useAction();
  const [chosen, setChosen] = useState<StartInput['input_modes']>(
    initialModes.length ? initialModes : ['direct'],
  );
  useEffect(() => {
    onInputModesChange(runId, chosen);
  }, [runId, chosen, onInputModesChange]);
  const [recording, setRecording] = useState(false);
  const editable = q.data?.status === 'collecting' || q.data?.status === 'blocked';
  function handleRecordingChange(active: boolean) {
    setRecording(active);
    onRecordingChange(active);
  }
  return (
    <Panel title="작성 업무" sub="입력 준비 및 진행 상태">
      <button type="submit" className="secondary" onClick={onClose}>
        접기
      </button>
      <QueryState query={q}>
        {q.data && (
          <>
            <Status value={q.data.status} />
            <p>
              입력 선택: {q.data.input_selection_closed_at ? '종료' : '진행 중'} · 목록 확정:{' '}
              {q.data.selection_finalized_at ? '완료' : '대기'} · 전체 준비:{' '}
              {q.data.input_ready ? '예' : '아니오'}
            </p>
            {q.data.error && (
              <div className="error">
                {q.data.error.message} · {q.data.error.code}
              </div>
            )}
            {editable && (
              <>
                <h3>입력 방식</h3>
                {modes.map((m) => (
                  <label key={m.id}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(m.id)}
                      disabled={recording}
                      onChange={(e) =>
                        setChosen((old) =>
                          e.target.checked ? [...old, m.id] : old.filter((x) => x !== m.id),
                        )
                      }
                    />
                    {m.label}
                  </label>
                ))}
                {chosen.includes('recording') && (
                  <RecordingPanel runId={runId} onRecordingChange={handleRecordingChange} />
                )}
                {chosen.includes('direct') && (
                  <DirectUpload
                    runId={runId}
                    inputCount={
                      inputs.data?.items.filter((i) => i.status !== 'excluded').length || 0
                    }
                  />
                )}
                {chosen.includes('automatic') && (
                  <p>
                    등록된 소스의 서버 수집 및 PC 명령 처리 상태를 아래에서 확인하세요. 검색 0건은
                    범위 변경 또는 자료 추가가 필요합니다.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={recording || action.busy || !chosen.length}
                  onClick={() =>
                    void action.run(
                      () =>
                        call('completeInputSelection', {
                          path: { run_id: runId },
                          body: { input_modes: chosen },
                        }),
                      '선택 종료를 요청했습니다. 전체 선택 입력이 유효해지면 서버가 자동 생성합니다.',
                    )
                  }
                >
                  입력 선택 종료
                </button>
              </>
            )}
            <h3>선택한 실제 입력</h3>
            <InputList runId={runId} editable={editable} />
            {workflow.data?.latest_report_id && (
              <button
                type="submit"
                onClick={() => {
                  if (workflow.data?.latest_report_id) {
                    onReport(workflow.data.latest_report_id, chosen);
                  }
                }}
              >
                보고서 열기
              </button>
            )}
            <h3>서버 작업 진행 및 오류</h3>
            <QueryState query={jobs}>
              {jobs.data?.items.map((j) => (
                <div key={j.id} className="item">
                  <div className="row">
                    {j.kind} <Status value={j.status} />
                  </div>
                  {j.error && <p>{j.error.message}</p>}
                  {j.error?.retryable && j.status !== 'unknown' && j.status !== 'succeeded' && (
                    <button
                      type="submit"
                      disabled={action.busy}
                      onClick={() =>
                        void action.run(
                          () => call('retryJob', { path: { job_id: j.id }, body: {} }),
                          '실패 단계 복구를 접수했습니다.',
                        )
                      }
                    >
                      실패 단계 복구
                    </button>
                  )}
                </div>
              ))}
            </QueryState>
            {!['approved', 'ended'].includes(q.data.status) && (
              <button
                type="submit"
                className="danger"
                disabled={recording || action.busy}
                onClick={() => {
                  if (confirm('미승인 작성 실행을 종료할까요? 이미 승인된 작업은 유지됩니다.'))
                    void action.run(() => call('endRun', { path: { run_id: runId }, body: {} }));
                }}
              >
                미승인 실행 종료
              </button>
            )}
          </>
        )}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
export function History({
  onRun,
  onReport,
}: {
  onRun: (id: string) => void;
  onReport: (id: string) => void;
}) {
  const [cursor, setCursor] = useState<string | undefined>();
  const q = useApi('listWorkflows', { query: { cursor, limit: 20 } });
  const [workflow, setWorkflow] = useState<Workflow>();
  return (
    <Panel title="전체 업무 이력">
      <QueryState query={q}>
        {q.data?.items.map((w) => (
          <div className="item" key={w.id}>
            <button type="submit" className="secondary" onClick={() => setWorkflow(w)}>
              {new Date(w.created_at).toLocaleString('ko-KR')} · {w.id.slice(0, 8)}
            </button>
            {w.latest_report_id && (
              <button
                type="submit"
                onClick={() => {
                  if (w.latest_report_id) onReport(w.latest_report_id);
                }}
              >
                보고서
              </button>
            )}
          </div>
        ))}
        {q.data?.next_cursor && (
          <button type="submit" onClick={() => setCursor(q.data?.next_cursor || undefined)}>
            다음 페이지
          </button>
        )}
        {!q.data?.items.length && <Empty />}
      </QueryState>
      {workflow && <RunHistory id={workflow.id} onRun={onRun} />}
    </Panel>
  );
}
function RunHistory({ id, onRun }: { id: string; onRun: (id: string) => void }) {
  const q = useApi('listRuns', { path: { workflow_id: id } });
  return (
    <QueryState query={q}>
      {q.data?.items.map((r: Run) => (
        <div className="item" key={r.id}>
          <Status value={r.status} />{' '}
          <button type="submit" className="secondary" onClick={() => onRun(r.id)}>
            작성 실행 {r.kind}
          </button>
        </div>
      ))}
    </QueryState>
  );
}
export function Schedules({ defaults, timezone }: { defaults: ReportDefaults; timezone: string }) {
  const q = useApi('listSchedules');
  const action = useAction();
  const [form, setForm] = useState(false);
  const [editing, setEditing] = useState('');
  return (
    <Panel title="정기 보고" sub="매일 · 매주 · 매월">
      <button type="submit" onClick={() => setForm(!form)}>
        {form ? '닫기' : '일정 등록'}
      </button>
      {form && (
        <SchemaForm
          op="createSchedule"
          initial={{
            frequency: 'weekly',
            timezone,
            local_time: '09:00',
            weekday: 0,
            period_rule: {},
            defaults,
            enabled: true,
          }}
          onSuccess={() => setForm(false)}
          label="정기 일정 저장"
        />
      )}
      <QueryState query={q}>
        {q.data?.items.map((s) => (
          <div className="item" key={s.id}>
            <p>
              {s.config.frequency} · {s.config.local_time} · {s.config.timezone} ·{' '}
              {s.config.enabled ? '활성' : '비활성'}
            </p>
            <button
              type="submit"
              className="secondary"
              onClick={() => setEditing(editing === s.id ? '' : s.id)}
            >
              일정 설정 / 회차
            </button>
            {editing === s.id && (
              <>
                <SchemaForm
                  op="updateSchedule"
                  path={{ schedule_id: s.id }}
                  initial={{ expected_schedule_version: s.schedule_version, config: s.config }}
                  label="일정 변경"
                />
                <OccurrenceList schedule={s} />
              </>
            )}
          </div>
        ))}
        {!q.data?.items.length && <Empty text="설정된 정기 보고가 없습니다." />}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
function OccurrenceList({ schedule }: { schedule: Schedule }) {
  const q = useApi('listOccurrences', { path: { schedule_id: schedule.id } });
  const action = useAction();
  const [choosingTemplate, setChoosingTemplate] = useState(false);
  return (
    <QueryState query={q}>
      {q.data?.items.map((o) => (
        <div key={o.id} className="item">
          {o.scheduled_at} <Status value={o.status} />
          {o.template_action_required && (
            <div role="alert">
              <p>기존 양식을 사용할 수 없어 이 회차의 양식을 다시 선택해야 합니다.</p>
              <button type="button" className="secondary" onClick={() => setChoosingTemplate(true)}>
                양식 다시 선택
              </button>
            </div>
          )}
          {['scheduled', 'queued', 'pending', 'waiting_slot'].includes(o.status) && (
            <button
              type="submit"
              className="secondary"
              onClick={() => {
                if (confirm('미실행 회차를 취소할까요?'))
                  void action.run(() =>
                    call('cancelOccurrence', { path: { occurrence_id: o.id }, body: {} }),
                  );
              }}
            >
              취소
            </button>
          )}
        </div>
      ))}
      {choosingTemplate && (
        <ScheduleTemplateSelection schedule={schedule} onClose={() => setChoosingTemplate(false)} />
      )}
      <Result error={action.error} notice={action.notice} />
    </QueryState>
  );
}

function ScheduleTemplateSelection({
  schedule,
  onClose,
}: {
  schedule: Schedule;
  onClose: () => void;
}) {
  const dashboard = useApi('getDashboard');
  const action = useAction();
  const [templateId, setTemplateId] = useState('');
  const [scope, setScope] = useState<'future' | 'pending' | ''>('');

  async function save() {
    if (!templateId || !scope) return;
    const result = await action.run(
      () =>
        call('updateSchedule', {
          path: { schedule_id: schedule.id },
          body: scheduleTemplateChange(schedule, templateId, scope === 'pending'),
        }),
      scope === 'pending'
        ? '양식을 변경하고 미실행 회차에 적용했습니다.'
        : '앞으로 생성할 회차의 양식을 변경했습니다.',
    );
    if (result) onClose();
  }

  return (
    <section className="item" aria-label="예약 양식 다시 선택">
      <h3>예약 양식 다시 선택</h3>
      <p>선택한 양식은 이 정기 일정의 앞으로 생성될 회차에도 사용됩니다.</p>
      <QueryState query={dashboard}>
        <label>
          사용할 양식
          <select value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
            <option value="">양식을 선택하세요</option>
            {dashboard.data?.templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.title} · v{template.version}
              </option>
            ))}
          </select>
        </label>
        {dashboard.data?.templates.length === 0 && <p>사용 가능한 양식이 없습니다.</p>}
      </QueryState>
      <fieldset>
        <legend>미실행 회차 적용 범위</legend>
        <label>
          <input
            type="radio"
            name={`scope-${schedule.id}`}
            checked={scope === 'pending'}
            onChange={() => setScope('pending')}
          />{' '}
          예정·대기 중인 모든 회차에도 적용
        </label>
        <label>
          <input
            type="radio"
            name={`scope-${schedule.id}`}
            checked={scope === 'future'}
            onChange={() => setScope('future')}
          />{' '}
          앞으로 생성할 회차에만 적용
        </label>
      </fieldset>
      {scope === 'future' && (
        <p>기존 회차는 양식을 다시 선택할 때까지 실행되지 않을 수 있습니다.</p>
      )}
      <button
        type="button"
        className="primary"
        disabled={!templateId || !scope || action.busy}
        onClick={() => void save()}
      >
        양식 변경
      </button>
      <button type="button" className="secondary" disabled={action.busy} onClick={onClose}>
        닫기
      </button>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
