'use client';
import { useState } from 'react';
import { Modal } from '@/features/personalization';
import { ApiError, call } from '@/shared/api/client';
import type { Company, CompanyPcInputSource } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { PageMore, QueryState, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import {
  type ClassificationLevel,
  classificationLevels,
  levelNames,
  unsetClassificationLabel,
} from '@/shared/ui/classification-policy';
import './sources.css';

type Props = { admin?: Company; folder?: string };

export function PcSourceAction({ admin, folder }: Props) {
  const dashboard = useApi('getDashboard');
  const companies = admin
    ? [admin]
    : (dashboard.data?.company_contexts ?? [])
        .filter((c) => c.company.status === 'active' && c.membership.active)
        .map((c) => c.company);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  if (!companies.length) return null;
  const label = admin ? 'PC 출처 관리' : folder ? '회사에 지정' : '출처 지정';
  return (
    <>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setNotice('');
          setOpen(true);
        }}
      >
        {label}
      </button>
      {open && (
        <SourceDialog
          companies={companies}
          admin={admin}
          folder={folder}
          title={label}
          close={(message = '') => {
            setNotice(message);
            setOpen(false);
          }}
        />
      )}
      {notice && <CompletionToast label={notice} />}
    </>
  );
}

function SourceDialog({
  admin,
  folder,
  companies,
  title,
  close,
}: Props & { companies: Company[]; title: string; close: (message?: string) => void }) {
  const [company, setCompany] = useState(companies[0]);
  return (
    <Modal open iconClose title={title} onClose={() => close()}>
      <div className="pc-body">
        {companies.length === 1 ? (
          <p className="muted">{company.name}</p>
        ) : (
          <label>
            회사
            <select
              value={company.id}
              onChange={(event) => setCompany(companies[event.target.selectedIndex])}
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <SourceEditor
          key={company.id}
          company={company}
          folder={folder}
          admin={admin}
          close={close}
        />
      </div>
    </Modal>
  );
}

function SourceEditor({
  admin,
  folder,
  company,
  close,
}: Props & { company: Company; close: (message?: string) => void }) {
  const path = { company_id: company.id };
  const list = usePagedApi(
    'listCompanyPcInputSources',
    { path, query: admin ? {} : { owner_only: 'true' } },
    !folder,
  );
  const action = useAction();
  const [alias, setAlias] = useState('');
  const [selected, select] = useState<CompanyPcInputSource | null>(null);
  const [grade, setGrade] = useState<ClassificationLevel | ''>('');
  const [notice, setNotice] = useState('');
  const name = alias.trim();
  const duplicate =
    action.error instanceof ApiError &&
    action.error.status === 409 &&
    !!folder &&
    action.error.info?.code === 'CLASSIFICATION_CONFLICT';
  const visible = list.data?.items ?? [];

  async function designate() {
    if (!folder || !name) return;
    const saved = await action.run(
      () =>
        call('designateCompanyPcInputSource', {
          path,
          body: { source_id: folder, display_alias: name },
        }),
      '',
    );
    if (saved) close(`${company.name}에 ${saved.display_alias}을 지정했습니다.`);
  }

  async function save(row: CompanyPcInputSource) {
    const target = { ...path, designation_id: row.designation_id };
    const saved = await action.run(
      () =>
        admin
          ? call('updateCompanyPcInputSourceClassificationDefault', {
              path: target,
              body: {
                classification_default: grade || null,
                expected_policy_version: row.classification_policy_version,
              },
            })
          : call('revokeCompanyPcInputSource', {
              path: target,
              body: { expected_designation_version: row.designation_version },
            }),
      '',
    );
    if (saved) {
      select(null);
      setNotice(admin ? '기본 등급을 변경했습니다.' : '회사 지정을 철회했습니다.');
    }
  }
  return (
    <>
      {!duplicate && <Result error={action.error} notice="" />}
      {notice && <CompletionToast label={notice} />}
      {folder ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void designate();
          }}
        >
          {duplicate ? (
            <p>이미 지정된 폴더입니다. ‘출처 지정’에서 확인할 수 있습니다.</p>
          ) : (
            <>
              <label>
                회사에 표시할 별칭
                <input
                  required
                  maxLength={80}
                  disabled={action.busy}
                  placeholder="예시 · 월별 매출 정산"
                  value={alias}
                  onChange={(event) => setAlias(event.target.value)}
                />
              </label>
              <p className="muted">회사에 별칭이 표시됩니다. 경로와 파일명은 입력하지 않습니다.</p>
            </>
          )}
          <footer>
            <button className="secondary" type="button" onClick={() => close()}>
              취소
            </button>
            <button type="submit" disabled={!name || duplicate || action.busy}>
              회사에 지정
            </button>
          </footer>
        </form>
      ) : selected ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save(selected);
          }}
        >
          <h3>{selected.display_alias}</h3>
          <p>
            현재 기본 등급 ·{' '}
            {selected.classification_default
              ? levelNames[selected.classification_default]
              : '내부용(미확정)'}
          </p>
          {admin ? (
            <>
              <label>
                새 기본 등급
                <select
                  value={grade}
                  onChange={(event) => setGrade(event.target.value as ClassificationLevel | '')}
                >
                  <option value="">{unsetClassificationLabel}</option>
                  {classificationLevels.map((level) => (
                    <option key={level} value={level}>
                      {levelNames[level]}
                    </option>
                  ))}
                </select>
              </label>
              <p className="muted">
                새로 수집하는 자료에만 적용됩니다. 기존 자료의 등급은 유지됩니다.
              </p>
              {!grade && <p>미확정 내부용으로 수집되며 외부 AI 처리와 외부 전달이 차단됩니다.</p>}
            </>
          ) : (
            <p>이 회사에서 새로 수집할 수 없습니다. 개인 폴더 연결은 유지됩니다.</p>
          )}
          <footer>
            <button
              type="button"
              className="secondary"
              disabled={action.busy}
              onClick={() => select(null)}
            >
              목록으로
            </button>
            <button
              type="submit"
              className={admin ? undefined : 'danger'}
              disabled={
                action.busy || (!!admin && selected.classification_default === (grade || null))
              }
            >
              {admin ? '변경 사항 저장' : '지정 철회'}
            </button>
          </footer>
        </form>
      ) : (
        <QueryState query={list}>
          {!visible.length ? (
            <p>지정된 PC 출처가 없습니다.</p>
          ) : (
            <div>
              <div className="pc-line pc-label">
                <span>회사 표시 별칭</span>
                <span>사용 상태</span>
                <span>기본 등급</span>
                <span>관리</span>
              </div>
              {visible.map((row) => (
                <div key={row.designation_id} className="pc-line">
                  <strong>{row.display_alias}</strong>
                  <span className={row.availability === 'available' ? '' : 'muted'}>
                    {row.availability === 'available' ? '사용 가능' : '사용 불가'}
                  </span>
                  <span>
                    {row.classification_default
                      ? levelNames[row.classification_default]
                      : '내부용(미확정)'}
                  </span>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setNotice('');
                      if (row.availability !== 'available' && admin) {
                        void list.refetch();
                        return;
                      }
                      select(row);
                      setGrade(row.classification_default ?? '');
                    }}
                  >
                    {admin ? (row.availability === 'available' ? '변경' : '다시 조회') : '철회'}
                  </button>
                </div>
              ))}
            </div>
          )}
          <PageMore query={list} />
        </QueryState>
      )}
    </>
  );
}
