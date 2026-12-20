'use client';

import { useQuery } from '@tanstack/react-query';
import { call } from '@/shared/api/client';
import { Panel, QueryState } from '@/shared/ui';

const timestamp = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});
const utcTimestamp = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
function storageSize(bytes: number): string {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)),
  );
  return `${(bytes / 1024 ** index).toLocaleString('ko-KR', { maximumFractionDigits: 2 })} ${units[index]}`;
}

export function CompanyUsagePanel({ companyId }: { companyId: string }) {
  const usage = useQuery({
    queryKey: ['company-current-usage', companyId],
    queryFn: ({ signal }) => {
      const now = new Date();
      return call('getCompanyUsage', {
        path: { company_id: companyId },
        query: {
          start_at: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
          end_at: now.toISOString(),
        },
        signal,
      });
    },
    retry: false,
    staleTime: 0,
    refetchInterval: 60_000,
  });
  const data = usage.data;
  return (
    <Panel
      title="회사 사용량"
      action={
        data && (
          <time className="muted company-usage-time" dateTime={data.as_of}>
            {timestamp.format(new Date(data.as_of))} 기준 · 한국 시간
          </time>
        )
      }
    >
      <QueryState query={usage}>
        {data && (
          <>
            <section className="item">
              <h3>저장 공간</h3>
              <dl className="company-metrics">
                <div>
                  <dt>사용 중</dt>
                  <dd>{storageSize(data.storage.used_bytes)}</dd>
                </div>
                <div>
                  <dt>예약</dt>
                  <dd>{storageSize(data.storage.reserved_bytes)}</dd>
                </div>
                <div>
                  <dt>한도</dt>
                  <dd>{storageSize(data.storage.quota_bytes)}</dd>
                </div>
              </dl>
            </section>
            <section className="item">
              <div className="company-usage-heading">
                <h3>AI 토큰 사용량</h3>
                <p className="muted company-usage-time">
                  <time dateTime={data.ai.start_at}>
                    {utcTimestamp.format(new Date(data.ai.start_at))} ~
                  </time>{' '}
                  <time dateTime={data.ai.end_at}>
                    {utcTimestamp.format(new Date(data.ai.end_at))} (UTC 월 기준)
                  </time>
                </p>
              </div>
              <dl className="company-metrics">
                <div>
                  <dt>확정 합계</dt>
                  <dd>
                    {(
                      data.ai.confirmed_input_tokens + data.ai.confirmed_output_tokens
                    ).toLocaleString('ko-KR')}
                  </dd>
                </div>
                <div>
                  <dt>입력</dt>
                  <dd>{data.ai.confirmed_input_tokens.toLocaleString('ko-KR')}</dd>
                </div>
                <div>
                  <dt>출력</dt>
                  <dd>{data.ai.confirmed_output_tokens.toLocaleString('ko-KR')}</dd>
                </div>
              </dl>
              <p className="company-usage-summary">
                {data.ai.coverage === 'partial' ? '일부 집계' : '집계 완료'} · 사용량{' '}
                <span
                  className={
                    data.ai.unknown_attempt_count > 0 ? 'company-usage-unknown' : undefined
                  }
                >
                  미확인 {data.ai.unknown_attempt_count.toLocaleString('ko-KR')}건
                </span>
              </p>
            </section>
          </>
        )}
      </QueryState>
    </Panel>
  );
}
