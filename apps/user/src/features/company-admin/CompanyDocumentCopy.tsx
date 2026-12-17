'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import type { Company } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, QueryState, Result } from '@/shared/ui';
import { personalDocumentCopyRequest } from './company-admin-policy';

export function CompanyDocumentCopy({ company }: { company: Company }) {
  const [open, setOpen] = useState(false);
  const [documentId, setDocumentId] = useState('');
  const [confirmedVersion, setConfirmedVersion] = useState('');
  const personal = usePagedApi('listDocuments', { query: { limit: 50 } }, open);
  const action = useAction();
  const documents =
    personal.data?.items.filter((document) =>
      personalDocumentCopyRequest(company, document, true),
    ) ?? [];
  const selected = documents.find((document) => document.id === documentId);
  const confirmed = !!selected && selected.latest_version_id === confirmedVersion;
  const body = personalDocumentCopyRequest(company, selected, confirmed);
  return (
    <details className="subtle" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>내 직접 입력 자료를 회사로 복제</summary>
      {open && (
        <QueryState query={personal}>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!body) return;
              void action.run(async () => {
                await call('copyDocumentToCompany', { path: { company_id: company.id }, body });
                setDocumentId('');
                setConfirmedVersion('');
              }, `${company.name} 라이브러리에 사본을 등록했습니다.`);
            }}
          >
            {documents.length ? (
              <>
                <label>
                  복제할 개인 자료
                  <select
                    value={selected?.id ?? ''}
                    disabled={action.busy}
                    onChange={(event) => {
                      setDocumentId(event.target.value);
                      setConfirmedVersion('');
                    }}
                  >
                    <option value="">선택하세요</option>
                    {documents.map((document) => (
                      <option key={document.id} value={document.id}>
                        {document.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={!selected || action.busy}
                    onChange={(event) =>
                      setConfirmedVersion(
                        event.target.checked ? (selected?.latest_version_id ?? '') : '',
                      )
                    }
                  />
                  선택한 버전의 사본을 {company.name} 소유로 등록하는 데 동의합니다.
                </label>
                <button type="submit" disabled={!body || action.busy}>
                  회사 소유 사본 등록
                </button>
              </>
            ) : (
              <Empty text="복제할 수 있는 직접 입력 자료가 없습니다." />
            )}
            <PageMore query={personal} />
            <Result error={action.error} notice={action.notice} />
          </form>
        </QueryState>
      )}
    </details>
  );
}
