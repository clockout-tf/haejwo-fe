import { ApiError, call } from '@/shared/api/client';
import type {
  ClassificationSummary,
  InputItem,
  InputRole,
  OwnerRef,
  UploadInput,
} from '@/shared/api/generated/types';
import { sha256 } from '@/shared/browser/storage';

export type CompanyInputOwner = Extract<OwnerRef, { kind: 'company' }>;

export function uploadMediaType(file: Pick<File, 'name' | 'type'>): string {
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  if (extension === 'csv') return 'text/csv';
  if (extension === 'json') return 'application/json';
  if (extension === 'jsonl') return 'application/x-ndjson';
  return file.type || 'application/octet-stream';
}

export async function uploadFile(
  file: File,
  context: Pick<UploadInput, 'purpose' | 'run_id' | 'input_id' | 'target_id' | 'owner'>,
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
      media_type: uploadMediaType(file),
    },
  });
  const uploaded = await call('uploadContent', { path: { upload_id: reservation.id }, body: file });
  if (uploaded.status !== 'staged' || uploaded.sha256 !== hash)
    throw new ApiError('업로드의 실제 바이트 상태를 확인하세요.');
  return uploaded;
}
export function supportedDirectFile(filename: string, allowStructured: boolean): boolean {
  return (allowStructured ? /\.(pdf|docx|txt|csv|json|jsonl)$/i : /\.(pdf|docx|txt)$/i).test(
    filename,
  );
}
export function calculationFileExtensions(role: InputRole): string[] {
  return role.formats
    .filter((format) => format === 'csv' || format === 'json' || format === 'jsonl')
    .map((format) => `.${format}`);
}

export function acceptsCalculationFile(filename: string, role: InputRole): boolean {
  return calculationFileExtensions(role).some((extension) =>
    filename.toLowerCase().endsWith(extension),
  );
}

export async function addDirectInput(
  runId: string,
  file: File,
  {
    existing,
    allowStructured = false,
    role,
    companyOwner,
    initialClassification,
  }: {
    existing?: InputItem;
    allowStructured?: boolean;
    role?: InputRole;
    companyOwner?: CompanyInputOwner;
    initialClassification?: ClassificationSummary['current_classification'];
  } = {},
) {
  if (role && !acceptsCalculationFile(file.name, role))
    throw new ApiError(`${role.id} 역할에 허용된 형식의 자료를 선택하세요.`);
  if (!role && !supportedDirectFile(file.name, allowStructured))
    throw new ApiError(
      allowStructured
        ? 'PDF, DOCX, TXT, CSV, JSON, JSONL 파일만 선택하세요.'
        : 'PDF, DOCX, TXT 파일만 선택하세요. 스캔 PDF OCR은 지원하지 않습니다.',
    );
  if (!initialClassification) throw new ApiError('자료의 기밀 등급을 선택하세요.');
  if (existing) {
    await call('resolveInput', { path: { input_id: existing.id }, body: { action: 'retry' } });
  }
  const input =
    existing ||
    (await call('selectInput', {
      path: { run_id: runId },
      body: {
        source_kind: 'direct',
        client_filename: file.name,
        ...(role ? { role_id: role.id } : {}),
      },
    }));
  let uploadId: string | undefined;
  try {
    const up = await uploadFile(file, {
      purpose: 'input',
      run_id: runId,
      input_id: input.id,
      ...(companyOwner ? { owner: companyOwner } : {}),
    });
    uploadId = up.id;
    return await call('attachInputUpload', {
      path: { input_id: input.id },
      body: { upload_id: up.id, initial_classification: initialClassification },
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
