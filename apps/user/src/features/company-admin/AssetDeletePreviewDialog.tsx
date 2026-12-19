import { useEffect, useState } from 'react';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyAsset,
  CompanyAssetDeletePreview,
} from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';
import { AssetIdentity } from './AssetIdentity';
import { assetPreviewCurrent } from './company-admin-policy';

export function AssetDeletePreviewDialog({
  company,
  asset,
  preview,
  onBack,
  onClose,
}: {
  company: Company;
  asset: CompanyAsset;
  preview: CompanyAssetDeletePreview;
  onBack: () => void;
  onClose: () => void;
}) {
  const action = useAction();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setExpired(true),
      Date.parse(preview.expires_at) - Date.now(),
    );
    return () => window.clearTimeout(timer);
  }, [preview.expires_at]);

  const isCurrent = () =>
    !expired && assetPreviewCurrent(preview, asset, company.revision, Date.now());

  function requestDeletion() {
    if (action.busy || action.notice || !isCurrent()) return;
    if (!window.confirm(`확인을 누르면 ‘${asset.title}’ 삭제를 요청합니다.`) || !isCurrent())
      return;
    void action.run(
      () =>
        call('deleteCompanyAsset', {
          path: { company_id: company.id },
          body: {
            resource: preview.resource,
            expected_company_revision: preview.expected_company_revision,
            impact_digest: preview.impact_digest,
          },
        }),
      '삭제 요청을 접수했습니다.',
    );
  }

  return (
    <Modal
      title="삭제 영향 미리보기"
      open
      iconClose
      onClose={() => {
        if (!action.busy) onClose();
      }}
    >
      <AssetIdentity company={company} asset={asset} />
      {!action.notice && (
        <section className="company-delete-preview" role="status">
          <div className="company-delete-impact">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <use href="/desk-assets/icons.svg#CircleAlert" />
            </svg>
            <div>
              <strong>삭제 영향 {preview.affected_items.toLocaleString('ko-KR')}건</strong>
              <p>삭제 요청이 접수되면 해당 항목에 접근할 수 없습니다.</p>
            </div>
          </div>
          {isCurrent() ? (
            <p className="company-preview-expiry">
              미리보기 유효 기한
              <time dateTime={preview.expires_at}>
                {new Date(preview.expires_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}{' '}
                (한국 시간)
              </time>
            </p>
          ) : (
            <p className="company-admin-warning">
              유효 기한이 지났거나 회사 정보가 변경되었습니다. 관리 화면에서 삭제 영향을 다시
              확인해야 합니다.
            </p>
          )}
        </section>
      )}
      <Result error={action.error} notice={action.notice} />
      <div className="company-actions company-asset-footer">
        <button type="button" className="secondary" disabled={action.busy} onClick={onBack}>
          관리로 돌아가기
        </button>
        {!action.notice && (
          <button
            type="button"
            className="danger"
            disabled={action.busy || !isCurrent()}
            onClick={requestDeletion}
          >
            삭제 요청
          </button>
        )}
      </div>
    </Modal>
  );
}
