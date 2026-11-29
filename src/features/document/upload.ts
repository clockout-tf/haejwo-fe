import { ApiError, call } from '@/shared/api/client';
import type { InputItem, UploadInput } from '@/shared/api/generated/types';
import { sha256 } from '@/shared/browser/storage';
export async function uploadFile(
  file: File,
  context: Pick<UploadInput, 'purpose' | 'run_id' | 'input_id' | 'target_id'>,
) {
  if (file.size > 50_000_000 || file.size === 0)
    throw new ApiError('파일 크기는 1바이트~50 MB여야 합니다.');
  const hash = await sha256(file);
  const reservation = await call('reserveUpload', {
    body: {
      ...context,
      filename: file.name,
      size_bytes: file.size,
      sha256: hash,
      media_type: file.type || 'application/octet-stream',
    },
  });
  const uploaded = await call('uploadContent', { path: { upload_id: reservation.id }, body: file });
  if (uploaded.status !== 'staged' || uploaded.sha256 !== hash)
    throw new ApiError('업로드의 실제 바이트 상태를 확인하세요.');
  return uploaded;
}
export async function addDirectInput(runId: string, file: File, existing?: InputItem) {
  if (!/\.(pdf|docx|txt)$/i.test(file.name))
    throw new ApiError('PDF, DOCX, TXT 파일만 선택하세요. 스캔 PDF OCR은 지원하지 않습니다.');
  const input =
    existing ||
    (await call('selectInput', {
      path: { run_id: runId },
      body: { source_kind: 'direct', client_filename: file.name },
    }));
  let uploadId: string | undefined;
  try {
    const up = await uploadFile(file, { purpose: 'input', run_id: runId, input_id: input.id });
    uploadId = up.id;
    return await call('attachInputUpload', {
      path: { input_id: input.id },
      body: { upload_id: up.id },
    });
  } catch (e) {
    if (
      e instanceof ApiError &&
      e.status &&
      e.status < 500 &&
      e.info?.external_result !== 'unknown'
    ) {
      await call('reportInputFailure', {
        path: { input_id: input.id },
        body: { error_code: 'UPLOAD_FAILED', ...(uploadId ? { upload_id: uploadId } : {}) },
      }).catch(() => undefined);
    }
    throw e;
  }
}
