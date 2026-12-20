import { ApiError, call } from '@/shared/api/client';
import type { Output, Revision } from '@/shared/api/generated/types';
import { walkPages } from '@/shared/api/pagination';

async function prepareReviewPdf(revision: Revision) {
  return call('prepareOutputs', {
    path: { revision_id: revision.id },
    body: {
      expected_revision_id: revision.id,
      ...(revision.document ? { purpose: 'review' } : {}),
    },
  });
}

async function readOutputs(revisionId: string, signal: AbortSignal) {
  const items: Output[] = [];
  for await (const item of walkPages(
    'listOutputs',
    { path: { revision_id: revisionId } },
    signal,
  )) {
    if (item.purpose !== 'personal_export') items.push(item);
  }
  return items;
}

function ready(items: Output[]) {
  return items.length > 0 && items.every((item) => item.file);
}

export async function ensureReviewOutputs(
  revision: Revision,
  signal: AbortSignal,
  onGenerating: () => void,
) {
  const existing = await readOutputs(revision.id, signal);
  if (ready(existing)) return existing;
  signal.throwIfAborted();
  onGenerating();
  const job = await prepareReviewPdf(revision);
  let status = job.status;
  const deadline = Date.now() + 90000;
  while (status === 'pending' || status === 'running' || status === 'retry_wait') {
    if (Date.now() >= deadline)
      throw new ApiError(
        'PDF 준비가 길어져 요청을 보내지 않았습니다. 잠시 후 준비 상태를 확인하시기 바랍니다.',
      );
    await new Promise((resolve) => setTimeout(resolve, 1500));
    signal.throwIfAborted();
    status = (await call('getJob', { path: { job_id: job.job_id }, signal })).status;
  }
  if (status !== 'succeeded')
    throw new ApiError(
      'PDF 준비가 끝나지 않아 요청을 보내지 않았습니다. PDF 상태를 확인하시기 바랍니다.',
    );
  const prepared = await readOutputs(revision.id, signal);
  if (!ready(prepared)) throw new ApiError('검토용 PDF를 확인할 수 없어 요청을 보내지 않았습니다.');
  return prepared;
}
