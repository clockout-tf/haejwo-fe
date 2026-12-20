import { sha256 } from './storage';
export interface DirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
  // Inherit the standard iterator declaration (including TS 7 iterator types).
}
export function isDirectory(value: unknown): value is DirectoryHandle {
  return (
    !!value &&
    typeof value === 'object' &&
    'kind' in value &&
    value.kind === 'directory' &&
    'queryPermission' in value &&
    typeof value.queryPermission === 'function' &&
    'values' in value &&
    typeof value.values === 'function'
  );
}
function isFile(value: FileSystemHandle): value is FileSystemFileHandle {
  return value.kind === 'file' && 'getFile' in value && typeof value.getFile === 'function';
}
export async function chooseFolder(mode: 'read' | 'readwrite') {
  const browser: unknown = window;
  if (
    !isSecureContext ||
    !browser ||
    typeof browser !== 'object' ||
    !('showDirectoryPicker' in browser) ||
    typeof browser.showDirectoryPicker !== 'function'
  )
    throw new Error(
      '이 브라우저는 폴더 접근을 지원하지 않습니다. Chrome/Edge 또는 직접 입력을 사용합니다.',
    );
  const handle: unknown = await browser.showDirectoryPicker({ mode });
  if (!isDirectory(handle)) throw new Error('폴더 핸들을 확인할 수 없습니다.');
  return handle;
}
export function safeRelativePath(path: string) {
  const parts = path.split('/');
  if (
    parts.length > 6 ||
    parts.some((p) => !p || p.startsWith('.') || /[\\:]/.test(p) || p.includes('\0'))
  )
    throw new Error('허용되지 않은 상대 경로');
  return parts;
}
export async function readRelative(dir: DirectoryHandle, path: string) {
  const parts = safeRelativePath(path);
  const name = parts.pop();
  if (!name) throw new Error('파일명 없음');
  let parent: FileSystemDirectoryHandle = dir;
  for (const p of parts) parent = await parent.getDirectoryHandle(p);
  return (await parent.getFileHandle(name)).getFile();
}
export async function listFiles(
  dir: DirectoryHandle,
  prefix = '',
  depth = 0,
): Promise<
  {
    relative_locator: string;
    filename: string;
    size_bytes: number;
    modified_at: string;
    external_id: string;
  }[]
> {
  const rows = [];
  for await (const entry of dir.values()) {
    if (
      entry.name.startsWith('.') ||
      ['System Volume Information', '$RECYCLE.BIN', 'node_modules'].includes(entry.name)
    )
      continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    try {
      safeRelativePath(relative);
    } catch {
      // The server rejects a listing containing an unsafe locator.
      continue;
    }
    if (entry.kind === 'directory') {
      if (depth < 5 && isDirectory(entry))
        rows.push(...(await listFiles(entry, relative, depth + 1)));
    } else if (isFile(entry) && /\.(pdf|docx|txt|csv|json|jsonl)$/i.test(entry.name)) {
      const f = await entry.getFile();
      rows.push({
        relative_locator: relative,
        filename: f.name,
        size_bytes: f.size,
        modified_at: new Date(f.lastModified).toISOString(),
        external_id: relative,
      });
    }
  }
  return rows;
}
export async function fileInfo(file: File, path: string) {
  return {
    relative_locator: path,
    filename: file.name,
    size_bytes: file.size,
    modified_at: new Date(file.lastModified).toISOString(),
    sha256: await sha256(file),
    external_id: path,
  };
}
