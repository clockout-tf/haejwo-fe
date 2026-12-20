const DB_NAME = 'haejwo-browser-v1';
const withdrawnAccounts = new Set<string>();

export interface SavedRecord {
  key: string;
  userId: string;
  kind: string;
  value: unknown;
  expiresAt?: number;
}

async function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('records', { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore, set: (value: T) => void) => void,
): Promise<T> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('records', mode);
    let result: T;
    tx.oncomplete = () => {
      database.close();
      resolve(result);
    };
    tx.onabort = tx.onerror = () => {
      database.close();
      reject(tx.error || new Error('브라우저 저장 실패'));
    };
    try {
      fn(tx.objectStore('records'), (value) => {
        result = value;
      });
    } catch (error) {
      reject(error);
      tx.abort();
    }
  });
}

function requireActiveAccount(userId: string) {
  if (withdrawnAccounts.has(userId))
    throw new Error('탈퇴한 계정의 로컬 자료를 다시 저장할 수 없습니다.');
}

export async function save(record: SavedRecord) {
  return transaction<void>('readwrite', (store, done) => {
    requireActiveAccount(record.userId);
    store.put(record);
    done(undefined);
  });
}

export async function remove(key: string) {
  return transaction<void>('readwrite', (store, done) => {
    store.delete(key);
    done(undefined);
  });
}

export async function records(userId: string, kind: string): Promise<SavedRecord[]> {
  return transaction<SavedRecord[]>('readwrite', (store, done) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const now = Date.now();
      const rows: SavedRecord[] = request.result;
      for (const row of rows) if (row.expiresAt && row.expiresAt <= now) store.delete(row.key);
      done(
        withdrawnAccounts.has(userId)
          ? []
          : rows.filter(
              (row) =>
                row.userId === userId &&
                row.kind === kind &&
                (!row.expiresAt || row.expiresAt > now),
            ),
      );
    };
  });
}

// Background sync and reminder leases keep working when cross-tab messaging is blocked.
export function openOptionalChannel(name: string): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
  } catch {
    return null;
  }
}

export async function finishWithdrawal(userId: string, broadcast = true) {
  try {
    await purgeAccount(userId, broadcast);
  } catch {
    window.alert(
      '탈퇴는 완료됐지만 이 기기에 일부 자료가 남아 있습니다. 브라우저 설정에서 이 사이트의 데이터를 삭제해 주세요.',
    );
  } finally {
    window.location.replace('/');
  }
}

// Only called following a confirmed account withdrawal, not ordinary logout or an ambiguous 401.
export async function purgeAccount(userId: string, broadcast = true) {
  withdrawnAccounts.add(userId);
  try {
    if (broadcast && typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(`haejwo-${userId}`);
      try {
        channel.postMessage({ account_withdrawn: true });
      } finally {
        channel.close();
      }
    }
  } finally {
    // A blocked localStorage/channel must not prevent IndexedDB cleanup.
    // Propagate failure so the caller cannot report complete deletion.
    try {
      try {
        for (const key of [
          `haejwo-device-${userId}`,
          `haejwo.personalization:${userId}`,
          `haejwo.calendar.decorations:${userId}`,
          `haejwo.desk.layout:${userId}`,
          `haejwo.desk.layout:${userId}:desktop`,
          `haejwo.desk.layout:${userId}:mobile`,
        ])
          localStorage.removeItem(key);
      } finally {
        sessionStorage.removeItem(`haejwo.reminder.sound:${userId}`);
      }
    } finally {
      await transaction<void>('readwrite', (store, done) => {
        const request = store.getAll();
        request.onsuccess = () => {
          for (const row of request.result as SavedRecord[])
            if (row.userId === userId) store.delete(row.key);
          done(undefined);
        };
      });
    }
  }
}

export async function deviceId(userId: string) {
  requireActiveAccount(userId);
  const key = `haejwo-device-${userId}`;
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

export async function acquireLease(userId: string, device: string, tab: string): Promise<boolean> {
  return transaction<boolean>('readwrite', (store, done) => {
    const key = `lease:${userId}:${device}`;
    const request = store.get(key);
    request.onsuccess = () => {
      const old = request.result as SavedRecord | undefined;
      const now = Date.now();
      if (
        withdrawnAccounts.has(userId) ||
        (old?.expiresAt && old.expiresAt > now && old.value !== tab)
      ) {
        done(false);
        return;
      }
      store.put({ key, userId, kind: 'lease', value: tab, expiresAt: now + 6000 });
      done(true);
    };
  });
}

export async function releaseLease(userId: string, device: string, tab: string) {
  return transaction<void>('readwrite', (store, done) => {
    const key = `lease:${userId}:${device}`;
    const request = store.get(key);
    request.onsuccess = () => {
      if (request.result?.value === tab) store.delete(key);
      done(undefined);
    };
  });
}

const REVIEW_NOTICE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const REVIEW_NOTICE_CLAIM_MS = 30_000;

export function isAccountWithdrawn(userId: string) {
  return withdrawnAccounts.has(userId);
}

export async function claimReviewNotice(
  userId: string,
  device: string,
  tab: string,
  requestId: string,
): Promise<boolean> {
  if (!device || !tab || !requestId || withdrawnAccounts.has(userId)) return false;
  return transaction<boolean>('readwrite', (store, done) => {
    const now = Date.now();
    const leaseKey = `lease:${userId}:${device}`;
    const noticeKey = `review-notice:${userId}:${device}:${requestId}`;
    const leaseRequest = store.get(leaseKey);
    const noticeRequest = store.get(noticeKey);
    let lease: SavedRecord | undefined;
    let notice: SavedRecord | undefined;
    let completed = 0;
    const finish = () => {
      completed += 1;
      if (completed !== 2) return;
      if (
        withdrawnAccounts.has(userId) ||
        lease?.value !== tab ||
        !lease.expiresAt ||
        lease.expiresAt <= now ||
        (notice?.expiresAt && notice.expiresAt > now)
      ) {
        done(false);
        return;
      }
      store.put({
        key: noticeKey,
        userId,
        kind: 'review-notice',
        value: tab,
        expiresAt: now + REVIEW_NOTICE_CLAIM_MS,
      });
      done(true);
    };
    leaseRequest.onsuccess = () => {
      lease = leaseRequest.result as SavedRecord | undefined;
      finish();
    };
    noticeRequest.onsuccess = () => {
      notice = noticeRequest.result as SavedRecord | undefined;
      finish();
    };
  });
}

export async function commitReviewNoticeClaim(
  userId: string,
  device: string,
  tab: string,
  requestId: string,
): Promise<boolean> {
  return transaction<boolean>('readwrite', (store, done) => {
    const now = Date.now();
    const leaseRequest = store.get(`lease:${userId}:${device}`);
    const noticeKey = `review-notice:${userId}:${device}:${requestId}`;
    const noticeRequest = store.get(noticeKey);
    let lease: SavedRecord | undefined;
    let notice: SavedRecord | undefined;
    let completed = 0;
    const finish = () => {
      completed += 1;
      if (completed !== 2) return;
      if (
        withdrawnAccounts.has(userId) ||
        lease?.value !== tab ||
        !lease.expiresAt ||
        lease.expiresAt <= now ||
        notice?.value !== tab ||
        !notice.expiresAt ||
        notice.expiresAt <= now
      ) {
        done(false);
        return;
      }
      store.put({
        key: noticeKey,
        userId,
        kind: 'review-notice',
        value: tab,
        expiresAt: now + REVIEW_NOTICE_TTL_MS,
      });
      done(true);
    };
    leaseRequest.onsuccess = () => {
      lease = leaseRequest.result as SavedRecord | undefined;
      finish();
    };
    noticeRequest.onsuccess = () => {
      notice = noticeRequest.result as SavedRecord | undefined;
      finish();
    };
  });
}

export async function releaseReviewNoticeClaim(
  userId: string,
  device: string,
  tab: string,
  requestId: string,
) {
  return transaction<void>('readwrite', (store, done) => {
    const noticeKey = `review-notice:${userId}:${device}:${requestId}`;
    const noticeRequest = store.get(noticeKey);
    let notice: SavedRecord | undefined;
    noticeRequest.onsuccess = () => {
      notice = noticeRequest.result as SavedRecord | undefined;
      if (notice?.value === tab) store.delete(noticeKey);
      done(undefined);
    };
  });
}

export async function sha256(blob: Blob) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
}
