'use client';

import { useState } from 'react';
import { uploadFile } from '@/features/document';
import { Backups } from '@/features/lifecycle';
import { OwnerBackupRestore } from '@/features/lifecycle/OwnerBackupRestore';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyAsset,
  CompanyAssetDeletePreview,
  CompanyGrantSet,
  CompanyMember,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { CompanyDocumentCopy } from './CompanyDocumentCopy';
import { assetPreviewCurrent } from './company-admin-policy';

export function CompanyAssets({
  company,
  members,
}: {
  company: Company;
  members: CompanyMember[];
}) {
  const path = { company_id: company.id };
  const assets = usePagedApi('listCompanyAssets', { path, query: { limit: 50 } });
  const action = useAction();
  const [file, setFile] = useState<File>();
  return (
    <Panel title="회사 자료·양식·보고서">
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (!file) return;
          const form = event.currentTarget;
          void action.run(async () => {
            const upload = await uploadFile(file, {
              purpose: 'company_library',
              owner: { kind: 'company', company_id: company.id },
            });
            await call('importCompanyDocument', {
              path,
              body: {
                upload_id: upload.id,
                org_id: null,
                title: file.name,
                expected_company_revision: company.revision,
              },
            });
            setFile(undefined);
            form.reset();
          }, '서버에 회사 자료 등록을 요청했습니다.');
        }}
      >
        <label>
          회사 자료 파일
          <input
            required
            type="file"
            accept=".pdf,.docx,.txt,.csv,.json"
            onChange={(event) => setFile(event.target.files?.[0])}
          />
        </label>
        <button type="submit" disabled={!file || action.busy}>
          회사 라이브러리에 올리기
        </button>
      </form>
      <CompanyDocumentCopy company={company} />
      <OwnerBackupRestore
        owner={{ kind: 'company', company_id: company.id }}
        ownerLabel={company.name}
      />
      <QueryState query={assets}>
        {!assets.data?.items.length && <Empty text="조회할 수 있는 회사 자원이 없습니다." />}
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
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}

const assetLabels: Record<CompanyAsset['kind'], string> = {
  document: '자료',
  report: '보고서',
  template: '양식',
};

function AssetItem({
  company,
  asset,
  members,
}: {
  company: Company;
  asset: CompanyAsset;
  members: CompanyMember[];
}) {
  const action = useAction();
  const [preview, setPreview] = useState<CompanyAssetDeletePreview>();
  const [grantMember, setGrantMember] = useState('');
  const [role, setRole] = useState<CompanyGrantSet['role']>('reader');
  const [grantOpen, setGrantOpen] = useState(false);
  const [manageTemplate, setManageTemplate] = useState(false);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const path = { company_id: company.id };
  const resource = { kind: asset.kind, id: asset.id };
  const grants = usePagedApi(
    'listCompanyGrants',
    { path, query: { resource_id: asset.id, limit: 50 } },
    grantOpen,
  );
  const template = useApi(
    'getTemplate',
    { path: { template_id: asset.version_id ?? asset.id } },
    manageTemplate,
  );
  const digest = template.data?.definition_digest;
  const active = asset.access_state === 'active';
  function setGrant(userId: string, grantRole: CompanyGrantSet['role'], granted: boolean) {
    return action.run(
      () =>
        call('setCompanyGrant', {
          path,
          body: {
            expected_company_revision: company.revision,
            resource_kind: asset.kind,
            resource_id: asset.id,
            user_id: userId,
            role: grantRole,
            active: granted,
          },
        }),
      granted ? '자원 접근 권한을 저장했습니다.' : '자원 접근 권한을 회수했습니다.',
    );
  }
  return (
    <section className="item">
      <strong>{asset.title}</strong> · {assetLabels[asset.kind]}
      {!active && <p>현재 접근할 수 없습니다.</p>}
      {active && (
        <div className="row">
          {asset.kind === 'report' && (
            <a href={`/?panel=report&id=${encodeURIComponent(asset.id)}`}>보고서 열기</a>
          )}
          <button type="button" className="secondary" onClick={() => setGrantOpen(!grantOpen)}>
            접근 권한 관리
          </button>
          {asset.kind === 'template' && (
            <button
              type="button"
              className="secondary"
              onClick={() => setManageTemplate(!manageTemplate)}
            >
              양식 사용 관리
            </button>
          )}
          <button
            type="button"
            className="secondary"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                setPreview(undefined);
                setPreview(await call('previewCompanyAssetDelete', { path, body: resource }));
              }, '삭제 영향과 만료 시각을 확인하세요.')
            }
          >
            삭제 영향 미리보기
          </button>
        </div>
      )}
      {active && asset.kind === 'report' && asset.version_id && (
        <details onToggle={(event) => setBackupsOpen(event.currentTarget.open)}>
          <summary>보고서 서명 백업</summary>
          {backupsOpen && <Backups revisionId={asset.version_id} companyOwned />}
        </details>
      )}
      {grantOpen && active && (
        <div className="stack">
          <QueryState query={grants}>
            {grants.data?.items
              .filter((grant) => grant.active)
              .map((grant) => (
                <p key={grant.id}>
                  {members.find((member) => member.user_id === grant.user_id)?.display_name ??
                    grant.user_id}{' '}
                  · {grant.role}
                  <button
                    type="button"
                    className="text-button"
                    disabled={action.busy}
                    onClick={() => void setGrant(grant.user_id, grant.role, false)}
                  >
                    권한 회수
                  </button>
                </p>
              ))}
            <PageMore query={grants} />
          </QueryState>
          <div className="row">
            <label>
              권한을 받을 구성원
              <select value={grantMember} onChange={(event) => setGrantMember(event.target.value)}>
                <option value="">선택하세요</option>
                {members.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              자원 권한
              <select
                value={role}
                onChange={(event) => {
                  const selected = event.target.value;
                  if (selected === 'reader' || selected === 'editor' || selected === 'manager')
                    setRole(selected);
                }}
              >
                <option value="reader">읽기</option>
                <option value="editor">편집</option>
                <option value="manager">관리</option>
              </select>
            </label>
            <button
              type="button"
              disabled={action.busy || !grantMember}
              onClick={() => void setGrant(grantMember, role, true)}
            >
              권한 부여
            </button>
          </div>
        </div>
      )}
      {manageTemplate && active && (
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
      )}
      {preview && active && (
        <div className="subtle">
          <p>
            삭제 영향 {preview.affected_items}건 · 미리보기 유효 기한{' '}
            {new Date(preview.expires_at).toLocaleString('ko-KR')}
          </p>
          <button
            type="button"
            className="danger"
            disabled={
              action.busy || !assetPreviewCurrent(preview, resource, company.revision, Date.now())
            }
            onClick={() => {
              if (
                !assetPreviewCurrent(preview, resource, company.revision, Date.now()) ||
                !window.confirm(`${asset.title} 삭제를 요청할까요?`)
              )
                return;
              void action.run(async () => {
                await call('deleteCompanyAsset', {
                  path,
                  body: {
                    resource: preview.resource,
                    expected_company_revision: preview.expected_company_revision,
                    impact_digest: preview.impact_digest,
                  },
                });
                setPreview(undefined);
              }, '회사 자원 삭제 요청을 접수했습니다.');
            }}
          >
            미리보기를 확인하고 삭제
          </button>
        </div>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
