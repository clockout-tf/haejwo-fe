import { useEffect, useState } from 'react';
import { supportedTimezone } from '@/shared/ui/timezone';

type Range = { start: string; end: string };
const emptyRange = { start: '', end: '' };

export function useHistoryPages(
  active: boolean,
  query: {
    hasNextPage: boolean;
    isFetching: boolean;
    error: unknown;
    fetchNextPage: () => Promise<unknown>;
  },
) {
  const { hasNextPage, isFetching, error, fetchNextPage } = query;
  // 목록 API는 커서만 지원하므로 기간 조회 시 뒤쪽 페이지도 검사한다.
  useEffect(() => {
    if (active && hasNextPage && !isFetching && !error) void fetchNextPage();
  }, [active, hasNextPage, isFetching, error, fetchNextPage]);

  return active && hasNextPage && !error;
}

export function useHistoryRange(timezone: string | undefined) {
  const [range, setRange] = useState(emptyRange);
  const active = Boolean(range.start || range.end);
  const date = new Intl.DateTimeFormat('sv-SE', {
    timeZone: supportedTimezone(timezone || 'Asia/Seoul') ?? 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  function includes(timestamp: string): boolean {
    if (!active) return true;
    const day = date.format(new Date(timestamp));
    return (!range.start || day >= range.start) && (!range.end || day <= range.end);
  }
  return { active, includes, setRange, key: range.start + '/' + range.end };
}

export function HistoryRange({
  active,
  label,
  onApply,
}: {
  active: boolean;
  label: string;
  onApply: (value: Range) => void;
}) {
  const [draft, setDraft] = useState(emptyRange);
  const invalid = Boolean(draft.start && draft.end && draft.start > draft.end);
  function dateField(key: keyof Range, hint: string) {
    return (
      <div className="history-date-field">
        <input
          type="date"
          aria-label={label + (key === 'start' ? ' 시작 날짜' : ' 종료 날짜')}
          value={draft[key]}
          onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
        />
        {!draft[key] && <span aria-hidden="true">{hint}</span>}
      </div>
    );
  }
  return (
    <form
      className="history-range"
      aria-label={label + ' 범위'}
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) onApply(draft);
      }}
    >
      <div className="history-dates">
        {dateField('start', '시작일')}
        <span aria-hidden="true">–</span>
        {dateField('end', '종료일')}
      </div>
      <div className="history-range-actions">
        {(active || draft.start || draft.end) && (
          <button
            className="secondary"
            type="button"
            onClick={() => {
              setDraft(emptyRange);
              onApply(emptyRange);
            }}
          >
            초기화
          </button>
        )}
        <button type="submit" disabled={invalid}>
          조회
        </button>
      </div>
      {invalid && <span role="alert">종료 날짜는 시작 날짜와 같거나 뒤여야 합니다.</span>}
    </form>
  );
}
