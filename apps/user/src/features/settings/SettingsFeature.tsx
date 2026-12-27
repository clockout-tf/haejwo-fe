'use client';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useSession } from '@/features/auth';
import { PcSourceAction } from '@/features/company-pc/PcSourceAction';
import { PcFolders } from '@/features/document';
import { call } from '@/shared/api/client';
import type {
  Settings,
  SourceClassificationDefault,
  SourceClassificationDefaultInput,
} from '@/shared/api/generated/types';
import { useAction, useApi, useCompleteList, usePagedApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result, Status } from '@/shared/ui';
import { absenceTypeLabels } from '@/shared/ui/absence';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import { ConnectionButton } from '@/shared/ui/ConnectionButton';
import {
  classificationLevels,
  levelNames,
  unsetClassificationLabel,
} from '@/shared/ui/classification-policy';
import { DateTime } from '@/shared/ui/DateTime';
import { DisconnectControl } from '@/shared/ui/DisconnectControl';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { AbsenceForm } from './AbsenceForm';
import { DriveSourceForm } from './DriveSourceForm';
import { GradeHelp } from './GradeHelp';
import { NotificationChannels } from './NotificationChannels';
import { ReportDefaultsForm } from './ReportDefaultsForm';

const scopeLabels: Record<string, string> = {
  drive_read: 'Drive 읽기',
  drive_write: 'Drive 저장',
  gmail_send: 'Gmail 발송',
  identity: '계정 식별',
  'https://www.googleapis.com/auth/drive.readonly': 'Drive 읽기',
  'https://www.googleapis.com/auth/drive.file': 'Drive 저장',
  'https://www.googleapis.com/auth/gmail.send': 'Gmail 발송',
  openid: '계정 식별',
  email: '이메일',
  profile: '프로필',
};
function classificationScopeLabel(entry: SourceClassificationDefault) {
  if (entry.scope_type === 'personal') return '개인';
  return `${entry.scope_type === 'company' ? '회사' : '독립 조직'} ${entry.scope_id}`;
}
export function AccountSettings({
  section = 'account',
}: {
  section?: 'account' | 'report' | 'notifications' | 'retention';
} = {}) {
  const q = useApi('getSettings');
  const queryClient = useQueryClient();
  const [savedReport, setSavedReport] = useState(0);
  const titles = {
    account: '시간대 및 표시 방식',
    notifications: '알림 설정',
    retention: '자료를 삭제할 때',
  };
  const fields = {
    account: ['timezone', 'version_display'],
    notifications: ['alarm_interval_min', 'sound_enabled'],
    retention: ['deletion_default'],
  };
  const data = q.data;
  if (section === 'report') {
    return (
      <section className="panel">
        <QueryState query={q}>
          {data && (
            <>
              <ReportDefaultsForm
                key={data.settings_version}
                settings={data}
                onSaved={() => setSavedReport((count) => count + 1)}
              />
              {savedReport > 0 && (
                <CompletionToast
                  key={`report-saved-${savedReport}`}
                  label="보고서 기본값을 저장했습니다."
                />
              )}
            </>
          )}
        </QueryState>
      </section>
    );
  }
  const initial = data && {
    expected_settings_version: data.settings_version,
    ...(section === 'account'
      ? { timezone: data.timezone, version_display: data.version_display }
      : {}),
    ...(section === 'notifications'
      ? { alarm_interval_min: data.alarm_interval_min, sound_enabled: data.sound_enabled }
      : {}),
    ...(section === 'retention' ? { deletion_default: data.deletion_default } : {}),
  };
  return (
    <Panel title={titles[section]}>
      <QueryState query={q}>
        {data && initial && (
          <>
            {section === 'notifications' && data.all_alerts_excluded && (
              <p role="status">관리자가 이 계정의 알림을 껐습니다.</p>
            )}
            {section === 'notifications' && (
              <p className="muted">
                알림을 끄거나 부재중이어도 업무 마감과 90일 삭제 기한은 유지됩니다.
              </p>
            )}
            {section === 'retention' && (
              <p className="muted">
                삭제할 때 처음 선택되는 범위입니다. 이 설정을 저장해도 자료는 삭제되지 않습니다.
              </p>
            )}
            <SchemaForm
              key={`${section}:${data.settings_version}`}
              op="updateSettings"
              initial={initial}
              fields={fields[section]}
              onSuccess={(saved) => {
                const settings = saved as Settings;
                queryClient.setQueryData<Settings>(['getSettings', {}, {}], (current) =>
                  current && current.settings_version > settings.settings_version
                    ? current
                    : settings,
                );
              }}
              showResponseDetails
              label="설정 저장"
            />
          </>
        )}
      </QueryState>
    </Panel>
  );
}
export function Integrations({
  section = 'all',
}: {
  section?: 'all' | 'account' | 'sources' | 'channels';
} = {}) {
  const q = usePagedApi('listIntegrations');
  const sources = useCompleteList('listSources', { query: { limit: 100 } });
  const user = useSession();
  const googleAction = useAction();
  const [googleDeleteSlot, setGoogleDeleteSlot] = useState<HTMLDivElement | null>(null);
  const sourceAction = useAction();
  useEffect(() => {
    if (q.hasNextPage && !q.isFetchingNextPage && !q.isFetchNextPageError) void q.fetchNextPage();
  }, [q.fetchNextPage, q.hasNextPage, q.isFetchingNextPage, q.isFetchNextPageError]);
  const googleAccounts = q.data?.items.filter((item) => item.provider === 'google');
  const inputSources = sources.data?.items.filter((source) => source.purpose === 'input');
  return (
    <>
      {(section === 'all' || section === 'account') && (
        <Panel
          title="Google 연동"
          action={googleAccounts?.length === 1 && <div ref={setGoogleDeleteSlot} />}
        >
          <QueryState query={q}>
            {googleAccounts?.map((i, index) => (
              <div className="item connection-entry" key={i.id}>
                <div>
                  <strong>Google 계정 {googleAccounts.length > 1 ? index + 1 : ''}</strong>{' '}
                  <Status value={i.status} />
                  {(googleAccounts.length > 1 ||
                    i.granted_scopes.some((scope) => !scopeLabels[scope])) && (
                    <p>{i.granted_scopes.map((scope) => scopeLabels[scope] || scope).join(', ')}</p>
                  )}
                </div>
                <DisconnectControl
                  kind="integration"
                  deleteSlot={googleAccounts.length === 1 ? googleDeleteSlot : null}
                  id={i.id}
                  name={`Google 계정${googleAccounts.length > 1 ? ` ${index + 1}` : ''}`}
                  status={i.status}
                />
              </div>
            ))}
            {!googleAccounts?.length && <Empty text="연결된 Google 계정이 없습니다." />}
            {(['drive_read', 'drive_write', 'gmail_send'] as const).map((scope) => {
              const label = scopeLabels[scope];
              const granted = !!googleAccounts?.some(
                (i) =>
                  i.status === 'active' &&
                  i.granted_scopes.some((value) => scopeLabels[value] === label),
              );
              return (
                <div key={scope} className="item connection-entry permission-row">
                  <span>{label}</span>
                  <ConnectionButton
                    label={label + (granted ? ' 연결됨 · 권한 다시 승인' : ' 연결')}
                    connected={granted}
                    disabled={googleAction.busy}
                    onClick={() =>
                      void googleAction.run(async () => {
                        const r = await call('startGoogleLogin', {
                          body: { requested_scopes: ['identity', scope], return_to: '/mypage' },
                        });
                        window.location.assign(r.authorization_url);
                      }, '')
                    }
                  />
                </div>
              );
            })}
          </QueryState>
          <Result error={googleAction.error} notice={googleAction.notice} />
        </Panel>
      )}
      {(section === 'all' || section === 'sources') && (
        <Panel title="자료 수집 및 저장 위치">
          <h3>Google Drive</h3>
          <DriveSourceForm
            integrations={q.data?.items || []}
            loaded={!q.isLoading && !q.isError && !q.hasNextPage}
            loading={q.isFetchingNextPage}
            loadError={q.isError}
            pageLoadError={q.isFetchNextPageError}
            retryPage={() => void q.fetchNextPage()}
          />
          <QueryState query={sources}>
            {sources.data?.items
              .filter((s) => s.kind === 'drive')
              .map((s) => (
                <div key={s.id} className="item connection-entry">
                  <span title={s.purpose === 'input' ? '자료 수집' : '보고서 저장'}>
                    {s.locator}
                  </span>
                  <DisconnectControl
                    kind="source"
                    id={s.id}
                    name={`Drive · ${s.locator}`}
                    status={s.status}
                  />
                </div>
              ))}
          </QueryState>
          <div className="pc-toolbar">
            <h3>PC 폴더</h3>
            <PcSourceAction />
          </div>
          <PcFolders />
          {sources.data && (
            <section className="stack" aria-labelledby="source-classification-heading">
              <div className="grade-heading">
                <h3 id="source-classification-heading">자동 수집 자료의 기본 등급</h3>
                <GradeHelp />
                {!sources.isLoading && !sources.error && !inputSources?.length && (
                  <p className="muted collection-empty">등록된 자동 수집 자료가 없습니다.</p>
                )}
              </div>
              {!!inputSources?.length && (
                <p className="muted">
                  새로 수집하는 자료에만 적용됩니다. 미설정 시 등급을 확인할 때까지 외부 AI 처리와
                  전달을 보류합니다.
                </p>
              )}
              {inputSources?.map((source) => {
                if (source.kind === 'pc' && !source.classification_defaults.length) return null;
                return (
                  <div className="item" key={`classification-${source.id}`}>
                    {source.kind === 'drive' && <strong>Google Drive · {source.locator}</strong>}
                    {source.classification_defaults.map((defaultEntry) => {
                      const scopeLabel = classificationScopeLabel(defaultEntry);
                      const selectLabel = `${source.kind === 'drive' ? 'Google Drive' : 'PC 폴더'} ${scopeLabel} 기본 등급`;
                      return (
                        <div
                          className="stack"
                          key={`${defaultEntry.scope_type}:${defaultEntry.scope_id}`}
                        >
                          {source.kind === 'drive' && (
                            <p className="muted">
                              현재 기본값 ({scopeLabel}):{' '}
                              {defaultEntry.classification_default
                                ? levelNames[defaultEntry.classification_default]
                                : unsetClassificationLabel}
                            </p>
                          )}
                          <label className={source.kind === 'pc' ? 'pc-grade-field' : undefined}>
                            <span>
                              {source.kind === 'pc' ? (
                                <>
                                  {' '}
                                  <span className="pc-grade-prefix">PC 폴더 </span>
                                  {scopeLabel} 기본 등급
                                </>
                              ) : (
                                selectLabel
                              )}
                            </span>
                            <select
                              aria-label={selectLabel}
                              value={defaultEntry.classification_default ?? 'unconfirmed'}
                              disabled={!user || source.status !== 'active' || sourceAction.busy}
                              onChange={(event) => {
                                if (!user) return;
                                const value = event.target.value;
                                const classification_default =
                                  value === 'unconfirmed'
                                    ? null
                                    : (value as SourceClassificationDefaultInput['classification_default']);
                                void sourceAction.run(
                                  () =>
                                    call('updateSourceClassificationDefault', {
                                      path: {
                                        source_id: source.id,
                                        scope_type: defaultEntry.scope_type,
                                        scope_id: defaultEntry.scope_id,
                                      },
                                      body: {
                                        classification_default,
                                        expected_policy_version: defaultEntry.policy_version,
                                      },
                                      expectedUserId: user.id,
                                      key: crypto.randomUUID(),
                                    }),
                                  '새 자료에 적용할 기본 등급을 저장했습니다.',
                                );
                              }}
                            >
                              <option value="unconfirmed">{unsetClassificationLabel}</option>
                              {classificationLevels.map((level) => (
                                <option key={level} value={level}>
                                  {levelNames[level]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      );
                    })}
                    {source.classification_defaults.length === 0 && (
                      <p className="muted">
                        서버에서 이 계정이 변경할 수 있는 등급 기본값을 제공하지 않았습니다.
                      </p>
                    )}
                  </div>
                );
              })}
            </section>
          )}
          <Result error={sourceAction.error} notice={sourceAction.notice} />
        </Panel>
      )}
      {(section === 'all' || section === 'channels') && (
        <NotificationChannels integrations={q.data?.items ?? []} />
      )}
    </>
  );
}
/** calendarLink: 휴가 칸 오른쪽 위에 둘 '캘린더 보기' 단추(화면 쪽에서 넘겨준다) */
export function Absences({ calendarLink }: { calendarLink?: ReactNode } = {}) {
  const user = useSession();
  const q = useCompleteList('listAbsences', { query: { limit: 100 } });
  const action = useAction();
  const [editing, setEditing] = useState('');
  const timezone = user?.timezone || 'Asia/Seoul';
  return (
    <Panel title="내 휴가 일정" sub={`입력 시간대: ${timezone}`} action={calendarLink}>
      <AbsenceForm
        timezone={timezone}
        submitLabel="부재 기간 등록"
        onSave={(body, key) => call('createAbsence', { body, key })}
      />
      <QueryState query={q}>
        {q.data?.items.map((a) => (
          <div key={a.id} className="item">
            <p>
              {absenceTypeLabels[a.absence_type || 'unspecified']} ·{' '}
              <DateTime value={a.start_at} timezone={a.timezone} /> ~{' '}
              <DateTime value={a.end_at} timezone={a.timezone} /> ({a.timezone})
            </p>
            <div className="row">
              <button
                type="submit"
                className="secondary"
                onClick={() => setEditing(editing === a.id ? '' : a.id)}
              >
                변경
              </button>
              <button
                type="submit"
                className="secondary"
                onClick={() => {
                  if (confirm('부재 기간을 해제합니다.'))
                    void action.run(() => call('removeAbsence', { path: { absence_id: a.id } }));
                }}
              >
                해제
              </button>
            </div>
            {editing === a.id && (
              <AbsenceForm
                key={`${a.id}:${a.start_at}:${a.end_at}:${a.absence_type}`}
                timezone={timezone}
                absence={a}
                submitLabel="부재 기간 변경 저장"
                onSave={(body, key) =>
                  call('updateAbsence', { path: { absence_id: a.id }, body, key })
                }
                onDone={() => setEditing('')}
              />
            )}
          </div>
        ))}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
export { Confirmations } from './Confirmations';
export { Guide } from './Guide';
