'use client';
import { useState } from 'react';
import { SessionGate, useSession } from '@/features/auth';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import './admin.css';

function Admin() {
  const user = useSession();
  const [org, setOrg] = useState(user?.admin_org_ids[0] || '');
  if (!user?.is_org_admin)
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
          <h1>관리자 확인 현황</h1>
          <p className="muted">
            요청의 확인 기회와 제외 사실을 검토합니다. 자동 감점이나 순위는 제공하지 않습니다.
          </p>
        </div>
        <label className="admin-org">
          관리 범위
          <select value={org} onChange={(e) => setOrg(e.target.value)}>
            {user.admin_org_ids.map((id, i) => (
              <option key={id} value={id}>
                관리 범위 {i + 1} · {id.slice(0, 8)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {org && <Org key={org} id={org} />}
    </main>
  );
}
function Org({ id }: { id: string }) {
  const confirmations = usePagedApi('adminConfirmations', {
    path: { org_id: id },
    query: { limit: 100 },
  });
  const dict = useApi('listDictionaries', { path: { org_id: id } });
  const [target, setTarget] = useState('');
  const [absence, setAbsence] = useState('');
  const items = confirmations.data?.items;
  return (
    <>
      <QueryState query={confirmations}>
        {items && (
          <>
            <div className="admin-metrics">
              <div className="metric">
                <small>조회한 확인 요청</small>
                <strong>{items.length}</strong>
                <span>현재 불러온 기록</span>
              </div>
              <div className="metric">
                <small>명시 확인</small>
                <strong>
                  {
                    items.filter(
                      (c) => c.classification === 'confirmed' && c.confirmation_kind === 'explicit',
                    ).length
                  }
                </strong>
                <span>명시적 확인 기록</span>
              </div>
              <div className="metric metric-accent">
                <small>검토 필요 · 확인 가능</small>
                <strong>{items.filter((c) => c.classification === 'unconfirmed').length}</strong>
                <span>실제 업무 미수행을 뜻하지 않음</span>
              </div>
            </div>
            <p className="muted">
              현재 조회 범위의 집계입니다.{' '}
              {confirmations.hasNextPage
                ? '전체 기록을 보려면 더 보기를 이용하세요.'
                : '현재 페이지에 반환된 기록을 표시합니다.'}
            </p>
          </>
        )}
      </QueryState>
      <div className="admin-grid">
        <Panel title="사용자별 알림 현황">
          <QueryState query={confirmations}>
            {items && (
              <>
                {items.length ? (
                  <div className="table-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th scope="col">사용자</th>
                          <th scope="col">분류</th>
                          <th scope="col">확인 기회</th>
                          <th scope="col">정정</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <span title={c.user_id}>{c.user_id.slice(0, 8)}</span>
                              <small>{c.exclusion_reason || '제외 사유 없음'}</small>
                            </td>
                            <td>
                              <Status value={c.classification} />
                            </td>
                            <td>
                              {c.opportunity_at
                                ? new Date(c.opportunity_at).toLocaleString('ko-KR')
                                : '미확인'}
                            </td>
                            <td>
                              <details>
                                <summary>사실 확인 및 정정</summary>
                                <SchemaForm
                                  op="adminCorrectConfirmation"
                                  path={{ org_id: id, confirmation_id: c.id }}
                                  initial={{ classification: c.classification }}
                                  label="정정 기록 저장"
                                  confirm
                                />
                              </details>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty text="조회된 확인 기록이 없습니다." />
                )}
                <PageMore query={confirmations} />
                <p className="muted">전송 실패·확인 불가·부재·전체 제외는 평가에서 제외됩니다.</p>
              </>
            )}
          </QueryState>
        </Panel>
        <div>
          <Panel title="회사 단어집">
            <details>
              <summary>용어 등록</summary>
              <SchemaForm
                op="createDictionary"
                path={{ org_id: id }}
                initial={{ scope: '업무', expected_version_id: null, entries: [] }}
                label="단어집 등록"
              />
            </details>
            <QueryState query={dict}>
              {dict.data?.items.map((d) => (
                <div key={d.id} className="item">
                  <div className="row">
                    <strong>{d.scope}</strong>
                    <Status value={`v${d.version_no}`} />
                  </div>
                  <details>
                    <summary>변경 및 새 버전 저장</summary>
                    <SchemaForm
                      key={d.version_id}
                      op="updateDictionary"
                      path={{ org_id: id, dictionary_id: d.id }}
                      initial={{
                        scope: d.scope,
                        expected_version_id: d.version_id,
                        entries: d.entries,
                      }}
                      label="새 단어집 버전 저장"
                    />
                  </details>
                </div>
              ))}
              {!dict.data?.items.length && <Empty text="등록된 단어집이 없습니다." />}
            </QueryState>
          </Panel>
          <Panel title="관리자 검토">
            <p>미확인은 업무 미수행을 뜻하지 않습니다. 사실 확인과 정정만 지원합니다.</p>
            <strong className="accent">자동 감점 없음</strong>
          </Panel>
        </div>
        <div className="full">
          <Panel title="상태 및 제외 관리">
            <p className="muted">
              직급만으로 자동 제외하지 않습니다. 기존 마감과 삭제 시한은 유지됩니다.
            </p>
            <div className="grid">
              <SchemaForm
                op="adminExclude"
                path={{ org_id: id }}
                initial={{ excluded: true }}
                label="대상 사용자 전체 알림 제외/해제"
                confirm
              />
              <div>
                <label>
                  대상 사용자 ID
                  <input value={target} onChange={(e) => setTarget(e.target.value)} />
                </label>
                <label>
                  부재 ID
                  <input value={absence} onChange={(e) => setAbsence(e.target.value)} />
                </label>
                {target && absence && (
                  <SchemaForm
                    key={`${target}:${absence}`}
                    op="adminCorrectAbsence"
                    path={{ org_id: id, user_id: target, absence_id: absence }}
                    label="부재 정정"
                    confirm
                  />
                )}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
export default function Page() {
  return (
    <SessionGate>
      <Admin />
    </SessionGate>
  );
}
