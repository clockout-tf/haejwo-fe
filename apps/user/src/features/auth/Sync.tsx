import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { ApiError, call, resetApi } from '@/shared/api/client';
import type { User } from '@/shared/api/generated/types';
import { isRecord } from '@/shared/api/schema';
import { reconcileLocalRecords } from '@/shared/browser/reconcile';
import { finishWithdrawal, openOptionalChannel } from '@/shared/browser/storage';
import { connectSessionEvents } from './session-events';

// The root provider survives client navigation. Observe the authenticated account
// without starting a session request on public pages.
export function SessionSync() {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const user = useSyncExternalStore(
    cache.subscribe,
    () => client.getQueryData<User>(['getMe', {}, {}]),
    () => undefined,
  );
  return user?.status === 'active' ? <Sync key={user.id} user={user} /> : null;
}

export function Sync({ user }: { user: User }) {
  const qc = useQueryClient();
  const initialVersion = useRef(user.state_version);
  useEffect(() => {
    let alive = true;
    let syncing: Promise<boolean> | undefined;
    let version = initialVersion.current;
    const channel = openOptionalChannel(`haejwo-${user.id}`);
    const refresh = (next: number, broadcast: boolean) => {
      if (!alive || next <= version) return;
      version = next;
      void qc.invalidateQueries();
      if (broadcast) channel?.postMessage({ state_version: next });
    };
    function sync(): Promise<boolean> {
      if (!alive) return Promise.resolve(false);
      if (syncing) return syncing;
      syncing = loadCurrentState().finally(() => {
        syncing = undefined;
      });
      return syncing;
    }
    async function loadCurrentState(): Promise<boolean> {
      try {
        const data = await call('getSync', { expectedUserId: user.id });
        if (!alive) return false;
        refresh(data.state_version, true);
        qc.setQueryData(['getSync', {}, {}], data);
        await reconcileLocalRecords(user.id, () => alive);
        return true;
      } catch (error) {
        stopOnUnauthorized(error);
        return false;
      }
    }
    function stopOnUnauthorized(error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        alive = false;
        stopEvents();
      }
    }
    const stopEvents = connectSessionEvents(sync, (event) => {
      try {
        const data: unknown = JSON.parse(event.data);
        if (isRecord(data) && typeof data.state_version === 'number')
          refresh(data.state_version, true);
      } catch {
        /* 유효하지 않은 이벤트는 REST에서 복구 */
      }
    });
    if (channel)
      channel.onmessage = (event) => {
        const data: unknown = event.data;
        if (!isRecord(data)) return;
        if (data.account_withdrawn === true) {
          alive = false;
          resetApi();
          void qc.cancelQueries();
          qc.clear();
          stopEvents();
          void finishWithdrawal(user.id, false);
        } else if (typeof data.state_version === 'number') {
          refresh(data.state_version, false);
        }
      };
    async function recheckVisibleSession() {
      // 탭 복귀 전에 보낸 /sync 응답은 현재 로그인 상태를 확인할 수 없다.
      try {
        await call('getMe', { expectedUserId: user.id });
      } catch (error) {
        stopOnUnauthorized(error);
      }
      if (alive) await sync();
    }
    const visible = () => {
      if (alive && !document.hidden) void recheckVisibleSession();
    };
    document.addEventListener('visibilitychange', visible);
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 30000);
    return () => {
      alive = false;
      stopEvents();
      channel?.close();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [user.id, qc]);
  return null;
}
