'use client';

import { useState } from 'react';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type { Company, CompanyLookupResult, CompanyMember } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Empty, Panel, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';

const pageSize = 10;
function roleLabel(member: CompanyMember) {
  if (!member.active) return '소속 해제';
  return member.is_admin ? '회사 관리자' : '구성원';
}

export function CompanyMembers({ company, items }: { company: Company; items: CompanyMember[] }) {
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<CompanyLookupResult>();
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<CompanyMember>();
  const [nextAdmin, setNextAdmin] = useState(false);
  const [roleAttempted, setRoleAttempted] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const action = useAction();
  const target = items.find(
    (member) =>
      member.active &&
      member.user_id === selected?.user_id &&
      member.revision === selected.revision,
  );
  const onlyAdmin =
    target?.is_admin &&
    !items.some((member) => member.active && member.is_admin && member.user_id !== target.user_id);
  const matches = items.filter((member) =>
    member.display_name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  const visible = matches.slice(current * pageSize, (current + 1) * pageSize);
  async function save(id: string, member: CompanyMember | null, active: boolean, isAdmin: boolean) {
    const saved = await action.run(
      () =>
        call('setCompanyMembership', {
          path: { company_id: company.id, user_id: id },
          body: {
            expected_company_revision: company.revision,
            expected_member_revision: member?.revision ?? null,
            active,
            is_admin: isAdmin,
          },
        }),
      !active
        ? '회사 소속을 해제했습니다.'
        : member?.active
          ? '권한을 변경했습니다.'
          : '구성원을 추가했습니다.',
    );
    if (saved) {
      setFound(undefined);
      setSelected(undefined);
      setEmail('');
      setAdding(false);
    }
  }
  async function lookup() {
    setRoleAttempted(false);
    setFound(undefined);
    const result = await action.run(
      () =>
        call('lookupCompanyMember', {
          path: { company_id: company.id },
          body: { email: email.trim() },
        }),
      '',
      { invalidateQueries: false },
    );
    if (result) setFound(result);
  }
  return (
    <Panel
      title="구성원 목록"
      action={
        <button
          type="button"
          disabled={action.busy}
          aria-expanded={adding}
          onClick={() => {
            setAdding(!adding);
            setSelected(undefined);
            setFound(undefined);
          }}
        >
          {adding ? '추가 취소' : '구성원 추가'}
        </button>
      }
    >
      {adding && (
        <div className="company-edit">
          <form
            className="company-controls company-lookup"
            onSubmit={(event) => {
              event.preventDefault();
              void lookup();
            }}
          >
            <label>
              추가할 계정 이메일
              <input
                required
                type="email"
                value={email}
                disabled={action.busy}
                onChange={(event) => {
                  setFound(undefined);
                  setEmail(event.target.value);
                }}
              />
            </label>
            <button type="submit" disabled={action.busy || !email.trim()}>
              계정 찾기
            </button>
          </form>
          {found &&
            (!found.user_id ? (
              <p role="status">가입된 계정을 찾을 수 없습니다.</p>
            ) : found.membership?.active ? (
              <p role="status">이미 회사에 소속된 계정입니다.</p>
            ) : (
              <button
                type="button"
                disabled={action.busy}
                onClick={() => {
                  if (found.user_id) void save(found.user_id, found.membership, true, false);
                }}
              >
                회사 구성원 추가
              </button>
            ))}
        </div>
      )}
      {adding && !roleAttempted && <Result error={action.error} notice="" />}
      {action.notice && <CompletionToast label={action.notice} />}
      {items.length > pageSize && (
        <input
          type="search"
          placeholder="구성원 이름 검색"
          aria-label="구성원 이름 검색"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
            setSelected(undefined);
          }}
        />
      )}
      {visible.length > 0 ? (
        <div className="company-roster">
          <div className="company-member-line company-columns">
            <span>이름</span>
            <span>현재 권한</span>
            <span>관리</span>
          </div>
          {visible.map((member) => (
            <div className="item" key={member.user_id}>
              <div className="company-member-line" data-active={member.active}>
                <strong>{member.display_name}</strong>
                <span>{roleLabel(member)}</span>
                {member.active && (
                  <button
                    className="quiet"
                    type="button"
                    aria-haspopup="dialog"
                    disabled={action.busy}
                    onClick={() => {
                      setAdding(false);
                      setRoleAttempted(false);
                      setNextAdmin(member.is_admin);
                      setSelected(member);
                    }}
                  >
                    권한 변경
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty text={search ? '검색 결과가 없습니다.' : '등록된 구성원이 없습니다.'} />
      )}
      {lastPage > 0 && (
        <nav className="company-pages" aria-label="구성원 목록 페이지">
          <button
            className="quiet"
            type="button"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            이전
          </button>
          <span>
            {current + 1} / {lastPage + 1}
          </span>
          <button
            className="quiet"
            type="button"
            disabled={current === lastPage}
            onClick={() => setPage(current + 1)}
          >
            다음
          </button>
        </nav>
      )}
      <Modal
        title="권한 변경"
        open={!!selected}
        iconClose
        onClose={() => {
          if (!action.busy) setSelected(undefined);
        }}
      >
        {target ? (
          <>
            <div className="company-role-member">
              <strong>{target.display_name}</strong>
              <span className="muted">{company.name}</span>
            </div>
            <fieldset className="company-role-options" disabled={action.busy}>
              <legend>회사 권한</legend>
              {[false, true].map((admin) => (
                <label key={String(admin)}>
                  <input
                    type="radio"
                    name="company-role"
                    checked={nextAdmin === admin}
                    disabled={!admin && onlyAdmin}
                    onChange={() => setNextAdmin(admin)}
                  />
                  <span>
                    <strong>{admin ? '회사 관리자' : '구성원'}</strong>
                    {target.is_admin === admin && (
                      <small className="company-current-role">현재 권한</small>
                    )}
                    <small className="muted">
                      {admin
                        ? '구성원, 팀, 회사 업무와 자료를 관리합니다.'
                        : '배정받은 업무를 처리하고 허용된 자료를 이용합니다.'}
                    </small>
                  </span>
                </label>
              ))}
            </fieldset>
            {onlyAdmin && (
              <p className="company-admin-warning">
                유일한 회사 관리자입니다. 관리자 추가가 필요합니다.
              </p>
            )}
            {roleAttempted && <Result error={action.error} notice="" />}
            <div className="company-actions company-role-actions">
              <button
                type="button"
                className="quiet company-remove"
                disabled={action.busy || onlyAdmin}
                onClick={() => {
                  if (
                    !window.confirm(
                      `확인을 누르면 ${target.display_name} 님의 ${company.name} 소속이 해제됩니다.`,
                    )
                  )
                    return;
                  setRoleAttempted(true);
                  void save(target.user_id, target, false, false);
                }}
              >
                소속 해제
              </button>
              <button
                type="button"
                className="secondary"
                disabled={action.busy}
                onClick={() => setSelected(undefined)}
              >
                취소
              </button>
              <button
                type="button"
                disabled={action.busy || onlyAdmin || nextAdmin === target.is_admin}
                onClick={() => {
                  setRoleAttempted(true);
                  void save(target.user_id, target, true, nextAdmin);
                }}
              >
                변경 사항 저장
              </button>
            </div>
          </>
        ) : (
          selected && (
            <p role="alert">구성원 정보가 변경되었습니다. 목록에서 다시 선택해야 합니다.</p>
          )
        )}
      </Modal>
    </Panel>
  );
}
