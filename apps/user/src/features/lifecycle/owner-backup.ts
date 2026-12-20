import { uploadFile } from '@/features/document';
import { call } from '@/shared/api/client';
import type { OwnerBackupImport, OwnerBackupResult, OwnerRef } from '@/shared/api/generated/types';

export type OwnerBackupFiles = { pdf?: File; json?: File; manifest?: File };

export function canRestoreOwnerBackup(owner: OwnerRef, files: OwnerBackupFiles): boolean {
  return !!files.json && !!files.manifest && (owner.kind !== 'company' || !!files.pdf);
}

export async function restoreOwnerBackup(
  owner: OwnerRef,
  { pdf, json, manifest }: OwnerBackupFiles,
  choice: OwnerBackupImport['conflict_choice'],
): Promise<OwnerBackupResult> {
  if (!json || !manifest || (owner.kind === 'company' && !pdf)) {
    throw new Error(
      owner.kind === 'company'
        ? '회사 백업의 PDF, 구조화 JSON, 서명 목록을 선택합니다.'
        : '구조화 JSON과 서명 목록을 선택합니다.',
    );
  }
  const context = { purpose: 'backup', owner } as const;
  const uploadedJson = await uploadFile(json, context);
  const uploadedManifest = await uploadFile(manifest, context);
  const uploadedPdf = pdf ? await uploadFile(pdf, context) : undefined;
  return call('importOwnerBackup', {
    body: {
      owner,
      pdf_upload_id: uploadedPdf?.id ?? null,
      json_upload_id: uploadedJson.id,
      manifest_upload_id: uploadedManifest.id,
      conflict_choice: choice,
    },
  });
}
