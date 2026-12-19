'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { DriveStep } from 'driver.js';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { FlowPracticeGuide, useFlowPracticeNavigation, useSession } from '@/features/auth';
import {
  ClassificationBadge,
  ClassificationChangePanel,
  ClassificationNotice,
} from '@/features/classification';
import { TranscriptView } from '@/features/document';
import { ApiError, call } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type {
  EditableBodyV2,
  EditDraft,
  EditSession,
  Finding,
  Followup,
  LegacyEditDraft,
  Report,
  ReportSection,
  Revision,
  SourceRef,
  VersionDiff,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { walkPages } from '@/shared/api/pagination';
import { validate } from '@/shared/api/schema';
import {
  AiErrorGuidance,
  Empty,
  ErrorState,
  FileButton,
  PageMore,
  Panel,
  QueryState,
  Result,
  Status,
  VersionChanges,
} from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { keyed } from '@/shared/ui/keys';
import { ReportProgress } from '@/shared/ui/ReportProgress';
import { ReviewerPicker } from '@/shared/ui/ReviewerPicker';
import { BoundDocumentView } from './BoundDocumentView';
import { CompanyPcOutputPicker } from './CompanyPcOutputPicker';
import { canDownloadClassifiedFile } from './classification-output-policy';
import { canSelectCompanyPcOutput, selectCompanyPcOutput } from './company-report-pc-output';
import { DeliveryEditor } from './DeliveryEditor';
import { DraftSource, sourceLocation } from './DraftSource';
import { FollowupsEditor } from './FollowupsEditor';
import { makeEditableFlow } from './flow-document-edit';
import { PersonalCompletion } from './PersonalCompletion';
import type { ReportEditorSection, ReportPanelStage } from './review-request-preparation';
import {
  canPrepareReviewOutput,
  openFollowupEditor,
  prepareConfirmedFollowups,
  reviewRequestPreparation,
} from './review-request-preparation';

export type { ReportPanelStage } from './review-request-preparation';

const reportDraftPracticeSteps: DriveStep[] = [
  {
    element: '#flow-practice-report-edit',
    advanceOn: 'click',
    popover: {
      title: '보고서 수정을 시작하세요',
      description: '편집을 열면 본문, 전달 대상, 후속 업무를 같은 화면에서 수정할 수 있습니다.',
      side: 'top' as const,
    },
  },
  {
    element: '#flow-practice-editor-body',
    waitForElement: 3000,
    popover: {
      title: '보고서 본문을 직접 수정하세요',
      description:
        '문서 안의 제목·본문·표를 선택해 실제 내용을 수정합니다. 입력은 임시본에 자동 저장되며, 검토 전에는 정식 버전을 확정해야 합니다.',
      side: 'right' as const,
    },
  },
  {
    element: '[data-flow-practice="delivery-tab"]',
    advanceOn: 'click',
    popover: {
      title: '전달 대상을 설정하세요',
      description:
        '전달 대상 옆의 추가를 눌러 Flow 수신자를 지정합니다. 대상 변경 뒤에는 새 검토와 승인이 필요합니다.',
      side: 'bottom' as const,
    },
  },
  {
    element: '#flow-practice-delivery-editor',
    popover: {
      title: '실습 수신자를 지정하세요',
      description: '이메일을 입력하고 공개할 보고서 항목을 선택하세요.',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-recipient-email',
    waitForElement: 3000,
    popover: {
      title: '받는 사람 이메일을 입력하세요',
      description:
        '가상 수신 계정 주소 recipient@example.test를 입력하고 공개 범위를 확인하세요. 수신 대상이 저장되어야 승인 뒤 받은 보고서에 표시됩니다.',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-recipient-visibility',
    popover: {
      title: '수신자에게 공개할 항목을 고르세요',
      description:
        '보고서에서 전달해도 되는 항목을 선택합니다. 원문 근거와 내부 메모는 공개 범위에 포함하지 않아도 됩니다.',
      side: 'right' as const,
    },
  },
  {
    element: '[data-flow-practice="followups-panel"]',
    popover: {
      title: '완료 증빙 조건을 정하세요',
      description:
        '할 일과 확인 방식을 입력합니다. 새 업무는 Flow 수신 계정이 담당자로 자동 지정됩니다. 조건이 갖춰지면 저장 뒤 검토·승인 단계로 이동합니다.',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-followup-key',
    waitForElement: 3000,
    popover: {
      title: '후속 업무를 식별할 키를 입력하세요',
      description: '보고서 안에서 중복되지 않는 짧은 키를 입력합니다. 예: flow-evidence-1',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-followup-description',
    popover: {
      title: '수신자가 할 일을 적으세요',
      description:
        '무엇을 완료해야 하는지 한 문장으로 적습니다. 이 문구가 수신자의 증빙 목록에 표시됩니다.',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-followup-recipient',
    popover: {
      title: '담당자가 Flow 수신자인지 확인하세요',
      description:
        '처음 추가한 후속 업무는 수신 역할 계정이 기본 담당자입니다. 버튼이 활성화되어 있으면 눌러 이 계정으로 배정하세요.',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-followup-condition',
    waitForElement: 3000,
    popover: {
      title: '제출 완료 조건을 적으세요',
      description:
        '증빙 조건에는 무엇을 제출하면 완료인지 적습니다. 기본 판정 방식은 제출 여부를 확인합니다.',
      side: 'right' as const,
    },
  },
  {
    element: '#flow-practice-save-draft',
    advanceOn: 'click',
    popover: {
      title: '수정한 버전을 저장하세요',
      description: '정식 버전을 확정하면 검토 요청 준비 단계로 이동할 수 있습니다.',
      side: 'top' as const,
    },
  },
  {
    element: '#flow-practice-next-stage',
    advanceOn: 'click',
    popover: {
      title: '검토 요청 준비로 이동하세요',
      description:
        '검토자를 지정하고 PDF를 준비한 다음 요청을 보내면 검토자 화면에 실제 업무가 나타납니다.',
      side: 'top' as const,
    },
  },
];

const reportEditorPracticeSteps = reportDraftPracticeSteps.slice(1);

function createReportPracticeSteps({
  editing,
  hasDelivery,
  hasFollowup,
  hasEvidenceCondition,
}: {
  editing: boolean;
  hasDelivery: boolean;
  hasFollowup: boolean;
  hasEvidenceCondition: boolean;
}): DriveStep[] {
  if (!editing) return [...reportDraftPracticeSteps];
  const steps = [...reportEditorPracticeSteps];
  const deliveryTargets = new Set([
    '[data-flow-practice="delivery-tab"]',
    '#flow-practice-delivery-editor',
    '#flow-practice-recipient-email',
    '#flow-practice-recipient-visibility',
  ]);
  if (!hasDelivery) {
    steps.splice(
      0,
      steps.length,
      ...steps.filter((step) => !deliveryTargets.has(String(step.element))),
    );
  }

  if (hasDelivery)
    steps.splice(
      steps.findIndex((step) => step.element === '[data-flow-practice="followups-panel"]'),
      0,
      {
        element: '#apply-draft-recipients',
        advanceOn: 'click',
        popover: {
          title: '전달 대상을 적용하세요',
          description: '초안에 전달 대상을 반영합니다.',
          side: 'top',
        },
      },
    );
  if (!hasFollowup) {
    const keyStep = steps.findIndex((step) => step.element === '#flow-practice-followup-key');
    steps.splice(keyStep, 0, {
      element: '#flow-practice-followup-add',
      advanceOn: 'click',
      popover: {
        title: '후속 업무를 추가하세요',
        description: '후속 업무 추가를 누르면 식별 키와 할 일, 제출 조건을 입력할 수 있습니다.',
        side: 'right',
      },
    });
  }

  if (hasFollowup) {
    steps.splice(
      steps.findIndex((step) => step.element === '#flow-practice-followup-key'),
      0,
      {
        element: '#flow-practice-followup-edit',
        advanceOn: 'click',
        popover: {
          title: '후속 업무를 여세요',
          description: '첫 업무 옆의 수정을 누르세요.',
          side: 'left',
        },
      },
    );
  }
  steps.splice(
    steps.findIndex((step) => step.element === '#flow-practice-save-draft'),
    0,
    {
      element: '#flow-practice-apply-followup',
      advanceOn: 'click',
      popover: {
        title: '후속 업무를 반영하세요',
        description: '입력한 내용을 초안에 반영합니다.',
        side: 'top',
      },
    },
  );
  if (!hasEvidenceCondition) {
    const conditionStep = steps.findIndex(
      (step) => step.element === '#flow-practice-followup-condition',
    );
    steps.splice(conditionStep, 0, {
      element: '#flow-practice-followup-add-condition',
      advanceOn: 'click',
      popover: {
        title: '증빙 조건을 추가하세요',
        description:
          '증빙 조건 추가를 누른 뒤 제출 완료로 볼 내용을 적습니다. 추가 정보 입력 항목은 실습에 필요하지 않으면 비워 둡니다.',
        side: 'right',
      },
    });
  }

  return steps;
}

const findingKindLabels: Record<Finding['kind'], string> = {
  duplicate: '중복 가능성',
  missing: '누락 정보',
  contradiction: '상충 가능성',
  uncertain: '원문 확인',
  link_warning: '외부 링크 확인',
  instruction_warning: 'AI 지시 인용',
  sensitive_warning: '보호 정보 확인 필요',
};

function DocumentEvidence({ source, draft }: { source: SourceRef; draft?: boolean }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ['documentEvidence', source.version_id],
    enabled: open,
    retry: false,
    queryFn: async ({ signal }) => {
      for await (const doc of walkPages('listDocuments', { query: { limit: 100 } }, signal)) {
        for await (const version of walkPages(
          'listDocumentVersions',
          { path: { document_id: doc.id }, query: { limit: 100 } },
          signal,
        )) {
          if (version.id === source.version_id)
            return {
              title: doc.title,
              version,
              latestVersionId: doc.latest_version_id,
              classification: doc.classification,
            };
        }
      }
      throw new ApiError('근거 버전이 만료되었거나 조회 권한이 없습니다.');
    },
  });
  return (
    <div>
      <button type="button" className="secondary" onClick={() => setOpen((value) => !value)}>
        {open ? '근거 닫기' : draft ? '원본 확인' : '허용 원본 열기'}
      </button>
      {open && (
        <QueryState query={query}>
          {query.data && (
            <div>
              <p>
                {query.data.title} · v{query.data.version.version_no} ·{' '}
                {draft ? sourceLocation(source.locator) : source.locator}
              </p>
              <ClassificationBadge classification={query.data.classification} />
              <ClassificationNotice classification={query.data.classification} />
              {query.data.latestVersionId &&
                query.data.latestVersionId !== query.data.version.id && (
                  <p className="notice">
                    원본의 새 버전이 있습니다. 이 보고서의 근거는 기존 버전으로 유지됩니다.
                  </p>
                )}
              {!canDownloadClassifiedFile(query.data.classification) ? (
                <p className="muted" role="status">
                  {query.data.classification.confirmation_state === 'unconfirmed'
                    ? '등급 확인이 끝날 때까지 원문 근거 파일 다운로드가 제한됩니다.'
                    : query.data.classification.effective_classification === 'L3'
                      ? 'L3 기밀 원본의 보고서 근거 파일 다운로드는 제한됩니다.'
                      : 'L2 내부용 원본의 파일 다운로드는 제한됩니다.'}
                </p>
              ) : (
                <>
                  {draft && query.data.version.file && (
                    <DraftSource
                      key={query.data.version.file.id}
                      file={query.data.version.file}
                      locator={source.locator}
                    />
                  )}
                  <FileButton file={query.data.version.file} />
                  {!draft && (
                    <p className="muted">
                      원본 다운로드로 읽기 전용 근거를 확인하세요. 자동 위치 이동은 지원하지
                      않습니다.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </QueryState>
      )}
    </div>
  );
}
export function EvidenceRefs({
  draft = false,
  refs,
  summary = `원문 근거 ${refs.length}개`,
}: {
  draft?: boolean;
  refs: SourceRef[];
  summary?: string;
}) {
  return (
    <details>
      <summary>{summary}</summary>
      {keyed(refs).map(({ value: r, key }) => (
        <div className="item" key={key}>
          {draft ? (
            <strong>
              {r.kind === 'transcript' ? '녹음' : '문서'} · {sourceLocation(r.locator)}
            </strong>
          ) : (
            <>
              {r.kind} · {r.locator} · {r.version_id}
            </>
          )}
          {r.kind === 'transcript' ? (
            <TranscriptView id={r.version_id} />
          ) : (
            <DocumentEvidence source={r} draft={draft} />
          )}
        </div>
      ))}
    </details>
  );
}
function ReportTables({ tables }: { tables: NonNullable<ReportSection['tables']> }) {
  return (
    <>
      {keyed(tables).map(({ value: table, key }, i) => (
        <div key={key} style={{ overflowX: 'auto' }}>
          <table className="report-table">
            <caption>보고서 표 {i + 1}</caption>
            <thead>
              <tr>
                {keyed(table.headers).map(({ value: header, key }) => (
                  <th key={key} scope="col">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keyed(table.rows).map(({ value: row, key }) => (
                <tr key={key}>
                  {keyed(row).map(({ value: cell, key }) => (
                    <td key={key}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
export function RevisionView({
  revision,
  showHeading = true,
  showSupportingContent = true,
}: {
  revision: Revision;
  showHeading?: boolean;
  showSupportingContent?: boolean;
}) {
  const timezone = useSession()?.timezone;
  const legacySections = revision.body && 'sections' in revision.body ? revision.body.sections : [];
  const followups = revision.body?.followups ?? [];
  return (
    <article className="report-sheet">
      {showHeading && !revision.document?.print_layout?.header_text && <h2>{revision.title}</h2>}
      <p className="muted">
        {revision.display_label || `v${revision.version_no}`} · 보존 기한{' '}
        <DateTime value={revision.expires_at} timezone={timezone} />
      </p>
      {revision.recalculation_blocked_reason === 'source_unavailable' && (
        <p role="status">
          생성에 사용한 원본이 만료되었거나 삭제되어 같은 자료로 재계산할 수 없습니다.
        </p>
      )}
      {revision.document && (
        <BoundDocumentView
          document={revision.document}
          title={revision.title}
          provenance={
            revision.body && 'body_format' in revision.body
              ? revision.body.data.provenance
              : undefined
          }
        />
      )}
      {legacySections
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((s) => (
          <section key={s.id} className="report-section">
            <h3>{s.title}</h3>
            <p className="section-text">{s.text}</p>
            <ReportTables tables={s.tables || []} />
            {showSupportingContent && <EvidenceRefs refs={s.source_refs} />}
          </section>
        ))}
      {showSupportingContent && followups.length > 0 && <h3>후속 업무 및 확정값</h3>}
      {showSupportingContent &&
        followups.map((f) => (
          <div className="item" key={f.action_key}>
            {f.description}
            <p>
              {f.assignee_id ? '담당자 지정됨' : '담당자 확인 필요'} · 마감{' '}
              {f.deadline_at ? <DateTime value={f.deadline_at} timezone={timezone} /> : '확인 필요'}
            </p>
            <p>{f.conditions?.description || '증빙 조건 확인 필요'}</p>
          </div>
        ))}
    </article>
  );
}

function revisionSourceRefs(revision: Revision): SourceRef[] {
  const body = revision.body;
  if (!body) return [];
  const refs =
    'body_format' in body
      ? [
          ...Object.values(body.data.provenance).flatMap((evidence) =>
            evidence.kind === 'direct' ? evidence.refs : [],
          ),
          ...body.followups.flatMap((followup) => followup.source_refs ?? []),
        ]
      : [
          ...body.sections.flatMap((section) => section.source_refs),
          ...body.followups.flatMap((followup) => followup.source_refs ?? []),
        ];
  const unique = new Map<string, SourceRef>();
  for (const ref of refs) {
    const key = [ref.kind, ref.version_id, ref.extraction_version ?? '', ref.locator].join('\0');
    unique.set(key, ref);
  }
  return [...unique.values()];
}

function ReportFollowupsPanel({ followups }: { followups: Followup[] }) {
  const timezone = useSession()?.timezone;
  return (
    <section className="panel report-support-panel" aria-labelledby="report-followups-title">
      <div className="panel-head">
        <h3 id="report-followups-title">후속 업무</h3>
        <small>{followups.length}건</small>
      </div>
      {followups.length ? (
        <ul className="report-followup-list">
          {followups.map((followup) => (
            <li key={followup.action_key}>
              <strong>{followup.description}</strong>
              <p>
                {followup.assignee_id ? '담당자 지정됨' : '담당자 확인 필요'} · 마감{' '}
                {followup.deadline_at ? (
                  <DateTime value={followup.deadline_at} timezone={timezone} />
                ) : (
                  '확인 필요'
                )}
              </p>
              <p>{followup.conditions?.description || '증빙 조건 확인 필요'}</p>
            </li>
          ))}
        </ul>
      ) : (
        <Empty text="등록된 후속 업무가 없습니다." />
      )}
    </section>
  );
}

function ReportDeliveryPanel({ revision }: { revision: Revision }) {
  const recipients = revision.delivery_config?.recipients ?? [];
  const disclosureItems =
    revision.document?.groups ??
    (revision.body && 'sections' in revision.body
      ? revision.body.sections.map(({ id, title }) => ({ id, title }))
      : []);
  const disclosureTitles = new Map(disclosureItems.map(({ id, title }) => [id, title]));

  return (
    <section className="panel report-support-panel" aria-labelledby="report-delivery-title">
      <div className="panel-head">
        <h3 id="report-delivery-title">전달 대상</h3>
        <small>{recipients.length}명</small>
      </div>
      {recipients.length ? (
        <ul className="report-delivery-list">
          {recipients.map((recipient) => {
            const visibleTitles = recipient.visible_section_ids.map(
              (id) => disclosureTitles.get(id) || id,
            );
            const addressKind = recipient.address_kind === 'cc' ? '참조' : '수신';
            const role = recipient.recipient_role === 'reference' ? '참조자' : '수신자';

            return (
              <li key={`${recipient.email}-${recipient.address_kind}`}>
                <strong className="report-delivery-email">
                  {recipient.email || '이메일 미지정'}
                </strong>
                <p>
                  {addressKind} · {role}
                </p>
                <p className="report-delivery-visibility">
                  {visibleTitles.length
                    ? `공개 항목: ${visibleTitles.join(', ')}`
                    : '공개 항목: 선택 없음'}
                </p>
                <p>첨부 {recipient.attachment_ref_ids.length}개</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty text="지정된 전달 대상이 없습니다." />
      )}
      <p className="report-delivery-format">PDF · 현재 저장된 버전 기준</p>
    </section>
  );
}
export function ReportPanel({
  reportId,
  onClose,
  onStageChange,
  extras,
  stage = 'draft',
  readOnly = false,
  companyOwned = false,
}: {
  reportId: string;
  onClose: () => void;
  onStageChange?: (stage: ReportPanelStage) => void;
  extras?: (report: Report) => ReactNode;
  stage?: ReportPanelStage;
  readOnly?: boolean;
  companyOwned?: boolean;
}) {
  const practice = useFlowPracticeNavigation();
  const q = useApi('getReport', { path: { report_id: reportId } });
  const action = useAction();
  const [editing, setEditing] = useState<EditSession>();
  const [classificationNotice, setClassificationNotice] = useState('');
  const [classificationRefreshError, setClassificationRefreshError] = useState('');
  const [editorInitialSection, setEditorInitialSection] = useState<ReportEditorSection>('body');
  const [classificationOpen, setClassificationOpen] = useState(false);
  const classificationDialog = useRef<HTMLDialogElement>(null);
  const [deliveryHost, setDeliveryHost] = useState<HTMLDivElement | null>(null);
  const [followupHost, setFollowupHost] = useState<HTMLDivElement | null>(null);
  const [draftRailOpen, setDraftRailOpen] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const draftRailToggleRef = useRef<HTMLButtonElement>(null);
  const draftRailCloseRef = useRef<HTMLButtonElement>(null);
  const draftRailId = `report-draft-rail-${reportId}`;
  const closeDraftRail = useCallback(() => {
    setDraftRailOpen(false);
    requestAnimationFrame(() => draftRailToggleRef.current?.focus());
  }, []);
  const r = q.data;
  const rev = r?.current_revision;
  const isPrivate = rev?.completion_policy === 'private_finalize';
  const existingPracticeFollowups = rev?.body && 'followups' in rev.body ? rev.body.followups : [];
  const sourceRefs = rev ? revisionSourceRefs(rev) : [];
  useEffect(() => {
    if (!editing || stage !== 'draft') return;
    const editor = editorRef.current;
    if (!editor) return;
    (editor.closest('.draft-with-progress') ?? editor).scrollIntoView({
      block: 'start',
      behavior: 'auto',
    });
    editor.focus({ preventScroll: true });
  }, [editing, stage]);
  useEffect(() => {
    if (!draftRailOpen || stage !== 'draft') return;
    draftRailCloseRef.current?.focus();
    const handleDrawerKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        closeDraftRail();
        return;
      }
    };
    const closeWhenWide = () => {
      if (window.matchMedia('(min-width: 981px)').matches) closeDraftRail();
    };
    window.addEventListener('keydown', handleDrawerKeyDown);
    window.addEventListener('resize', closeWhenWide);
    return () => {
      window.removeEventListener('keydown', handleDrawerKeyDown);
      window.removeEventListener('resize', closeWhenWide);
    };
  }, [closeDraftRail, draftRailOpen, stage]);
  const panelTitle = {
    draft: '보고서',
    'review-request': isPrivate ? '개인 보고서 완료' : '검토 요청 준비',
    review: '검토 상태',
    delivery: '전달·확인',
  }[stage];

  const closeButton = (
    <button type="button" className="secondary" onClick={onClose}>
      닫기
    </button>
  );
  const reportDraftActions = (
    <div className="row report-draft-panel-actions">
      <button
        ref={draftRailToggleRef}
        type="button"
        className="secondary report-draft-rail-toggle"
        aria-controls={draftRailId}
        aria-expanded={draftRailOpen}
        onClick={() => setDraftRailOpen(true)}
      >
        {stage === 'draft' ? (
          <>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M4 5h16M4 12h16M4 19h16" />
            </svg>
            요약 패널
          </>
        ) : (
          '전달·확인 패널'
        )}
      </button>
      {stage === 'draft' && !editing && rev?.body && !readOnly && (
        <button
          id="flow-practice-report-edit"
          type="button"
          disabled={action.busy}
          aria-busy={action.busy}
          onClick={() => openReportEditor('body')}
        >
          {action.busy ? '편집 화면 여는 중…' : '보고서 수정'}
        </button>
      )}
      {closeButton}
    </div>
  );

  function revealFollowups() {
    if (window.matchMedia('(max-width: 980px)').matches) setDraftRailOpen(true);
    requestAnimationFrame(() => followupHost?.querySelector('button')?.focus());
  }

  function openReportEditor(section: ReportEditorSection) {
    if (!r || !rev?.body) return;
    setEditorInitialSection(section);
    if (section === 'followups' && window.matchMedia('(max-width: 980px)').matches)
      setDraftRailOpen(true);
    void action.run(
      async () => {
        let observedApproval: string | null = null;
        for await (const approval of walkPages('listApprovals', {
          path: { report_id: r.id },
          query: { limit: 100 },
        })) {
          if (approval.revision_id === rev.id) {
            observedApproval = approval.id;
            break;
          }
        }
        const session = await call('startEdit', {
          path: { report_id: r.id },
          body: {
            expected_revision_id: rev.id,
            observed_review_id: r.reviewer_assignment?.pending_review_id || null,
            observed_approval_id: observedApproval,
          },
        });
        setEditing(session);
      },
      '보고서 편집을 시작했습니다.',
      { invalidateQueries: false },
    );
  }

  return (
    <div className={`report-workspace report-workspace-${stage}`}>
      {stage !== 'draft' && classificationNotice && (
        <p className="notice" role="status">
          {classificationNotice}
        </p>
      )}
      {stage !== 'draft' && classificationRefreshError && (
        <p className="error" role="alert">
          {classificationRefreshError}
        </p>
      )}
      <QueryState query={q}>
        {r && (
          <>
            {!readOnly && (stage !== 'draft' || !rev) && (
              <section aria-label="보고서 기밀 등급">
                <ClassificationBadge classification={r.classification} />
                <ClassificationNotice classification={r.classification} />
                <ClassificationChangePanel
                  resourceType="report"
                  resourceId={r.id}
                  classification={r.classification}
                  onRequestStart={() => {
                    setClassificationNotice('');
                    setClassificationRefreshError('');
                  }}
                  onRequestAccepted={setClassificationNotice}
                  onRefreshFailure={setClassificationRefreshError}
                />
              </section>
            )}
            {/* Keep the live draft and its autosave interval across workflow stages. */}
            {rev && (stage === 'draft' || editing) && (
              <div className="draft-with-progress" hidden={stage !== 'draft'}>
                <ReportProgress personal={isPrivate} current={1} />
                {!readOnly && (
                  <FlowPracticeGuide
                    enabled={stage === 'draft' && practice?.role === 'flow'}
                    tourId={`report-draft-${rev.id}`}
                    steps={createReportPracticeSteps({
                      editing: Boolean(editing),
                      hasDelivery: !isPrivate,
                      hasFollowup: existingPracticeFollowups.length > 0,
                      hasEvidenceCondition: Boolean(existingPracticeFollowups[0]?.conditions),
                    })}
                    label="보고서 작성 실습 안내 다시 보기"
                  />
                )}
                <div className="report-draft-layout">
                  <div className="report-draft-main">
                    <Panel
                      title={editing && !readOnly ? '보고서 수정' : '보고서 본문'}
                      sub={
                        editing && !readOnly
                          ? undefined
                          : `${rev.display_label || `v${rev.version_no}`} · 실제 정식 버전`
                      }
                      action={reportDraftActions}
                    >
                      <section className="report-document-panel" aria-label="보고서 본문">
                        {(!editing || readOnly) && (
                          <RevisionView revision={rev} showSupportingContent={false} />
                        )}
                        {action.busy && (
                          <p role="status" className="muted">
                            검토 이력과 현재 버전을 확인한 뒤 수정 화면을 엽니다.
                          </p>
                        )}
                        {Boolean(action.error) && <Result error={action.error} notice="" />}
                        {!rev.body && !readOnly && (
                          <p role="status" className="muted">
                            이 버전에는 직접 수정할 수 있는 보고서 본문이 없습니다.
                          </p>
                        )}
                        {readOnly && <p role="status">회사 기록 읽기 전용</p>}
                        {editing && rev.body && !readOnly && (
                          <ReportEditor
                            key={editing.id}
                            session={editing}
                            revision={rev}
                            revisionBody={rev.body}
                            deliveryHost={deliveryHost}
                            followupHost={followupHost}
                            revealFollowups={revealFollowups}
                            initialSection={editorInitialSection}
                            editorRef={editorRef}
                            onFinish={() => setEditing(undefined)}
                          />
                        )}
                      </section>
                    </Panel>
                  </div>
                  {draftRailOpen && (
                    <button
                      type="button"
                      className="report-draft-rail-backdrop"
                      aria-label="전달·확인 패널 닫기"
                      onClick={closeDraftRail}
                    />
                  )}
                  <aside
                    id={draftRailId}
                    className={`report-draft-rail${draftRailOpen ? ' is-open' : ''}`}
                    aria-label="후속 업무, 전달 대상, 원문 근거와 검토 정보"
                  >
                    <div className="report-draft-rail-heading">
                      <h2>요약 패널</h2>
                      <button
                        ref={draftRailCloseRef}
                        type="button"
                        className="secondary report-draft-rail-close"
                        onClick={closeDraftRail}
                      >
                        닫기
                      </button>
                    </div>
                    {!readOnly && stage === 'draft' && (
                      <section className="panel report-support-panel" aria-label="보고서 기밀 등급">
                        <header className="panel-head">
                          <h3>기밀 등급</h3>
                          <button
                            type="button"
                            className="text-button"
                            aria-label="기밀 등급 변경 요청"
                            onClick={() => {
                              setClassificationOpen(true);
                              classificationDialog.current?.showModal();
                            }}
                          >
                            변경
                          </button>
                        </header>
                        <ClassificationBadge classification={r.classification} />
                        <ClassificationNotice classification={r.classification} />
                        {classificationNotice && <p role="status">{classificationNotice}</p>}
                        {classificationRefreshError && (
                          <p role="alert">{classificationRefreshError}</p>
                        )}
                        <dialog
                          ref={classificationDialog}
                          onClose={() => setClassificationOpen(false)}
                          className="flow-dialog draft-task-dialog"
                          aria-label="기밀 등급 변경 요청"
                        >
                          <div className="dialog-heading">
                            <h2>기밀 등급 변경 요청</h2>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => classificationDialog.current?.close()}
                            >
                              닫기
                            </button>
                          </div>
                          <div className="stack">
                            {classificationOpen && (
                              <ClassificationChangePanel
                                embedded
                                resourceType="report"
                                resourceId={r.id}
                                classification={r.classification}
                                onRequestStart={() => {
                                  setClassificationNotice('');
                                  setClassificationRefreshError('');
                                }}
                                onRequestAccepted={(message) => {
                                  setClassificationNotice(message);
                                  classificationDialog.current?.close();
                                }}
                                onRefreshFailure={setClassificationRefreshError}
                              />
                            )}
                          </div>
                        </dialog>
                      </section>
                    )}
                    {editing && !readOnly ? (
                      <div ref={setFollowupHost} className="draft-followup-host" />
                    ) : (
                      <ReportFollowupsPanel followups={rev.body?.followups ?? []} />
                    )}
                    {!isPrivate &&
                      (editing && !readOnly ? (
                        <div className="draft-followup-host" ref={setDeliveryHost} />
                      ) : (
                        <ReportDeliveryPanel revision={rev} />
                      ))}
                    <section
                      className="panel report-support-panel"
                      aria-labelledby="report-evidence-title"
                    >
                      <div className="panel-head">
                        <h3 id="report-evidence-title">원문 근거</h3>
                      </div>
                      {sourceRefs.length ? (
                        <EvidenceRefs
                          draft
                          refs={sourceRefs}
                          summary={`${sourceRefs.length}개 원본 자료 보기`}
                        />
                      ) : (
                        <Empty text="연결된 원문 근거가 없습니다." />
                      )}
                    </section>
                    <section className="panel report-support-panel" aria-label="AI 검수 결과">
                      <Checks id={rev.id} />
                    </section>
                    <ReportVersionHistory
                      reportId={r.id}
                      readOnly={readOnly}
                      currentRevisionId={rev.id}
                      latestRevisionId={r.latest_revision_id}
                    />
                  </aside>
                </div>
              </div>
            )}
            {editing && stage !== 'draft' && (
              <p role="status" className="muted">
                보고서 편집 상태를 유지하고 있습니다. 작성 단계로 돌아오면 이어서 수정할 수
                있습니다.
              </p>
            )}
            {stage === 'draft' && !rev && (
              <>
                <Panel title="보고서" action={closeButton}>
                  <p className="error">
                    최신 정식 버전이 없습니다. 유효한 과거 버전을 명시 복원하세요. 이전 버전을 자동
                    승격하지 않습니다.
                  </p>
                </Panel>
                <ReportVersionHistory
                  reportId={r.id}
                  readOnly={readOnly}
                  currentRevisionId={undefined}
                  latestRevisionId={r.latest_revision_id}
                />
              </>
            )}
            {!readOnly && (stage === 'review-request' || (isPrivate && stage !== 'draft')) && (
              <Panel title={isPrivate ? '개인 보고서 완료' : panelTitle} action={closeButton}>
                <section className="report-stage-section">
                  {rev && isPrivate ? (
                    <PersonalCompletion report={r} revision={rev} editing={!!editing} />
                  ) : rev ? (
                    <>
                      <div className="report-stage-summary">
                        <strong>{rev.title}</strong>
                        <span>{rev.display_label || `v${rev.version_no}`}</span>
                        <p className="muted">
                          {companyOwned
                            ? '회사 내부 검토용 PDF를 준비하고 독립 검토자를 지정합니다.'
                            : '검토·승인·전달에 사용할 보고서와 대상별 PDF를 준비합니다.'}
                        </p>
                      </div>
                      <ReviewPreparation
                        key={rev.id}
                        report={r}
                        revision={rev}
                        companyOwned={companyOwned}
                        onFixFollowups={() => openFollowupEditor(onStageChange, openReportEditor)}
                      />
                    </>
                  ) : (
                    <Empty text="검토를 요청할 정식 보고서 버전이 없습니다." />
                  )}
                </section>
              </Panel>
            )}
            {stage === 'review' && !isPrivate && !readOnly && (
              <Panel title={panelTitle} action={closeButton}>
                <section className="report-stage-section">
                  <div className="report-stage-summary">
                    <strong>{rev?.title || '보고서 검토'}</strong>
                    {rev && <span>{rev.display_label || `v${rev.version_no}`}</span>}
                    <p>
                      작성자는 본인 보고서를 승인하거나 반려할 수 없습니다. 실제 검토와 결정은
                      배정된 검토자의 검토 대기함에서 진행합니다.
                    </p>
                  </div>
                  <p>
                    {r.reviewer_assignment?.pending_review_id
                      ? '검토 요청이 접수되었습니다. 검토 결과는 서버의 업무 상태를 다시 조회해 확인하세요.'
                      : r.reviewer_assignment?.reviewer_id
                        ? '검토자가 지정되어 있습니다. 현재 대기 중인 검토 요청은 없습니다.'
                        : '독립 검토자가 지정되지 않았습니다. 이전 단계에서 검토 요청을 준비하세요.'}
                  </p>
                  <a className="text-button" href="/review">
                    검토 대기함 열기 →
                  </a>
                </section>
              </Panel>
            )}
            {stage === 'delivery' && !isPrivate && !readOnly && (
              <Panel title={panelTitle} action={closeButton}>
                <section className="report-stage-section">
                  <p className="muted">
                    Gmail 접수, 수신 확인, 외부 저장 결과와 복구 상태를 각각 확인합니다.
                  </p>
                  {extras?.(r) || <Empty text="연결된 전달 및 보존 이력이 없습니다." />}
                </section>
              </Panel>
            )}
          </>
        )}
      </QueryState>
      <Result error={stage === 'draft' ? null : action.error} notice={action.notice} />
    </div>
  );
}

function ReportVersionHistory({
  reportId,
  currentRevisionId,
  latestRevisionId,
  readOnly = false,
}: {
  reportId: string;
  currentRevisionId?: string;
  latestRevisionId: string | null;
  readOnly?: boolean;
}) {
  const revisions = usePagedApi('listReportRevisions', {
    path: { report_id: reportId },
    query: { limit: 100 },
  });
  const action = useAction();
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [diff, setDiff] = useState<VersionDiff>();
  const [past, setPast] = useState<Revision>();

  return (
    <section
      className="panel report-support-panel report-version-panel"
      aria-labelledby="report-version-title"
    >
      <div className="panel-head">
        <h3 id="report-version-title">버전 이력</h3>
        <small>최근 변경순</small>
      </div>
      <p className="muted">보고서 버전과 업무 시작 시 고정한 양식 버전은 서로 다릅니다.</p>
      <QueryState query={revisions}>
        {revisions.data?.items.length ? (
          <ol className="report-version-timeline">
            {revisions.data.items.map((version) => {
              const isCurrent = version.id === currentRevisionId;
              return (
                <li
                  className={isCurrent ? 'report-version-entry is-current' : 'report-version-entry'}
                  key={version.id}
                >
                  <div className="report-version-content">
                    <div className="report-version-heading">
                      <strong>{version.display_label || `v${version.version_no}`}</strong>
                      {isCurrent && <span className="report-version-current">최신 정식 버전</span>}
                    </div>
                    <p className="report-version-title">{version.title}</p>
                    <p className="muted">
                      보존 기한 <DateTime value={version.expires_at} />
                    </p>
                    <div className="row">
                      <button type="button" className="secondary" onClick={() => setPast(version)}>
                        내용 보기
                      </button>
                      {!readOnly && (
                        <button
                          type="button"
                          className="secondary"
                          disabled={isCurrent || action.busy}
                          onClick={() => {
                            if (
                              confirm(
                                '선택 내용을 새 정식 버전으로 복원합니다. 기존 승인 기록은 유지됩니다.',
                              )
                            ) {
                              void action.run(
                                () =>
                                  call('restoreReport', {
                                    path: { report_id: reportId },
                                    body: {
                                      source_version_id: version.id,
                                      expected_latest_id: latestRevisionId,
                                    },
                                  }),
                                '과거 버전 복원을 요청했습니다. 최신 보고서 상태를 확인하세요.',
                              );
                            }
                          }}
                        >
                          명시 복원
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty text="표시할 보고서 버전이 없습니다." />
        )}
        <PageMore query={revisions} />
        <div className="field-row report-version-compare">
          <label>
            이전 버전
            <select value={left} onChange={(event) => setLeft(event.target.value)}>
              <option value="">선택</option>
              {revisions.data?.items.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.display_label || `v${version.version_no}`}
                </option>
              ))}
            </select>
          </label>
          <label>
            이후 버전
            <select value={right} onChange={(event) => setRight(event.target.value)}>
              <option value="">선택</option>
              {revisions.data?.items.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.display_label || `v${version.version_no}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={!left || !right || left === right || action.busy}
          onClick={() =>
            void action.run(async () =>
              setDiff(
                await call('diffReport', {
                  path: { report_id: reportId },
                  query: { left_id: left, right_id: right },
                }),
              ),
            )
          }
        >
          버전 비교
        </button>
      </QueryState>
      {diff && <VersionChanges diff={diff} />}
      {past && (
        <div className="subtle report-version-preview">
          <button type="button" className="secondary" onClick={() => setPast(undefined)}>
            과거 버전 닫기
          </button>
          <RevisionView revision={past} />
        </div>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}

function Checks({
  id,
  draft,
}: {
  id: string;
  draft?: { edit_session_id: string; draft_version: number };
}) {
  const q = usePagedApi('listChecks', { path: { revision_id: id }, query: draft });
  return (
    <section>
      <h3>{draft ? `임시 저장본 ${draft.draft_version} 검수 후보` : 'AI 검수 후보'}</h3>
      <QueryState query={q}>
        {q.data?.items.map((c) => (
          <div key={c.id} className="item">
            <Status value={c.status} />
            {keyed(c.findings).map(({ value: f, key }) => (
              <div key={key}>
                <strong>{findingKindLabels[f.kind]}</strong> · {f.message}
                <EvidenceRefs refs={f.source_refs} />
              </div>
            ))}
          </div>
        ))}
        {!q.data?.items.length && <Empty text="아직 검수 결과가 없습니다." />}
        <PageMore query={q} />
      </QueryState>
    </section>
  );
}
// Form fields may contain incomplete values until the save boundary validates them.
type EditableDraft = Omit<EditDraft, 'body'> & {
  body: LegacyEditDraft['body'] | EditableBodyV2;
};

type LegacyTable = NonNullable<ReportSection['tables']>[number];

function createEditorKeys(count: number) {
  return Array.from({ length: count }, () => crypto.randomUUID());
}

function resizeEditorKeys(keys: string[], count: number) {
  if (keys.length === count) return keys;
  if (keys.length > count) return keys.slice(0, count);
  return [...keys, ...createEditorKeys(count - keys.length)];
}

function LegacyReportTable({
  table,
  tableIndex,
  onChange,
  onRemove,
}: {
  table: LegacyTable;
  tableIndex: number;
  onChange: (table: LegacyTable) => void;
  onRemove: () => void;
}) {
  const [columnKeys, setColumnKeys] = useState(() => createEditorKeys(table.headers.length));
  const [rowKeys, setRowKeys] = useState(() => createEditorKeys(table.rows.length));
  const [editorDraft, setEditorDraft] = useState<LegacyTable | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const editorId = useId();
  const titleId = `${editorId}-title`;

  useEffect(() => {
    setColumnKeys((keys) => resizeEditorKeys(keys, table.headers.length));
    setRowKeys((keys) => resizeEditorKeys(keys, table.rows.length));
  }, [table.headers.length, table.rows.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (editorDraft && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLInputElement>('input')?.focus();
    } else if (!editorDraft && dialog.open) {
      dialog.close();
    }
  }, [editorDraft]);

  function openEditor() {
    setColumnKeys(createEditorKeys(table.headers.length));
    setRowKeys(createEditorKeys(table.rows.length));
    setEditorDraft(structuredClone(table));
  }

  function updateEditorDraft(update: (current: LegacyTable) => LegacyTable) {
    setEditorDraft((current) => (current ? update(current) : current));
  }

  function closeEditor() {
    setEditorDraft(null);
  }

  function applyEditorDraft() {
    if (editorDraft) onChange(editorDraft);
    closeEditor();
  }

  return (
    <section className="report-editor-table">
      <header className="report-editor-table-heading">
        <h4>표 {tableIndex + 1}</h4>
        <button
          ref={triggerRef}
          type="button"
          className="flow-table-edit-trigger"
          aria-label={`표 ${tableIndex + 1} 편집`}
          aria-expanded={Boolean(editorDraft)}
          aria-controls={editorDraft ? `${editorId}-dialog` : undefined}
          onClick={openEditor}
        >
          <span aria-hidden="true">✎</span>
        </button>
      </header>
      <div className="flow-table-scroll">
        <table className="report-table report-editor-inline-table">
          <thead>
            <tr>
              {table.headers.map((header, columnIndex) => (
                <th scope="col" key={columnKeys[columnIndex]}>
                  {header || `열 ${columnIndex + 1}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowKeys[rowIndex]}>
                {table.headers.map((_, columnIndex) => (
                  <td key={columnKeys[columnIndex]}>{row[columnIndex] || '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dialog
        ref={dialogRef}
        id={`${editorId}-dialog`}
        className="flow-table-editor-dialog"
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          closeEditor();
        }}
        onClose={() => {
          if (editorDraft) closeEditor();
          triggerRef.current?.focus();
        }}
      >
        <header className="flow-table-editor-dialog-header">
          <h2 id={titleId}>표 {tableIndex + 1} 편집</h2>
          <button
            type="button"
            className="flow-table-editor-dialog-close"
            aria-label="표 편집 창 닫기"
            onClick={closeEditor}
          >
            ×
          </button>
        </header>
        <div
          className="flow-table-dialog-main"
          style={{ flex: '1 1 auto', gridColumn: 'auto', gridRow: 'auto', minHeight: 0 }}
        >
          <p className="flow-table-editor-context">
            셀 내용을 수정하고 필요하면 행이나 열을 추가하세요. 적용하기 전까지 보고서에는 반영되지
            않습니다.
          </p>
          {editorDraft && (
            <div className="flow-table-scroll">
              <table className="report-table report-editor-inline-table">
                <thead>
                  <tr>
                    {editorDraft.headers.map((header, columnIndex) => (
                      <th scope="col" key={columnKeys[columnIndex]}>
                        <div className="report-editor-table-cell">
                          <input
                            aria-label={`표 ${tableIndex + 1} 열 ${columnIndex + 1} 제목`}
                            value={header}
                            onChange={(event) =>
                              updateEditorDraft((current) => ({
                                ...current,
                                headers: current.headers.map((value, index) =>
                                  index === columnIndex ? event.target.value : value,
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="report-editor-remove-cell"
                            aria-label={`표 ${tableIndex + 1} ${columnIndex + 1}열 삭제`}
                            disabled={editorDraft.headers.length <= 1}
                            onClick={() => {
                              setColumnKeys((keys) =>
                                keys.filter((_, index) => index !== columnIndex),
                              );
                              updateEditorDraft((current) => ({
                                headers: current.headers.filter(
                                  (_, index) => index !== columnIndex,
                                ),
                                rows: current.rows.map((row) =>
                                  row.filter((_, index) => index !== columnIndex),
                                ),
                              }));
                            }}
                          >
                            ×
                          </button>
                        </div>
                      </th>
                    ))}
                    <th scope="col" aria-label="행 조작" />
                  </tr>
                </thead>
                <tbody>
                  {editorDraft.rows.map((row, rowIndex) => (
                    <tr key={rowKeys[rowIndex]}>
                      {editorDraft.headers.map((_, columnIndex) => (
                        <td key={columnKeys[columnIndex]}>
                          <input
                            aria-label={`표 ${tableIndex + 1} ${rowIndex + 1}행 ${columnIndex + 1}열`}
                            value={row[columnIndex] ?? ''}
                            onChange={(event) =>
                              updateEditorDraft((current) => ({
                                ...current,
                                rows: current.rows.map((values, index) =>
                                  index === rowIndex
                                    ? values.map((value, cellIndex) =>
                                        cellIndex === columnIndex ? event.target.value : value,
                                      )
                                    : values,
                                ),
                              }))
                            }
                          />
                        </td>
                      ))}
                      <td>
                        <button
                          type="button"
                          className="report-editor-remove-cell"
                          aria-label={`표 ${tableIndex + 1} ${rowIndex + 1}행 삭제`}
                          onClick={() => {
                            setRowKeys((keys) => keys.filter((_, index) => index !== rowIndex));
                            updateEditorDraft((current) => ({
                              ...current,
                              rows: current.rows.filter((_, index) => index !== rowIndex),
                            }));
                          }}
                        >
                          행 삭제
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="report-editor-table-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                closeEditor();
                onRemove();
              }}
            >
              표 삭제
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                if (!editorDraft) return;
                setRowKeys((keys) => [...keys, crypto.randomUUID()]);
                updateEditorDraft((current) => ({
                  ...current,
                  rows: [...current.rows, current.headers.map(() => '')],
                }));
              }}
            >
              행 추가
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                if (!editorDraft) return;
                setColumnKeys((keys) => [...keys, crypto.randomUUID()]);
                updateEditorDraft((current) => ({
                  headers: [...current.headers, '새 항목'],
                  rows: current.rows.map((row) => [...row, '']),
                }));
              }}
            >
              열 추가
            </button>
          </div>
        </div>
        <footer className="flow-table-editor-dialog-footer">
          <button type="button" onClick={closeEditor}>
            취소
          </button>
          <button type="button" onClick={applyEditorDraft} disabled={!editorDraft}>
            적용
          </button>
        </footer>
      </dialog>
    </section>
  );
}

function LegacyReportTables({
  tables,
  onChange,
}: {
  tables: LegacyTable[];
  onChange: (tables: LegacyTable[]) => void;
}) {
  const [tableKeys, setTableKeys] = useState(() => createEditorKeys(tables.length));
  useEffect(() => setTableKeys((keys) => resizeEditorKeys(keys, tables.length)), [tables.length]);

  return (
    <div className="report-editor-tables">
      {tables.map((table, tableIndex) => (
        <LegacyReportTable
          key={tableKeys[tableIndex]}
          table={table}
          tableIndex={tableIndex}
          onChange={(updated) =>
            onChange(tables.map((value, index) => (index === tableIndex ? updated : value)))
          }
          onRemove={() => {
            setTableKeys((keys) => keys.filter((_, index) => index !== tableIndex));
            onChange(tables.filter((_, index) => index !== tableIndex));
          }}
        />
      ))}
      <button
        type="button"
        className="secondary report-editor-add-table"
        onClick={() => {
          setTableKeys((keys) => [...keys, crypto.randomUUID()]);
          onChange([...tables, { headers: ['항목', '내용'], rows: [['', '']] }]);
        }}
      >
        표 추가
      </button>
    </div>
  );
}

function LegacyReportDocumentEditor({
  sections,
  onSectionChange,
}: {
  sections: ReportSection[];
  onSectionChange: (sectionId: string, update: Partial<ReportSection>) => void;
}) {
  return (
    <article
      className="flow-document flow-report-paper report-editor-legacy-canvas"
      aria-label="보고서 문서"
    >
      <div className="flow-paper-content">
        {sections.map((section, index) => (
          <section className="report-editor-legacy-section flow-block" key={section.id}>
            <h3>{section.title || `보고서 항목 ${index + 1}`}</h3>
            <label className="report-editor-legacy-copy">
              <span className="visually-hidden">{section.title || '보고서 항목'} 본문</span>
              <textarea
                aria-label={`${section.title || '보고서 항목'} 본문`}
                rows={4}
                value={section.text}
                onChange={(event) => onSectionChange(section.id, { text: event.target.value })}
              />
            </label>
            <LegacyReportTables
              tables={section.tables ?? []}
              onChange={(tables) => onSectionChange(section.id, { tables })}
            />
          </section>
        ))}
      </div>
    </article>
  );
}

export function ReportEditor({
  session,
  revision,
  revisionBody,
  initialSection,
  deliveryHost,
  followupHost,
  revealFollowups,
  editorRef,
  onFinish,
}: {
  session: EditSession;
  revision: Revision;
  revisionBody: NonNullable<Revision['body']>;
  initialSection: ReportEditorSection;
  deliveryHost: HTMLDivElement | null;
  followupHost: HTMLDivElement | null;
  revealFollowups: () => void;
  editorRef: { current: HTMLDivElement | null };
  onFinish: () => void;
}) {
  const userId = useSession()?.id;
  const qc = useQueryClient();
  const q = useApi('getEdit', { path: { edit_id: session.id } });
  const action = useAction();
  const [draft, setDraft] = useState<EditableDraft>(
    session.draft || {
      title: revision.title,
      body: 'body_format' in revisionBody ? makeEditableFlow(revisionBody) : revisionBody,
      delivery_config: revision.delivery_config,
    },
  );
  const state = useRef(session);
  const current = useRef(draft);
  const saved = useRef(JSON.stringify(draft));
  const busy = useRef<Promise<boolean> | null>(null);
  const blocked = useRef(false);
  const policyHold = useRef(false);
  const conflictRef = useRef(false);
  const failedSnapshot = useRef('');
  const [saveHold, setSaveHold] = useState<'sensitive' | 'unavailable' | null>(null);
  const [note, setNote] = useState('');
  const [lastSaved, setLastSaved] = useState('');
  const [error, setError] = useState<unknown>();
  const [conflict, setConflict] = useState(false);
  const [check, setCheck] = useState<{ id: string; version: number }>();
  useEffect(() => {
    if (initialSection === 'followups' && followupHost)
      followupHost.querySelector('button')?.focus();
  }, [initialSection, followupHost]);
  const checkJob = useApi('getJob', { path: { job_id: check?.id ?? '' } }, !!check);
  current.current = draft;
  function update(s: EditSession) {
    state.current = s;
    qc.setQueryData(['getEdit', { edit_id: session.id }, {}], s);
  }
  async function flush(): Promise<boolean> {
    if (busy.current) {
      if (!(await busy.current)) return false;
      return flush();
    }
    if (blocked.current || conflictRef.current || state.current.status !== 'editing') return false;
    const snapshot = current.current;
    const serialized = JSON.stringify(snapshot);
    if (serialized === saved.current) return true;
    const errs = validate({ $ref: '#/components/schemas/EditDraft' }, snapshot);
    if (errs.length) {
      setNote('임시 저장 전 필드 형식을 확인하세요.');
      return false;
    }
    const saving = (async () => {
      try {
        const s = await call('saveDraft', {
          path: { edit_id: session.id },
          body: {
            expected_revision_id: state.current.base_revision_id,
            expected_draft_version: state.current.draft_version,
            draft: snapshot as EditDraft,
          },
        });
        update(s);
        saved.current = serialized;
        policyHold.current = false;
        setSaveHold(null);
        setError(null);
        setNote('');
        setLastSaved(new Date().toLocaleTimeString('ko-KR'));
        return true;
      } catch (e) {
        setError(e);
        blocked.current = true;
        if (
          e instanceof ApiError &&
          (e.info?.code === 'SENSITIVE_DATA_BLOCKED' ||
            e.info?.code === 'SENSITIVE_CHECK_UNAVAILABLE')
        ) {
          policyHold.current = true;
          failedSnapshot.current = serialized;
          setSaveHold(e.info.code === 'SENSITIVE_DATA_BLOCKED' ? 'sensitive' : 'unavailable');
        } else {
          conflictRef.current = true;
          setConflict(true);
          void q.refetch();
        }
        return false;
      }
    })();
    busy.current = saving;
    let succeeded: boolean;
    try {
      succeeded = await saving;
    } finally {
      if (busy.current === saving) busy.current = null;
    }
    if (!succeeded) return false;
    return serialized === JSON.stringify(current.current) || (await flush());
  }
  useEffect(() => {
    const s = q.data;
    if (s && s.status !== 'editing') {
      state.current = s;
      blocked.current = true;
    } else if (s && state.current.status === 'waiting_slot' && s.status === 'editing') {
      state.current = s;
      blocked.current = false;
      conflictRef.current = false;
      setConflict(false);
    } else if (s && s.draft_version > state.current.draft_version && !busy.current) {
      blocked.current = true;
      conflictRef.current = true;
      setConflict(true);
    }
  }, [q.data]);
  const autoSave = useEffectEvent(() => void flush());
  const heartbeat = useEffectEvent(() => {
    if (
      busy.current ||
      conflictRef.current ||
      (blocked.current && !policyHold.current) ||
      state.current.status !== 'editing'
    )
      return;
    const beating = call('heartbeatEdit', {
      path: { edit_id: session.id },
      body: {
        expected_revision_id: state.current.base_revision_id,
        expected_draft_version: state.current.draft_version,
      },
    })
      .then((session) => {
        update(session);
        return true;
      })
      .catch((e) => {
        setError(e);
        blocked.current = true;
        conflictRef.current = true;
        setConflict(true);
        void q.refetch();
        return false;
      })
      .finally(() => {
        if (busy.current === beating) busy.current = null;
      });
    busy.current = beating;
  });
  useEffect(() => {
    if (!session.id) return;
    const auto = setInterval(autoSave, 5000);
    const beat = setInterval(heartbeat, 10000);
    return () => {
      clearInterval(auto);
      clearInterval(beat);
    };
  }, [session.id]);
  const status = q.data?.status || state.current.status;
  const disabled = status !== 'editing' || conflict;
  const bound = q.data?.document ?? state.current.document ?? revision.document;
  const flow = 'body_format' in draft.body ? draft.body : undefined;
  const template = useApi(
    'getTemplate',
    { path: { template_id: revision.template_id ?? '' } },
    !!flow && !!revision.template_id,
  );
  const legacySections = 'sections' in draft.body ? draft.body.sections : [];
  const disclosureItems = bound?.groups ?? legacySections;
  const editedItems = bound?.blocks ?? legacySections;
  useEffect(() => {
    if (
      saveHold !== 'sensitive' ||
      !policyHold.current ||
      conflictRef.current ||
      JSON.stringify(draft) !== saved.current
    )
      return;
    policyHold.current = false;
    blocked.current = false;
    failedSnapshot.current = '';
    setSaveHold(null);
    setError(undefined);
    setNote('마지막으로 저장된 내용으로 복원했습니다. 자동 저장을 다시 시작합니다.');
  }, [draft, saveHold]);
  function updateFollowups(value: Followup[]) {
    setDraft((old) => {
      if ('body_format' in old.body) {
        return { ...old, body: { ...old.body, followups: value } };
      }
      return { ...old, body: { ...old.body, followups: value } };
    });
  }
  const bodyPanelContent = (
    <fieldset
      disabled={disabled || action.busy}
      className="report-editor-fields"
      id="flow-practice-editor-body"
    >
      <legend className="visually-hidden">보고서 본문</legend>
      {flow && bound && (
        <BoundDocumentView
          document={bound}
          title={draft.title}
          provenance={'body_format' in revisionBody ? revisionBody.data.provenance : undefined}
          edit={{
            body: flow,
            onChange: (body) => setDraft((old) => ({ ...old, body })),
            spec: template.data?.editor_definition?.document_spec,
          }}
        />
      )}
      {flow && !bound && <p role="alert">편집할 문서 모델을 서버에서 받지 못했습니다.</p>}
      {!flow && 'sections' in draft.body && (
        <LegacyReportDocumentEditor
          sections={draft.body.sections}
          onSectionChange={(sectionId, update) =>
            setDraft((old) => {
              if (!('sections' in old.body)) return old;
              return {
                ...old,
                body: {
                  ...old.body,
                  sections: old.body.sections.map((section) =>
                    section.id === sectionId ? { ...section, ...update } : section,
                  ),
                },
              };
            })
          }
        />
      )}
    </fieldset>
  );
  return (
    <section
      className="report-editor"
      onFocusCapture={(event) => {
        const field = event.target;
        if (!event.currentTarget.contains(field)) return;
        if (field === event.currentTarget || field.closest('.report-editor-actions')) return;
        const footer = event.currentTarget.querySelector('.report-editor-actions');
        if (footer && field.getBoundingClientRect().bottom > footer.getBoundingClientRect().top) {
          field.scrollIntoView({ block: 'center', inline: 'nearest' });
        }
      }}
      ref={editorRef}
      tabIndex={-1}
      aria-labelledby={`report-editor-heading-${session.id}`}
    >
      <header className="report-editor-heading">
        <h3 id={`report-editor-heading-${session.id}`}>
          <span className="visually-hidden">보고서 수정 </span>기준 버전{' '}
          {revision.display_label || `v${revision.version_no}`}
        </h3>
        <div className="report-editor-save-state">
          {status === 'editing' && !saveHold && !conflict ? (
            <span className="draft-save-hint">
              <button
                type="button"
                className="text-button"
                aria-describedby={`save-tip-${session.id}`}
              >
                <Status value={status} />
              </button>
              <span role="tooltip" id={`save-tip-${session.id}`}>
                5초마다 임시 저장합니다.{lastSaved && <small>마지막 저장 {lastSaved}</small>}
              </span>
            </span>
          ) : (
            <Status value={status} />
          )}
          {note && <span role="status">{note}</span>}
        </div>
      </header>
      {saveHold === 'sensitive' && (
        <p role="status">
          민감정보 검사로 임시 저장이 보류되었습니다. 내용을 수정한 뒤 직접 저장하세요.
        </p>
      )}
      {saveHold === 'unavailable' && (
        <p role="status">
          민감정보 검사 서비스가 응답하지 않아 자동 저장을 중지했습니다. 검사 복구 후 다시
          저장하세요.
        </p>
      )}
      {saveHold && !conflict && (
        <button
          type="button"
          disabled={
            action.busy ||
            (saveHold === 'sensitive' && JSON.stringify(draft) === failedSnapshot.current)
          }
          onClick={() => {
            blocked.current = false;
            void flush();
          }}
        >
          {saveHold === 'sensitive' ? '수정한 내용 다시 저장' : '검사 복구 후 다시 저장'}
        </button>
      )}
      <ErrorState error={error} />
      {status === 'awaiting_choice' && (
        <div className="error">
          이전 버전의 승인이 먼저 확정됐습니다. 기존 승인본의 발송은 유지됩니다.
          <div className="row">
            {(['continue', 'stop'] as const).map((choice) => (
              <button
                type="button"
                key={choice}
                onClick={() =>
                  void action.run(async () => {
                    const s = await call('chooseAfterApproval', {
                      path: { edit_id: session.id },
                      body: {
                        choice,
                        expected_draft_version:
                          q.data?.draft_version ?? state.current.draft_version,
                      },
                    });
                    update(s);
                    blocked.current = s.status !== 'editing';
                    conflictRef.current = false;
                    setConflict(false);
                    if (choice === 'stop') onFinish();
                  })
                }
              >
                {choice === 'continue' ? '다음 버전 계속 작성' : '작성 중단'}
              </button>
            ))}
          </div>
        </div>
      )}
      {status === 'waiting_slot' && <p>활성 업무 슬롯을 기다리는 중입니다.</p>}
      {conflict && status === 'editing' && (
        <div className="error">
          서버 임시본과 충돌했습니다. 현재 입력은 유지됩니다.
          <button
            type="button"
            className="secondary"
            onClick={() =>
              void action.run(async () => {
                const s = await call('getEdit', { path: { edit_id: session.id } });
                if (!confirm('현재 로컬 입력을 버리고 서버 임시본을 열까요?')) return;
                if (s.draft) {
                  setDraft(s.draft);
                  saved.current = JSON.stringify(s.draft);
                }
                update(s);
                blocked.current = false;
                conflictRef.current = false;
                setConflict(false);
                setError(null);
              })
            }
          >
            서버 임시본 불러오기
          </button>
        </div>
      )}
      <label className="report-editor-title-field">
        보고서 제목
        <input
          disabled={disabled || action.busy}
          value={draft.title}
          onChange={(e) => setDraft((old) => ({ ...old, title: e.target.value }))}
        />
      </label>
      <div className="report-editor-tab-panel">{bodyPanelContent}</div>
      {followupHost &&
        createPortal(
          <FollowupsEditor
            reportId={revision.report_id}
            value={draft.body.followups}
            disabled={disabled || action.busy}
            onChange={updateFollowups}
          />,
          followupHost,
        )}
      {deliveryHost &&
        revision.completion_policy !== 'private_finalize' &&
        createPortal(
          <DeliveryEditor
            value={draft.delivery_config}
            sections={disclosureItems}
            disabled={disabled || action.busy}
            onChange={(delivery_config) => setDraft((old) => ({ ...old, delivery_config }))}
          />,
          deliveryHost,
        )}
      {flow && canSelectCompanyPcOutput(revision, userId) && (
        <fieldset disabled={disabled || action.busy} className="report-editor-fields">
          <CompanyPcOutputPicker
            selected={draft.delivery_config.output_source_ids}
            onToggle={(sourceId, checked) => {
              setDraft((old) => ({
                ...old,
                delivery_config: selectCompanyPcOutput(old.delivery_config, sourceId, checked),
              }));
            }}
            onRemoveUnavailable={(sourceIds) => {
              setDraft((old) => ({
                ...old,
                delivery_config: {
                  ...old.delivery_config,
                  output_source_ids: old.delivery_config.output_source_ids.filter(
                    (id) => !sourceIds.includes(id),
                  ),
                },
              }));
            }}
          />
        </fieldset>
      )}
      {status === 'editing' && (
        <footer className="report-editor-actions">
          <div className="report-editor-secondary-actions">
            <button
              type="button"
              className="secondary"
              disabled={disabled || action.busy}
              onClick={() =>
                void action.run(
                  async () => {
                    if (!(await flush()))
                      throw new ApiError('임시 저장 또는 충돌 해결이 필요합니다.');
                    const version = state.current.draft_version;
                    const job = await call('requestRecheck', {
                      path: { report_id: revision.report_id },
                      body: {
                        revision_id: state.current.base_revision_id,
                        edit_session_id: session.id,
                        expected_draft_version: version,
                        section_ids: editedItems.map((s) => s.id),
                      },
                    });
                    setCheck({ id: job.job_id, version });
                  },
                  '저장된 임시본 재검수 요청을 접수했습니다.',
                  { invalidateQueries: false },
                )
              }
            >
              임시본 재검수
            </button>
            <button
              type="button"
              className="text-button"
              disabled={disabled || action.busy}
              onClick={() =>
                void action.run(async () => {
                  if (!confirm('미확정 변경을 취소할까요?')) return;
                  await call('cancelEdit', {
                    path: { edit_id: session.id },
                    body: {
                      expected_revision_id: state.current.base_revision_id,
                      expected_draft_version: state.current.draft_version,
                    },
                  });
                  onFinish();
                })
              }
            >
              수정 취소
            </button>
          </div>
          <button
            id="flow-practice-save-draft"
            type="button"
            disabled={disabled || action.busy}
            onClick={() =>
              void action.run(async () => {
                const { followups: confirmedFollowups, errors: followupErrors } =
                  prepareConfirmedFollowups(current.current.body.followups);
                if (followupErrors.length) {
                  revealFollowups();
                  throw new ApiError(
                    '정식 버전을 확정할 수 없습니다. 후속 업무별 담당자와 증빙 조건을 확인하세요.',
                  );
                }
                const finalizedDraft = {
                  ...current.current,
                  body: { ...current.current.body, followups: confirmedFollowups },
                } as EditableDraft;
                current.current = finalizedDraft;
                setDraft(finalizedDraft);
                setError(undefined);
                if (!(await flush())) throw new ApiError('임시 저장 또는 충돌 해결이 필요합니다.');
                await call('commitEdit', {
                  path: { edit_id: session.id },
                  body: {
                    expected_revision_id: state.current.base_revision_id,
                    expected_draft_version: state.current.draft_version,
                  },
                });
                onFinish();
              })
            }
          >
            정식 버전 확정
          </button>
        </footer>
      )}
      {check &&
        check.version === state.current.draft_version &&
        JSON.stringify(draft) === saved.current &&
        status === 'editing' && (
          <QueryState query={checkJob}>
            {checkJob.data && (
              <>
                <p>
                  임시본 v{check.version} 재검수: <Status value={checkJob.data.status} />{' '}
                  {checkJob.data.error_code}
                </p>
                {checkJob.data.error && (
                  <>
                    <p>
                      {getSafeErrorMessage(checkJob.data.error.code, checkJob.data.error.message)}
                    </p>
                    <AiErrorGuidance code={checkJob.data.error.code} />
                  </>
                )}
                {checkJob.data.status === 'succeeded' && (
                  <Checks
                    id={state.current.base_revision_id}
                    draft={{ edit_session_id: session.id, draft_version: check.version }}
                  />
                )}
              </>
            )}
          </QueryState>
        )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
function ReviewPreparation({
  report,
  revision,
  companyOwned,
  onFixFollowups,
}: {
  report: Report;
  revision: Revision;
  companyOwned: boolean;
  onFixFollowups: () => void;
}) {
  const practice = useFlowPracticeNavigation();
  const reportQuery = useApi('getReport', { path: { report_id: report.id } });
  const workflowQuery = useApi('getWorkflow', { path: { workflow_id: report.workflow_id } });
  const activeRunId = workflowQuery.data?.active_run_id || '';
  const activeRun = useApi('getRun', { path: { run_id: activeRunId } }, Boolean(activeRunId));
  const action = useAction();
  const [reviewer, setReviewer] = useState(report.reviewer_assignment?.reviewer_id || '');
  const currentReport = reportQuery.data || report;
  const outputPolicyAllows = canPrepareReviewOutput(currentReport.classification);
  const canDownloadOutput = canDownloadClassifiedFile(currentReport.classification);
  const outputs = useApi('listOutputs', { path: { revision_id: revision.id } }, outputPolicyAllows);
  const assignment = currentReport.reviewer_assignment;
  const assignedReviewerId = assignment?.reviewer_id || '';
  const reviewRequestPending = Boolean(assignment?.pending_review_id);
  const reviewOutputs = outputs.data?.items || [];
  const outputPolicyMessage =
    currentReport.classification.effective_classification === 'L3'
      ? 'L3 기밀 보고서는 검토용 PDF 준비와 검토 요청을 진행할 수 없습니다.'
      : currentReport.classification.confirmation_state !== 'confirmed'
        ? '등급 확인이 완료되기 전에는 검토용 PDF 준비와 검토 요청을 진행할 수 없습니다.'
        : '서버 출력 정책을 확인하지 못해 검토용 PDF를 준비할 수 없습니다.';
  const outputDownloadMessage = !canDownloadOutput
    ? currentReport.classification.confirmation_state !== 'confirmed'
      ? '등급 확인이 끝날 때까지 기존 PDF 다운로드가 제한됩니다.'
      : currentReport.classification.effective_classification === 'L3'
        ? 'L3 기밀 보고서의 기존 PDF 다운로드는 제한됩니다.'
        : 'L2 내부용 PDF는 검토용으로 준비할 수 있지만 파일 다운로드는 허용되지 않습니다.'
    : null;
  const outputsReady =
    outputPolicyAllows && reviewOutputs.length > 0 && reviewOutputs.every((output) => output.file);
  const reviewFollowups =
    revision.body && 'followups' in revision.body ? revision.body.followups : [];
  const reviewerReady = Boolean(assignedReviewerId && reviewer === assignedReviewerId);
  const reviewStateChecking =
    workflowQuery.isPending || (Boolean(activeRunId) && activeRun.isPending);
  const canRequestForActiveRun =
    activeRun.data?.status === 'editing' && activeRun.data.slot_held === true;
  const workflowQueryFailed = workflowQuery.isError || Boolean(activeRunId && activeRun.isError);
  const workCannotBeReviewed =
    !reviewStateChecking &&
    !workflowQueryFailed &&
    (!activeRunId || !canRequestForActiveRun || revision.completion_policy === 'private_finalize');
  const {
    bodyReady: reviewBodyReady,
    unresolvedFollowupCount,
    canRequestReview,
  } = reviewRequestPreparation({
    hasBody: Boolean(revision.body),
    followups: reviewFollowups,
    outputPolicyAllows,
    reviewerReady,
    outputsReady,
    requestPending: reviewRequestPending,
    stateChecking: reviewStateChecking,
    workflowQueryFailed,
    activeRunReady: canRequestForActiveRun,
  });
  const practiceSteps = useMemo(
    () =>
      !practice?.reviewerReady
        ? [
            {
              element: '#flow-practice-role-reviewer',
              advanceOn: 'click',
              popover: {
                title: '검토 계정을 먼저 준비합니다',
                description:
                  '처음 한 번 검토 역할 화면을 열어 가상 검토자 검색 이름을 준비합니다. 검토함이 비어 있으면 작성 단계로 돌아가는 안내가 이어집니다.',
                side: 'bottom' as const,
              },
            },
          ]
        : !reviewBodyReady
          ? [
              {
                element: '#flow-practice-review-body-fix',
                advanceOn: 'click',
                popover: {
                  title: '후속 업무를 먼저 확정하세요',
                  description:
                    '후속 업무의 담당자와 증빙 조건이 확정되어야 검토 요청을 보낼 수 있습니다. 버튼을 누르면 후속 업무 목록이 열립니다.',
                  side: 'top' as const,
                },
              },
            ]
          : [
              {
                element: '#flow-practice-reviewer-picker',
                popover: {
                  title: '1. 검토자를 지정하세요',
                  description:
                    'Flow 실습 계정의 검토자 닉네임은 "검토자_실습"입니다. 이 닉네임을 검색해 결과를 선택한 뒤 검토자 지정 버튼을 누르세요.',
                  side: 'right' as const,
                },
              },
              {
                element: '#flow-practice-reviewer-assign',
                advanceOn: 'click',
                popover: {
                  title: '검토자를 지정하세요',
                  description:
                    '검색 결과에서 "검토자_실습"을 선택한 뒤 이 버튼을 눌러 실제 보고서에 지정합니다.',
                  side: 'right' as const,
                },
              },
              {
                element: '#flow-practice-pdf-prepare',
                advanceOn: 'click',
                popover: {
                  title: '2. 검토용 PDF를 준비하세요',
                  description:
                    'PDF 준비를 눌러 작업을 접수합니다. 준비된 파일이 목록에 나타날 때까지 기다린 뒤 다음 단계로 진행하세요.',
                  side: 'right' as const,
                },
              },
              {
                element: '#flow-practice-pdf-output',
                waitForElement: 3000,
                popover: {
                  title: '준비된 PDF를 확인하세요',
                  description:
                    'PDF 준비가 끝나면 파일이 이 목록에 표시됩니다. 파일을 확인한 뒤 다음으로 진행하세요.',
                  side: 'right' as const,
                },
              },
              {
                element: '#flow-practice-review-request',
                advanceOn: 'click',
                popover: {
                  title: '3. 실제 검토 요청을 보내세요',
                  description:
                    '요청 버튼이 활성화되면 누릅니다. 접수 뒤 상단의 검토 역할로 전환하면 검토 대기함에 이 보고서가 나타납니다.',
                  side: 'top' as const,
                },
              },
              {
                element: '#flow-practice-role-reviewer',
                popover: {
                  title: '4. 검토자로 이동하세요',
                  description:
                    '요청이 접수된 뒤에 검토 역할을 선택합니다. 검토자는 보고서와 근거를 확인한 다음 승인 또는 반려를 직접 결정합니다.',
                  side: 'bottom' as const,
                },
              },
            ],
    [practice?.reviewerReady, reviewBodyReady],
  );
  let requestStatus = 'PDF를 준비하면 검토를 요청할 수 있습니다.';
  if (reviewRequestPending) {
    requestStatus = '검토 요청이 접수되어 검토자 응답을 기다리고 있습니다.';
  } else if (reviewStateChecking) {
    requestStatus = '현재 업무가 검토 요청을 받을 수 있는지 확인하고 있습니다.';
  } else if (workflowQueryFailed) {
    requestStatus =
      '현재 업무 상태를 확인하지 못했습니다. 화면을 새로고침한 뒤 다시 확인해 주세요.';
  } else if (workCannotBeReviewed && revision.completion_policy === 'private_finalize') {
    requestStatus = '이 보고서는 개인 완료 방식이라 독립 검토를 요청할 수 없습니다.';
  } else if (activeRun.data?.status === 'review_pending') {
    requestStatus = '이 보고서는 이미 검토 대기 중입니다. 검토 결과를 기다려 주세요.';
  } else if (workCannotBeReviewed) {
    requestStatus =
      '이 업무는 이미 승인되었거나 종료되었습니다. 진행 중인 업무의 보고서를 열어 주세요.';
  } else if (!outputPolicyAllows) {
    requestStatus = outputPolicyMessage;
  } else if (!reviewBodyReady) {
    requestStatus =
      unresolvedFollowupCount > 0
        ? `후속 업무 ${unresolvedFollowupCount}건의 담당자와 증빙 조건을 확정해야 검토를 요청할 수 있습니다.`
        : '보고서의 확정 정보를 확인한 뒤 검토를 요청할 수 있습니다.';
  } else if (!reviewerReady) {
    requestStatus = reviewer
      ? '선택한 검토자를 먼저 지정해 주세요.'
      : '독립 검토자를 찾아 지정해 주세요.';
  } else if (outputs.isPending) {
    requestStatus = 'PDF 준비 상태를 확인하고 있습니다.';
  } else if (outputsReady) {
    requestStatus = '준비가 완료되었습니다. 독립 검토 요청을 보낼 수 있습니다.';
  } else if (reviewOutputs.length) {
    requestStatus = '사용 가능한 PDF가 준비되면 검토를 요청할 수 있습니다.';
  }

  useEffect(() => {
    setReviewer(assignedReviewerId);
  }, [assignedReviewerId]);

  return (
    <section className="review-preparation" aria-label="독립 검토 요청 준비">
      <FlowPracticeGuide
        enabled={practice?.role === 'flow'}
        tourId={`review-preparation-${report.id}-${practice?.reviewerReady ? 'ready' : 'setup'}`}
        steps={practiceSteps}
        label="검토 요청 실습 안내 다시 보기"
      />
      <ol className="review-preparation-steps">
        <li className="review-preparation-step">
          <div className="review-preparation-step-heading">
            <span className="review-preparation-index" aria-hidden="true">
              1
            </span>
            <div className="review-preparation-step-title">
              <h3>검토자 지정</h3>
              <p>보고서를 확인할 독립 검토자를 선택합니다.</p>
            </div>
            <span className="review-preparation-state" data-complete={reviewerReady}>
              {reviewerReady ? '지정됨' : '필요'}
            </span>
          </div>
          <div className="review-preparation-step-content">
            <div className="review-preparation-picker" id="flow-practice-reviewer-picker">
              <ReviewerPicker selectedId={reviewer} onSelect={setReviewer} />
            </div>
            <button
              id="flow-practice-reviewer-assign"
              type="button"
              className="secondary"
              disabled={!reviewer || reviewer === assignedReviewerId || action.busy}
              onClick={() =>
                void action.run(async () => {
                  const result = await call('setReviewer', {
                    path: { report_id: report.id },
                    body: { reviewer_id: reviewer, expected_revision_id: revision.id },
                  });
                  const refreshed = await reportQuery.refetch({ throwOnError: true });
                  setReviewer(refreshed.data?.reviewer_assignment?.reviewer_id || '');
                  return result;
                })
              }
            >
              검토자 지정
            </button>
          </div>
        </li>

        <li className="review-preparation-step">
          <div className="review-preparation-step-heading">
            <span className="review-preparation-index" aria-hidden="true">
              2
            </span>
            <div className="review-preparation-step-title">
              <h3>검토용 PDF</h3>
              <p>검토할 버전의 PDF를 준비하고 파일을 확인합니다.</p>
            </div>
            <span className="review-preparation-state" data-complete={outputsReady}>
              {outputs.isPending ? '확인 중' : outputsReady ? '준비됨' : '필요'}
            </span>
          </div>
          <div className="review-preparation-step-content">
            <button
              id="flow-practice-pdf-prepare"
              type="button"
              className="secondary"
              disabled={action.busy || !outputPolicyAllows}
              onClick={() =>
                void action.run(
                  async () => {
                    const job = await call('prepareOutputs', {
                      path: { revision_id: revision.id },
                      body: {
                        expected_revision_id: revision.id,
                        ...(revision.document ? { purpose: 'review' } : {}),
                      },
                    });
                    void outputs.refetch();
                    return job;
                  },
                  'PDF 준비 작업을 접수했습니다. 준비된 파일을 확인하세요.',
                  { invalidateQueries: false },
                )
              }
            >
              {companyOwned ? '내부 검토용 PDF 준비' : '전달용 PDF 준비'}
            </button>
            {!outputPolicyAllows && <p role="status">{outputPolicyMessage}</p>}
            <section
              className="review-preparation-outputs"
              id="flow-practice-pdf-output"
              aria-label="준비된 PDF 목록"
            >
              {!canDownloadOutput && outputDownloadMessage && (
                <p role="status">{outputDownloadMessage}</p>
              )}
              <QueryState query={outputs}>
                {reviewOutputs.length && canDownloadOutput
                  ? reviewOutputs.map((output) => (
                      <div className="review-preparation-output" key={output.id}>
                        <span className="review-preparation-audience">
                          대상 {output.audience_key}
                        </span>
                        {output.file ? (
                          <FileButton file={output.file} />
                        ) : (
                          <span className="muted">PDF 준비 필요</span>
                        )}
                      </div>
                    ))
                  : outputPolicyAllows &&
                    canDownloadOutput && <p className="muted">아직 준비된 PDF가 없습니다.</p>}
              </QueryState>
            </section>
          </div>
        </li>

        <li className="review-preparation-step">
          <div className="review-preparation-step-heading">
            <span className="review-preparation-index" aria-hidden="true">
              3
            </span>
            <div className="review-preparation-step-title">
              <h3>독립 검토 요청</h3>
              <p>요청을 보내면 지정된 검토자의 대기함에 등록됩니다.</p>
            </div>
            <span className="review-preparation-state" data-complete={canRequestReview}>
              {reviewRequestPending
                ? '접수됨'
                : workflowQueryFailed
                  ? '확인 필요'
                  : workCannotBeReviewed
                    ? '요청 불가'
                    : !reviewBodyReady
                      ? '본문 확인'
                      : canRequestReview
                        ? '요청 가능'
                        : '준비 중'}
            </span>
          </div>
          <div className="review-preparation-step-content">
            <p className="review-preparation-guidance" role="status">
              {requestStatus}
            </p>
            {!reviewBodyReady && (
              <button
                id="flow-practice-review-body-fix"
                type="button"
                className="secondary"
                onClick={onFixFollowups}
              >
                후속 업무 수정하기
              </button>
            )}
            <button
              id="flow-practice-review-request"
              type="button"
              disabled={action.busy || !outputPolicyAllows || !canRequestReview}
              onClick={() =>
                void action.run(async () => {
                  const result = await call('requestReview', {
                    path: { report_id: report.id },
                    body: {
                      expected_revision_id: revision.id,
                      output_ids: reviewOutputs.map((output) => output.id),
                    },
                  });
                  await reportQuery.refetch({ throwOnError: true });
                  return result;
                }, '검토 요청을 서버에 등록했습니다.')
              }
            >
              {reviewRequestPending ? '검토 요청 접수됨' : '검토 요청 보내기'}
            </button>
          </div>
        </li>
      </ol>

      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
