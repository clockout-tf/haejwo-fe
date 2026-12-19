'use client';

import { useState } from 'react';
import { PcSourceAction } from '@/features/company-pc/PcSourceAction';
import { Backups } from '@/features/lifecycle';
import { OwnerBackupRestore } from '@/features/lifecycle/OwnerBackupRestore';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyAsset,
  CompanyAssetDeletePreview,
  CompanyMember,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import { AssetDeletePreviewDialog } from './AssetDeletePreviewDialog';
import { AssetGrantDialog } from './AssetGrantDialog';
import { AssetIdentity, assetLabels } from './AssetIdentity';
import { CompanyDocumentRegistration } from './CompanyDocumentRegistration';

export function CompanyAssets({
  company,
  members,
}: {
  company: Company;
  members: CompanyMember[];
}) {
  const path = { company_id: company.id };
  const [kind, setKind] = useState<CompanyAsset['kind'] | ''>('');
  const [dialog, setDialog] = useState<'register' | 'restore' | null>(null);
  const [notice, setNotice] = useState('');
  const assets = usePagedApi('listCompanyAssets', {
    path,
    query: { limit: 50, ...(kind ? { kind } : {}) },
  });
  const tabs = (
    <fieldset className="company-asset-tabs" aria-label="자료 유형">
      {(['', 'document', 'template', 'report'] as const).map((value) => (
        <button
          type="button"
          className="quiet"
          key={value}
          aria-pressed={kind === value}
          onClick={() => setKind(value)}
        >
          {value ? assetLabels[value] : '전체'}
        </button>
      ))}
    </fieldset>
  );
  return (
    <Panel
      title="회사 자료실"
      action={
        <div className="company-library-actions">
          <button
            type="button"
            className="secondary"
            aria-haspopup="dialog"
            onClick={() => setDialog('restore')}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <use href="/desk-assets/icons.svg#RotateCcw" />
            </svg>
            회사 백업 복원
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setNotice('');
              setDialog('register');
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M12 5v14M5 12h14" />
            </svg>
            회사 자료 등록
          </button>
        </div>
      }
    >
      {dialog === 'register' && (
        <CompanyDocumentRegistration
          company={company}
          onClose={() => setDialog(null)}
          onRegistered={(message) => {
            setKind('');
            setDialog(null);
            setNotice(message);
          }}
        />
      )}
      {dialog === 'restore' && (
        <OwnerBackupRestore
          owner={{ kind: 'company', company_id: company.id }}
          ownerLabel={company.name}
          onClose={() => setDialog(null)}
        />
      )}
      {notice && <CompletionToast label={notice} />}
      <div className="pc-toolbar">
        {tabs}
        <PcSourceAction admin={company} />
      </div>
      <QueryState query={assets}>
        {assets.data?.items.length ? (
          <div className="company-asset-line company-columns">
            <span>이름</span>
            <span>유형</span>
            <span>관리</span>
          </div>
        ) : (
          <Empty text={kind ? '해당 유형의 항목이 없습니다.' : '등록된 회사 자료가 없습니다.'} />
        )}
        {assets.data?.items.map((asset) => (
          <AssetItem
            key={`${asset.kind}:${asset.id}`}
            company={company}
            asset={asset}
            members={members}
          />
        ))}
        <PageMore query={assets} />
      </QueryState>
    </Panel>
  );
}

type AssetProps = { company: Company; asset: CompanyAsset; members: CompanyMember[] };

function AssetItem({ company, asset, members }: AssetProps) {
  const [dialog, setDialog] = useState<'manage' | 'access' | null>(null);
  const active = asset.access_state === 'active';
  return (
    <div className="company-asset">
      <div className={active ? 'company-asset-line' : 'company-asset-line muted'}>
        <strong>{asset.title}</strong>
        <span>{assetLabels[asset.kind]}</span>
        {active ? (
          <button
            type="button"
            aria-haspopup="dialog"
            className="secondary"
            onClick={() => setDialog('manage')}
          >
            관리
          </button>
        ) : (
          <span>접근 불가</span>
        )}
      </div>
      {active && dialog === 'manage' && (
        <AssetManagementDialog
          company={company}
          asset={asset}
          onAccess={() => setDialog('access')}
          onClose={() => setDialog(null)}
        />
      )}
      {active && dialog === 'access' && (
        <AssetGrantDialog
          company={company}
          asset={asset}
          members={members}
          onBack={() => setDialog('manage')}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function AssetManagementDialog({
  company,
  asset,
  onAccess,
  onClose,
}: {
  company: Company;
  asset: CompanyAsset;
  onAccess: () => void;
  onClose: () => void;
}) {
  const action = useAction();
  const [preview, setPreview] = useState<CompanyAssetDeletePreview>();
  const [manageTemplate, setManageTemplate] = useState(false);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const path = { company_id: company.id };
  const resource = { kind: asset.kind, id: asset.id };
  const template = useApi(
    'getTemplate',
    { path: { template_id: asset.version_id ?? asset.id } },
    manageTemplate,
  );
  const digest = template.data?.definition_digest;
  async function loadPreview() {
    const result = await action.run(
      () => call('previewCompanyAssetDelete', { path, body: resource }),
      '',
      { invalidateQueries: false },
    );
    if (result) setPreview(result);
  }

  if (preview) {
    return (
      <AssetDeletePreviewDialog
        company={company}
        asset={asset}
        preview={preview}
        onBack={() => setPreview(undefined)}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal
      title={`${assetLabels[asset.kind]} 관리`}
      open
      iconClose
      onClose={() => {
        if (!action.busy) onClose();
      }}
    >
      <AssetIdentity company={company} asset={asset} />
      <div className="company-asset-options">
        {asset.kind === 'report' && (
          <a href={`/?panel=report&id=${encodeURIComponent(asset.id)}`}>보고서 열기</a>
        )}
        <button
          type="button"
          className="company-asset-option"
          aria-haspopup="dialog"
          aria-label="접근 권한 관리"
          disabled={action.busy}
          onClick={onAccess}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <use href="/desk-assets/icons.svg#UsersRound" />
          </svg>
          <span>
            접근 권한 관리
            <small>구성원별 권한을 부여하거나 회수합니다.</small>
          </span>
        </button>
        {asset.kind === 'template' && (
          <button
            type="button"
            className="company-asset-option"
            aria-expanded={manageTemplate}
            disabled={action.busy}
            onClick={() => setManageTemplate(!manageTemplate)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <use href="/desk-assets/icons.svg#Settings2" />
            </svg>
            <span>양식 사용 관리</span>
          </button>
        )}
        {asset.kind === 'report' && asset.version_id && (
          <details
            className="company-backup-option"
            onToggle={(event) => setBackupsOpen(event.currentTarget.open)}
          >
            <summary>보고서 서명 백업</summary>
            {backupsOpen && <Backups revisionId={asset.version_id} companyOwned />}
          </details>
        )}
        {manageTemplate && (
          <div className="row">
            <QueryState query={template}>
              {digest &&
                [true, false].map((enabled) => (
                  <button
                    type="button"
                    key={String(enabled)}
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(
                        () =>
                          call('setCompanyTemplateEnabled', {
                            path: { ...path, template_id: asset.version_id ?? asset.id },
                            body: { expected_definition_digest: digest, enabled },
                          }),
                        '양식 사용 설정을 저장했습니다.',
                      )
                    }
                  >
                    {enabled ? '사용 허용' : '사용 중지'}
                  </button>
                ))}
            </QueryState>
          </div>
        )}
        <button
          type="button"
          className="company-asset-option company-asset-remove"
          aria-label="삭제 영향 미리보기"
          aria-haspopup="dialog"
          disabled={action.busy}
          onClick={() => void loadPreview()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <use href="/desk-assets/icons.svg#Trash2" />
          </svg>
          <span>
            삭제 영향 미리보기
            <small>삭제 시 영향을 받는 항목 수를 확인합니다.</small>
          </span>
        </button>
      </div>
      <Result error={action.error} notice={action.notice} />
    </Modal>
  );
}
