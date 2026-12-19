import { describe, expect, it } from 'vitest';
import { supportedDirectFile, uploadMediaType } from '../src/features/document/upload';
import { type DirectoryHandle, listFiles, safeRelativePath } from '../src/shared/browser/pc';

type Entry = FileEntry | DirectoryEntry;

type FileEntry = {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
};

type DirectoryEntry = {
  kind: 'directory';
  name: string;
  values: () => AsyncIterableIterator<Entry>;
};

function file(name: string): FileEntry {
  return {
    kind: 'file',
    name,
    getFile: async () => new File(['test'], name, { lastModified: 1 }),
  };
}

function directory(name: string, entries: Entry[]): DirectoryEntry & DirectoryHandle {
  return {
    kind: 'directory',
    name,
    values: async function* () {
      yield* entries;
    },
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
  } as unknown as DirectoryEntry & DirectoryHandle;
}

describe('PC 폴더 경로와 수집 범위', () => {
  it('구조화 파일은 브라우저 형식 표기와 무관하게 올바른 미디어 유형을 사용한다', () => {
    for (const [name, type, media] of [
      ['billing.CSV', 'application/vnd.ms-excel', 'text/csv'],
      ['records.json', '', 'application/json'],
      ['events.jsonl', 'text/plain', 'application/x-ndjson'],
    ]) {
      expect(supportedDirectFile(name, true)).toBe(true);
      expect(supportedDirectFile(name, false)).toBe(false);
      expect(uploadMediaType({ name, type })).toBe(media);
    }
  });

  it('허용된 상대 경로를 유지하고 루트 이탈 경로를 거부한다', () => {
    expect(safeRelativePath('자료/회의록.pdf')).toEqual(['자료', '회의록.pdf']);

    for (const path of ['', '../secret.txt', '자료//파일.txt', '.hidden.txt', 'C:/secret.txt']) {
      expect(() => safeRelativePath(path)).toThrow('허용되지 않은 상대 경로');
    }
  });

  it('지원 형식만 수집하고 숨김·시스템·의존성 폴더를 제외한다', async () => {
    const root = directory('root', [
      file('report.pdf'),
      file('notes.txt'),
      file('finops_billing_raw.csv'),
      file('finops_cost_mart_daily.CSV'),
      file('records.json'),
      file('events.jsonl'),
      file('image.png'),
      file('.private.txt'),
      directory('System Volume Information', [file('system.txt')]),
      directory('node_modules', [file('package.txt')]),
      directory('자료', [file('보고서.docx')]),
    ]);

    const files = await listFiles(root);

    expect(files.map(({ relative_locator }) => relative_locator).sort()).toEqual([
      'events.jsonl',
      'finops_billing_raw.csv',
      'finops_cost_mart_daily.CSV',
      'notes.txt',
      'records.json',
      'report.pdf',
      '자료/보고서.docx',
    ]);
  });

  it('최대 다섯 단계까지만 하위 폴더를 순회한다', async () => {
    const root = directory('root', [
      directory('1', [
        directory('2', [
          directory('3', [
            directory('4', [
              directory('5', [file('allowed.txt'), directory('6', [file('too-deep.txt')])]),
            ]),
          ]),
        ]),
      ]),
    ]);

    const files = await listFiles(root);

    expect(files.map(({ relative_locator }) => relative_locator)).toEqual([
      '1/2/3/4/5/allowed.txt',
    ]);
  });
});
