'use client';
import { useEffect, useState } from 'react';
import { useDevice, useSession } from '@/features/auth';
import { PcSourceAction } from '@/features/company-pc/PcSourceAction';
import { call } from '@/shared/api/client';
import type { PcCommand, PcResult, Source } from '@/shared/api/generated/types';
import { useAction, useCompleteList } from '@/shared/api/hooks';
import { collectPages } from '@/shared/api/pagination';
import {
  chooseFolder,
  fileInfo,
  isDirectory,
  listFiles,
  readRelative,
  safeRelativePath,
} from '@/shared/browser/pc';
import { records, remove, save } from '@/shared/browser/storage';
import { QueryState, Result, Status } from '@/shared/ui';
import { DisconnectControl } from '@/shared/ui/DisconnectControl';
import { uploadFile } from './upload';
export function PcFolders() {
  const user = useSession();
  const device = useDevice();
  const q = useCompleteList('listSources', { query: { limit: 100 } });
  const action = useAction();
  const [purpose, setPurpose] = useState<'input' | 'output'>('input');
  async function register() {
    if (!user || !device) return;
    const handle = await chooseFolder(purpose === 'input' ? 'read' : 'readwrite');
    const locator = crypto.randomUUID();
    await call('heartbeatDevice', { body: { device_id: device } });
    const record = {
      key: `${user.id}:folder:${locator}`,
      kind: 'folder',
      userId: user.id,
      value: handle,
    };
    await save({ ...record, expiresAt: Date.now() + 86400000 });
    await call('registerSource', {
      expectedUserId: user.id,
      body: { kind: 'pc', purpose, device_id: device, locator },
    });
    await save(record);
  }
  async function reapprove(source: Source) {
    if (!user || source.device_id !== device) throw new Error('등록 기기에서 다시 승인합니다.');
    const row = (await records(user.id, 'folder')).find(
      (r) => r.key === `${user.id}:folder:${source.locator}`,
    );
    if (!isDirectory(row?.value)) throw new Error('폴더 핸들이 없습니다. 새로 등록합니다.');
    const result = await row.value.requestPermission({
      mode: source.purpose === 'output' ? 'readwrite' : 'read',
    });
    if (result !== 'granted') throw new Error('폴더 권한이 승인되지 않았습니다.');
  }
  async function removeLocalHandle(source: Source) {
    if (user) await remove(`${user.id}:folder:${source.locator}`);
  }
  return (
    <div className="pc-folders">
      <div className="folder-registration">
        <label>
          <select
            aria-label="PC 폴더 용도"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value === 'output' ? 'output' : 'input')}
          >
            <option value="input">입력 · 읽기 전용</option>
            <option value="output">보고서 저장 · 별도 쓰기 동의</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={action.busy || !device}
          onClick={() => void action.run(register)}
        >
          PC 폴더 등록
        </button>
      </div>
      <QueryState query={q}>
        {q.data?.items
          .filter((s) => s.kind === 'pc')
          .map((s) => (
            <div className="item connection-entry" key={s.id}>
              <span>
                {s.purpose === 'input' ? '자료 수집' : '보고서 저장'} ·{' '}
                {s.device_id === device ? '현재 기기' : '다른 기기'}{' '}
                {s.status !== 'active' && <Status value={s.status} />}
              </span>
              <div className="folder-actions">
                {s.purpose === 'input' && s.status === 'active' && <PcSourceAction folder={s.id} />}
                {device && s.device_id === device && s.status !== 'disconnected' && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(() => reapprove(s), '폴더 접근 권한을 승인했습니다.', {
                        invalidateQueries: false,
                      })
                    }
                  >
                    폴더 권한 재승인
                  </button>
                )}
                <DisconnectControl
                  kind="source"
                  id={s.id}
                  name={`PC 폴더 · ${s.purpose === 'input' ? '자료 수집' : '보고서 저장'} · ${s.device_id === device ? '현재 기기' : '다른 기기'}`}
                  status={s.status}
                  onDisconnected={() => removeLocalHandle(s)}
                />
              </div>
            </div>
          ))}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}
export function PcAgent() {
  const userId = useSession()?.id;
  const device = useDevice();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!userId || !device) return;
    let alive = true,
      busy = false;
    const tick = async () => {
      if (!alive || busy || document.hidden) return;
      busy = true;
      try {
        await call('heartbeatDevice', { body: { device_id: device } });
        const cmds = (
          await collectPages('listPcCommands', {
            expectedUserId: userId,
            path: { device_id: device },
            query: { limit: 100 },
          })
        ).items;
        if (!alive || document.hidden) return;
        const sources = cmds.some((cmd) => cmd.status === 'pending')
          ? (await collectPages('listSources', { expectedUserId: userId, query: { limit: 100 } }))
              .items
          : [];
        let failed = false;
        for (const cmd of cmds) {
          if (!alive || document.hidden) break;
          if (cmd.status !== 'pending') continue;
          const source = sources.find(
            (s) => s.id === cmd.source_id && s.device_id === device && s.kind === 'pc',
          );
          if (!source) continue;
          try {
            await executeClaimedCommand(
              cmd,
              source,
              userId,
              device,
              () => alive,
              () => alive && !document.hidden,
            );
          } catch {
            failed = true;
          }
        }
        if (alive)
          setError(
            failed ? '일부 PC 작업의 결과를 확인하지 못했습니다. 연결 상태를 확인해 주세요.' : '',
          );
      } catch {
        if (alive) setError('PC 연결 상태를 확인합니다. 명령 결과를 임의 반복하지 않습니다.');
      } finally {
        busy = false;
      }
    };
    void tick();
    const t = setInterval(() => void tick(), 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [userId, device]);
  return error ? (
    <p className="muted" role="status">
      {error}
    </p>
  ) : null;
}
async function executeClaimedCommand(
  cmd: PcCommand,
  source: Source,
  userId: string,
  device: string,
  isMounted: () => boolean,
  isActive: () => boolean,
) {
  const claim = await call('claimPcCommand', {
    path: { command_id: cmd.id },
    body: { device_id: device },
  });
  const base = { device_id: device, claim_token: claim.claim_token };
  let result: PcResult;
  try {
    const row = (await records(userId, 'folder')).find(
      (r) => r.key === `${userId}:folder:${source.locator}`,
    );
    if (!isDirectory(row?.value)) throw new Error('PC_OFFLINE');
    const dir = row.value;
    const mode = claim.command.action === 'write' ? 'readwrite' : 'read';
    if ((await dir.queryPermission({ mode })) !== 'granted') throw new Error('PC_REAUTH_REQUIRED');
    if (mode === 'readwrite' && source.purpose !== 'output')
      throw new Error('PC_PERMISSION_REVOKED');
    if (mode === 'read' && source.purpose !== 'input' && claim.command.action !== 'check')
      throw new Error('PC_PERMISSION_REVOKED');
    if (!isActive()) throw new Error('PC_OFFLINE');
    result = { ...base, ...(await execute(claim.command, dir, claim.claim_token, isActive)) };
  } catch (e) {
    const code =
      e instanceof Error &&
      ['PC_OFFLINE', 'PC_REAUTH_REQUIRED', 'PC_PERMISSION_REVOKED'].includes(e.message)
        ? e.message
        : 'SOURCE_ACCESS_FAILED';
    result = {
      ...base,
      outcome: claim.command.action === 'write' ? 'unknown' : 'failed',
      error_code: code,
    };
  }
  if (isMounted()) await call('submitPcResult', { path: { command_id: cmd.id }, body: result });
}

async function execute(
  cmd: PcCommand,
  dir: import('@/shared/browser/pc').DirectoryHandle,
  claimToken: string,
  isActive: () => boolean,
): Promise<Pick<PcResult, 'outcome' | 'files' | 'upload_ids'>> {
  const expires = Date.parse(cmd.claim_until ?? '');
  function requireActiveClaim() {
    if (!isActive() || !Number.isFinite(expires) || expires <= Date.now())
      throw new Error('PC_OFFLINE');
  }
  requireActiveClaim();
  if (cmd.action === 'list') return { outcome: 'succeeded', files: await listFiles(dir) };
  const path = cmd.target.relative_locator;
  if (typeof path !== 'string') throw new Error('명령 대상 상대 경로 미정의');
  if (cmd.action === 'write') {
    const ref = cmd.target.file_ref_id;
    const expected = cmd.target.sha256;
    if (typeof ref !== 'string' || typeof expected !== 'string')
      throw new Error('쓰기 대상 파일 계약 확인 필요');
    const parts = safeRelativePath(path);
    if (parts.length !== 1) throw new Error('보고서 저장 파일명만 허용');
    const blob = await call('downloadFile', {
      path: { file_ref_id: ref },
      pcClaimToken: claimToken,
    });
    const name = parts[0];
    const incoming = new File([blob], name);
    if ((await fileInfo(incoming, path)).sha256 !== expected) throw new Error('해시 불일치');
    const write = async (): Promise<Pick<PcResult, 'outcome' | 'files'>> => {
      requireActiveClaim();
      try {
        const existing = await readRelative(dir, path);
        const info = await fileInfo(existing, path);
        if (info.sha256 === expected) return { outcome: 'succeeded', files: [info] };
        throw new Error('동일 파일명 다른 내용. 덮어쓰기 금지');
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e;
      }
      requireActiveClaim();
      const handle = await dir.getFileHandle(name, { create: true });
      const stream = await handle.createWritable();
      try {
        requireActiveClaim();
        await stream.write(blob);
        requireActiveClaim();
        await stream.close();
      } catch (e) {
        await stream.abort().catch(() => undefined);
        throw e;
      }
      const actual = await handle.getFile();
      const info = await fileInfo(actual, path);
      return { outcome: info.sha256 === expected ? 'succeeded' : 'unknown', files: [info] };
    };
    // Serialize the existence check and commit across tabs for identical backup names.
    return navigator.locks ? navigator.locks.request(`haejwo:pc-write:${name}`, write) : write();
  }
  let file: File;
  try {
    file = await readRelative(dir, path);
  } catch (e) {
    if (cmd.action === 'check' && e instanceof DOMException && e.name === 'NotFoundError')
      return { outcome: 'succeeded', files: [] };
    throw e;
  }
  const info = await fileInfo(file, path);
  if (cmd.action === 'check') return { outcome: 'succeeded', files: [info] };
  requireActiveClaim();
  const uploaded = await uploadFile(file, { purpose: 'pc_result', target_id: cmd.id });
  return { outcome: 'succeeded', files: [info], upload_ids: [uploaded.id] };
}
