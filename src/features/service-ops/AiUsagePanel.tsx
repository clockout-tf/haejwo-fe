'use client';

import { useState } from 'react';
import type { OpsUserLookupResult } from '@/shared/api/generated/types';
import { useApi } from '@/shared/api/hooks';
import { ExactEmailLookup } from './ExactEmailLookup';
import { OpsQueryState } from './OpsAccess';
import { OpsDateInput } from './OpsDateInput';
import { OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';
import { AiSummary } from './UsageSummary';

type AiRequest = { userId: string; periodStart: string; periodEnd: string };

function startOfUtcDay(date: Date): string {
  const value = new Date(date);
  value.setUTCHours(0, 0, 0, 0);
  return value.toISOString().slice(0, 10);
}

function defaultPeriod() {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);
  return { start: startOfUtcDay(start), end: startOfUtcDay(end) };
}

function dateToIso(value: string): string {
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

export function AiUsagePanel() {
  const [lookup, setLookup] = useState<OpsUserLookupResult | null>(null);
  const [period, setPeriod] = useState(defaultPeriod);
  const [request, setRequest] = useState<AiRequest | null>(null);
  const [validationError, setValidationError] = useState('');
  const query = useApi(
    'getOpsUserAiUsage',
    {
      path: { user_id: request?.userId ?? '' },
      query: {
        period_start: request?.periodStart ?? '',
        period_end: request?.periodEnd ?? '',
      },
    },
    Boolean(request),
  );

  function refresh() {
    if (!lookup?.user_id) {
      setValidationError('먼저 정확한 이메일로 가입 사용자를 조회하세요.');
      return;
    }
    const rangeStart = new Date(`${period.start}T00:00:00.000Z`);
    const rangeEnd = new Date(`${period.end}T00:00:00.000Z`);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const earliest = new Date(today);
    earliest.setUTCDate(earliest.getUTCDate() - 90);
    const days = (rangeEnd.getTime() - rangeStart.getTime()) / 86_400_000;
    if (days < 1 || days > 31 || rangeEnd > today || rangeStart < earliest) {
      setValidationError(
        '기간은 UTC 기준 1~31일이어야 하며 최근 90일 범위와 오늘 이전이어야 합니다.',
      );
      return;
    }
    setValidationError('');
    const nextRequest = {
      userId: lookup.user_id,
      periodStart: dateToIso(period.start),
      periodEnd: dateToIso(period.end),
    };
    if (
      request?.userId === nextRequest.userId &&
      request.periodStart === nextRequest.periodStart &&
      request.periodEnd === nextRequest.periodEnd
    ) {
      void query.refetch();
    } else {
      setRequest(nextRequest);
    }
  }

  const today = startOfUtcDay(new Date());
  const earliest = new Date();
  earliest.setUTCDate(earliest.getUTCDate() - 90);

  return (
    <OpsPanel
      title="개인별 AI 사용량"
      sub="정확히 조회한 한 명의 기간별 집계만 요청합니다. 대상·기간을 바꿔도 자동 조회하지 않습니다."
    >
      <ExactEmailLookup
        label="조회할 가입 사용자 이메일"
        onResolved={(result) => {
          setLookup(result);
          setRequest(null);
          setValidationError('');
        }}
        onInputChanged={() => {
          setLookup(null);
          setRequest(null);
          setValidationError('');
        }}
      />
      {lookup && (
        <p className={styles.muted} role="status">
          {lookup.user_id ? `조회 대상 ${lookup.user_id}` : '활성 가입 계정이 없습니다.'}
        </p>
      )}
      <div className={styles.usageControls}>
        <OpsDateInput
          label="시작일 (UTC)"
          min={startOfUtcDay(earliest)}
          max={today}
          value={period.start}
          rangeStart={period.start}
          rangeEnd={period.end}
          onChange={(start) => setPeriod((current) => ({ ...current, start }))}
        />
        <OpsDateInput
          label="종료 경계 (UTC, 미포함)"
          min={startOfUtcDay(earliest)}
          max={today}
          value={period.end}
          rangeStart={period.start}
          rangeEnd={period.end}
          onChange={(end) => setPeriod((current) => ({ ...current, end }))}
        />
        <button
          className={styles.primaryButton}
          type="button"
          disabled={!lookup?.user_id}
          onClick={refresh}
        >
          AI 사용량 새로고침
        </button>
      </div>
      {validationError && (
        <p className={styles.error} role="alert">
          {validationError}
        </p>
      )}
      <OpsQueryState query={query}>
        {request && query.data && <AiSummary value={query.data} />}
      </OpsQueryState>
    </OpsPanel>
  );
}
