'use client';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import {
  ClassificationBadge,
  ClassificationChangePanel,
  ClassificationNotice,
  canDownloadClassifiedFile,
} from '@/features/classification';
import { call } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type {
  ClassificationSummary,
  Document,
  DocumentVersion,
  InputRole,
  VersionDiff,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import {
  Empty,
  FileButton,
  PageMore,
  Panel,
  QueryState,
  Result,
  Status,
  VersionChanges,
} from '@/shared/ui';
import { ClassificationChoice } from '@/shared/ui/ClassificationChoice';
import { ClassificationHelp } from '@/shared/ui/ClassificationHelp';
import { JobStatus } from '@/shared/ui/JobStatus';

import { keyed } from '@/shared/ui/keys';
import { comparableDocumentVersions, summarizeDocumentImpact } from './documentImpactSummary';
import { FileTransferAlert, FileTransferError } from './FileTransferError';
import {
  acceptsCalculationFile,
  addDirectInput,
  type CompanyInputOwner,
  calculationFileExtensions,
} from './upload';

type ChangeImpact = NonNullable<Document['change_impacts']>[number];

export { PcAgent, PcFolders } from './PcFolders';
export { uploadFile } from './upload';

const filePolicy =
  '일반은 기존 권한과 일반 처리 정책을 적용해요. 내부용은 외부 AI 처리 시 데이터 미보존 증빙과 보호 값 검사가 필요하고 전달 대상이 제한돼요. 기밀은 외부 AI 생성·검수와 외부 반출·출력이 금지돼요. 내부 STT와 직접 작성은 허용해요. 미확정 내부용은 등급 확인 전 외부 AI 처리와 전달을 보류해요.';
export function DirectUpload({
  runId,
  inputCount,
  allowStructured = false,
  roles,
  companyOwner,
}: {
  runId: string;
  inputCount: number;
  allowStructured?: boolean;
  roles?: InputRole[];
  companyOwner?: CompanyInputOwner;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [roleId, setRoleId] = useState('');
  const [initialClassification, setInitialClassification] = useState<
    ClassificationSummary['current_classification'] | ''
  >('');
  const [consent, setConsent] = useState(false);
  const action = useAction();
  const availableRoles = roles?.filter((role) => calculationFileExtensions(role).length > 0);
  const selectedRole =
    availableRoles?.find((role) => role.id === roleId) ??
    (availableRoles?.length === 1 ? availableRoles[0] : undefined);
  const acceptedExtensions = selectedRole
    ? calculationFileExtensions(selectedRole)
    : allowStructured
      ? ['.pdf', '.docx', '.txt', '.csv', '.json']
      : ['.pdf', '.docx', '.txt'];
  const invalidRoleFile =
    !!selectedRole && files.some((file) => !acceptsCalculationFile(file.name, selectedRole));
  if (availableRoles?.length === 0) {
    return (
      <div className="stack">
        <p>추가할 수 있는 계산 자료 역할이 없어요.</p>
        <Result error={action.error} notice={action.notice} />
      </div>
    );
  }
  return (
    <div className="stack">
      {availableRoles && (
        <label>
          계산 자료 역할
          <select
            value={selectedRole?.id ?? ''}
            disabled={action.busy}
            onChange={(event) => {
              setRoleId(event.target.value);
              setFiles([]);
            }}
          >
            {!selectedRole && <option value="">역할을 선택하세요</option>}
            {availableRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.display_name || role.id}
                {role.required ? ' (필수)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="recording-options file-options">
        <div className="recording-headings">
          <span>파일 첨부</span>
          <ClassificationHelp
            guidance={filePolicy}
            scope="파일과 추출 결과에 같은 등급을 적용해요."
          />
        </div>
        <div className="recording-choices">
          <label className="file-picker">
            <input
              key={selectedRole?.id ?? 'direct'}
              type="file"
              aria-label="직접 자료 입력"
              multiple={!roles}
              disabled={!!roles && !selectedRole}
              accept={acceptedExtensions.join(',')}
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
            <span className="file-pick-action">
              <svg
                width="21"
                height="21"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <use href="/desk-assets/icons.svg#FileUp" />
              </svg>
              {files.length ? '파일 다시 선택' : '파일 선택'}
            </span>
            <small>
              {acceptedExtensions.map((extension) => extension.slice(1).toUpperCase()).join(' · ')}
              {roles && (
                <>
                  <br />
                  역할당 1개
                </>
              )}
            </small>
          </label>
          <ClassificationChoice
            label="자료 기밀 등급"
            showCode={false}
            value={initialClassification}
            disabled={action.busy}
            onChange={setInitialClassification}
          />
        </div>
      </div>
      {files.length > 0 && (
        <div>
          <strong>전송 전 파일 {files.length}개</strong>
          <ul className="pending-files" aria-label="전송 전 파일">
            {files.map((file) => (
              <li
                key={JSON.stringify([
                  file.name,
                  file.lastModified,
                  file.size,
                  file.webkitRelativePath,
                ])}
              >
                <span>{file.name}</span>
                <small>{Math.ceil(file.size / 1024).toLocaleString('ko-KR')} KB</small>
              </li>
            ))}
          </ul>
        </div>
      )}
      {companyOwner && <p>이 업무에 올린 파일은 회사 소유 자료로 저장돼요.</p>}
      <label className="file-consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>보고서 생성·검수용 파일 전송 동의(서버·승인된 외부 AI)</span>
      </label>
      <button
        type="submit"
        disabled={
          !files.length ||
          !consent ||
          !initialClassification ||
          action.busy ||
          invalidRoleFile ||
          (!!roles && !selectedRole) ||
          inputCount + files.length > 20
        }
        onClick={() => {
          const classification = initialClassification;
          if (!classification) return;
          void action.run(async () => {
            const failures: FileTransferError['failures'] = [];
            for (const file of files) {
              try {
                await addDirectInput(runId, file, {
                  allowStructured,
                  role: selectedRole,
                  companyOwner,
                  initialClassification: classification,
                });
              } catch (e) {
                failures.push({ name: file.name, cause: e });
              }
            }
            setFiles([]);
            if (failures.length) throw new FileTransferError(failures);
          }, '파일 전송을 접수했어요. 본문 추출 상태를 확인해 주세요.');
        }}
      >
        선택 파일 전송{files.length > 0 && ` (${files.length})`}
      </button>
      {invalidRoleFile && <p className="error">선택한 역할에 허용된 파일 형식을 확인하세요.</p>}
      {inputCount + files.length > 20 && <p>자료는 20개까지 선택할 수 있어요.</p>}
      {action.error instanceof FileTransferError ? (
        <FileTransferAlert error={action.error} />
      ) : (
        <Result error={action.error} notice={action.notice} />
      )}
    </div>
  );
}
export function InputList({
  renderProcessing,
  emptyMessage,
  omittedInputs,
  onInputToggle,
  selectionBusy,
  runId,
  editable,
  allowStructured = false,
  roles,
  companyOwner,
}: {
  runId: string;
  editable: boolean;
  renderProcessing?: (inputId: string, detailsOnly: boolean) => ReactNode;
  emptyMessage: string;
  omittedInputs: readonly string[];
  onInputToggle: (id: string, included: boolean) => void;
  selectionBusy: boolean;
  allowStructured?: boolean;
  roles?: InputRole[];
  companyOwner?: CompanyInputOwner;
}) {
  const query = useApi('listInputs', { path: { run_id: runId }, query: { limit: 100 } });
  const action = useAction();
  const recordings = query.data?.items.filter((item) => item.source_kind === 'recording') ?? [];
  const [retryClassifications, setRetryClassifications] = useState<
    Record<string, ClassificationSummary['current_classification'] | ''>
  >({});
  return (
    <QueryState query={query}>
      {query.data?.items.map((item) => {
        const fileError = item.source_kind !== 'recording' && item.error;
        const processing = renderProcessing?.(item.id, !!fileError);
        const isRecording = item.source_kind === 'recording';
        const numberedRecording = isRecording && recordings.length > 1;
        const included = item.status !== 'excluded' && !omittedInputs.includes(item.id);
        const recordingLabel = numberedRecording ? `녹음 자료 ${recordings.indexOf(item) + 1}` : '';
        const inputLabel =
          recordingLabel ||
          item.client_filename ||
          item.external_id ||
          {
            recording: '녹음 자료',
            direct: '직접 올린 파일',
            pc: 'PC 폴더',
            drive: 'Google Drive',
            company_library: '회사 자료',
          }[item.source_kind];
        const role = roles?.find((entry) => entry.id === item.role_id);
        const confirmed = item.classification.confirmation_state === 'confirmed';
        const retryLevel = confirmed
          ? item.classification.current_classification
          : retryClassifications[item.id];
        const fileExtensions = role
          ? calculationFileExtensions(role).join(',')
          : allowStructured
            ? '.pdf,.docx,.txt,.csv,.json'
            : '.pdf,.docx,.txt';
        const recovery = editable && included && item.status === 'failed' && (
          <div className="row">
            {item.source_kind === 'direct' ? (
              <>
                {!confirmed && (
                  <ClassificationChoice
                    label="교체 파일 기밀 등급"
                    showCode={false}
                    value={retryLevel ?? ''}
                    disabled={action.busy || selectionBusy}
                    onChange={(level) =>
                      setRetryClassifications((current) => ({ ...current, [item.id]: level }))
                    }
                  />
                )}
                <input
                  type="file"
                  hidden
                  id={`replace-${item.id}`}
                  accept={fileExtensions}
                  disabled={!retryLevel || action.busy || selectionBusy}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (!file || !retryLevel || action.busy || selectionBusy) return;
                    void action.run(async () => {
                      await addDirectInput(runId, file, {
                        existing: item,
                        allowStructured,
                        role,
                        companyOwner,
                        initialClassification: retryLevel,
                      });
                    });
                  }}
                />
                <button
                  type="button"
                  disabled={!retryLevel || action.busy || selectionBusy}
                  onClick={() => document.getElementById(`replace-${item.id}`)?.click()}
                >
                  다시 올리기
                </button>
              </>
            ) : (
              <button
                type="submit"
                disabled={action.busy}
                onClick={() =>
                  void action.run(() =>
                    call('resolveInput', {
                      path: { input_id: item.id },
                      body: { action: 'retry' },
                    }),
                  )
                }
              >
                {item.source_kind === 'recording' ? '다시 전사하기' : '다시 가져오기'}
              </button>
            )}
          </div>
        );
        return (
          <div className="item" key={item.id}>
            <div className="row">
              <strong>{inputLabel}</strong>
              {item.role_id && <span>자료 역할 {role?.display_name || item.role_id}</span>}
              {!fileError &&
                !processing &&
                item.status !== 'valid' &&
                item.status !== 'excluded' && <Status value={item.status} />}

              <input
                type="checkbox"
                className="include-input"
                aria-label={`${inputLabel} 보고서에 포함`}
                checked={included}
                disabled={
                  !editable ||
                  selectionBusy ||
                  action.busy ||
                  !['valid', 'failed'].includes(item.status)
                }
                onChange={(e) => onInputToggle(item.id, e.target.checked)}
              />
            </div>
            {fileError ? (
              <details className="file-status">
                <summary>
                  <JobStatus
                    state={
                      fileError.code === 'RESULT_UNKNOWN'
                        ? 'unknown'
                        : item.source_kind === 'direct'
                          ? 'failed'
                          : 'blocked'
                    }
                  />
                </summary>
                <div className="error file-issue">
                  <p>{getSafeErrorMessage(fileError.code, fileError.message)}</p>
                  <div className="issue-controls">
                    <details>
                      <summary>오류 상세</summary>
                      <p>
                        {fileError.code} · 요청 ID {fileError.request_id}
                      </p>
                      {processing}
                    </details>
                    {recovery}
                  </div>
                </div>
              </details>
            ) : (
              <>
                {item.error && (
                  <div className="error">
                    {getSafeErrorMessage(item.error.code, item.error.message)}
                    {item.error.code !== 'RESULT_UNKNOWN' && <> · {item.error.code}</>}
                  </div>
                )}
                {processing}
              </>
            )}
            {item.transcript_id && <TranscriptView id={item.transcript_id} />}
            {!fileError && recovery}
          </div>
        );
      })}
      {!query.data?.items.length && <Empty text={emptyMessage} />}
      <Result error={action.error} notice={action.notice} />
    </QueryState>
  );
}
export function TranscriptView({ id }: { id: string }) {
  const q = useApi('getTranscript', { path: { transcript_id: id } });
  return (
    <details>
      <summary>읽기 전용 전사 근거</summary>
      <QueryState query={q}>
        {q.data && (
          <>
            <Status value={q.data.status} />
            <ClassificationBadge classification={q.data.classification} />
            <ClassificationNotice classification={q.data.classification} />
            <h3>전사 원문</h3>
            <p className="section-text">{q.data.raw_text}</p>
            <h3>자동 보정</h3>
            <p className="section-text">{q.data.corrected_text}</p>
            {keyed(q.data.segments).map(({ value: s, key }) => (
              <p key={key}>
                {s.start_ms / 1000}~{s.end_ms / 1000}초 · {s.corrected_text}
              </p>
            ))}
          </>
        )}
      </QueryState>
    </details>
  );
}
export function Documents({ onReport }: { onReport?: (id: string) => void } = {}) {
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<Document>();
  const [selectedId, setSelectedId] = useState<string>();
  const q = usePagedApi('listDocuments', { query: { q: text, limit: 100 } });
  const queryClient = useQueryClient();
  const documentItems = q.data?.items;
  const selectedDocument =
    selectedId && !q.isError
      ? documentItems?.find((document) => document.id === selectedId)
      : undefined;

  useEffect(() => {
    if (!selectedId || q.isPending || q.isRefetching) return;

    const latestDocument = documentItems?.find((document) => document.id === selectedId);
    if (!q.isError && latestDocument) return;

    const versionsKey = ['listDocumentVersions', { document_id: selectedId }];
    void queryClient.cancelQueries({ queryKey: versionsKey }).then(() => {
      queryClient.removeQueries({ queryKey: versionsKey });
    });
    setSelected(undefined);
    setSelectedId(undefined);
  }, [documentItems, q.isError, q.isPending, q.isRefetching, queryClient, selectedId]);

  const isVerifyingSelection =
    !!selectedId && (q.isPending || q.isRefetching || q.isError || !selectedDocument);
  return (
    <Panel title="원본 자료 및 변경 추적">
      <label>
        제목 검색
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <QueryState query={q}>
        {q.data?.items.map((d) => (
          <div className="item" key={d.id}>
            <button
              type="submit"
              className="secondary"
              onClick={() => {
                setSelected(d);
                setSelectedId(d.id);
              }}
            >
              {d.title}
            </button>{' '}
            <ClassificationBadge classification={d.classification} />
            <ClassificationNotice classification={d.classification} />
            {d.tracked && '추적 중'}
            {(d.change_impacts?.length || 0) > 0 && (
              <p className="notice">영향받은 보고서 버전 {d.change_impacts?.length}개</p>
            )}
          </div>
        ))}
        {!q.data?.items.length && <Empty />}
        <PageMore query={q} />
      </QueryState>
      {selectedId && selected && (
        <div data-testid="selected-document-detail" hidden={isVerifyingSelection}>
          <DocumentDetail key={selectedId} doc={selectedDocument ?? selected} onReport={onReport} />
        </div>
      )}
    </Panel>
  );
}
function ChangeImpacts({
  doc,
  versions,
  isComparing,
  onReport,
  onCompare,
}: {
  doc: Document;
  versions: DocumentVersion[];
  isComparing: boolean;
  onReport?: (id: string) => void;
  onCompare: (leftId: string, rightId: string) => void;
}) {
  if (!doc.change_impacts?.length) return null;
  return (
    <section className="notice">
      <h4>원본 변경 영향 후보</h4>
      <p>이전 버전의 보고서 내용과 승인은 그대로 유지됩니다. 변경 내용을 직접 확인하세요.</p>
      {doc.change_impacts.map((impact) => (
        <ChangeImpactCard
          key={impact.revision_id}
          impact={impact}
          versions={versions}
          isComparing={isComparing}
          onReport={onReport}
          onCompare={onCompare}
        />
      ))}
    </section>
  );
}

function ChangeImpactCard({
  impact,
  versions,
  isComparing,
  onReport,
  onCompare,
}: {
  impact: ChangeImpact;
  versions: DocumentVersion[];
  isComparing: boolean;
  onReport?: (id: string) => void;
  onCompare: (leftId: string, rightId: string) => void;
}) {
  const revision = useApi('getRevision', { path: { revision_id: impact.revision_id } });
  const summary = summarizeDocumentImpact(impact, versions, revision.data);
  const comparisonVersions = comparableDocumentVersions(impact, versions);
  const latestVersionExists = versions.some((version) => version.id === impact.latest_version_id);
  const canCompare = latestVersionExists && comparisonVersions.length > 0;

  return (
    <div className="item">
      <p>
        {revision.isError ? '보고서 버전 정보 확인 불가' : summary.report} · 사용 원본{' '}
        {summary.usedVersions} → 현재 {summary.latestVersion}
      </p>
      <p>
        변경 항목: {summary.affectedSections.join(', ')} · 후속 업무: {summary.followups.join(', ')}
      </p>
      <div className="row">
        {onReport && (
          <button type="submit" className="secondary" onClick={() => onReport(impact.report_id)}>
            보고서 열기
          </button>
        )}
        {canCompare ? (
          comparisonVersions.map((version) => (
            <button
              type="submit"
              className="secondary"
              key={version.id}
              disabled={isComparing}
              onClick={() => onCompare(version.id, impact.latest_version_id)}
            >
              v{version.version_no}와 현재 버전 비교
            </button>
          ))
        ) : (
          <button type="submit" className="secondary" disabled>
            변경 전후 비교
          </button>
        )}
      </div>
    </div>
  );
}
function DocumentDetail({ doc, onReport }: { doc: Document; onReport?: (id: string) => void }) {
  const versions = usePagedApi('listDocumentVersions', {
    path: { document_id: doc.id },
    query: { limit: 100 },
  });
  const action = useAction();
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [diff, setDiff] = useState<VersionDiff>();
  const [classificationNotice, setClassificationNotice] = useState('');
  const [classificationRefreshError, setClassificationRefreshError] = useState('');
  const compareVersions = (leftId: string, rightId: string) => {
    setLeft(leftId);
    setRight(rightId);
    setDiff(undefined);
    void action.run(async () => {
      const result = await call('diffDocument', {
        path: { document_id: doc.id },
        query: { left_id: leftId, right_id: rightId },
      });
      setDiff(result);
    });
  };
  const currentDiff = diff?.left_id === left && diff.right_id === right ? diff : undefined;
  return (
    <div className="subtle">
      <h3>{doc.title}</h3>
      {classificationNotice && (
        <p className="notice" role="status">
          {classificationNotice}
        </p>
      )}
      {classificationRefreshError && (
        <p className="error" role="alert">
          {classificationRefreshError}
        </p>
      )}
      <section aria-label="문서 기밀 등급">
        <ClassificationBadge classification={doc.classification} />
        <ClassificationNotice classification={doc.classification} />
        <ClassificationChangePanel
          resourceType="document"
          resourceId={doc.id}
          classification={doc.classification}
          onRequestStart={() => {
            setClassificationNotice('');
            setClassificationRefreshError('');
          }}
          onRequestAccepted={setClassificationNotice}
          onRefreshFailure={setClassificationRefreshError}
        />
      </section>
      <ChangeImpacts
        doc={doc}
        versions={versions.data?.items || []}
        isComparing={action.busy}
        onReport={onReport}
        onCompare={compareVersions}
      />
      <button
        type="submit"
        className="secondary"
        onClick={() =>
          void action.run(() =>
            call('setTracking', { path: { document_id: doc.id }, body: { tracked: !doc.tracked } }),
          )
        }
      >
        {doc.tracked ? '추적 해제' : '중요 문서 추적'}
      </button>
      <p className="muted">
        Drive 60초, 활성 PC 브라우저 30초 목표. 권한·접속 상태에 따라 감지가 제한됩니다.
      </p>
      <QueryState query={versions}>
        {versions.data?.items.map((v) => (
          <div className="item" key={v.id}>
            v{v.version_no} · 보존 {v.expires_at}
            <div className="row">
              {!canDownloadClassifiedFile(doc.classification) ? (
                <span className="muted" role="status">
                  {doc.classification.confirmation_state === 'unconfirmed'
                    ? '등급 확인이 끝날 때까지 원본 파일 다운로드가 제한됩니다.'
                    : doc.classification.effective_classification === 'L3'
                      ? 'L3 기밀 문서의 버전 파일 다운로드는 제한됩니다.'
                      : 'L2 내부용 문서의 파일 다운로드는 제한됩니다.'}
                </span>
              ) : (
                <FileButton file={v.file} />
              )}
              <button
                type="submit"
                className="secondary"
                disabled={action.busy || !v.file}
                onClick={() => {
                  if (
                    confirm('서비스 내부에 새 원본 버전을 만듭니다. 외부 원본은 변경되지 않습니다.')
                  )
                    void action.run(() =>
                      call('restoreDocument', {
                        path: { document_id: doc.id },
                        body: {
                          source_version_id: v.id,
                          expected_latest_id: doc.latest_version_id,
                        },
                      }),
                    );
                }}
              >
                내부 복원
              </button>
            </div>
          </div>
        ))}
        <PageMore query={versions} />
        <div className="field-row">
          {[
            [left, setLeft, '이전'],
            [right, setRight, '이후'],
          ].map(([value, set, label]) => (
            <label key={String(label)}>
              {String(label)} 버전
              <select
                value={String(value)}
                disabled={action.busy}
                onChange={(e) => {
                  setDiff(undefined);
                  if (typeof set === 'function') set(e.target.value);
                }}
              >
                <option value="">선택</option>
                {versions.data?.items.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version_no}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button
          type="submit"
          disabled={!left || !right || left === right || action.busy}
          onClick={() => compareVersions(left, right)}
        >
          비교
        </button>
      </QueryState>
      {currentDiff && (
        <>
          <p className="notice">
            v{versions.data?.items.find((version) => version.id === left)?.version_no ?? '?'} → v
            {versions.data?.items.find((version) => version.id === right)?.version_no ?? '?'}
          </p>
          <VersionChanges diff={currentDiff} />
        </>
      )}
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}
