'use client';
import './prepare-inputs.css';
import './draft-focus.css';
import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlowPracticeGuide, useFlowPracticeNavigation, useSession } from '@/features/auth';
import { DirectUpload, InputList } from '@/features/document';
import { RecordingPanel } from '@/features/recording';
import { call } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type {
  Dashboard,
  InputRoleMapping,
  Run,
  ScopeValues,
  StartInput,
  WorkContext,
  Workflow,
} from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { ReportProgress, reportSteps } from '@/shared/ui/ReportProgress';
import { CompanyLibraryInput, CompanyReadOnly } from './CompanyLibraryInput';
import { InputRoleAssignments } from './InputRoleAssignments';
import { InputRoleSourceMappings, inputRoleMappingsForStart } from './InputRoleSourceMappings';
import { groupInputJobs, InputJobDetails, ProcessingJobs } from './ProcessingJobs';
import { celebrateReportOpen } from './reportConfetti';
import { sourceClassificationLabel } from './source-classification';
import {
  companyWorkIsWritable,
  mergeEnabledPersonalTemplates,
  scopeFields,
  scopeValuesForStart,
  templatesForWorkContext,
  workflowInputModes,
} from './template-context';
import { usePersonalTemplates } from './usePersonalTemplates';

const modes: { id: StartInput['input_modes'][number]; label: string; hint: string }[] = [
  { id: 'recording', label: '녹음', hint: '개인·회의 음성' },
  { id: 'automatic', label: '자동 수집', hint: '등록 Drive·PC 폴더' },
  { id: 'direct', label: '직접 파일 입력', hint: 'PDF·DOCX·TXT' },
];

const activeWorkPracticeSteps = [
  {
    element: '#flow-practice-active-work',
    popover: {
      title: '진행 중인 보고서를 이어서 작성하세요',
      description:
        'Flow 실습 계정에는 이어서 사용할 수 있는 업무가 있습니다. 목록에서 이어갈 업무를 선택하세요.',
      side: 'bottom' as const,
    },
  },
  {
    element: '#flow-practice-open-active-work',
    advanceOn: 'click',
    popover: {
      title: '업무 목록 보기',
      description: '목록에서 업무 열기를 누른 뒤 보고서를 이어서 작성하세요.',
      side: 'top' as const,
    },
  },
];

const prepareReviewerIdentityPracticeSteps = [
  {
    element: '#flow-practice-role-reviewer',
    advanceOn: 'click',
    popover: {
      title: '검토 계정을 먼저 준비합니다',
      description:
        '처음 한 번 검토 역할 화면을 열어 가상 검토자 이름을 준비합니다. 검토함이 비어 있으면 화면의 안내가 작성 과정으로 돌아가게 해 줍니다.',
      side: 'bottom' as const,
    },
  },
];

const prepareRecipientIdentityPracticeSteps = [
  {
    element: '#flow-practice-role-recipient',
    advanceOn: 'click',
    popover: {
      title: '수신 계정을 한 번 준비합니다',
      description:
        '증빙을 이 계정에 배정할 수 있도록 수신 역할을 한 번 여세요. 받은 보고서가 아직 없으면 화면 안내를 따라 작성으로 돌아옵니다.',
      side: 'bottom' as const,
    },
  },
];

const runReportPracticeSteps = [
  {
    element: '#flow-practice-open-report, [data-open-draft]',
    advanceOn: 'click',
    popover: {
      title: '생성된 보고서를 여세요',
      description:
        '보고서를 확인하고 본문 수정을 시작합니다. 입력 준비가 필요한 상태라면 먼저 필수 자료를 추가하세요.',
      side: 'top' as const,
    },
  },
];

export function NewWorkflow({
  dashboard,
  concept,
  onStart,
  onSchedule,
  onRegisterStart,
}: {
  dashboard: Dashboard;
  concept?: string;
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
  const [roleMappingsByTemplate, setRoleMappingsByTemplate] = useState<
    Record<string, InputRoleMapping[]>
  >({});
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [deadline, setDeadline] = useState('');
  const [selecting, setSelecting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const launchButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    onRegisterStart?.(() => setSelecting(true));
  }, [onRegisterStart]);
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
  const personalCatalog = usePersonalTemplates(true);
  const availableTemplates = mergeEnabledPersonalTemplates(
    dashboard.templates,
    personalCatalog.templates,
  );
  const templates = supportsCompanyContext
    ? companyWork && !personalCatalog.templates
      ? []
      : templatesForWorkContext(availableTemplates, workContext, personalCatalog.ids)
    : availableTemplates;
  const personalIds = personalCatalog.ids ?? new Set<string>();
  const personalTemplateOptions = templates.filter(
    (item) => item.owner?.kind === 'user' || personalIds.has(item.id),
  );
  const companyTemplateOptions = templates.filter((item) => item.owner?.kind === 'company');
  const sharedTemplateOptions = templates.filter(
    (item) =>
      !personalIds.has(item.id) && item.owner?.kind !== 'user' && item.owner?.kind !== 'company',
  );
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
  const roleMappings = selected ? (roleMappingsByTemplate[selected.id] ?? []) : [];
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
    const selectedRoleMappings = automatic
      ? inputRoleMappingsForStart(selected.input_roles ?? [], sourceIds, roleMappings)
      : [];
    const result = await call('startWorkflow', {
      body: {
        template_id: selected.id,
        input_modes: inputModes,
        source_ids: automatic ? sourceIds : [],
        ...(automatic ? { title_query: titleQuery } : {}),
        ...(selectedRoleMappings.length > 0 ? { role_mappings: selectedRoleMappings } : {}),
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
    <div className="desk-work-stack">
      <Panel title="새 업무">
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
            aria-describedby={selected && directOnly ? 'template-mode-limit' : undefined}
            value={selected?.id ?? ''}
            disabled={!templates.length}
            onChange={(event) => setTemplate(event.target.value)}
          >
            {!templates.length && <option value="">사용 가능한 양식 없음</option>}
            {sharedTemplateOptions.length > 0 && (
              <optgroup label={`공용 양식 · ${sharedTemplateOptions.length}종`}>
                {sharedTemplateOptions.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.title} · v{item.version}
                  </option>
                ))}
              </optgroup>
            )}
            {personalTemplateOptions.length > 0 && (
              <optgroup label={`내 등록 양식 · ${personalTemplateOptions.length}종`}>
                {personalTemplateOptions.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.title} · v{item.version}
                  </option>
                ))}
              </optgroup>
            )}
            {companyTemplateOptions.length > 0 && (
              <optgroup label={`회사 양식 · ${companyTemplateOptions.length}종`}>
                {companyTemplateOptions.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.title} · v{item.version}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        {personalCatalog.isLoading && <p role="status">개인 등록 양식을 확인하고 있습니다.</p>}
        {personalCatalog.error && <Result error={personalCatalog.error} notice="" />}
        {selected && directOnly && (
          <small className="mode-limit" id="template-mode-limit">
            {companyWork
              ? '회사 업무는 이 화면에서 자료로 시작할 수 있어요.'
              : '이 양식은 파일 입력 전용이에요. 녹음하려면 회의록 등 녹음이 가능한 양식을 선택하세요.'}
          </small>
        )}
        <div className="desk-start-actions">
          <button
            type="button"
            className="primary-wide"
            disabled={!selected || !scopeWritable || directOnly}
            onClick={(event) => openInputSelection('recording', event.currentTarget)}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <rect x="9" y="2" width="6" height="13" rx="3" />
              <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3" />
            </svg>
            녹음으로 시작
          </button>
          <button
            type="button"
            className="primary-wide"
            disabled={!selected || !scopeWritable}
            onClick={(event) => openInputSelection('materials', event.currentTarget)}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            >
              <path d="M2 6a2 2 0 0 1 2-2h6l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20" />
            </svg>
            자료로 시작
          </button>
        </div>
        <div className="desk-start-links">
          <a
            href={`/mypage?section=report&focus=templates${concept ? `&concept=${encodeURIComponent(concept)}` : ''}`}
          >
            양식 둘러보기
          </a>
          <button type="button" className="text-button" onClick={onSchedule}>
            정기 보고 설정
          </button>
        </div>
        <Image
          className="desk-work-mascot"
          src="/desk-assets/mascots/kickoff.webp"
          alt=""
          width="74"
          height="74"
          unoptimized
        />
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
                    ? isFlow
                      ? '계산형 양식은 업무 범위를 확인한 뒤 자료 입력으로 시작합니다.'
                      : '공용 DOCX 양식으로 작성합니다. 회사 라이브러리에서 자료를 선택하거나 직접 파일을 올릴 수 있습니다.'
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
                          · 서버 기본 등급{' '}
                          {sourceClassificationLabel(
                            s.classification_defaults,
                            workContext,
                            user?.id,
                          )}
                        </small>
                      </label>
                    ))}
                    {!available.length && <Empty text="연결된 입력 폴더가 없습니다." />}
                    {selected?.input_roles && selected.input_roles.length > 0 && (
                      <InputRoleSourceMappings
                        roles={selected.input_roles}
                        sources={available}
                        selectedSourceIds={sourceIds}
                        value={roleMappings}
                        onChange={(mappings) => {
                          if (!selected) return;
                          setRoleMappingsByTemplate((previous) => ({
                            ...previous,
                            [selected.id]: mappings,
                          }));
                        }}
                      />
                    )}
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
                    <span id={`scope-${field.id}`}>
                      현재 화면에서 지원하지 않는 범위 형식입니다.
                    </span>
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
    </div>
  );
}

export function RecentWork() {
  const practice = useFlowPracticeNavigation();
  return (
    <div className="panel active-work" id="flow-practice-active-work">
      <FlowPracticeGuide
        enabled={practice?.role === 'flow'}
        tourId={
          !practice?.reviewerReady
            ? 'author-prepare-reviewer-identity'
            : !practice.recipientUserId
              ? 'author-prepare-recipient-identity'
              : 'author-active-work'
        }
        steps={
          !practice?.reviewerReady
            ? prepareReviewerIdentityPracticeSteps
            : !practice.recipientUserId
              ? prepareRecipientIdentityPracticeSteps
              : activeWorkPracticeSteps
        }
        label="작성 실습 안내 다시 보기"
      />
      <div className="panel-head">
        <h2>최근 업무</h2>
        <button
          id="flow-practice-open-active-work"
          type="button"
          className="text-button"
          onClick={() => {
            window.history.pushState({}, '', '/?view=active');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
        >
          업무 목록 보기 →
        </button>
      </div>

      <details className="end-work-help">
        <summary>기존 업무를 종료하려면?</summary>
        <p>진행 중인 업무에서 업무 열기를 누른 뒤 업무 종료를 선택하세요.</p>
      </details>
    </div>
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
    { title: reportSteps[0], detail: '녹음·Drive·PC 폴더·직접 파일', action: onStart },
    { title: reportSteps[1], detail: '자료를 모아 보고서를 작성', action: onContinue },
    { title: reportSteps[2], detail: '검토자가 버전과 공개 범위를 확인', action: onReview },
    { title: reportSteps[3], detail: '전달 기록과 후속 증빙을 관리', action: onFollowUp },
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
  hasDraftNavigation,
  onInputModesChange,
  onReport,
  onClose,
  onRecordingChange,
  otherRecording = false,
}: {
  otherRecording?: boolean;
  runId: string;
  hasDraftNavigation?: boolean;
  onInputModesChange: (runId: string, modes: StartInput['input_modes']) => void;
  onReport: (id: string, modes: StartInput['input_modes']) => void;
  onClose: () => void;
  onRecordingChange: (active: boolean) => void;
}) {
  const practice = useFlowPracticeNavigation();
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
  const [inputSelectionRefreshing, setInputSelectionRefreshing] = useState(false);
  const [selectionToastRun, setSelectionToastRun] = useState<string | null>(null);
  useEffect(() => {
    if (!selectionToastRun) return;
    const timer = window.setTimeout(() => setSelectionToastRun(null), 4000);
    return () => window.clearTimeout(timer);
  }, [selectionToastRun]);
  const [inputSelectionRefreshError, setInputSelectionRefreshError] = useState<Error | null>(null);
  const [chosen, setChosen] = useState<StartInput['input_modes']>();
  const allowedModes = q.data?.input_modes;
  const selectedModes = useMemo(
    () => allowedModes?.filter((mode) => !chosen || chosen.includes(mode)) ?? [],
    [allowedModes, chosen],
  );
  useEffect(() => {
    if (allowedModes) onInputModesChange(runId, selectedModes);
  }, [runId, allowedModes, selectedModes, onInputModesChange]);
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
  const [recording, setRecording] = useState(false);
  const [omittedInputs, setOmittedInputs] = useState<string[]>([]);

  const recordingsOnly = inputs.data?.items.length
    ? inputs.data.items.every((item) => item.source_kind === 'recording')
    : selectedModes.length === 1 && selectedModes[0] === 'recording';
  const groupedJobs = groupInputJobs(inputs.data?.items ?? [], jobs.data?.items ?? []);
  const jobProps = {
    onCheck: () =>
      void action.run(
        async () => {
          await Promise.all([
            jobs.refetch({ throwOnError: true }),
            inputs.refetch({ throwOnError: true }),
            q.refetch({ throwOnError: true }),
          ]);
        },
        '최신 처리 상태를 확인했어요.',
        { invalidateQueries: false },
      ),
    inputs: inputs.data?.items ?? [],
    busy: action.busy,
    onRetry: (jobId: string) =>
      void action.run(
        () => call('retryJob', { path: { job_id: jobId }, body: {} }),
        '실패한 작업의 복구를 요청했어요.',
      ),
  };
  const noneSelected =
    !!inputs.data?.items.length &&
    !inputs.data?.items.some(
      (item) => item.status !== 'excluded' && !omittedInputs.includes(item.id),
    ) &&
    !selectedModes.includes('automatic');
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

  const failedInputs = inputs.data?.items.filter((item) => item.status === 'failed') ?? [];
  const working =
    jobs.data?.items.filter((job) => ['pending', 'running'].includes(job.status)) ?? [];
  const transcribing =
    working.some((job) => job.kind === 'transcribe') ||
    inputs.data?.items.some(
      (item) => item.source_kind === 'recording' && item.status === 'acquiring',
    );
  const generating =
    q.data?.status === 'generating' || working.some((job) => job.kind === 'generate_report');
  const checking =
    q.data?.status === 'checking' || working.some((job) => job.kind === 'check_report');
  const progress = transcribing
    ? '녹음 전사 중'
    : generating
      ? '보고서 생성 중'
      : checking
        ? '보고서 검수 중'
        : null;
  const reportId = workflow.data?.latest_report_id;
  const draftState = q.data?.status;
  const draftReady = draftState === 'editing' && reportId;
  const showDraft =
    !!(draftReady || draftState === 'generating' || draftState === 'checking') &&
    !canResumeCompanyRun &&
    !recording &&
    !q.data?.error &&
    !workflow.isError &&
    !jobs.isError &&
    !inputs.isError &&
    !inputs.data?.items.some((item) => item.status === 'failed') &&
    !jobs.data?.items.some(
      (job) =>
        job.error || ['failed', 'blocked', 'unknown', 'paused', 'retry_wait'].includes(job.status),
    );
  async function closeInputSelection() {
    if (noneSelected || !selectedModes.length || recording || inputSelectionRefreshing) return;
    const excludedIds =
      inputs.data?.items
        .filter((item) => item.status !== 'excluded' && omittedInputs.includes(item.id))
        .map((item) => item.id) ?? [];
    setInputSelectionRefreshing(true);
    setSelectionToastRun(null);
    setInputSelectionRefreshError(null);
    try {
      const accepted = await action.run(
        () =>
          call('completeInputSelection', {
            path: { run_id: runId },
            body: {
              input_modes: selectedModes,
              ...(excludedIds.length ? { excluded_input_ids: excludedIds } : {}),
            },
          }),
        '',
        { invalidateQueries: false },
      );
      if (!accepted) return;

      await Promise.all([
        q.refetch({ throwOnError: true }),
        workflow.refetch({ throwOnError: true }),
        inputs.refetch({ throwOnError: true }),
        jobs.refetch({ throwOnError: true }),
      ]);
      setSelectionToastRun(runId);
    } catch (error) {
      setInputSelectionRefreshError(
        new Error('자료 선택을 마쳤지만 최신 상태를 불러오지 못했어요. 다시 조회해 주세요.', {
          cause: error,
        }),
      );
    } finally {
      setInputSelectionRefreshing(false);
    }
  }
  function handleRecordingChange(active: boolean) {
    if (!active) {
      void inputs.refetch();
      void jobs.refetch();
    }
    setRecording(active);
    onRecordingChange(active);
  }
  const currentStep = showDraft ? 1 : 0;
  return (
    <>
      {q.data && q.data.status !== 'ended' && (
        <ReportProgress
          personal={q.data.completion_policy === 'private_finalize'}
          current={currentStep}
        />
      )}
      <Panel
        title={reportSteps[currentStep]}
        action={
          <button
            type="button"
            className="secondary desk-return"
            aria-label="홈으로 돌아가기"
            onClick={onClose}
          >
            <svg
              width="20"
              height="20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <use href="/desk-assets/icons.svg#House" />
            </svg>
          </button>
        }
      >
        <QueryState query={q}>
          {q.data && (
            <>
              {practice?.role === 'flow' && workflow.data?.latest_report_id && (
                <FlowPracticeGuide
                  enabled
                  tourId="author-open-report"
                  steps={runReportPracticeSteps}
                  label="보고서 작성 실습 안내 다시 보기"
                />
              )}
              {showDraft ? (
                <div className="draft-focus" data-state={draftState}>
                  {draftReady ? (
                    <>
                      <Image
                        unoptimized
                        alt=""
                        width={144}
                        height={144}
                        src="/desk-assets/mascots/hooray.webp"
                      />
                      <h3 role="status">완성된 보고서를 확인하세요</h3>
                      <button
                        type="button"
                        id="flow-practice-open-report"
                        onClick={() => {
                          onReport(draftReady, selectedModes);
                          celebrateReportOpen();
                        }}
                      >
                        보고서 작성
                      </button>
                    </>
                  ) : (
                    <>
                      <Image
                        unoptimized
                        alt=""
                        width={144}
                        height={144}
                        src={
                          draftState === 'checking'
                            ? '/desk-assets/mascots/personal.webp'
                            : '/desk-assets/mascots/working.webp'
                        }
                      />
                      <h3 role="status">
                        {draftState === 'checking'
                          ? '보고서를 검수하고 있어요'
                          : '보고서를 작성하고 있어요'}
                      </h3>
                      <span className="draft-pulse" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div className="row run-summary">
                    {q.data.status !== 'collecting' && <Status value={q.data.status} />}
                    {failedInputs.length > 0 && <strong>확인 필요 {failedInputs.length}건</strong>}
                    {q.data.input_selection_closed_at && <span>자료 선택 완료</span>}
                    {q.data.input_ready ? (
                      <span>자료 준비 완료</span>
                    ) : (
                      q.data.selection_finalized_at && <span>목록 확정 · 자료 준비 미완료</span>
                    )}
                  </div>
                  {progress && (
                    <p role="status" className="processing-banner">
                      <strong>{progress}</strong> · 처리가 끝나면 업무를 종료할 수 있어요.
                    </p>
                  )}
                  {q.data.error && (
                    <div className="error">
                      {getSafeErrorMessage(q.data.error.code, q.data.error.message)} ·{' '}
                      {q.data.error.code}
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
                          '회사 업무 재개를 요청했어요. 최신 상태를 확인해 주세요.',
                        );
                      }}
                    >
                      회사 업무 재개
                    </button>
                  )}
                  <div className="prepare-workspace">
                    <div className="prepare-columns" data-attention={failedInputs.length > 0}>
                      {editable && (
                        <section className="prepare-source">
                          <h3>입력 방식</h3>
                          <div
                            className="run-modes"
                            data-materials={allowedModes?.some((mode) => mode !== 'recording')}
                          >
                            {modes
                              .filter((mode) => allowedModes?.includes(mode.id))
                              .map((m) => (
                                <label key={m.id}>
                                  <input
                                    type="checkbox"
                                    aria-label={m.label}
                                    checked={selectedModes.includes(m.id)}
                                    disabled={recording || allowedModes?.length === 1}
                                    onChange={(event) =>
                                      setChosen(
                                        event.target.checked
                                          ? [...selectedModes, m.id]
                                          : selectedModes.filter((id) => id !== m.id),
                                      )
                                    }
                                  />
                                  <span>
                                    <strong>{m.id === 'direct' ? '파일' : m.label}</strong>
                                    {m.id === 'recording' && (
                                      <small>녹음 종료 후 자동으로 전사해요.</small>
                                    )}
                                  </span>
                                </label>
                              ))}
                          </div>
                          {!selectedModes.length && (
                            <p role="alert">이 업무에 사용할 입력 방식을 하나 이상 선택하세요.</p>
                          )}
                          {selectedModes.includes('recording') && otherRecording && (
                            <p role="status">
                              다른 업무의 녹음을 마친 후 이 업무에서 녹음할 수 있어요.
                            </p>
                          )}
                          {selectedModes.includes('recording') && !otherRecording && (
                            <RecordingPanel
                              key={selectedModes.join(',')}
                              runId={runId}
                              onRecordingChange={handleRecordingChange}
                            />
                          )}
                          {selectedModes.includes('automatic') && (
                            <details className="collection-filter">
                              <summary>
                                수집 조건
                                {q.data.role_mappings?.length
                                  ? ` · ${q.data.role_mappings.length}개`
                                  : ''}
                              </summary>
                              {q.data.role_mappings?.length ? (
                                q.data.role_mappings.map((mapping) => (
                                  <p key={mapping.role_id}>
                                    {calculationRoles?.find((role) => role.id === mapping.role_id)
                                      ?.display_name || mapping.role_id}{' '}
                                    · 출처 {mapping.source_ids.length}개
                                    {mapping.title_query && ` · 제목 “${mapping.title_query}”`}
                                  </p>
                                ))
                              ) : (
                                <p>연결한 폴더에서 업무 조건에 맞는 자료를 찾아요.</p>
                              )}
                            </details>
                          )}
                          {selectedModes.includes('direct') &&
                            (!calculationRoles || inputs.data) && (
                              <DirectUpload
                                runId={runId}
                                allowStructured={!!actorScope && !companyContext}
                                roles={availableRoles}
                                companyOwner={companyOwner}
                                inputCount={
                                  inputs.data?.items.filter((i) => i.status !== 'excluded')
                                    .length || 0
                                }
                              />
                            )}
                          {companyContext && selectedModes.includes('direct') && (
                            <CompanyLibraryInput
                              runId={runId}
                              context={companyContext}
                              roles={availableRoles}
                            />
                          )}
                        </section>
                      )}
                      <section className="prepare-list">
                        <h3>{recordingsOnly ? '보고서에 넣을 녹음' : '보고서에 넣을 자료'}</h3>
                        <InputList
                          renderProcessing={(id, detailsOnly) => {
                            const attached = groupedJobs.byInput.get(id);
                            if (detailsOnly && attached)
                              return <InputJobDetails {...jobProps} jobs={attached} />;
                            return (
                              attached && (
                                <div className="prepare-jobs inline-processing">
                                  <ProcessingJobs {...jobProps} inline jobs={attached} />
                                </div>
                              )
                            );
                          }}
                          emptyMessage={
                            selectedModes.includes('direct')
                              ? selectedModes.includes('automatic')
                                ? '전송하거나 자동 수집한 자료가 여기에 표시돼요.'
                                : '파일을 전송하면 여기에 표시돼요.'
                              : selectedModes.includes('automatic')
                                ? '수집한 자료가 아직 없어요.'
                                : '선택한 자료가 없어요.'
                          }
                          omittedInputs={omittedInputs}
                          selectionBusy={inputSelectionRefreshing || action.busy}
                          onInputToggle={(id, included) =>
                            setOmittedInputs((ids) =>
                              included ? ids.filter((value) => value !== id) : [...ids, id],
                            )
                          }
                          runId={runId}
                          editable={editable}
                          allowStructured={!!actorScope && !companyContext}
                          roles={calculationRoles}
                          companyOwner={companyOwner}
                        />
                        {calculationRoles && inputs.data && q.data && (
                          <InputRoleAssignments
                            runId={runId}
                            stateVersion={q.data.state_version}
                            roles={calculationRoles}
                            inputs={inputs.data.items.filter(
                              (item) =>
                                item.status !== 'excluded' && !omittedInputs.includes(item.id),
                            )}
                            readiness={q.data.input_ready}
                            editable={editable}
                            onRefresh={async () => {
                              await Promise.all([
                                q.refetch({ throwOnError: true }),
                                inputs.refetch({ throwOnError: true }),
                              ]);
                            }}
                          />
                        )}
                        {(!jobs.data ||
                          jobs.isError ||
                          groupedJobs.other.some((job) => job.status !== 'succeeded')) && (
                          <section className="prepare-jobs">
                            <details
                              className="other-jobs"
                              open={
                                jobs.isError ||
                                groupedJobs.other.some(
                                  (job) => job.kind !== 'collect_document' && !!job.error,
                                )
                              }
                            >
                              <summary>
                                <h3>처리 현황</h3>
                                <span>{groupedJobs.other.length}건</span>
                              </summary>
                              <QueryState query={jobs}>
                                {jobs.data && (
                                  <ProcessingJobs {...jobProps} jobs={groupedJobs.other} />
                                )}
                              </QueryState>
                            </details>
                          </section>
                        )}
                      </section>
                    </div>
                    <div className="prepare-actions">
                      {editable && (
                        <div className="selection-submit">
                          {noneSelected && <p>자료를 하나 이상 선택해 주세요.</p>}
                          <button
                            type="submit"
                            disabled={
                              recording ||
                              action.busy ||
                              inputSelectionRefreshing ||
                              noneSelected ||
                              !selectedModes.length
                            }
                            onClick={() => void closeInputSelection()}
                          >
                            자료 선택 완료
                          </button>
                        </div>
                      )}
                      {!hasDraftNavigation && workflow.data?.latest_report_id && (
                        <button
                          id="flow-practice-open-report"
                          type="submit"
                          onClick={() => {
                            if (workflow.data?.latest_report_id) {
                              onReport(workflow.data.latest_report_id, selectedModes);
                            }
                          }}
                        >
                          보고서 작성
                        </button>
                      )}
                      {!['approved', 'finalized', 'ended'].includes(q.data.status) && (
                        <button
                          type="submit"
                          className="danger end-work"
                          disabled={
                            recording || action.busy || !!progress || !jobs.data || !inputs.data
                          }
                          onClick={() => {
                            if (
                              confirm(
                                '이 업무를 종료할까요? 진행 중인 작업은 취소되고 이어서 작성할 수 없어요. 승인된 보고서는 유지돼요.',
                              )
                            )
                              void action.run(() =>
                                call('endRun', { path: { run_id: runId }, body: {} }),
                              );
                          }}
                        >
                          업무 종료
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </QueryState>
        {selectionToastRun === runId && (
          <div className="toast selection-toast" role="status" aria-atomic="true">
            자료 선택을 마쳤어요. 자료가 준비되면 보고서를 작성해요.
          </div>
        )}
        {inputSelectionRefreshing && (
          <p role="status">자료 선택을 마치고 최신 상태를 확인하고 있어요.</p>
        )}
        <Result
          error={inputSelectionRefreshError || action.error}
          notice={showDraft ? '' : action.notice}
        />
      </Panel>
    </>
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
    <Panel title="업무 이력" sub="보고서 이름과 기록된 시점으로 찾을 수 있습니다.">
      <QueryState query={q}>
        {q.data?.items.map((item) => (
          <WorkflowHistoryEntry
            key={item.id}
            workflow={item}
            expanded={workflow?.id === item.id}
            onToggle={() => setWorkflow((current) => (current?.id === item.id ? undefined : item))}
            onOpenReport={onReport}
            onRun={onRun}
          />
        ))}
        {q.data?.next_cursor && (
          <button type="submit" onClick={() => setCursor(q.data?.next_cursor || undefined)}>
            다음 페이지
          </button>
        )}
        {!q.data?.items.length && <Empty />}
      </QueryState>
    </Panel>
  );
}

function WorkflowHistoryEntry({
  workflow,
  expanded,
  onToggle,
  onOpenReport,
  onRun,
}: {
  workflow: Workflow;
  expanded: boolean;
  onToggle: () => void;
  onOpenReport: (id: string) => void;
  onRun: (id: string) => void;
}) {
  const reportId = workflow.latest_report_id || '';
  const report = useApi('getReport', { path: { report_id: reportId } }, Boolean(reportId));
  const title = report.data?.current_revision?.title.trim();

  return (
    <article className="item workflow-history-entry" aria-busy={report.isPending && !!reportId}>
      <div className="workflow-history-copy">
        <h3>
          {title ||
            (report.isError
              ? '보고서 정보를 불러오지 못했습니다.'
              : reportId
                ? '보고서 이름을 불러오는 중…'
                : '보고서가 아직 만들어지지 않은 업무')}
        </h3>
        <p className="muted">
          <DateTime value={workflow.created_at} />
          {reportId ? ' · 보고서 업무' : ' · 업무 시작'}
        </p>
      </div>
      <div className="workflow-history-actions">
        {reportId && (
          <button type="button" onClick={() => onOpenReport(reportId)}>
            보고서 열기
          </button>
        )}
        <button
          type="button"
          className="secondary"
          aria-expanded={expanded}
          aria-controls={`workflow-runs-${workflow.id}`}
          onClick={onToggle}
        >
          {expanded ? '실행 이력 닫기' : '실행 이력 보기'}
        </button>
      </div>
      {expanded && <RunHistory workflow={workflow} onRun={onRun} />}
    </article>
  );
}

function RunHistory({ workflow, onRun }: { workflow: Workflow; onRun: (id: string) => void }) {
  const q = useApi('listRuns', { path: { workflow_id: workflow.id } });
  const runs = q.data?.items || [];
  return (
    <section
      id={`workflow-runs-${workflow.id}`}
      className="workflow-run-history"
      aria-label="선택한 업무의 실행 이력"
    >
      <h3>작성 실행 이력</h3>
      <QueryState query={q}>
        <ol className="workflow-run-list">
          {runs.map((run: Run) => (
            <li key={run.id} className="workflow-run-entry">
              <div className="workflow-run-summary">
                <Status value={run.status} />
                <span>
                  {{ initial: '최초 작성', revision: '수정', restore: '이전 버전 복원' }[run.kind]}
                </span>
              </div>
              <button type="button" className="secondary" onClick={() => onRun(run.id)}>
                실행 열기
              </button>
            </li>
          ))}
          {!runs.length && <li className="muted">저장된 작성 실행이 없습니다.</li>}
        </ol>
      </QueryState>
    </section>
  );
}
