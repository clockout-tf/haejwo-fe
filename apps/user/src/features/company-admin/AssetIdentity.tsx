import type { Company, CompanyAsset } from '@/shared/api/generated/types';

export const assetLabels: Record<CompanyAsset['kind'], string> = {
  document: '자료',
  report: '보고서',
  template: '양식',
};

export function AssetIdentity({ company, asset }: { company: Company; asset: CompanyAsset }) {
  return (
    <div className="company-asset-identity">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <use href="/desk-assets/icons.svg#FileText" />
      </svg>
      <div>
        <strong>{asset.title}</strong>
        <small>
          {company.name} · {assetLabels[asset.kind]}
        </small>
      </div>
    </div>
  );
}
