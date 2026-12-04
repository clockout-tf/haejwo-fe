import type { OpsUsage, OpsUserAiUsage } from '@/shared/api/generated/types';
import styles from './service-ops.module.css';

function dateTime(value: string | null): string {
  return value ? `${new Date(value).toLocaleString('ko-KR', { timeZone: 'UTC' })} UTC` : '없음';
}

function bytes(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '확인할 수 없음';
  if (value < 1024) return `${value.toLocaleString('ko-KR')} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let amount = value / 1024;
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index += 1;
  }
  return `${amount.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} ${units[index]}`;
}

function usdMicros(value: number): string {
  return `USD ${(value / 1_000_000).toFixed(6)}`;
}

export function StorageSummary({ value }: { value: OpsUsage }) {
  let rows: Array<[string, string]>;
  if (value.scope === 'service') {
    rows = [
      ['조회 범위', '서비스 전체'],
      ['논리 사용량', bytes(value.storage.used_bytes)],
      ['예약 사용량', bytes(value.storage.reserved_bytes)],
      [
        '물리 저장량',
        value.physical.status === 'available' ? bytes(value.physical.bytes) : '측정할 수 없음',
      ],
      [
        '물리 측정 기준',
        value.physical.status === 'available' ? dateTime(value.physical.as_of) : '측정 데이터 없음',
      ],
    ];
  } else if (value.scope === 'user') {
    rows = [
      ['조회 범위', '개인'],
      ['사용자 ID', value.user_id],
      ['논리 사용량', bytes(value.storage.used_bytes)],
      ['예약 사용량', bytes(value.storage.reserved_bytes)],
    ];
  } else {
    rows = [
      ['조회 범위', '활성 팀 소속 분류'],
      ['팀 ID', value.org_id],
      ['단일 팀 소속 논리 사용량', bytes(value.single_team.used_bytes)],
      ['단일 팀 예약 사용량', bytes(value.single_team.reserved_bytes)],
      ['다중 팀 소속 논리 사용량', bytes(value.multi_team.used_bytes)],
      ['다중 팀 예약 사용량', bytes(value.multi_team.reserved_bytes)],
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
        <dd>{dateTime(value.as_of)}</dd>
      </div>
    </dl>
  );
}

export function AiSummary({ value }: { value: OpsUserAiUsage }) {
  const rows: Array<[string, string]> = [
    ['사용자 ID', value.user_id],
    ['입력 토큰', value.ai.confirmed_input_tokens.toLocaleString('ko-KR')],
    ['출력 토큰', value.ai.confirmed_output_tokens.toLocaleString('ko-KR')],
    ['확인 비용', usdMicros(value.ai.confirmed_cost_microusd)],
    ['미확정 예약 비용', usdMicros(value.ai.reserved_cost_microusd)],
    ['미확인 시도', `${value.ai.unknown_attempt_count.toLocaleString('ko-KR')}건`],
    ['집계 범위', `${dateTime(value.period_start)} – ${dateTime(value.period_end)}`],
    ['기준 시각', dateTime(value.as_of)],
    [
      '자료 범위',
      value.coverage === 'complete' ? '완전 집계' : '일부 시도 소유자를 확인할 수 없음',
    ],
  ];
  return (
    <dl className={styles.usageFacts}>
      {rows.map(([label, data]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{data}</dd>
        </div>
      ))}
    </dl>
  );
}
