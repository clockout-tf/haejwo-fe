import { JobStatus, states } from '@/shared/ui/JobStatus';
import './collection-summary.css';
import './processing-jobs.css';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type { InputItem, Job } from '@/shared/api/generated/types';
import { AiErrorGuidance } from '@/shared/ui';

const titles: Record<string, string> = {
  transcribe: '녹음 전사',
  generate_report: '보고서 생성',
  check_report: '보고서 검수',
  extract_document: '본문 추출',
  collect_document: '자료 수집',
};
type Props = {
  jobs: Job[];
  inputs: InputItem[];
  busy: boolean;
  onCheck: () => void;
  onRetry: (id: string) => void;
};

function jobMessage(job: Job): string {
  const error = job.error;
  if (!error) return '';
  if (job.kind === 'collect_document' && error.code === 'COLLECTION_FAILED') {
    if (job.status === 'failed' && error.retryable)
      return '연결을 확인하고 다시 시도하시기 바랍니다.';
    if (job.status === 'blocked') return '연결한 폴더와 접근 권한을 확인하시기 바랍니다.';
    if (job.status === 'retry_wait') return '잠시 후 자동으로 다시 시도합니다.';
  }
  if (job.status === 'unknown' && error.code === 'RESULT_UNKNOWN')
    return '중복 처리를 막으려면 먼저 상태를 확인하시기 바랍니다.';
  return getSafeErrorMessage(error.code, error.message);
}

function JobRow({
  sharedTitle,
  job,
  onCheck,
  input,
  inline,
  busy,
  onRetry,
}: Pick<Props, 'busy' | 'onRetry' | 'onCheck'> & {
  job: Job;
  sharedTitle?: boolean;
  input?: InputItem;
  inline?: boolean;
}) {
  const title = titles[job.kind] ?? job.kind;
  const file = inline ? undefined : input?.client_filename;
  const error = job.error;
  const retryable =
    error?.retryable &&
    job.status !== 'unknown' &&
    job.status !== 'succeeded' &&
    job.status !== 'retry_wait';
  const message = jobMessage(job);
  const duplicate = error && (input?.error?.code === error.code || (inline && input?.error));
  const compact = inline || sharedTitle;
  const line = (
    <>
      <JobStatus state={job.status} />
      {!compact && <span>{file || title}</span>}
    </>
  );
  const body = (
    <>
      {' '}
      {!error && job.status === 'paused' && !job.next_attempt_at && (
        <p>재개 조건을 확인하시기 바랍니다.</p>
      )}
      {error && (
        <>
          {!duplicate && <p className="job-error">{message}</p>}
          <AiErrorGuidance code={error.code} />
          <div className="job-actions">
            <details>
              <summary>{inline ? '작업 로그' : '오류 상세'}</summary>
              {(duplicate || message !== getSafeErrorMessage(error.code, error.message)) && (
                <p>{getSafeErrorMessage(error.code, error.message)}</p>
              )}
              <p>
                {error.code} · 요청 ID {error.request_id}
              </p>
            </details>
            {job.status === 'unknown' && (
              <button type="button" className="secondary" disabled={busy} onClick={onCheck}>
                상태 확인
              </button>
            )}
            {retryable && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => onRetry(job.id)}
              >
                다시 시도
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
  return (
    <li className="compact-job">
      {error || job.status === 'paused' ? (
        <details open={!compact}>
          <summary>{line}</summary>
          {compact && !sharedTitle && <small>{title}</small>}
          {body}
        </details>
      ) : (
        <div className="compact-line">{line}</div>
      )}
    </li>
  );
}

export function ProcessingJobs({
  jobs,
  inputs,
  busy,
  onRetry,
  onCheck,
  inline,
}: Props & { inline?: boolean }) {
  const sharedTitle =
    !inline &&
    jobs.length > 1 &&
    jobs.every((job) => job.kind === 'collect_document' && job.target_id === jobs[0].target_id);
  return (
    <ul className="job-list">
      {jobs.map((job) => (
        <JobRow
          key={job.id}
          job={job}
          sharedTitle={sharedTitle}
          inline={inline}
          busy={busy}
          onRetry={onRetry}
          onCheck={onCheck}
          input={inputs.find((i) => i.id === job.target_id || i.recording_id === job.target_id)}
        />
      ))}
    </ul>
  );
}

export function groupInputJobs(inputs: InputItem[], jobs: Job[]) {
  const byInput = new Map<string, Job[]>();
  const other: Job[] = [];
  for (const job of jobs) {
    if (job.kind !== 'extract_document' && job.kind !== 'collect_document') {
      other.push(job);
      continue;
    }
    const input = inputs.find(
      (item) =>
        item.id === job.target_id && item.source_kind !== 'recording' && item.status !== 'excluded',
    );
    if (!input) {
      other.push(job);
      continue;
    }
    if (job.status === 'succeeded' && !job.error) continue;
    const group = byInput.get(input.id) ?? [];
    group.push(job);
    byInput.set(input.id, group);
  }
  return { byInput, other };
}

export function InputJobDetails({ jobs, busy, onRetry }: Omit<Props, 'inputs' | 'onCheck'>) {
  return (
    <>
      {jobs.map((job) => (
        <div key={job.id}>
          <p>
            {titles[job.kind] ?? job.kind} · {states[job.status]}
          </p>
          {job.error && (
            <>
              <p>
                {job.error.code} · 요청 ID {job.error.request_id}
              </p>
              <AiErrorGuidance code={job.error.code} />
              {job.error.retryable && job.status !== 'unknown' && job.status !== 'succeeded' && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => onRetry(job.id)}
                >
                  작업 다시 시도
                </button>
              )}
            </>
          )}
        </div>
      ))}
    </>
  );
}
