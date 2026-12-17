'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import { DirectUpload, InputList } from '@/features/document';
import { RecordingPanel } from '@/features/recording';
import { call } from '@/shared/api/client';
import type {
  Dashboard,
  Run,
  ScopeValues,
  Source,
  StartInput,
  WorkContext,
  Workflow,
} from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { AiErrorGuidance, Empty, Panel, QueryState, Result, Status } from '@/shared/ui';
import { CompanyLibraryInput, CompanyReadOnly } from './CompanyLibraryInput';
import {
  companyWorkIsWritable,
  scopeFields,
  scopeValuesForStart,
  templatesForWorkContext,
  workflowInputModes,
} from './template-context';
import { usePersonalTemplateIds } from './usePersonalTemplateIds';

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
  const user = useSession();
  const sources = useApi('listSources', { query: { limit: 100 } });
  const [template, setTemplate] = useState(
    dashboard.defaults.template_id || dashboard.templates[0]?.id || '',
  );
  const [workContext, setWorkContext] = useState<WorkContext>({ kind: 'personal' });
  const [privateCompletion, setPrivateCompletion] = useState(false);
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
  const active = dashboard.active_run;
  const supportsCompanyContext = dashboard.company_contexts !== undefined;
  const companies =
    dashboard.company_contexts?.filter(
      (membership) => membership.company.status !== 'retired' && membership.membership.active,
    ) ?? [];
  const selectedCompany =
    workContext.kind === 'company'
      ? companies.find((entry) => entry.company.id === workContext.company_id)
      : undefined;
  const scopeWritable =
    workContext.kind !== 'company' ||
    (!!selectedCompany &&
      companyWorkIsWritable(selectedCompany.company.status, selectedCompany.membership.active));
  const companyWork = workContext.kind === 'company';
  const { ids: personalTemplateIds, error: personalTemplatesError } =
    usePersonalTemplateIds(companyWork);
  const templates = supportsCompanyContext
    ? templatesForWorkContext(dashboard.templates, workContext, personalTemplateIds)
    : dashboard.templates;
  const selected = templates.find((item) => item.id === template) ?? templates[0];
  const canCompletePrivately =
    workContext.kind === 'personal' && selected?.definition_format === 'flow_v2';
  const isFlow = selected?.definition_format === 'flow_v2';
  const directOnly = companyWork || isFlow;
  const inputModes = workflowInputModes(workContext, selected, chosen);
  const automatic = inputModes.includes('automatic');
  const templateDetail = useApi(
    'getTemplate',
    { path: { template_id: selected?.id ?? '' } },
    !!isFlow,
  );
  const definition = selected?.editor_definition ?? templateDetail.data?.editor_definition;
  const fields = scopeFields(definition?.scope_schema);
  const [scopes, setScopes] = useState<Record<string, ScopeValues>>({});
  const scope = (selected && scopes[selected.id]) || {};
  const startScope = definition ? scopeValuesForStart(fields, scope) : undefined;
  const scopeReady = !isFlow || startScope !== undefined;
  function setScopeValue(field: string, value: ScopeValues[string]) {
    if (selected)
      setScopes((previous) => ({ ...previous, [selected.id]: { ...scope, [field]: value } }));
  }
  const available =
    sources.data?.items.filter((s) => s.purpose === 'input' && s.status === 'active') || [];
  const sourceIds = ids.filter((id) => available.some((s) => s.id === id));
  function sourceClassificationLabel(source: Source) {
    const scope =
      workContext.kind === 'personal'
        ? { scope_type: 'personal' as const, scope_id: user?.id }
        : workContext.kind === 'company'
          ? workContext.org_id
            ? { scope_type: 'organization' as const, scope_id: workContext.org_id }
            : { scope_type: 'company' as const, scope_id: workContext.company_id }
          : { scope_type: 'organization' as const, scope_id: workContext.org_id };
    const selectedDefault = source.classification_defaults.find(
      (entry) =>
        entry.scope_type === scope.scope_type &&
        !!scope.scope_id &&
        entry.scope_id === scope.scope_id,
    );
    if (!selectedDefault?.classification_default) return '미설정 · 미확정 L2';
    return `${selectedDefault.classification_default} · ${
      selectedDefault.classification_default === 'L1'
        ? '일반'
        : selectedDefault.classification_default === 'L2'
          ? '내부용'
          : '기밀'
    }`;
  }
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
    if (!selected || !scopeReady || !scopeWritable) return;
    const result = await call('startWorkflow', {
      body: {
        template_id: selected.id,
        input_modes: inputModes,
        source_ids: automatic ? sourceIds : [],
        ...(automatic ? { title_query: titleQuery } : {}),
        ...(start ? { period_start: new Date(start).toISOString() } : {}),
        ...(end ? { period_end: new Date(end).toISOString() } : {}),
        ...(deadline ? { deadline_at: new Date(deadline).toISOString() } : {}),
        ...(supportsCompanyContext
          ? {
              work_context: workContext,
              ...(isFlow ? { scope_values: startScope } : {}),
              completion_policy:
                canCompletePrivately && privateCompletion
                  ? 'private_finalize'
                  : 'independent_review',
            }
          : {}),
      },
    });
    setSelecting(false);
    onStart(result.run.id, inputModes);
  }
  const invalidPeriod = !!start !== !!end || (!!start && !!end && start >= end);
  return (
    <Panel
      title="새 업무"
      action={
        <Image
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
          {supportsCompanyContext && companies.length > 0 && (
            <>
              <label className="desk-template-select">
                <span>업무 소유 범위</span>
                <select
                  value={selectedCompany?.company.id ?? ''}
                  onChange={(event) => {
                    const companyId = event.target.value;
                    setWorkContext(
                      companyId
                        ? { kind: 'company', company_id: companyId, org_id: null }
                        : { kind: 'personal' },
                    );
                    setPrivateCompletion(false);
                  }}
                >
                  <option value="">개인 업무</option>
                  {companies.map(({ company }) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                      {company.status === 'admin_vacant' && ' · 읽기 전용'}
                    </option>
                  ))}
                </select>
              </label>
              {selectedCompany && workContext.kind === 'company' && (
                <label className="desk-template-select">
                  <span>회사 팀</span>
                  <select
                    value={workContext.org_id ?? ''}
                    onChange={(event) =>
                      setWorkContext({ ...workContext, org_id: event.target.value || null })
                    }
                  >
                    <option value="">회사 전체</option>
                    {selectedCompany.teams
                      .filter((team) => team.status === 'active')
                      .map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </>
          )}
          {!scopeWritable && selectedCompany?.company.status === 'admin_vacant' && (
            <CompanyReadOnly companyId={selectedCompany.company.id} />
          )}
          <label className="desk-template-select">
            <span>보고 양식</span>
            <select
              name="report-template"
              value={selected?.id ?? ''}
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
          {companyWork && personalTemplatesError && (
            <Result error={personalTemplatesError} notice="" />
          )}
          <div className="desk-start-actions">
            <button
              type="button"
              className="secondary"
              disabled={!selected || !scopeWritable || directOnly}
              onClick={(event) => openInputSelection('recording', event.currentTarget)}
            >
              녹음으로 시작
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!selected || !scopeWritable}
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
              <p className="muted">
                {selected?.title} ·{' '}
                {companyWork
                  ? '공용 DOCX 양식으로 작성합니다. 회사 라이브러리에서 자료를 선택하거나 직접 파일을 올릴 수 있습니다.'
                  : directOnly
                    ? '이 양식의 자료를 직접 입력합니다.'
                    : '녹음과 자료를 함께 사용할 수 있어요.'}
              </p>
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
            {!directOnly && (
              <>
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
              </>
            )}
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
                      <small className="muted">
                        {' '}
                        · 서버 기본 등급 {sourceClassificationLabel(s)}
                      </small>
                    </label>
                  ))}
                  {!available.length && <Empty text="연결된 입력 폴더가 없습니다." />}
                  <a href="/mypage?section=sources">폴더 등록 및 권한 확인 →</a>
                </div>
              </QueryState>
            )}
            {isFlow && !definition && <p role="status">양식의 업무 범위를 확인하고 있습니다.</p>}
            {templateDetail.error && !definition && (
              <Result error={templateDetail.error} notice="" />
            )}
            {fields.map((field) => (
              <label key={field.id} htmlFor={`scope-${field.id}`}>
                {field.label} {field.required && '(필수)'}
                {field.input === 'unsupported' ? (
                  <span id={`scope-${field.id}`}>현재 화면에서 지원하지 않는 범위 형식입니다.</span>
                ) : field.input === 'boolean' ? (
                  <select
                    id={`scope-${field.id}`}
                    value={
                      scope[field.id] === undefined || scope[field.id] === null
                        ? ''
                        : String(scope[field.id])
                    }
                    onChange={(event) =>
                      setScopeValue(
                        field.id,
                        event.target.value === '' ? null : event.target.value === 'true',
                      )
                    }
                  >
                    <option value="">선택하세요</option>
                    <option value="true">예</option>
                    <option value="false">아니오</option>
                  </select>
                ) : (
                  <input
                    id={`scope-${field.id}`}
                    required={field.required}
                    type={field.input === 'integer' ? 'number' : field.input}
                    value={String(scope[field.id] ?? '')}
                    maxLength={field.maxLength}
                    onChange={(event) => {
                      const input = event.target;
                      setScopeValue(
                        field.id,
                        input.value === ''
                          ? null
                          : field.input === 'integer'
                            ? input.valueAsNumber
                            : input.value,
                      );
                    }}
                  />
                )}
              </label>
            ))}
            {canCompletePrivately && (
              <label>
                <input
                  type="checkbox"
                  checked={privateCompletion}
                  onChange={(event) => setPrivateCompletion(event.target.checked)}
                />
                개인 보고서로 완료
              </label>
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
                  !scopeReady ||
                  !scopeWritable ||
                  !inputModes.length ||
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
  const user = useSession();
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
  const actorScope = q.data?.actor_scope;
  const companyContext = actorScope?.context.kind === 'company' ? actorScope.context : undefined;
  const companyOwner = actorScope?.owner.kind === 'company' ? actorScope.owner : undefined;
  const dashboard = useApi('getDashboard', {}, !!companyContext);
  const companyMembership = dashboard.data?.company_contexts?.find(
    ({ company }) => company.id === companyContext?.company_id,
  );
  const companyWritable =
    !!companyMembership &&
    companyWorkIsWritable(companyMembership.company.status, companyMembership.membership.active);
  const calculationRoles = q.data?.calculation_input_roles;
  const directOnly = !!companyContext || !!calculationRoles;
  useEffect(() => {
    onInputModesChange(runId, directOnly ? ['direct'] : chosen);
  }, [runId, chosen, directOnly, onInputModesChange]);
  const [recording, setRecording] = useState(false);
  const requiresResume =
    !!companyContext &&
    q.data?.status === 'blocked' &&
    q.data.blocked_stage === 'assignee_unavailable';
  const editable =
    !requiresResume &&
    (!companyContext ||
      (companyOwner?.company_id === companyContext.company_id &&
        actorScope?.assignee_user_id === user?.id)) &&
    (q.data?.status === 'collecting' || q.data?.status === 'blocked');
  const canResumeCompanyRun =
    !!companyContext &&
    companyWritable &&
    companyOwner?.company_id === companyContext.company_id &&
    actorScope?.assignee_user_id === user?.id &&
    q.data?.status === 'blocked' &&
    q.data.blocked_stage === 'assignee_unavailable' &&
    q.data.assignment_epoch !== undefined;
  const assignedRoles = new Set(
    inputs.data?.items.filter((input) => input.status !== 'excluded').map((input) => input.role_id),
  );
  const availableRoles = calculationRoles?.filter((role) => !assignedRoles.has(role.id));
  const requiredRoles = availableRoles?.filter((role) => role.required) ?? [];
  const selectedModes: StartInput['input_modes'] = directOnly ? ['direct'] : chosen;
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
            {canResumeCompanyRun && (
              <button
                type="submit"
                disabled={action.busy}
                onClick={() => {
                  const run = q.data;
                  const expectedAssignmentEpoch = run?.assignment_epoch;
                  if (!run || expectedAssignmentEpoch === undefined) return;
                  void action.run(
                    () =>
                      call('resumeCompanyRun', {
                        path: { run_id: runId },
                        body: {
                          expected_state_version: run.state_version,
                          expected_assignment_epoch: expectedAssignmentEpoch,
                        },
                      }),
                    '회사 업무 재개를 요청했습니다. 최신 상태를 확인하세요.',
                  );
                }}
              >
                회사 업무 재개
              </button>
            )}
            {editable && (
              <>
                <h3>입력 방식</h3>
                {!companyContext &&
                  modes
                    .filter((mode) => !directOnly || mode.id === 'direct')
                    .map((m) => (
                      <label key={m.id}>
                        <input
                          type="checkbox"
                          checked={selectedModes.includes(m.id)}
                          disabled={recording || directOnly}
                          onChange={(e) =>
                            setChosen((old) =>
                              e.target.checked ? [...old, m.id] : old.filter((x) => x !== m.id),
                            )
                          }
                        />
                        {m.label}
                      </label>
                    ))}
                {selectedModes.includes('recording') && (
                  <RecordingPanel
                    key={selectedModes.join(',')}
                    runId={runId}
                    onRecordingChange={handleRecordingChange}
                  />
                )}
                {selectedModes.includes('direct') && (!calculationRoles || inputs.data) && (
                  <DirectUpload
                    runId={runId}
                    allowStructured={!!actorScope && !companyContext}
                    roles={availableRoles}
                    companyOwner={companyOwner}
                    inputCount={
                      inputs.data?.items.filter((i) => i.status !== 'excluded').length || 0
                    }
                  />
                )}
                {companyContext && <CompanyLibraryInput runId={runId} context={companyContext} />}
                {selectedModes.includes('automatic') && (
                  <p>
                    등록된 소스의 서버 수집 및 PC 명령 처리 상태를 아래에서 확인하세요. 검색 0건은
                    범위 변경 또는 자료 추가가 필요합니다.
                  </p>
                )}
                {requiredRoles.length > 0 && (
                  <p>
                    아직 선택하지 않은 필수 자료 역할{' '}
                    {requiredRoles.map((role) => role.id).join(', ')}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={
                    recording || action.busy || !selectedModes.length || requiredRoles.length > 0
                  }
                  onClick={() =>
                    void action.run(
                      () =>
                        call('completeInputSelection', {
                          path: { run_id: runId },
                          body: { input_modes: selectedModes },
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
            <InputList
              runId={runId}
              editable={editable}
              allowStructured={!!actorScope && !companyContext}
              roles={calculationRoles}
              companyOwner={companyOwner}
            />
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
                  {j.error && (
                    <>
                      <p>{j.error.message}</p>
                      <AiErrorGuidance code={j.error.code} />
                    </>
                  )}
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
            {!['approved', 'finalized', 'ended'].includes(q.data.status) && (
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
