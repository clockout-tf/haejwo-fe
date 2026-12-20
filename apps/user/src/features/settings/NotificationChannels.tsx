'use client';

import { useEffect, useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type { Integration } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { ConnectionButton } from '@/shared/ui/ConnectionButton';
import { DisconnectControl } from '@/shared/ui/DisconnectControl';

const providers = { slack: 'Slack', discord: 'Discord' } as const;
type Provider = keyof typeof providers;
const pendingKey = 'pending-notification-oauth';
const origins = { slack: 'https://slack.com', discord: 'https://discord.com' };

async function startConnection(provider: Provider) {
  const result = await call('startChannelConnection', { body: { provider, return_to: '/mypage' } });
  if (result.status !== 'authorization_required' || !result.authorization_url)
    throw new Error(
      `${providers[provider]} 연결을 시작할 수 없습니다. 서비스 관리자에게 앱 설정을 문의합니다.`,
    );
  const url = new URL(result.authorization_url);
  const state = url.searchParams.get('state');
  if (url.origin !== origins[provider] || !state)
    throw new Error('연결 주소를 확인할 수 없습니다.');
  sessionStorage.setItem(pendingKey, `${provider}:${state}`);
  window.location.assign(url.href);
}

export function NotificationChannels({ integrations }: { integrations: Integration[] }) {
  const channels = usePagedApi('listChannels');
  const action = useAction();
  const [message, setMessage] = useState('');
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    const url = new URL(window.location.href);
    const state = url.searchParams.get('state');
    const code = url.searchParams.get('code');
    if (!state || (!code && !url.searchParams.has('error'))) return;
    handled.current = true;
    document.getElementById('notification-services')?.scrollIntoView({ block: 'center' });
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(pendingKey);
    } catch {
      // Strip OAuth parameters below even if this tab cannot access storage.
    }
    const provider = (['slack', 'discord'] as const).find((name) => pending === `${name}:${state}`);
    for (const key of ['state', 'code', 'error', 'error_description']) url.searchParams.delete(key);
    url.searchParams.set('section', 'connections');
    window.history.replaceState(null, '', url);
    if (!provider) {
      setMessage('인증 요청을 확인할 수 없습니다. 이 창에서 다시 연결하시기 바랍니다.');
      return;
    }
    try {
      sessionStorage.removeItem(pendingKey);
    } catch {
      setMessage(
        '브라우저 저장소에 접근할 수 없습니다. 이 사이트의 저장소를 허용한 후 다시 연결해 주세요.',
      );
      return;
    }
    if (!code) {
      setMessage(`${providers[provider]} 연결을 취소했습니다.`);
      return;
    }
    setMessage(`${providers[provider]} 알림을 연결하고 있습니다.`);
    void action
      .run(async () => {
        const result = await call('completeChannelConnection', { body: { provider, code, state } });
        if (result.status !== 'connected' || !result.integration_id)
          throw new Error('인증이 완료되지 않았습니다. 다시 연결하시기 바랍니다.');
      }, `${providers[provider]} DM 알림을 연결했습니다.`)
      .finally(() => setMessage(''));
  }, [action]);

  return (
    <Panel title="외부 알림 채널">
      <p className="muted" id="notification-services">
        서비스에서 계정을 승인하면 내 DM으로 알림을 받습니다.
      </p>
      <QueryState query={channels}>
        {(['slack', 'discord'] as const).map((provider) => {
          const name = providers[provider];
          const active =
            channels.data?.items.filter((c) => c.provider === provider && c.enabled) ?? [];
          const connected = active.length > 0;
          const accounts = integrations.filter(
            (i) => i.provider === provider && i.status !== 'disconnected',
          );
          return (
            <div key={provider} className="item notification-service">
              <div className="connection-entry">
                <strong>{name}</strong>
                <ConnectionButton
                  label={name + (connected ? ' 다시 연결' : ' 연결')}
                  connected={connected}
                  disabled={action.busy}
                  onClick={() => {
                    setMessage('');
                    void action.run(() => startConnection(provider), '', {
                      invalidateQueries: false,
                    });
                  }}
                >
                  {connected ? '다시 연결' : '연결'}
                </ConnectionButton>
              </div>
              {active.map((c) => (
                <div key={c.id} className="connection-entry destination-row">
                  <span>
                    {provider === 'slack' && !c.target_ref.startsWith('D')
                      ? `비공개 채널 · ${c.target_ref}`
                      : active.length > 1
                        ? `DM · ${c.target_ref}`
                        : 'DM 알림 사용 중'}
                  </span>
                  <button
                    type="button"
                    className="quiet"
                    disabled={action.busy}
                    onClick={() => {
                      if (confirm(`${name} 알림을 이 대화에서 더 이상 받지 않습니다.`))
                        void action.run(
                          () => call('disconnectChannel', { path: { channel_id: c.id } }),
                          '알림을 중지했습니다.',
                        );
                    }}
                  >
                    알림 중지
                  </button>
                </div>
              ))}
              {accounts.map((i, index) => (
                <div key={i.id} className="connection-entry destination-row">
                  <span>
                    {name} 계정 {accounts.length > 1 ? index + 1 : ''} <Status value={i.status} />
                  </span>
                  <DisconnectControl
                    kind="integration"
                    id={i.id}
                    name={`${name} 계정`}
                    status={i.status}
                  />
                </div>
              ))}
            </div>
          );
        })}
        <PageMore query={channels} />
      </QueryState>
      {message && <p role="status">{message}</p>}
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
