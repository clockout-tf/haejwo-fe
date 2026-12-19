'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  ClassificationBadge,
  ClassificationChangePanel,
  ClassificationNotice,
  canDownloadClassifiedFile,
} from '@/features/classification';
import { ApiError, call } from '@/shared/api/client';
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
import { classificationPolicyGuidance } from '@/shared/ui/classification-policy';
import { keyed } from '@/shared/ui/keys';
import { comparableDocumentVersions, summarizeDocumentImpact } from './documentImpactSummary';
import {
  acceptsCalculationFile,
  addDirectInput,
  type CompanyInputOwner,
  calculationFileExtensions,
} from './upload';

type ChangeImpact = NonNullable<Document['change_impacts']>[number];

export { PcAgent, PcFolders } from './PcFolders';
export { uploadFile } from './upload';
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
        <p>추가할 수 있는 계산 자료 역할이 없습니다.</p>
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
                {role.id}
                {role.required ? ' (필수)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      <ClassificationChoice
        label="자료 기밀 등급"
        value={initialClassification}
        disabled={action.busy}
        onChange={setInitialClassification}
      />
      <p className="muted">
        선택한 등급은 파일과 추출 결과에 적용됩니다. {classificationPolicyGuidance}
      </p>
      <label>
        직접 자료 입력 (
        {acceptedExtensions.map((extension) => extension.slice(1).toUpperCase()).join(', ')})
        <input
          key={selectedRole?.id ?? 'direct'}
          type="file"
          multiple={!roles}
          disabled={!!roles && !selectedRole}
          accept={acceptedExtensions.join(',')}
          onChange={(e) => setFiles(Array.from(e.target.files || []))}
        />
      </label>
      {companyOwner && <p>이 업무에 올린 파일은 회사 소유 자료로 저장됩니다.</p>}
      <label>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        선택 자료를 보고서 생성·검수를 위해 서버 및 승인된 외부 AI로 전송하는 데 동의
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
            const failures: string[] = [];
            for (const file of files) {
              try {
                await addDirectInput(runId, file, {
                  allowStructured,
                  role: selectedRole,
                  companyOwner,
                  initialClassification: classification,
                });
              } catch (e) {
                failures.push(`${file.name}: ${e instanceof Error ? e.message : '실패'}`);
              }
            }
            setFiles([]);
            if (failures.length) throw new ApiError(failures.join('\n'));
          }, '업로드 연결 요청을 접수했습니다. 본문 추출 상태를 확인하세요.');
        }}
      >
        선택 파일 전송 ({files.length})
      </button>
      {invalidRoleFile && <p className="error">선택한 역할에 허용된 파일 형식을 확인하세요.</p>}
      {inputCount + files.length > 20 && <p>선택 자료는 최대 20개입니다.</p>}
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}
export function InputList({
  omittedRecordings,
  onRecordingToggle,
  selectionBusy,
  runId,
  editable,
  allowStructured = false,
  roles,
  companyOwner,
}: {
  runId: string;
  editable: boolean;
  omittedRecordings: readonly string[];
  onRecordingToggle: (id: string, included: boolean) => void;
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
        const isRecording = item.source_kind === 'recording';
        const numberedRecording = isRecording && recordings.length > 1;
        const included = item.status !== 'excluded' && !omittedRecordings.includes(item.id);
        const recordingLabel = numberedRecording ? `녹음 자료 ${recordings.indexOf(item) + 1}` : '';
        const role = roles?.find((entry) => entry.id === item.role_id);
        const fileExtensions = role
          ? calculationFileExtensions(role).join(',')
          : allowStructured
            ? '.pdf,.docx,.txt,.csv,.json'
            : '.pdf,.docx,.txt';
        return (
          <div className="item" key={item.id}>
            <div className="row">
              <strong>
                {recordingLabel ||
                  item.client_filename ||
                  item.external_id ||
                  {
                    recording: '녹음 자료',
                    direct: '직접 올린 파일',
                    pc: 'PC 폴더',
                    drive: 'Google Drive',
                    company_library: '회사 자료',
                  }[item.source_kind]}
              </strong>
              {item.role_id && <span>자료 역할 {item.role_id}</span>}
              {(!isRecording || item.status !== 'valid') && <Status value={item.status} />}
              {isRecording && (
                <input
                  type="checkbox"
                  className="include-recording"
                  aria-label={`${recordingLabel || '녹음 자료'} 보고서에 포함`}
                  checked={included}
                  disabled={
                    !editable ||
                    selectionBusy ||
                    action.busy ||
                    !['valid', 'failed'].includes(item.status)
                  }
                  onChange={(e) => onRecordingToggle(item.id, e.target.checked)}
                />
              )}
            </div>
            {item.error && (
              <p className="error">
                {getSafeErrorMessage(item.error.code, item.error.message)}
                {(item.source_kind !== 'recording' || item.error.code !== 'RESULT_UNKNOWN') && (
                  <> · {item.error.code}</>
                )}
              </p>
            )}
            {item.transcript_id && <TranscriptView id={item.transcript_id} />}
            {editable && included && item.status === 'failed' && (
              <div className="row">
                {item.source_kind === 'direct' ? (
                  <div className="stack">
                    <ClassificationChoice
                      label="재확보 자료 기밀 등급"
                      value={retryClassifications[item.id] ?? ''}
                      disabled={action.busy}
                      onChange={(level) =>
                        setRetryClassifications((current) => ({ ...current, [item.id]: level }))
                      }
                    />
                    <p className="muted">{classificationPolicyGuidance}</p>
                    <label>
                      다시 올릴 파일
                      <input
                        type="file"
                        accept={fileExtensions}
                        disabled={!retryClassifications[item.id] || action.busy}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          const initialClassification = retryClassifications[item.id];
                          if (
                            f &&
                            initialClassification &&
                            window.confirm('선택한 파일을 다시 올릴까요?')
                          )
                            void action.run(async () => {
                              await call('resolveInput', {
                                path: { input_id: item.id },
                                body: { action: 'retry' },
                              });
                              await addDirectInput(runId, f, {
                                existing: item,
                                allowStructured,
                                role,
                                companyOwner,
                                initialClassification,
                              });
                            });
                        }}
                      />
                    </label>
                  </div>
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
                    {item.source_kind === 'recording' ? '다시 전사하기' : '자료 다시 가져오기'}
                  </button>
                )}
              </div>
            )}
            {editable && !isRecording && item.status === 'failed' && (
              <button
                type="button"
                className="secondary"
                disabled={action.busy}
                onClick={() => {
                  if (
                    window.confirm(
                      '이 자료를 보고서에서 뺄까요? 제외한 자료는 보고서 작성에 사용되지 않습니다.',
                    )
                  )
                    void action.run(() =>
                      call('resolveInput', {
                        path: { input_id: item.id },
                        body: { action: 'exclude' },
                      }),
                    );
                }}
              >
                보고서에서 제외
              </button>
            )}
          </div>
        );
      })}
      {!query.data?.items.length && <Empty text="선택한 자료가 없습니다." />}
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
