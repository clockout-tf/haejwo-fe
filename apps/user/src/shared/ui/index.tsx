import type { ReactNode } from 'react';
import { ApiError, download, ResponseFormatError, StaleResponseError } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type { VersionDiff } from '@/shared/api/generated/types';
import { ThemeMascot } from '@/shared/theme/ThemeProvider';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { getAiErrorGuidance } from './ai-error-guidance';
import { formatErrorOwner } from './errorOwner';
import { keyed } from './keys';

export function AiErrorGuidance({ code }: { code: string }) {
  const guidance = getAiErrorGuidance(code);
  return guidance ? <p className="muted">{guidance}</p> : null;
}

function responseFailureTitle(error: ResponseFormatError): string {
  switch (error.operation) {
    case 'commitEdit':
      return '정식 버전이 저장됐는지 확인할 수 없습니다.';
    case 'saveDraft':
      return '초안이 임시 저장됐는지 확인할 수 없습니다.';
    case 'requestRecheck':
      return '임시본 재검수 요청이 접수됐는지 확인할 수 없습니다.';
    case 'cancelEdit':
      return '수정이 취소됐는지 확인할 수 없습니다.';
    case 'prepareOutputs':
      return 'PDF 준비 상태를 확인하지 못했습니다.';
    case 'setReviewer':
      return '검토자 지정 결과를 확인하지 못했습니다.';
    case 'requestReview':
      return '검토 요청 상태를 확인하지 못했습니다.';
    default:
      return '서버 응답을 확인하지 못했습니다.';
  }
}

function responseFailureGuidance(error: ResponseFormatError): string {
  switch (error.operation) {
    case 'commitEdit':
      return '다시 확정하기 전에 버전 이력에서 방금 수정한 내용이 저장됐는지 확인하시기 바랍니다.';
    case 'saveDraft':
    case 'cancelEdit':
      return '수정한 내용이 사라질 수 있습니다. 화면을 닫기 전에 변경한 내용을 따로 복사해 둡니다.';
    case 'requestRecheck':
      return '다시 요청하기 전에 AI 검수 후보에 새 결과가 있는지 확인하시기 바랍니다.';
    default:
      return '이미 처리됐을 수 있습니다. 다시 요청하기 전에 화면을 새로고침해 상태를 확인하시기 바랍니다.';
  }
}

export function ErrorState({ error }: { error: unknown }) {
  if (!error) return null;
  const info = error instanceof ApiError ? error.info : undefined;
  return (
    <div className="error" role="alert">
      <ThemeMascot />
      <strong>
        {error instanceof ResponseFormatError
          ? responseFailureTitle(error)
          : info
            ? getSafeErrorMessage(info.code, info.message)
            : error instanceof Error
              ? error.message
              : typeof error === 'string'
                ? error
                : '오류가 발생했습니다.'}
      </strong>
      {error instanceof ResponseFormatError && (
        <>
          <p className="muted">{responseFailureGuidance(error)}</p>
          <small>요청 ID {error.requestId}</small>
        </>
      )}
      {info && <AiErrorGuidance code={info.code} />}
      {info?.code === 'RESOURCE_NOT_FOUND' ? (
        <>
          <p>목록을 새로고침한 뒤에도 열리지 않으면 관리자에게 접근 권한을 확인해 주세요.</p>
          {info.external_result === 'unknown' && (
            <p>처리 결과가 확인될 때까지 다시 전송하지 마세요.</p>
          )}
          <details>
            <summary>문의용 정보</summary>
            <small>
              오류 코드 {info.code}
              <br />
              요청 ID {info.request_id}
            </small>
          </details>
        </>
      ) : (
        info && (
          <small>
            {info.code} · {info.stage} · 해결 담당: {formatErrorOwner(info.resolution_owner)}
            <br />
            요청 ID {info.request_id}
            {info.external_result === 'unknown' && ' · 결과 불명확: 자동 재전송 금지'}
          </small>
        )
      )}
    </div>
  );
}
export function Panel({
  title,
  children,
  sub,
  action,
}: {
  title: ReactNode;
  children: ReactNode;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {action || (sub && <small>{sub}</small>)}
      </div>
      {action && sub && <p className="muted">{sub}</p>}
      {children}
    </section>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className="status" data-state={value}>
      {labels[value] || value}
    </span>
  );
}
const labels: Record<string, string> = {
  collecting: '자료 확보 중',
  generating: 'AI 생성 중',
  checking: 'AI 검수 중',
  editing: '작성 중',
  review_pending: '검토 대기',
  approved: '승인 확정',
  finalized: '개인 완료',
  blocked: '해결 필요',
  ended: '종료',
  pending: '대기',
  running: '진행 중',
  succeeded: '성공',
  failed: '실패',
  unknown: '결과 확인 필요',
  valid: '사용 가능',
  selected: '선택됨',
  acquiring: '확보 중',
  excluded: '제외',
  rejected: '반려',
  open: '미완료',
  completed: '완료',
  closed: '종료',
  accepted: '발송 접수',
  partial: '일부 완료',
  waiting_slot: '슬롯 대기',
  awaiting_choice: '작성자 선택 대기',
  satisfied: '충족',
  unsatisfied: '미충족',
  unverified: '미검증',
  active: '연결됨',
  disconnected: '연결 해제',
  reauth_required: '재승인 필요',
  revoked: '권한 회수',
  confirmed: '확인',
  unconfirmed: '미확인',
  unavailable: '확인 불가',
  cancelled: '취소',
  retry_wait: '재시도 대기',
  writing: '저장 중',
  ready: '준비 완료',
  uploading: '전송 중',
  staged: '전송 완료',
  reserved: '예약',
  committed: '확정',
  expired: '만료',
  released: '해제',
};
export function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Lucide Download — public/lucide-LICENSE.txt */}
      <path d="M12 15V3" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
    </svg>
  );
}

export function DownloadButton({
  label,
  busy = false,
  onClick,
}: {
  label: string;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="secondary file-download-button"
      type="button"
      aria-label={label}
      title={label}
      disabled={busy}
      aria-busy={busy}
      onClick={onClick}
    >
      {busy ? <span aria-hidden="true" className="loading-dot" /> : <DownloadIcon />}
    </button>
  );
}

export function FileButton({
  file,
  iconOnly = false,
}: {
  file: { id: string; filename: string } | null;
  iconOnly?: boolean;
}) {
  if (!file) return <span>파일 접근 불가</span>;
  const button = (
    <DownloadButton
      label={`다운로드 · ${file.filename}`}
      onClick={() =>
        void download(file).catch(() => alert('파일 접근 권한 및 보존 상태를 확인합니다.'))
      }
    />
  );
  return iconOnly ? (
    button
  ) : (
    <span className="file-download-row">
      <span>{file.filename}</span>
      {button}
    </span>
  );
}
export function Empty({ text = '항목이 없습니다.' }: { text?: string }) {
  return <p className="muted empty">{text}</p>;
}
export function QueryState({
  query,
  children,
  skeleton = 'section',
}: {
  query: { isPending: boolean; error: unknown; data?: unknown; refetch: () => unknown };
  children: ReactNode;
  /** 불러오는 동안 보여 줄 뼈대 모양(기본: 목록 3줄, desk: 업무 데스크 모양) */
  skeleton?: 'section' | 'desk' | 'line';
}) {
  if (query.isPending) return <LoadingSkeleton variant={skeleton} />;
  const preserveCachedView = query.error instanceof StaleResponseError && query.data !== undefined;
  if (query.error && !preserveCachedView)
    return (
      <>
        <ErrorState error={query.error} />
        <button type="button" onClick={() => void query.refetch()}>
          다시 조회
        </button>
      </>
    );
  return (
    <>
      {children}
      {preserveCachedView && (
        <>
          <button type="button" onClick={() => void query.refetch()}>
            다시 조회
          </button>
        </>
      )}
    </>
  );
}
export function Result({ error, notice }: { error: unknown; notice: string }) {
  return (
    <>
      <ErrorState error={error} />
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </>
  );
}
export function Details({ data }: { data: unknown }) {
  return <pre className="details">{JSON.stringify(data, null, 2)}</pre>;
}

export function PageMore({
  query,
}: {
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
}) {
  return query.hasNextPage ? (
    <button
      type="button"
      className="secondary"
      disabled={query.isFetchingNextPage}
      onClick={() => void query.fetchNextPage()}
    >
      {query.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
    </button>
  ) : null;
}

export function VersionChanges({ diff }: { diff: VersionDiff }) {
  const labels = { added: '추가', removed: '삭제', modified: '수정', moved: '순서 이동' };
  return (
    <section aria-label="버전 비교 결과">
      <p>비교 기준: {diff.mode}</p>
      {diff.limitation && <p className="muted">{diff.limitation}</p>}
      {!diff.changes.length && <Empty text="비교 가능한 범위에서 변경 사항이 없습니다." />}
      {keyed(diff.changes).map(({ value: change, key }) => (
        <div key={key} className="item">
          <strong>
            {labels[change.kind]} · {change.item_id}
          </strong>
          {change.before !== undefined && <p className="section-text">이전: {change.before}</p>}
          {change.after !== undefined && <p className="section-text">이후: {change.after}</p>}
        </div>
      ))}
    </section>
  );
}
