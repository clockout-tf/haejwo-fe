import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type { JobRef } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';

function progressing(status: JobRef['status'] | undefined) {
  return status === 'pending' || status === 'running' || status === 'retry_wait';
}

export function useBackupJob(revisionId: string, operation: 'listBackups' | 'listBackupChecks') {
  const action = useAction();
  const client = useQueryClient();
  const afterSuccess = useRef<(() => void) | undefined>(undefined);
  const [job, setJob] = useState<JobRef>();
  const query = useQuery({
    queryKey: ['getJob', { job_id: job?.job_id }, {}],
    enabled: progressing(job?.status),
    queryFn: ({ signal }) => call('getJob', { path: { job_id: job?.job_id ?? '' }, signal }),
    retry: false,
    refetchInterval: ({ state }) =>
      !state.error && progressing(state.data?.status) ? 2000 : false,
  });
  const status = progressing(job?.status) ? (query.data?.status ?? job?.status) : job?.status;
  const complete = status === 'succeeded';
  const failed = status === 'failed' || status === 'cancelled';
  const uncertain = !!job && !complete && !failed && (!!query.error || !progressing(status));
  const busy = action.busy || (progressing(status) && !uncertain);
  const jobId = job?.job_id;
  useEffect(() => {
    if (!complete || !jobId) return;
    void client.invalidateQueries({ queryKey: [operation, { revision_id: revisionId }] });
    const next = afterSuccess.current;
    afterSuccess.current = undefined;
    next?.();
  }, [client, complete, jobId, operation, revisionId]);
  async function start(request: () => Promise<JobRef>, onSuccess?: () => void) {
    if (busy || uncertain) return;
    setJob(undefined);
    const response = await action.run(request, '', { invalidateQueries: false });
    if (response) {
      afterSuccess.current = onSuccess;
      setJob(response);
    }
  }
  async function refresh() {
    const result = await query.refetch();
    if (result.data && !result.error)
      setJob({ job_id: result.data.id, status: result.data.status });
  }
  return {
    start,
    refresh,
    refreshing: query.isFetching,
    busy,
    uncertain,
    failed,
    complete,
    error: action.error,
  };
}

function BackupCompletionToast({ label }: { label: string }) {
  const toast = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = toast.current;
    if (!element) return;
    element.showPopover();
    const timer = window.setTimeout(() => element.hidePopover(), 4000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div
      ref={toast}
      popover="manual"
      className="toast selection-toast backup-completion"
      role="status"
      aria-atomic="true"
    >
      {label} 완료
    </div>
  );
}

export function BackupJobStatus({
  task,
  label,
}: {
  task: ReturnType<typeof useBackupJob>;
  label: string;
}) {
  if (task.error) return <Result error={task.error} notice="" />;
  if (task.uncertain)
    return (
      <div role="status">
        {label} 상태를 확인해 주세요.{' '}
        <button
          type="button"
          className="secondary"
          disabled={task.refreshing}
          onClick={task.refresh}
        >
          상태 다시 확인
        </button>
      </div>
    );
  if (task.failed)
    return (
      <p className="delivery-attention" role="alert">
        {label} 실패 · 다시 시도해 주세요.
      </p>
    );
  if (task.complete) return <BackupCompletionToast label={label} />;
  if (!task.busy) return null;
  return (
    <p className="backup-job-status" role="status">
      <span aria-hidden="true" className="loading-dot" />
      {label} 중
    </p>
  );
}
