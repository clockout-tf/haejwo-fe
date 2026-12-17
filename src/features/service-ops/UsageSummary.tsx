import type { OpsUsage, OpsUserAiUsage } from '@/shared/api/operator-generated/types';
import { formatOpsBytes, formatOpsDateTime } from './format';
import { OpsCat } from './OpsBrand';
import styles from './service-ops.module.css';

export function usdMicros(value: number): string {
  return `USD ${(value / 1_000_000).toFixed(6)}`;
}

export function StorageSummary({ value }: { value: OpsUsage }) {
  let rows: Array<[string, string]>;
  if (value.scope === 'service') {
    rows = [
      ['조회 범위', '서비스 전체'],
      ['논리 사용량', formatOpsBytes(value.storage.used_bytes)],
      ['예약 사용량', formatOpsBytes(value.storage.reserved_bytes)],
      [
        '물리 저장량',
        value.physical.status === 'available' ? formatOpsBytes(value.physical.bytes) : '미확인',
      ],
      [
        '물리 측정 기준',
        value.physical.status === 'available'
          ? formatOpsDateTime(value.physical.as_of)
          : '측정 데이터 없음',
      ],
    ];
  } else if (value.scope === 'user') {
    rows = [
      ['조회 범위', '개인'],
      ['사용자 ID', value.user_id],
      ['논리 사용량', formatOpsBytes(value.storage.used_bytes)],
      ['예약 사용량', formatOpsBytes(value.storage.reserved_bytes)],
    ];
  } else {
    rows = [
      ['조회 범위', '활성 팀 소속 분류'],
      ['팀 ID', value.org_id],
      ['단일 팀 소속 논리 사용량', formatOpsBytes(value.single_team.used_bytes)],
      ['단일 팀 예약 사용량', formatOpsBytes(value.single_team.reserved_bytes)],
      ['다중 팀 소속 논리 사용량', formatOpsBytes(value.multi_team.used_bytes)],
      ['다중 팀 예약 사용량', formatOpsBytes(value.multi_team.reserved_bytes)],
    ];
  }
  return (
    <dl className={styles.usageFacts}>
      {rows.map(([label, data]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{data}</dd>
        </div>
      ))}
      <div>
        <dt>집계 기준 시각</dt>
        <dd>{formatOpsDateTime(value.as_of)}</dd>
      </div>
    </dl>
  );
}

/** 개인 AI 사용량 결과: 숫자 카드 4개(예약 비용은 점선 — 확인 비용과 더하지 않음) + 자세한 정보 표 */
export function AiSummary({ value }: { value: OpsUserAiUsage }) {
  const cards: Array<[string, string, string]> = [
    ['입력 토큰', value.ai.confirmed_input_tokens.toLocaleString('ko-KR'), 'input_tokens'],
    ['출력 토큰', value.ai.confirmed_output_tokens.toLocaleString('ko-KR'), 'output_tokens'],
    ['확인 비용', usdMicros(value.ai.confirmed_cost_microusd), '확인된 사용 비용'],
  ];
  const facts: Array<[string, string]> = [
    ['사용자 ID', value.user_id],
    [
      '집계 범위',
      `${formatOpsDateTime(value.period_start)} – ${formatOpsDateTime(value.period_end)}`,
    ],
    ['기준 시각', formatOpsDateTime(value.as_of)],
    ['미확인 시도', `${value.ai.unknown_attempt_count.toLocaleString('ko-KR')}건`],
    [
      '자료 범위',
      value.coverage === 'complete' ? '완전 집계' : '일부 시도 소유자를 확인할 수 없음',
    ],
  ];
  return (
    <div className={styles.aiResult}>
      <dl className={styles.aiCards}>
        {cards.map(([label, data, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{data}</dd>
            <dd className={styles.aiCardNote}>{note}</dd>
          </div>
        ))}
        <div className={styles.aiCardReserved}>
          <dt>미확정 예약 비용</dt>
          <dd>{usdMicros(value.ai.reserved_cost_microusd)}</dd>
          <dd className={styles.aiCardNote}>확인 비용과 더하지 않아요</dd>
        </div>
      </dl>
      <dl className={styles.aiFacts}>
        {facts.map(([label, data]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{data}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type ServiceUsage = Extract<OpsUsage, { scope: 'service' }>;

/** 개요의 서비스 저장량 카드. 물리 저장량을 확인할 수 없으면 0이 아니라 미확인으로 보여 준다. */
export function StorageCards({ value }: { value: ServiceUsage }) {
  const physical = value.physical;
  return (
    <div className={styles.storageCards}>
      {physical.status === 'available' ? (
        <div className={styles.storageCard}>
          <span>물리 저장량</span>
          <strong>{formatOpsBytes(physical.bytes)}</strong>
          <small>측정 {formatOpsDateTime(physical.as_of)} · 예약량 미포함</small>
        </div>
      ) : (
        <div className={styles.storageCardMissing}>
          <OpsCat size={64} />
          <div>
            <span>물리 저장량</span>
            <strong>미확인</strong>
            <small>실제 파일 크기를 아직 확인하지 못했어요. 0이라는 뜻은 아니에요.</small>
          </div>
        </div>
      )}
      <div className={styles.storageCard}>
        <span>논리 사용량</span>
        <strong>{formatOpsBytes(value.storage.used_bytes)}</strong>
        <small>개인별 사용량 합계</small>
      </div>
      <div className={styles.storageCard}>
        <span>예약 사용량</span>
        <strong>{formatOpsBytes(value.storage.reserved_bytes)}</strong>
        <small>업로드 예약 · 사용량과 별도</small>
      </div>
    </div>
  );
}
