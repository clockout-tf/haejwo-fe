import type { Job, PcCommand } from '@/shared/api/generated/types';

export type ReconciliationPhase = 'queued' | 'running' | 'confirmed' | 'failed' | 'unknown';

export type ReconciliationView = {
  phase: ReconciliationPhase;
  message: string;
  /** 서버가 받을 수 있는 상태일 때만 수동 읽기 대조 요청을 보낸다. */
  canRequest: boolean;
};

/**
 * 서버의 최신 작업 상태와 대기 중인 PC 명령으로 읽기 대조 진행 상태를 정한다.
 * `conflicted`는 수동 요청이 409로 거절된 뒤 최신 상태를 다시 읽은 경우다.
 */
export function reconciliationState(
  job: Job | undefined,
  pendingCommands: PcCommand[] | undefined,
  conflicted: boolean,
): ReconciliationView | null {
  if (!job) return null;
  const first = conflicted ? '자동 대조가 먼저 처리되었습니다. ' : '';
  switch (job.status) {
    case 'succeeded':
      return {
        phase: 'confirmed',
        message: `${first}대조로 외부 결과가 확인되었습니다. 아래 최신 저장 상태를 확인합니다.`,
        canRequest: false,
      };
    case 'failed':
      return {
        phase: 'failed',
        message: `${first}대조 결과 외부 반영이 확인되지 않았습니다. 실패 원인을 확인한 후 안전한 복구만 진행합니다.`,
        canRequest: false,
      };
    case 'pending':
    case 'running':
    case 'retry_wait':
      return {
        phase: 'running',
        message: '대조가 진행 중입니다. 결과가 나오면 상태가 바뀝니다.',
        canRequest: false,
      };
    case 'unknown': {
      const queued = (pendingCommands || []).some(
        (command) => command.job_id === job.id && command.action === 'check',
      );
      if (queued)
        return {
          phase: 'queued',
          message: '읽기 대조가 대기 중입니다. PC가 확인하면 상태가 바뀝니다.',
          canRequest: false,
        };
      return {
        phase: 'unknown',
        message: conflicted
          ? '대조 요청이 받아들여지지 않아 접수 여부가 여전히 불명확합니다. 아래 안내를 확인합니다.'
          : job.kind === 'store_backup'
            ? '저장 결과를 확인하지 못했습니다. 연결된 PC와 출력 폴더·파일을 확인한 뒤 읽기 대조만 다시 요청합니다. 새 저장은 보내지 않습니다.'
            : 'Gmail 발송 결과를 확인하지 못했습니다. Gmail 보낸 편지함과 수신 상태를 확인하고, 발송 여부가 불명확한 동안에는 다시 보내지 않아야 합니다.',
        canRequest: true,
      };
    }
    default:
      return null;
  }
}
