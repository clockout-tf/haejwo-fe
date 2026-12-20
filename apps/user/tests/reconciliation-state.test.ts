import { describe, expect, it } from 'vitest';
import { reconciliationState } from '../src/features/delivery/reconciliation';
import type { Job, PcCommand } from '../src/shared/api/generated/types';

const job = (status: Job['status'], kind = 'store_backup'): Job => ({
  id: 'job-1',
  kind,
  target_id: 'task-1',
  status,
  attempt_count: 1,
  next_attempt_at: null,
  error_code: null,
  result_ref: null,
  error: null,
});

const check = (jobId: string, action: PcCommand['action'] = 'check'): PcCommand => ({
  id: `command-${jobId}-${action}`,
  job_id: jobId,
  source_id: 'source-1',
  action,
  status: 'pending',
  target: {},
  claim_until: null,
});

describe('읽기 대조 상태 표시', () => {
  it('같은 작업의 대조 명령이 대기 중이면 진행 중으로 표시하고 수동 요청을 막는다', () => {
    expect(reconciliationState(job('unknown'), [check('job-1')], false)).toMatchObject({
      phase: 'queued',
      canRequest: false,
    });
  });

  it('다른 작업이나 쓰기 명령은 대조 대기로 보지 않는다', () => {
    expect(
      reconciliationState(job('unknown'), [check('job-2'), check('job-1', 'write')], false),
    ).toMatchObject({ phase: 'unknown', canRequest: true });
  });

  it('Gmail 발송 결과가 불명확하면 PC 저장 폴더 안내를 하지 않는다', () => {
    const view = reconciliationState(job('unknown', 'send_message'), [], false);
    expect(view?.message).toContain('Gmail 보낸 편지함');
    expect(view?.message).toContain('다시 보내지 않아야 합니다');
    expect(view?.message).not.toContain('출력 폴더');
  });

  it('요청이 경합으로 거절된 뒤 자동 대조가 끝났으면 최신 결과를 알린다', () => {
    const view = reconciliationState(job('succeeded'), [], true);
    expect(view).toMatchObject({ phase: 'confirmed', canRequest: false });
    expect(view?.message).toContain('자동 대조가 먼저');
  });

  it('대조 결과 외부 반영이 확인되지 않으면 실패로 구분한다', () => {
    expect(reconciliationState(job('failed'), [], true)).toMatchObject({
      phase: 'failed',
      canRequest: false,
    });
  });

  it('경합 뒤에도 대기 명령이 없고 여전히 불명확하면 불명확으로 남긴다', () => {
    const view = reconciliationState(job('unknown'), [], true);
    expect(view).toMatchObject({ phase: 'unknown', canRequest: true });
    expect(view?.message).toContain('여전히');
  });

  it('작업을 아직 불러오지 못했으면 표시하지 않는다', () => {
    expect(reconciliationState(undefined, [], false)).toBeNull();
  });
});
