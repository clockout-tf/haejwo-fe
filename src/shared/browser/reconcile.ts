import { ApiError, call } from '../api/client';
import type { Source } from '../api/generated/types';
import { records, remove, type SavedRecord, save } from './storage';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function reconcileFolders(userId: string, isActive: () => boolean) {
  const local = await records(userId, 'folder');
  if (!local.length || !isActive()) return;
  const before = await call('getSync', { expectedUserId: userId });
  const sources: Source[] = [];
  let cursor: string | undefined;
  const seen = new Set<string>();
  do {
    const page = await call('listSources', {
      expectedUserId: userId,
      query: { limit: 100, cursor },
    });
    if (!isActive()) return;
    sources.push(...page.items.filter((source) => source.kind === 'pc'));
    cursor = page.next_cursor ?? undefined;
    if (cursor && seen.has(cursor))
      throw new Error('소스 페이지가 반복되어 로컬 정리를 중단합니다.');
    if (cursor) seen.add(cursor);
  } while (cursor);
  const after = await call('getSync', { expectedUserId: userId });
  // A partial page or a changing snapshot is not evidence of a missing source.
  if (!isActive() || before.state_version !== after.state_version) return;
  for (const row of local) {
    if (!isActive()) return;
    const locator = row.key.slice(`${userId}:folder:`.length);
    if (row.userId !== userId || row.key !== `${userId}:folder:${locator}` || !UUID.test(locator))
      continue;
    const source = sources.find((item) => item.locator === locator);
    if (source?.status === 'disconnected' || (!source && row.expiresAt === undefined)) {
      await remove(row.key);
    } else if (source && row.expiresAt !== undefined) {
      // Registration was acknowledged, or its response was lost and the
      // authoritative source now exists. A pending local handle can be kept.
      await save({ ...row, expiresAt: undefined });
    }
  }
}

function recordingKey(row: SavedRecord, userId: string): { id: string; seq?: number } | undefined {
  if (row.userId !== userId) return;
  const prefix = `${userId}:${row.kind}:`;
  if (!row.key.startsWith(prefix)) return;
  const [id, seq, extra] = row.key.slice(prefix.length).split(':');
  if (!UUID.test(id) || extra !== undefined) return;
  if (row.kind === 'recording' && seq === undefined) return { id };
  if (row.kind === 'audio' && seq !== undefined && /^\d+$/.test(seq) && Number(seq) < 1440)
    return { id, seq: Number(seq) };
}

async function reconcileRecordings(userId: string, isActive: () => boolean) {
  const local = [...(await records(userId, 'recording')), ...(await records(userId, 'audio'))];
  const grouped = new Map<string, { row: SavedRecord; seq?: number }[]>();
  for (const row of local) {
    const key = recordingKey(row, userId);
    if (!key) continue;
    const group = grouped.get(key.id) ?? [];
    group.push({ row, seq: key.seq });
    grouped.set(key.id, group);
  }
  for (const [id, group] of grouped) {
    if (!isActive()) return;
    try {
      const remote = await call('getRecording', {
        expectedUserId: userId,
        path: { recording_id: id },
      });
      const received = new Set(remote.received_sequences);
      const pending = group.some((item) => item.seq !== undefined && !received.has(item.seq));
      for (const item of group) {
        if (!isActive()) return;
        if (
          remote.status === 'cancelled' ||
          (item.seq !== undefined && received.has(item.seq)) ||
          (remote.status === 'ready' && item.seq === undefined && !pending)
        ) {
          await remove(item.row.key);
        }
      }
    } catch (error) {
      // 404 for an authenticated, pinned account confirms the recording is no
      // longer accessible. Network/authorization uncertainty must preserve data.
      if (!(error instanceof ApiError) || error.status !== 404) continue;
      for (const item of group) {
        if (!isActive()) return;
        await remove(item.row.key);
      }
    }
  }
}

export async function reconcileLocalRecords(userId: string, isActive: () => boolean) {
  if (!isActive()) return;
  try {
    await reconcileFolders(userId, isActive);
  } catch {
    /* incomplete source evidence: retain data */
  }
  if (!isActive()) return;
  await reconcileRecordings(userId, isActive);
}
