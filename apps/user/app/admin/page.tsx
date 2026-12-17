'use client';
import { useState } from 'react';
import { useSession } from '@/features/auth';
import {
  administrationAllowed,
  CompanyAdministration,
  independentAdminTeamIds,
} from '@/features/company-admin';
import { TeamAbsencePanel, useTeamMembers } from '@/features/team-admin';
import type { Confirmation, Dictionary, DictionaryEntry } from '@/shared/api/generated/types';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { MemberSessionGate } from '../member-session-gate';
import './admin.css';

function Admin() {
  const user = useSession();
  const dashboard = useApi('getDashboard', {}, !!user);
  const companies =
    dashboard.data?.company_contexts?.filter((item) =>
      administrationAllowed(item.company.status, item.membership),
    ) ?? [];
  const independent = independentAdminTeamIds(
    user?.admin_org_ids ?? [],
    dashboard.data?.company_contexts,
  );
  const [org, setOrg] = useState('');
  const selectedOrg = independent.includes(org) ? org : independent[0];
  if (dashboard.isPending)
    return (
      <main>
        <p role="status">관리 권한을 확인하고 있습니다.</p>
      </main>
    );
  if (!user || (!selectedOrg && companies.length === 0))
    return (
      <main>
        <Panel title="접근 권한이 없습니다.">
          <a href="/">메인으로 →</a>
        </Panel>
      </main>
    );
  return (
    <main className="workspace admin-workdesk">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">관리자 전용</p>
          <h1>{selectedOrg ? '팀 관리자' : '회사 관리자'}</h1>
          {selectedOrg && (
            <p className="muted">배정된 팀의 단어집과 알림 확인 기록을 관리합니다.</p>
          )}
        </div>
        {selectedOrg && (
          <label className="admin-org">
            관리 팀
            <select value={selectedOrg} onChange={(e) => setOrg(e.target.value)}>
              {independent.map((id, i) => (
                <option key={id} value={id}>
                  관리 범위 {i + 1} · {id.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <CompanyAdministration companies={companies} />
      {selectedOrg && <Org key={selectedOrg} id={selectedOrg} />}
    </main>
  );
}
function Org({ id }: { id: string }) {
  const confirmations = usePagedApi('adminConfirmations', {
    path: { org_id: id },
    query: { limit: 100 },
  });
  const dict = useApi('listDictionaries', { path: { org_id: id } });
  const members = useTeamMembers(id);
  const items = confirmations.data?.items;
  const memberNames = new Map(
    (members.data?.items || []).map((member) => [member.user_id, member.display_name]),
  );

  function confirmationTitle(item: Confirmation) {
    return memberNames.get(item.user_id) || `구성원 ${item.user_id.slice(0, 8)}`;
  }

  function dictionaryRow(dictionary: Dictionary, entry: DictionaryEntry, index: number) {
    return (
      <li className="team-admin-row" key={`${dictionary.id}:${index}`}>
        <span className="team-admin-row-icon" aria-hidden="true">
          ▤
        </span>
        <div className="team-admin-row-copy">
          <strong>{entry.term}</strong>
          <small>
            {entry.standard_form} · v{dictionary.version_no}
          </small>
        </div>
        <span className={`team-admin-badge${entry.enabled ? ' is-active' : ''}`}>
          {entry.enabled ? '활성' : '비활성'}
        </span>
      </li>
    );
  }

  return (
    <>
      <Panel title="팀 단어집" sub="팀에서 쓰는 용어와 표준 표기를 관리합니다.">
        <QueryState query={dict}>
          {dict.data && (
            <>
              <ul className="team-admin-list" aria-label="팀 단어집 항목">
                {dict.data.items.flatMap((dictionary) =>
                  dictionary.entries.length
                    ? dictionary.entries.map((entry, index) =>
                        dictionaryRow(dictionary, entry, index),
                      )
                    : [
                        <li className="team-admin-row" key={dictionary.id}>
                          <span className="team-admin-row-icon" aria-hidden="true">
                            ▤
                          </span>
                          <div className="team-admin-row-copy">
                            <strong>{dictionary.scope}</strong>
                            <small>등록된 용어가 없습니다. · v{dictionary.version_no}</small>
                          </div>
                          <Status value="active" />
                        </li>,
                      ],
                )}
              </ul>
              {!dict.data.items.length && <Empty text="등록된 팀 단어집이 없습니다." />}
              {dict.data.items.map((dictionary) => (
                <details className="team-admin-edit" key={`${dictionary.id}:edit`}>
                  <summary>{dictionary.scope} · 변경 및 새 버전 저장</summary>
                  <SchemaForm
                    key={dictionary.version_id}
                    op="updateDictionary"
                    path={{ org_id: id, dictionary_id: dictionary.id }}
                    initial={{
                      scope: dictionary.scope,
                      expected_version_id: dictionary.version_id,
                      entries: dictionary.entries,
                    }}
                    label="새 단어집 버전 저장"
                  />
                </details>
              ))}
            </>
          )}
        </QueryState>
        <details className="team-admin-edit">
          <summary>팀 단어 등록</summary>
          <SchemaForm
            op="createDictionary"
            path={{ org_id: id }}
            initial={{ scope: '업무', expected_version_id: null, entries: [] }}
            label="단어집 등록"
          />
        </details>
      </Panel>

      <Panel
        title="알림 확인과 사실 정정"
        sub="전송 실패·부재·전체 제외는 미확인 평가에 포함하지 않습니다. 미확인은 업무 미수행을 뜻하지 않습니다."
      >
        <QueryState query={confirmations}>
          {items && (
            <>
              {items.length ? (
                <ul className="team-admin-list" aria-label="알림 확인 기록">
                  {items.map((confirmation) => (
                    <li className="team-admin-row team-admin-row-detail" key={confirmation.id}>
                      <span className="team-admin-row-icon" aria-hidden="true">
                        {confirmation.confirmation_kind === 'explicit' ? '♧' : '◷'}
                      </span>
                      <div className="team-admin-row-copy">
                        <strong>{confirmationTitle(confirmation)}</strong>
                        <small>
                          요청 ID {confirmation.request_id}
                          {' · '}
                          {confirmation.confirmed_at
                            ? `확인 ${new Date(confirmation.confirmed_at).toLocaleString('ko-KR')}`
                            : confirmation.opportunity_at
                              ? `확인 기회 ${new Date(confirmation.opportunity_at).toLocaleString('ko-KR')}`
                              : '확인 기회 정보 없음'}
                        </small>
                      </div>
                      <Status value={confirmation.classification} />
                      <details>
                        <summary>사실 정정</summary>
                        <SchemaForm
                          op="adminCorrectConfirmation"
                          path={{ org_id: id, confirmation_id: confirmation.id }}
                          initial={{ classification: confirmation.classification }}
                          label="정정 기록 저장"
                          confirm
                        />
                      </details>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="조회된 알림 확인 기록이 없습니다." />
              )}
              <PageMore query={confirmations} />
            </>
          )}
        </QueryState>
      </Panel>

      <Panel
        title="전체 알림 제외"
        sub="직급만으로 자동 제외하지 않습니다. 기존 업무 마감과 삭제 시한은 유지됩니다."
      >
        <QueryState query={members}>
          {members.data && (
            <>
              <ul className="team-admin-list" aria-label="구성원별 전체 알림 제외 상태">
                {members.data.items.map((member) => (
                  <li className="team-admin-row team-admin-row-detail" key={member.user_id}>
                    <span className="team-admin-row-icon" aria-hidden="true">
                      ♧
                    </span>
                    <div className="team-admin-row-copy">
                      <strong>{member.display_name}</strong>
                      <small>{member.user_id}</small>
                    </div>
                    <span
                      className={`team-admin-badge${member.all_alerts_excluded ? ' is-warning' : ' is-active'}`}
                    >
                      {member.all_alerts_excluded ? '전체 제외 중' : '정상 수신'}
                    </span>
                    <details>
                      <summary>알림 제외 변경</summary>
                      <SchemaForm
                        op="adminExclude"
                        path={{ org_id: id }}
                        initial={{
                          user_id: member.user_id,
                          excluded: !member.all_alerts_excluded,
                          reason: '',
                        }}
                        fields={['excluded', 'reason']}
                        label="알림 제외 변경 저장"
                        confirm
                      />
                    </details>
                  </li>
                ))}
              </ul>
              {!members.data.items.length && <Empty text="관리할 활성 구성원이 없습니다." />}
              <PageMore query={members} />
            </>
          )}
        </QueryState>
      </Panel>

      <TeamAbsencePanel orgId={id} members={members} />
    </>
  );
}
export default function Page() {
  return (
    <MemberSessionGate>
      <Admin />
    </MemberSessionGate>
  );
}
