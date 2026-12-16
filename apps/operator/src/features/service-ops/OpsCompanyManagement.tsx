'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyRetireConfirm,
  CompanyRetirePreview,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { PageMore, Result } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { recoverableCompanyAdmin } from './company-recovery-policy';
import { OpsQueryState } from './OpsAccess';
import { OpsPanel } from './OpsUi';

const companyStatus: Record<Company['status'], string> = {
  active: '활성',
  admin_vacant: '관리자 공석',
  retired: '종료',
};

export function OpsCompanyManagement() {
  const companies = usePagedApi('listOpsCompanies', { query: { limit: 50 } });
  const [selectedId, setSelectedId] = useState('');
  const selected = companies.data?.items.find((company) => company.id === selectedId);
  return (
    <>
      <OpsPanel title="회사 등록 및 운영">
        <details>
          <summary>새 회사 등록</summary>
          <SchemaForm
            op="createOpsCompany"
            initial={{ quota_bytes: 2147483648 }}
            label="회사 등록"
          />
        </details>
        <OpsQueryState query={companies}>
          <label>
            관리할 회사
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">회사를 선택하세요</option>
              {companies.data?.items.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name} · {companyStatus[company.status]}
                </option>
              ))}
            </select>
          </label>
          <PageMore query={companies} />
        </OpsQueryState>
      </OpsPanel>
      {selected && <OpsCompanyDetails company={selected} key={selected.id} />}
    </>
  );
}

function OpsCompanyDetails({ company }: { company: Company }) {
  const path = { company_id: company.id };
  const action = useAction();
  const members = usePagedApi(
    'listOpsCompanyMembers',
    { path, query: { limit: 100 } },
    company.status !== 'retired',
  );
  const [replacementId, setReplacementId] = useState('');
  const replacement = members.data?.items.find((member) => member.user_id === replacementId);
  const [preview, setPreview] = useState<CompanyRetirePreview>();
  const [disposition, setDisposition] = useState<CompanyRetireConfirm['disposition']>('retain_90d');
  const [purgeId, setPurgeId] = useState('');
  const purge = useApi('getCompanyPurge', { path: { ...path, purge_id: purgeId } }, !!purgeId);
  const previewCurrent = Boolean(
    preview &&
      preview.company_id === company.id &&
      preview.expected_company_revision === company.revision &&
      Date.parse(preview.expires_at) > Date.now(),
  );
  return (
    <OpsPanel title={company.name} sub={companyStatus[company.status]}>
      {company.status !== 'retired' && (
        <OpsQueryState query={members}>
          <ul>
            {members.data?.items.map((member) => (
              <li key={member.user_id}>
                {member.display_name} ·{' '}
                {member.active ? (member.is_admin ? '관리자' : '구성원') : '비활성'}
              </li>
            ))}
          </ul>
          <PageMore query={members} />
        </OpsQueryState>
      )}
      {company.status === 'admin_vacant' && (
        <>
          <label>
            복구할 회사 관리자
            <select
              value={replacementId}
              onChange={(event) => setReplacementId(event.target.value)}
            >
              <option value="">활성 구성원을 선택하세요</option>
              {members.data?.items
                .filter((member) => member.active)
                .map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            disabled={action.busy || !recoverableCompanyAdmin(company.status, replacement)}
            onClick={() => {
              if (!replacement || !recoverableCompanyAdmin(company.status, replacement)) return;
              void action.run(
                () =>
                  call('recoverCompanyAdmin', {
                    path,
                    body: {
                      expected_company_revision: company.revision,
                      replacement_admin_id: replacement.user_id,
                    },
                  }),
                '회사 관리자를 복구했습니다. 업무 재개는 회사에서 실행별로 결정합니다.',
              );
            }}
          >
            관리자 복구
          </button>
        </>
      )}
      {company.status !== 'retired' && (
        <details>
          <summary>회사 종료 및 삭제</summary>
          <button
            type="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                setPreview(undefined);
                const response = await call('previewOpsCompanyRetirement', {
                  path,
                  body: { expected_revision: company.revision },
                });
                setPreview(response);
              }, '회사 종료 영향을 확인하세요.')
            }
          >
            회사 종료 미리보기
          </button>
          {preview && (
            <>
              <p>
                영향: 팀 {preview.team_ids.length}개, 업무 {preview.affected_workflows}건, 자원{' '}
                {preview.affected_assets}건, 결과 확인 중인 외부 작업{' '}
                {preview.pending_unknown_effects}건
              </p>
              <p>유효 기한 {new Date(preview.expires_at).toLocaleString('ko-KR')}</p>
              <label>
                삭제 시점
                <select
                  value={disposition}
                  onChange={(event) =>
                    setDisposition(
                      event.target.value === 'delete_now' ? 'delete_now' : 'retain_90d',
                    )
                  }
                >
                  <option value="retain_90d">기존 보존 기한까지 유지</option>
                  <option value="delete_now">즉시 삭제 요청</option>
                </select>
              </label>
              <button
                type="button"
                disabled={!previewCurrent || action.busy}
                onClick={() => {
                  if (
                    !previewCurrent ||
                    Date.parse(preview.expires_at) <= Date.now() ||
                    !window.confirm(`${company.name} 회사를 종료할까요?`)
                  )
                    return;
                  void action.run(async () => {
                    const response = await call('retireOpsCompany', {
                      path,
                      body: {
                        expected_company_revision: preview.expected_company_revision,
                        impact_digest: preview.impact_digest,
                        disposition,
                      },
                    });
                    setPurgeId(response.id);
                    setPreview(undefined);
                  }, '회사 종료와 정리 요청을 접수했습니다.');
                }}
              >
                미리보기를 확인하고 회사 종료
              </button>
            </>
          )}
        </details>
      )}
      {purgeId && (
        <OpsQueryState query={purge}>
          {purge.data && (
            <p>
              회사 정리 상태 {purge.data.status} · 실행 예정{' '}
              {new Date(purge.data.purge_due_at).toLocaleString('ko-KR')}
            </p>
          )}
          <button type="button" onClick={() => void purge.refetch()}>
            정리 상태 확인
          </button>
        </OpsQueryState>
      )}
      <Result error={action.error} notice={action.notice} />
    </OpsPanel>
  );
}
