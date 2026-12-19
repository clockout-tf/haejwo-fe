'use client';
import { type FormEvent, useEffect, useState } from 'react';
import { useSession } from '@/features/auth';
import { PcSourceAction } from '@/features/company-pc/PcSourceAction';
import { PcFolders } from '@/features/document';
import { ReminderSoundSettings } from '@/features/reminder';
import { call } from '@/shared/api/client';
import type {
  Absence,
  SourceClassificationDefault,
  SourceClassificationDefaultInput,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Result, Status } from '@/shared/ui';
import { absenceTypeLabels } from '@/shared/ui/absence';
import { ConnectionButton } from '@/shared/ui/ConnectionButton';
import {
  classificationLevels,
  levelNames,
  unsetClassificationLabel,
} from '@/shared/ui/classification-policy';
import { DisconnectControl } from '@/shared/ui/DisconnectControl';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { localDateTimeCandidates, localDateTimeValue } from './absence-time';
import { DriveSourceForm } from './DriveSourceForm';
import { GradeHelp } from './GradeHelp';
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
  const titles = {
    account: '시간대 및 표시 방식',
    report: '보고서 기본값 및 전달 대상',
    notifications: '알림 설정',
    retention: '삭제 기본값',
  };
  const fields = {
    account: ['timezone', 'version_display'],
    report: ['defaults'],
    notifications: ['alarm_interval_min', 'sound_enabled'],
    retention: ['deletion_default'],
  };
  const data = q.data;
  const initial = data && {
    expected_settings_version: data.settings_version,
    ...(section === 'account'
      ? { timezone: data.timezone, version_display: data.version_display }
      : {}),
    ...(section === 'report' ? { defaults: data.defaults } : {}),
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
            {section === 'notifications' && (
              <>
                <ReminderSoundSettings />
                <p>
                  전체 알림:{' '}
                  <strong>{data.all_alerts_excluded ? '관리자에 의해 제외됨' : '허용'}</strong>
                </p>
                <p className="muted">
                  반복 간격과 알림음 기본값은 저장 후 적용됩니다. 전체 알림 제외 및 부재로 업무
                  마감과 90일 삭제 기한이 연장되지 않습니다.
                </p>
              </>
            )}
            {section === 'report' ? (
              <ReportDefaultsForm key={data.settings_version} settings={data} />
            ) : (
              <SchemaForm
                key={`${section}:${data.settings_version}`}
                op="updateSettings"
                initial={initial}
                fields={fields[section]}
                label="설정 저장"
              />
            )}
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
  const sources = useApi('listSources');
  const channels = useApi('listChannels');
  const googleAction = useAction();
  const [googleDeleteSlot, setGoogleDeleteSlot] = useState<HTMLDivElement | null>(null);
  const sourceAction = useAction();
  const googleAccounts = q.data?.items.filter((i) => i.provider === 'google');
  const inputSources = sources.data?.items.filter((s) => s.purpose === 'input');
  const user = useSession();
  const action = useAction();
  const [provider, setProvider] = useState<'slack' | 'discord'>('slack');
  const [credential, setCredential] = useState('');
  const [integrationId, setIntegrationId] = useState('');
  const [callback, setCallback] = useState<{
    code: string;
    state: string;
  } | null>(null);
  useEffect(() => {
    if (
      (section === 'all' || section === 'sources') &&
      q.hasNextPage &&
      !q.isFetchingNextPage &&
      !q.isFetchNextPageError
    )
      void q.fetchNextPage();
  }, [q.fetchNextPage, q.hasNextPage, q.isFetchingNextPage, q.isFetchNextPageError, section]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code'),
      state = params.get('state');
    if (code && state) setCallback({ code, state });
  }, []);
  async function startChannelConnection() {
    try {
      const r = await call('startChannelConnection', {
        body: { provider, ...(credential ? { credential } : {}), return_to: '/mypage' },
      });
      if (r.status === 'authorization_required' && r.authorization_url)
        window.location.assign(r.authorization_url);
      if (r.status === 'verification_failed') throw new Error('제공자 인증에 실패했습니다.');
      if (r.status === 'connected' && r.integration_id) setIntegrationId(r.integration_id);
    } finally {
      setCredential('');
    }
  }
  async function completeSlackConnection() {
    if (!callback) return;
    const r = await call('completeChannelConnection', { body: { provider: 'slack', ...callback } });
    if (r.status !== 'connected' || !r.integration_id)
      throw new Error('Slack 인증을 완료하지 못했습니다.');
    setProvider('slack');
    setIntegrationId(r.integration_id);
    setCallback(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('code');
    url.searchParams.delete('state');
    window.history.replaceState(null, '', url);
  }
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
        <Panel title="외부 알림 채널">
          <QueryState query={q}>
            {q.data?.items
              .filter((i) => i.provider !== 'google')
              .map((i) => (
                <div key={i.id} className="item">
                  <strong>
                    {i.provider === 'slack'
                      ? 'Slack'
                      : i.provider === 'discord'
                        ? 'Discord'
                        : i.provider}
                  </strong>{' '}
                  <Status value={i.status} />
                  <DisconnectControl
                    kind="integration"
                    id={i.id}
                    status={i.status}
                    name={i.provider}
                  />
                </div>
              ))}
          </QueryState>
          <p>
            서버에서 실제 인증·목적지를 검증한 Slack/Discord 연결만 사용할 수 있습니다. 보고서 Gmail
            발송과 별개입니다.
          </p>
          <label>
            제공자
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value === 'discord' ? 'discord' : 'slack');
                setIntegrationId('');
                setCredential('');
              }}
            >
              <option value="slack">Slack</option>
              <option value="discord">Discord</option>
            </select>
          </label>
          <label>
            Slack 또는 Discord 봇 토큰 (Slack OAuth 사용 시 생략)
            <input
              type="password"
              value={credential}
              onChange={(e) => setCredential(e.target.value)}
            />
          </label>
          <button
            type="submit"
            disabled={action.busy}
            onClick={() => void action.run(startChannelConnection)}
          >
            채널 인증 시작
          </button>
          {callback && (
            <button
              type="submit"
              disabled={action.busy}
              onClick={() => void action.run(completeSlackConnection)}
            >
              돌아온 Slack 인증 완료
            </button>
          )}
          <p className="muted">Slack 비공개 채널 또는 DM, Discord DM을 사용합니다.</p>
          <SchemaForm
            key={`${provider}:${integrationId}`}
            op="connectChannel"
            initial={{ provider, integration_id: integrationId }}
            label="승인된 비공개 알림 목적지 연결"
          />
          <QueryState query={channels}>
            {channels.data?.items.map((c) => (
              <div key={c.id} className="item">
                {c.provider} · {c.target_ref} <Status value={c.status} />
                <button
                  type="submit"
                  className="secondary"
                  onClick={() => {
                    if (confirm('외부 알림 목적지를 해제할까요?'))
                      void action.run(() =>
                        call('disconnectChannel', { path: { channel_id: c.id } }),
                      );
                  }}
                >
                  해제
                </button>
              </div>
            ))}
            {!channels.data?.items.length && <Empty text="연결된 채널 없음" />}
          </QueryState>
          <Result error={action.error} notice={action.notice} />
        </Panel>
      )}
    </>
  );
}
function AbsenceEditor({
  timezone,
  absence,
  onDone,
}: {
  timezone: string;
  absence?: Absence;
  onDone?: () => void;
}) {
  const action = useAction();
  const zone = absence?.timezone || timezone;
  const [absenceType, setAbsenceType] = useState(absence?.absence_type || 'vacation');
  const [start, setStart] = useState(absence ? localDateTimeValue(absence.start_at, zone) : '');
  const [end, setEnd] = useState(absence ? localDateTimeValue(absence.end_at, zone) : '');
  const startCandidates = start ? localDateTimeCandidates(start, zone) : [];
  const endCandidates = end ? localDateTimeCandidates(end, zone) : [];
  const startInstant = startCandidates.length === 1 ? startCandidates[0].instant : undefined;
  const endInstant = endCandidates.length === 1 ? endCandidates[0].instant : undefined;
  const instantRangeValid =
    !!startInstant && !!endInstant && Date.parse(startInstant) < Date.parse(endInstant);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!instantRangeValid || !startInstant || !endInstant) return;
    const body = {
      absence_type: absenceType,
      start_at: startInstant,
      end_at: endInstant,
      timezone: zone,
    };
    const saved = await action.run(() =>
      absence
        ? call('updateAbsence', { path: { absence_id: absence.id }, body })
        : call('createAbsence', { body }),
    );
    if (saved) onDone?.();
  }

  return (
    <form className="stack" onSubmit={(event) => void submit(event)}>
      <label>
        부재 유형
        <select
          value={absenceType}
          onChange={(event) => {
            const value = (
              ['vacation', 'annual_leave', 'monthly_leave', 'half_day', 'unspecified'] as const
            ).find((item) => item === event.target.value);
            if (value) setAbsenceType(value);
          }}
        >
          {(['vacation', 'annual_leave', 'monthly_leave', 'half_day'] as const).map((value) => (
            <option key={value} value={value}>
              {absenceTypeLabels[value]}
            </option>
          ))}
          {absence?.absence_type === 'unspecified' && (
            <option value="unspecified">기존 미지정</option>
          )}
        </select>
      </label>
      {zone !== timezone && <p className="muted">입력 시간대: {zone}</p>}
      <label>
        시작 시각
        <input
          type="datetime-local"
          value={start}
          required
          onChange={(event) => setStart(event.target.value)}
        />
      </label>
      {start && startCandidates.length !== 1 && (
        <p className="error" role="alert">
          {startCandidates.length === 0
            ? '이 시간대에 존재하지 않는 시각입니다. 다른 시각을 선택하세요.'
            : '시간대가 중복되는 시각입니다. 다른 시작 시각을 선택하세요.'}
        </p>
      )}
      <label>
        종료 시각
        <input
          type="datetime-local"
          value={end}
          required
          onChange={(event) => setEnd(event.target.value)}
        />
      </label>
      {end && endCandidates.length !== 1 && (
        <p className="error" role="alert">
          {endCandidates.length === 0
            ? '이 시간대에 존재하지 않는 시각입니다. 다른 시각을 선택하세요.'
            : '시간대가 중복되는 시각입니다. 다른 종료 시각을 선택하세요.'}
        </p>
      )}
      {startInstant && endInstant && !instantRangeValid && (
        <p className="error" role="alert">
          종료 시각은 시작 시각보다 뒤여야 합니다.
        </p>
      )}
      <Result error={action.error} notice={action.notice} />
      <button type="submit" disabled={action.busy || !instantRangeValid}>
        {absence ? '부재 기간 변경 저장' : '부재 기간 등록'}
      </button>
    </form>
  );
}

export function Absences() {
  const user = useSession();
  const q = useApi('listAbsences');
  const action = useAction();
  const [editing, setEditing] = useState('');
  const timezone = user?.timezone || 'Asia/Seoul';
  return (
    <Panel title="내 휴가 일정" sub={`입력 시간대: ${timezone}`}>
      <AbsenceEditor timezone={timezone} />
      <QueryState query={q}>
        {q.data?.items.map((a) => (
          <div key={a.id} className="item">
            <p>
              {absenceTypeLabels[a.absence_type || 'unspecified']} · {a.start_at} ~ {a.end_at} (
              {a.timezone})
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
                  if (confirm('부재 기간을 해제할까요?'))
                    void action.run(() => call('removeAbsence', { path: { absence_id: a.id } }));
                }}
              >
                해제
              </button>
            </div>
            {editing === a.id && (
              <AbsenceEditor
                key={`${a.id}:${a.start_at}:${a.end_at}:${a.absence_type}`}
                timezone={timezone}
                absence={a}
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
export function Confirmations() {
  const q = useApi('listConfirmations');
  return (
    <Panel title="내 알림">
      <QueryState query={q}>
        {q.data?.items.map((c) => (
          <div className="item" key={c.id}>
            <Status value={c.classification} />
            <p>
              {c.confirmed_at || '미확인'} · {c.exclusion_reason || '제외 사유 없음'}
            </p>
            <details>
              <summary>정정 요청</summary>
              <SchemaForm
                op="requestCorrection"
                path={{ confirmation_id: c.id }}
                label="정정 요청 제출"
              />
            </details>
          </div>
        ))}
        {!q.data?.items.length && <Empty />}
      </QueryState>
    </Panel>
  );
}
export { Guide } from './Guide';
