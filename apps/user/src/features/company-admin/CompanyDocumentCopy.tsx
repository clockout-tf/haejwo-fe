'use client';

import { useState } from 'react';
import type { Company, CompanyCopyInput } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, QueryState } from '@/shared/ui';
import { personalDocumentCopyRequest } from './company-admin-policy';

type CopyProps = {
  company: Company;
  busy: boolean;
  onClose: () => void;
  onCopy: (body: CompanyCopyInput) => void;
};

export function CompanyDocumentCopy({ company, busy, onClose, onCopy }: CopyProps) {
  const [documentId, setDocumentId] = useState('');
  const [confirmedVersion, setConfirmedVersion] = useState('');
  const personal = usePagedApi('listDocuments', { query: { limit: 50 } });
  const documents =
    personal.data?.items.filter((document) =>
      personalDocumentCopyRequest(company, document, true),
    ) ?? [];
  const selected = documents.find((document) => document.id === documentId);
  const confirmed = !!selected && selected.latest_version_id === confirmedVersion;
  const body = personalDocumentCopyRequest(company, selected, confirmed);
  return (
    <QueryState query={personal}>
      <form
        className="company-registration-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (body) onCopy(body);
        }}
      >
        <p className="muted">
          직접 입력한 자료를 {company.name} 자료실에 복사합니다. 원본은 개인 자료실에 유지됩니다.
        </p>
        {documents.length ? (
          <>
            <label>
              복제할 개인 자료
              <select
                value={selected?.id ?? ''}
                disabled={busy}
                onChange={(event) => {
                  setDocumentId(event.target.value);
                  setConfirmedVersion('');
                }}
              >
                <option value="">자료 선택</option>
                {documents.map((document) => (
                  <option key={document.id} value={document.id}>
                    {document.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="company-copy-consent">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={!selected || busy}
                onChange={(event) =>
                  setConfirmedVersion(
                    event.target.checked ? (selected?.latest_version_id ?? '') : '',
                  )
                }
              />
              선택한 버전의 사본을 {company.name} 소유로 등록하는 데 동의합니다.
            </label>
          </>
        ) : !personal.hasNextPage ? (
          <Empty text="복제할 수 있는 직접 입력 자료가 없습니다." />
        ) : null}
        <PageMore query={personal} />
        <div className="company-actions company-asset-footer">
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>
            취소
          </button>
          <button type="submit" disabled={!body || busy}>
            {busy ? '등록 중…' : '회사 소유 사본 등록'}
          </button>
        </div>
      </form>
    </QueryState>
  );
}
