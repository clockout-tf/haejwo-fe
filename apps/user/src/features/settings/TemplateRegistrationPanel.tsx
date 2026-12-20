'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/features/auth';
import { uploadFile } from '@/features/document';
import { call, download } from '@/shared/api/client';
import type { OwnerRef, Registration } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { DownloadButton, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { FileSelection } from '@/shared/ui/FileSelection';
import { RegistrationRatioForm } from './RegistrationRatioForm';
import { registrationActions } from './registration-actions';
import { calculatedRatioAnswer, canConfigureRegistrationRatio } from './registration-ratio';

const labels: Record<Registration['status'], string> = {
  draft: '해석 대기',
  analyzing: '해석 중',
  needs_confirmation: '항목 확인 필요',
  validating: '검증 중',
  ready: '검증 완료',
  active: '사용 가능',
  failed: '처리 실패',
  cancelled: '등록 취소',
  expired: '만료',
};

export function TemplateRegistrationPanel({
  companyId,
  previous,
  onRegisterNew,
  onBusyChange,
}: {
  companyId?: string;
  previous?: { id: string; title: string; version: number };
  onRegisterNew?: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const user = useSession();
  const owner: OwnerRef | undefined = companyId
    ? { kind: 'company', company_id: companyId }
    : user
      ? { kind: 'user', user_id: user.id }
      : undefined;
  const [title, setTitle] = useState(previous?.title ?? '');
  const [source, setSource] = useState<File>();
  const [id, setId] = useState('');
  const action = useAction();
  useEffect(() => {
    onBusyChange?.(action.busy);
    return () => onBusyChange?.(false);
  }, [action.busy, onBusyChange]);
  const query = companyId
    ? { owner_kind: 'company', company_id: companyId, limit: 50 }
    : { limit: 50 };
  const entries = usePagedApi('listTemplateRegistrations', { query });
  const supported = !!source && /\.(docx|pdf)$/i.test(source.name);

  return (
    <Panel
      title={
        previous
          ? 'PDF·DOCX로 양식 새 버전 등록'
          : companyId
            ? '회사 양식 파일 등록'
            : 'PDF·DOCX로 새 양식 등록'
      }
    >
      {previous && (
        <div className="row">
          <p>
            {previous.title} v{previous.version}에서 새 버전을 등록합니다.
          </p>
          {onRegisterNew && (
            <button
              type="button"
              className="text-button"
              disabled={action.busy}
              onClick={onRegisterNew}
            >
              새 양식으로 전환
            </button>
          )}
        </div>
      )}
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          if (!source || !supported || !owner || !title.trim()) return;
          void action.run(async () => {
            const upload = await uploadFile(source, { purpose: 'template_registration', owner });
            const result = await call('createTemplateRegistration', {
              body: {
                title: title.trim(),
                source_upload_id: upload.id,
                owner,
                previous_template_id: previous?.id ?? null,
                example_upload_ids: [],
              },
            });
            setId(result.id);
            setTitle(previous?.title ?? '');
            setSource(undefined);
            form.reset();
          }, '등록 요청을 접수했습니다. 파일 해석 상태를 확인할 수 있습니다.');
        }}
      >
        <label>
          양식 이름
          <input
            required
            disabled={action.busy}
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <FileSelection
          file={source}
          required
          disabled={action.busy}
          accept=".pdf,.docx"
          onChange={(event) => setSource(event.target.files?.[0])}
        >
          PDF·DOCX 파일 한 개
        </FileSelection>
        {source && !supported && <p role="alert">PDF 또는 DOCX 파일만 등록할 수 있습니다.</p>}
        <button type="submit" disabled={!supported || !owner || !title.trim() || action.busy}>
          파일 해석 요청
        </button>
      </form>
      <QueryState query={entries}>
        <ul>
          {entries.data?.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="text-button"
                aria-pressed={item.id === id}
                onClick={() => setId(item.id)}
              >
                {item.candidate?.title || '등록 요청'} · {labels[item.status]}
              </button>
            </li>
          ))}
        </ul>
        <PageMore query={entries} />
      </QueryState>
      {id && <RegistrationDetails id={id} key={id} />}
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}

function RegistrationDetails({ id }: { id: string }) {
  const query = useApi('getTemplateRegistration', { path: { registration_id: id } });
  const state = query.data;
  const status = state?.status;
  const { refetch } = query;
  useEffect(() => {
    if (status !== 'draft' && status !== 'analyzing' && status !== 'validating') return;
    const timer = setInterval(() => void refetch(), 2000);
    return () => clearInterval(timer);
  }, [refetch, status]);

  return (
    <QueryState query={query}>
      {state && <RegistrationCandidate state={state} key={state.revision} />}
    </QueryState>
  );
}

function RegistrationCandidate({ state }: { state: Registration }) {
  const action = useAction();
  const [answers, setAnswers] = useState(state.answers);
  const editable = state.status === 'needs_confirmation' || state.status === 'ready';
  const [candidate, setCandidate] = useState(state.candidate);
  const [appliedRatio, setAppliedRatio] = useState('');
  const structureChanged = candidate !== state.candidate;
  const id = { registration_id: state.id };
  const dirty =
    structureChanged ||
    state.questions.some((question) => answers[question.id] !== state.answers[question.id]);
  const actions = registrationActions(state, dirty);
  const validationPossible = actions.validate && state.candidate_digest;
  const activationPossible = actions.activate && state.validated_digest;
  const tableBlocks =
    candidate?.document_spec.blocks.filter((block) => block.kind === 'table') ?? [];
  const structureLocked = state.issues.some((issue) => issue.blocking);
  const selectedRatioQuestions = state.questions.filter(
    (question) => question.id !== appliedRatio && answers[question.id] === calculatedRatioAnswer,
  );
  const ratioQuestion = selectedRatioQuestions[0];
  const ratioUnconfirmed = !!ratioQuestion;
  function changeTableHeading(tableId: string, columnId: string | null, value: string) {
    setCandidate((current) => {
      if (!current) return current;
      return {
        ...current,
        document_spec: {
          ...current.document_spec,
          blocks: current.document_spec.blocks.map((block) => {
            if (block.kind !== 'table' || block.id !== tableId) return block;
            if (columnId === null) return { ...block, title: value };
            return {
              ...block,
              columns: block.columns.map((column) =>
                column.id === columnId ? { ...column, title: value } : column,
              ),
            };
          }),
        },
      };
    });
  }
  const headingsReady = tableBlocks.every((block) =>
    block.columns.every((column) => column.title.trim()),
  );

  return (
    <section className="stack subtle" aria-label="양식 해석 결과">
      <h3>{candidate?.title || '파일 해석 결과'}</h3>
      <p role="status">{labels[state.status]}</p>
      {candidate && (
        <details>
          <summary>감지한 작성 항목 {candidate.fields.length}개</summary>
          <ul>
            {candidate.fields.map((field) => (
              <li key={field.field_id}>
                {field.meaning} · {field.origin === 'facts' ? '계산값' : '작성'}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!!tableBlocks.length && (
        <details open>
          <summary>감지한 표 구조</summary>
          {tableBlocks.map((block, index) => (
            <fieldset key={block.id} disabled={!editable || action.busy}>
              <legend>{block.title || `표 ${index + 1}`}</legend>
              <label>
                표 {index + 1} 제목
                <input
                  value={block.title}
                  maxLength={20000}
                  onChange={(event) => changeTableHeading(block.id, null, event.target.value)}
                />
              </label>
              {block.columns.map((column, columnIndex) => (
                <label key={column.id}>
                  열 {columnIndex + 1} 제목
                  <input
                    value={column.title}
                    required
                    maxLength={200}
                    onChange={(event) =>
                      changeTableHeading(block.id, column.id, event.target.value)
                    }
                  />
                </label>
              ))}
            </fieldset>
          ))}
        </details>
      )}
      {structureLocked && (
        <p role="alert">
          지원하지 않는 필수 구조가 있어 이 후보를 검증하거나 활성화할 수 없습니다. 원본 구조를
          수정한 파일로 새로 등록합니다.
        </p>
      )}
      {state.issues.map((item, index) => (
        <p
          key={`${item.code}-${item.field_id ?? index}`}
          className={item.blocking ? 'error' : 'muted'}
          role={item.blocking ? 'alert' : undefined}
        >
          {item.message}
        </p>
      ))}
      {state.questions
        .filter((question) => question.id !== appliedRatio)
        .map((question) => (
          <label key={question.id} htmlFor={`registration-${state.id}-${question.id}`}>
            {question.prompt} {question.required && '(필수)'}
            {question.options.length ? (
              <select
                id={`registration-${state.id}-${question.id}`}
                disabled={!editable || action.busy}
                value={answers[question.id] ?? ''}
                onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
              >
                <option value="">선택</option>
                {question.options.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            ) : (
              <input
                id={`registration-${state.id}-${question.id}`}
                disabled={!editable || action.busy}
                value={answers[question.id] ?? ''}
                maxLength={20000}
                onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
              />
            )}
          </label>
        ))}
      {editable &&
        candidate &&
        ratioQuestion &&
        canConfigureRegistrationRatio(candidate, ratioQuestion) && (
          <RegistrationRatioForm
            candidate={candidate}
            question={ratioQuestion}
            key={ratioQuestion.id}
            onApply={(definition) => {
              setCandidate(definition);
              setAppliedRatio(ratioQuestion.id);
              const next = { ...answers };
              delete next[ratioQuestion.id];
              setAnswers(next);
            }}
          />
        )}
      {ratioUnconfirmed &&
        candidate &&
        ratioQuestion &&
        !canConfigureRegistrationRatio(candidate, ratioQuestion) && (
          <p role="alert">이 작성 항목의 분자·분모를 계산 규칙으로 설정할 수 없습니다.</p>
        )}
      {candidate?.calculation_plan.mode === 'declarative' && (
        <p>
          CSV 계산 규칙과 검증 사례 {candidate.calculation_plan.tests.length}개가 후보에 포함되어
          있습니다.
        </p>
      )}
      <div className="row">
        {editable && candidate && (state.questions.length > 0 || tableBlocks.length > 0) && (
          <button
            type="button"
            disabled={!dirty || !headingsReady || ratioUnconfirmed || action.busy}
            onClick={() =>
              void action.run(
                () =>
                  call('updateTemplateRegistration', {
                    path: id,
                    body: { expected_revision: state.revision, candidate, answers },
                  }),
                structureChanged ? '수정한 구조를 저장했습니다.' : '답변을 저장했습니다.',
              )
            }
          >
            {structureChanged ? '수정 내용 저장' : '답변 저장'}
          </button>
        )}
        {state.status === 'needs_confirmation' && (
          <button
            type="button"
            disabled={!validationPossible || ratioUnconfirmed || action.busy}
            onClick={() => {
              if (!validationPossible) return;
              void action.run(
                () =>
                  call('validateTemplateRegistration', {
                    path: id,
                    body: {
                      expected_revision: state.revision,
                      candidate_digest: validationPossible,
                    },
                  }),
                '검증을 요청했습니다.',
              );
            }}
          >
            양식 검증
          </button>
        )}
        {state.status === 'ready' && (
          <button
            type="button"
            disabled={!activationPossible || action.busy}
            onClick={() => {
              if (!activationPossible) return;
              void action.run(
                () =>
                  call('activateTemplateRegistration', {
                    path: id,
                    body: {
                      expected_revision: state.revision,
                      validated_digest: activationPossible,
                    },
                  }),
                '검증한 양식을 활성화했습니다.',
              );
            }}
          >
            검증한 양식 등록
          </button>
        )}
        {state.status === 'failed' && (
          <button
            type="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(
                () =>
                  call('retryTemplateAnalysis', {
                    path: id,
                    body: { expected_revision: state.revision },
                  }),
                '파일 해석을 다시 요청했습니다.',
              )
            }
          >
            해석 재시도
          </button>
        )}
        {!['active', 'cancelled', 'expired'].includes(state.status) && (
          <button
            type="button"
            className="secondary"
            disabled={action.busy}
            onClick={() =>
              void action.run(
                () =>
                  call('cancelTemplateRegistration', {
                    path: id,
                    body: { expected_revision: state.revision },
                  }),
                '등록 요청을 취소했습니다.',
              )
            }
          >
            등록 취소
          </button>
        )}
      </div>
      {state.preview_file_ref_ids.map((fileId, index) => (
        <span className="file-download-row" key={fileId}>
          <span>미리보기 {index + 1}</span>
          <DownloadButton
            label={`미리보기 ${index + 1} 다운로드`}
            busy={action.busy}
            onClick={() =>
              void action.run(() =>
                download({ id: fileId, filename: `양식 미리보기 ${index + 1}.pdf` }),
              )
            }
          />
        </span>
      ))}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
