import { beforeEach, expect, test, vi } from 'vitest';
import { uploadFile } from '@/features/document';
import { canRestoreOwnerBackup, restoreOwnerBackup } from '@/features/lifecycle/owner-backup';
import { call } from '@/shared/api/client';

vi.mock('@/features/document', () => ({ uploadFile: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ call: vi.fn() }));

const files = {
  json: new File(['{}'], 'report.json'),
  manifest: new File(['{}'], 'manifest.json'),
};
const personal = { kind: 'user', user_id: 'user' } as const;
const company = { kind: 'company', company_id: 'company' } as const;

beforeEach(() => vi.resetAllMocks());

test('개인 서명 백업은 PDF 없이도 같은 소유 범위에서 실제 복원 요청을 구성한다', async () => {
  expect(canRestoreOwnerBackup(personal, files)).toBe(true);
  const upload = vi.mocked(uploadFile);
  upload.mockResolvedValueOnce({ id: 'json-upload' } as Awaited<ReturnType<typeof uploadFile>>);
  upload.mockResolvedValueOnce({ id: 'signed-upload' } as Awaited<ReturnType<typeof uploadFile>>);
  vi.mocked(call).mockResolvedValue({ revision_id: 'restored', job_id: null, restored: true });
  await expect(restoreOwnerBackup(personal, files, 'use_imported')).resolves.toMatchObject({
    revision_id: 'restored',
    restored: true,
  });
  expect(upload.mock.calls).toEqual([
    [files.json, { purpose: 'backup', owner: personal }],
    [files.manifest, { purpose: 'backup', owner: personal }],
  ]);
  expect(call).toHaveBeenCalledWith('importOwnerBackup', {
    body: {
      owner: personal,
      pdf_upload_id: null,
      json_upload_id: 'json-upload',
      manifest_upload_id: 'signed-upload',
      conflict_choice: 'use_imported',
    },
  });
});

test('회사 복원은 PDF가 있어야 하며 선택한 회사 안에 세 파일을 예약한다', async () => {
  expect(canRestoreOwnerBackup(company, files)).toBe(false);
  await expect(restoreOwnerBackup(company, files, 'keep_existing')).rejects.toThrow(/PDF/);
  expect(uploadFile).not.toHaveBeenCalled();
  const pdf = new File(['%PDF-'], 'report.pdf');
  for (const id of ['json-upload', 'signed-upload', 'pdf-upload']) {
    vi.mocked(uploadFile).mockResolvedValueOnce({ id } as Awaited<ReturnType<typeof uploadFile>>);
  }
  await restoreOwnerBackup(company, { ...files, pdf }, 'keep_existing');
  expect(vi.mocked(uploadFile).mock.calls.every(([, context]) => context.owner === company)).toBe(
    true,
  );
  expect(call).toHaveBeenCalledWith('importOwnerBackup', {
    body: expect.objectContaining({
      owner: company,
      pdf_upload_id: 'pdf-upload',
      conflict_choice: 'keep_existing',
    }),
  });
});
