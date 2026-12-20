import { ApiError } from '@/shared/api/client';

type FileFailure = { name: string; cause: unknown };
export class FileTransferError extends Error {
  constructor(readonly failures: FileFailure[]) {
    super('파일 전송 결과를 확인하시기 바랍니다.');
  }
}

function UploadProblem({ name, cause }: FileFailure) {
  const message = cause instanceof Error ? cause.message : '전송 상태를 확인할 수 없습니다.';
  const mismatch = message.startsWith('서버 데이터 형식이 계약과 다릅니다.');
  const info = cause instanceof ApiError ? cause.info : undefined;
  const uncertain = mismatch || info?.external_result === 'unknown';
  const details = mismatch || !!info?.request_id;
  return (
    <li>
      <strong>{name}</strong>
      <p>
        {uncertain
          ? '전송 결과를 확인할 수 없습니다. 다시 보내기 전에 자료 목록을 확인하시기 바랍니다.'
          : message}
      </p>
      {details && (
        <details>
          <summary>오류 상세</summary>
          {mismatch ? (
            <p>{message}</p>
          ) : (
            <p>
              {info?.code} · 요청 ID {info?.request_id}
            </p>
          )}
        </details>
      )}
    </li>
  );
}
export function FileTransferAlert({ error }: { error: FileTransferError }) {
  return (
    <div role="alert" className="transfer-problem">
      <div>
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2"
          fill="none"
        >
          <use href="/desk-assets/icons.svg#CircleAlert" />
        </svg>
        <strong>전송 확인 필요 · {error.failures.length}개</strong>
      </div>
      <ul>
        {error.failures.map((failure) => (
          <UploadProblem key={failure.name} {...failure} />
        ))}
      </ul>
    </div>
  );
}
