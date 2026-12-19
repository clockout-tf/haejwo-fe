'use client';

import { useState } from 'react';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyAsset,
  CompanyGrantSet,
  CompanyMember,
} from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { PageMore, QueryState, Result } from '@/shared/ui';
import { AssetIdentity } from './AssetIdentity';

const roles = { reader: '읽기', editor: '편집', manager: '관리' };

export function AssetGrantDialog({
  company,
  asset,
  members,
  onBack,
  onClose,
}: {
  company: Company;
  asset: CompanyAsset;
  members: CompanyMember[];
  onBack: () => void;
  onClose: () => void;
}) {
  const action = useAction();
  const [grantMember, setGrantMember] = useState('');
  const [role, setRole] = useState<CompanyGrantSet['role']>('reader');
  const path = { company_id: company.id };
  const grants = usePagedApi('listCompanyGrants', {
    path,
    query: { resource_id: asset.id, limit: 50 },
  });
  const activeGrants =
    grants.data?.items.filter(
      (grant) =>
        grant.active && grant.resource_kind === asset.kind && grant.resource_id === asset.id,
    ) ?? [];
  const selected = members.find((member) => member.active && member.user_id === grantMember);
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

  function close() {
    if (!action.busy) onClose();
  }

  return (
    <Modal title="접근 권한 관리" open iconClose onClose={close}>
      <AssetIdentity company={company} asset={asset} />
      <form
        className="company-controls company-grant-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!selected) return;
          const saved = await setGrant(selected.user_id, role, true);
          if (saved) {
            setGrantMember('');
            setRole('reader');
          }
        }}
      >
        <label>
          권한을 받을 구성원
          <select
            required
            value={selected?.user_id ?? ''}
            disabled={action.busy}
            onChange={(event) => setGrantMember(event.target.value)}
          >
            <option value="">구성원 선택</option>
            {members.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.display_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          접근 권한
          <select
            value={role}
            disabled={action.busy}
            onChange={(event) => {
              const selectedRole = event.target.value;
              if (
                selectedRole === 'reader' ||
                selectedRole === 'editor' ||
                selectedRole === 'manager'
              )
                setRole(selectedRole);
            }}
          >
            {Object.entries(roles).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={action.busy || !selected}>
          권한 부여
        </button>
      </form>
      <Result error={action.error} notice={action.notice} />
      <section className="company-grant-list">
        <h3>권한을 받은 구성원</h3>
        <QueryState query={grants}>
          {activeGrants.length === 0 && !grants.hasNextPage && (
            <p className="muted">아직 권한을 부여한 구성원이 없습니다.</p>
          )}
          {activeGrants.map((grant) => (
            <div className="company-grant-row" key={grant.id}>
              <strong>
                {members.find((member) => member.user_id === grant.user_id)?.display_name ??
                  grant.user_id}
              </strong>
              <span>{roles[grant.role]}</span>
              <button
                type="button"
                className="secondary"
                disabled={action.busy}
                onClick={() => void setGrant(grant.user_id, grant.role, false)}
              >
                권한 회수
              </button>
            </div>
          ))}
          <PageMore query={grants} />
        </QueryState>
      </section>
      <div className="company-actions company-asset-footer">
        <button type="button" className="secondary" onClick={onBack} disabled={action.busy}>
          관리로 돌아가기
        </button>
      </div>
    </Modal>
  );
}
