'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import type { InputRole, InputSelection, WorkContext } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { PageMore, QueryState, Result } from '@/shared/ui';

type CompanyContext = Extract<WorkContext, { kind: 'company' }>;

export function companyLibrarySelection(
  versionId: string,
  roleId: string,
  roles?: InputRole[],
): InputSelection | undefined {
  if (!versionId) return;

  const role =
    roles?.find((item) => item.id === roleId) ?? (roles?.length === 1 ? roles[0] : undefined);
  if (roles && !role) return;

  return {
    source_kind: 'company_library',
    company_document_version_id: versionId,
    ...(role ? { role_id: role.id } : {}),
  };
}

export function CompanyLibraryInput({
  runId,
  context,
  roles,
}: {
  runId: string;
  context: CompanyContext;
  roles?: InputRole[];
}) {
  const [open, setOpen] = useState(false);
  const [versionId, setVersionId] = useState('');
  const [roleId, setRoleId] = useState('');
  const query = usePagedApi(
    'listCompanyAssets',
    {
      path: { company_id: context.company_id },
      query: { kind: 'document', org_id: context.org_id ?? undefined, limit: 50 },
    },
    open,
  );
  const files =
    query.data?.items.filter((item) => item.access_state === 'active' && item.version_id) ?? [];
  const selectedRole =
    roles?.find((role) => role.id === roleId) ?? (roles?.length === 1 ? roles[0] : undefined);
  const selection = companyLibrarySelection(versionId, selectedRole?.id ?? '', roles);
  const action = useAction();
  return (
    <details className="subtle" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>회사 라이브러리 자료 선택</summary>
      {open && (
        <QueryState query={query}>
          {roles && roles.length === 0 && <p>추가할 수 있는 계산 자료 역할이 없습니다.</p>}
          {roles && roles.length > 0 && (
            <label>
              계산 자료 역할
              <select
                value={selectedRole?.id ?? ''}
                disabled={action.busy}
                onChange={(event) => setRoleId(event.target.value)}
              >
                {!selectedRole && <option value="">역할을 선택합니다</option>}
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.id}
                    {role.required ? ' (필수)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            회사 자료
            <select value={versionId} onChange={(event) => setVersionId(event.target.value)}>
              <option value="">회사의 원본을 선택합니다</option>
              {files.map((file) => (
                <option key={file.id} value={file.version_id ?? ''}>
                  {file.title}
                </option>
              ))}
            </select>
          </label>
          <PageMore query={query} />
          <button
            type="button"
            disabled={
              !selection || !files.some((file) => file.version_id === versionId) || action.busy
            }
            onClick={() =>
              void action.run(async () => {
                if (!selection || !files.some((file) => file.version_id === versionId)) return;
                await call('selectInput', {
                  path: { run_id: runId },
                  body: selection,
                });
                setVersionId('');
                setRoleId('');
              }, '회사 자료를 이번 업무에 추가했습니다.')
            }
          >
            회사 자료 추가
          </button>
          <Result error={action.error} notice={action.notice} />
        </QueryState>
      )}
    </details>
  );
}

export function CompanyReadOnly({ companyId }: { companyId: string }) {
  const assets = usePagedApi('listCompanyAssets', {
    path: { company_id: companyId },
    query: { limit: 50 },
  });
  const allowed = assets.data?.items.filter((item) => item.access_state === 'active') ?? [];
  return (
    <section className="subtle" aria-label="회사 기록 읽기 전용">
      <h3>회사 기록 읽기 전용</h3>
      <p>관리자 공석 동안 읽기 권한이 있는 기록을 볼 수 있습니다. 새 업무를 시작할 수 없습니다.</p>
      <QueryState query={assets}>
        <ul>
          {allowed.map((item) => (
            <li key={`${item.kind}:${item.id}`}>
              {item.kind === 'report' ? (
                <a href={`/?panel=report&id=${encodeURIComponent(item.id)}`}>{item.title}</a>
              ) : (
                item.title
              )}
            </li>
          ))}
        </ul>
        {!allowed.length && <p>조회할 수 있는 회사 기록이 없습니다.</p>}
        <PageMore query={assets} />
      </QueryState>
    </section>
  );
}
