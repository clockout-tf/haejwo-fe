'use client';

import { useState } from 'react';
import { uploadFile } from '@/features/document';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type { Company, CompanyCopyInput } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';
import { FileSelection } from '@/shared/ui/FileSelection';
import { CompanyDocumentCopy } from './CompanyDocumentCopy';

const maxTitleLength = 200;

type RegistrationProps = {
  company: Company;
  onClose: () => void;
  onRegistered: (message: string) => void;
};

export function CompanyDocumentRegistration({ company, onClose, onRegistered }: RegistrationProps) {
  const [method, setMethod] = useState<'file' | 'copy'>('file');
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState('');
  const fileAction = useAction();
  const copyAction = useAction();
  const action = method === 'file' ? fileAction : copyAction;
  const path = { company_id: company.id };
  const hasValidTitle = !!title.trim() && title.length <= maxTitleLength;

  function chooseFile(selected: File | undefined) {
    if (!title.trim() || title === file?.name) setTitle(selected?.name ?? '');
    setFile(selected);
  }

  function upload(selected: File) {
    void fileAction.run(async () => {
      const uploaded = await uploadFile(selected, {
        purpose: 'company_library',
        owner: { kind: 'company', company_id: company.id },
      });
      await call('importCompanyDocument', {
        path,
        body: {
          upload_id: uploaded.id,
          org_id: null,
          title: title.trim(),
          expected_company_revision: company.revision,
        },
      });
      onRegistered('서버에 회사 자료 등록을 요청했습니다.');
    });
  }

  function copy(body: CompanyCopyInput) {
    void copyAction.run(async () => {
      await call('copyDocumentToCompany', { path, body });
      onRegistered(`${company.name} 라이브러리에 사본을 등록했습니다.`);
    });
  }

  return (
    <Modal
      open
      iconClose
      title="회사 자료 등록"
      onClose={() => {
        if (!action.busy) onClose();
      }}
    >
      <fieldset
        className="company-registration-options"
        aria-label="등록 방법"
        disabled={action.busy}
      >
        <button
          type="button"
          className="quiet"
          aria-pressed={method === 'file'}
          onClick={() => setMethod('file')}
        >
          파일 업로드
        </button>
        <button
          type="button"
          className="quiet"
          aria-pressed={method === 'copy'}
          onClick={() => setMethod('copy')}
        >
          개인 자료 복제
        </button>
      </fieldset>
      <form
        hidden={method !== 'file'}
        className="company-registration-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (file && hasValidTitle) upload(file);
        }}
      >
        <p className="muted">
          {company.name} 자료실에 PDF, DOCX, TXT, CSV, JSON 파일을 등록합니다.
        </p>
        <FileSelection
          file={file}
          required
          disabled={action.busy}
          accept=".pdf,.docx,.txt,.csv,.json"
          onChange={(event) => chooseFile(event.target.files?.[0])}
        >
          회사 자료 파일
        </FileSelection>
        <label>
          자료 이름
          <input
            required
            disabled={action.busy}
            placeholder="파일을 선택하면 이름이 자동으로 입력됩니다."
            value={title}
            maxLength={maxTitleLength}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {title.length > maxTitleLength && (
          <p role="alert">자료 이름은 {maxTitleLength}자까지 입력할 수 있습니다.</p>
        )}
        <div className="company-actions company-asset-footer">
          <button type="button" className="secondary" disabled={action.busy} onClick={onClose}>
            취소
          </button>
          <button type="submit" disabled={!file || !hasValidTitle || action.busy}>
            {action.busy ? '등록 중…' : '자료 등록'}
          </button>
        </div>
      </form>
      {method === 'copy' && (
        <CompanyDocumentCopy company={company} busy={action.busy} onClose={onClose} onCopy={copy} />
      )}
      <Result error={action.error} notice="" />
    </Modal>
  );
}
