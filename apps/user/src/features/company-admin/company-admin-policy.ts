import type {
  Company,
  CompanyAssetDeletePreview,
  CompanyAssetRef,
  CompanyCopyInput,
  CompanyMember,
  Document,
} from '@/shared/api/generated/types';

export function administrationAllowed(
  status: Company['status'],
  membership: Pick<CompanyMember, 'active' | 'is_admin'>,
): boolean {
  return status === 'active' && membership.active && membership.is_admin;
}

export function personalDocumentCopyRequest(
  company: Pick<Company, 'status' | 'revision'>,
  document:
    | Pick<Document, 'source_id' | 'latest_version_id' | 'copy_to_company_allowed'>
    | undefined,
  confirmed: boolean,
): CompanyCopyInput | undefined {
  if (
    !confirmed ||
    company.status !== 'active' ||
    document?.copy_to_company_allowed !== true ||
    document?.source_id !== null ||
    !document.latest_version_id
  )
    return undefined;
  return {
    source_document_version_id: document.latest_version_id,
    expected_company_revision: company.revision,
    org_id: null,
    confirm_company_copy: true,
  };
}

export function assetPreviewCurrent(
  preview: CompanyAssetDeletePreview,
  resource: CompanyAssetRef,
  companyRevision: number,
  now: number,
): boolean {
  return (
    preview.resource.id === resource.id &&
    preview.resource.kind === resource.kind &&
    preview.expected_company_revision === companyRevision &&
    Date.parse(preview.expires_at) > now
  );
}
