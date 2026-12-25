import { execFileSync } from 'node:child_process';
import { assertIsolatedApiComposeTarget } from './docker-isolation';

const script = `import base64, sys
from app.core.config import Config
from app.platform.database.store import UnitOfWork, create_engine
from app.platform.storage.files import LocalStorage, read_ref
config = Config(_env_file=None)
engine = create_engine(config.database_url)
with engine.begin() as connection:
    unit = UnitOfWork(connection)
    data = read_ref(unit, LocalStorage(config.storage_dir), unit.get('file_refs', sys.argv[1]))
engine.dispose()
print(base64.b64encode(data).decode())`;

/**
 * 격리 서버 저장소에서 승인된 원본 바이트를 읽는다.
 * 회원 내려받기는 PDF에 워터마크를 넣으므로, PC 저장 명령이 받는 원본과 비교할 수 없다.
 */
export function approvedFileBytes(fileRefId: string): Buffer {
  const project = process.env.HAEJWO_BACKEND_PROJECT || '';
  const composeFile = process.env.E2E_BACKEND_COMPOSE_FILE || '';
  assertIsolatedApiComposeTarget(project, process.env.HAEJWO_E2E_RUN_ID || '', composeFile);
  if (!/^[0-9a-f-]{36}$/i.test(fileRefId)) throw new Error('승인 파일 식별자가 유효하지 않습니다.');
  const encoded = execFileSync(
    'docker',
    [
      'compose',
      '--project-name',
      project,
      '--env-file',
      '/dev/null',
      '-f',
      composeFile,
      'exec',
      '-T',
      'api',
      'python',
      '-c',
      script,
      fileRefId,
    ],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return Buffer.from(encoded.trim(), 'base64');
}
