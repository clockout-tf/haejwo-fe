'use client';

import { useDevice } from '@/features/auth';
import { usePagedApi } from '@/shared/api/hooks';
import { PageMore, QueryState } from '@/shared/ui';
import { availableCompanyPcOutputs } from './company-report-pc-output';

export function CompanyPcOutputPicker({
  selected,
  onToggle,
  onRemoveUnavailable,
}: {
  selected: readonly string[];
  onToggle: (sourceId: string, checked: boolean) => void;
  onRemoveUnavailable: (sourceIds: string[]) => void;
}) {
  const device = useDevice();
  const localDelivery =
    process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_LOCAL_TEST_LOGIN === 'true';
  const sources = usePagedApi('listSources', { query: { limit: 100 } }, localDelivery);
  if (!localDelivery) {
    if (!selected.length) return null;
    return (
      <div className="stack">
        <p role="status">
          회사 보고서는 PC 폴더에 저장할 수 없습니다. 검토를 요청하려면 저장 위치를 해제해야 합니다.
        </p>
        <button
          type="button"
          className="secondary"
          onClick={() => onRemoveUnavailable([...selected])}
        >
          PC 저장 위치 해제
        </button>
      </div>
    );
  }
  const outputs = availableCompanyPcOutputs(sources.data?.items ?? []);
  const unavailable =
    sources.data && !sources.hasNextPage && !sources.isFetching && !sources.error
      ? selected.filter((id) => !outputs.some((source) => source.id === id))
      : [];
  return (
    <fieldset className="report-defaults-group">
      <legend>회사 보고서 PC 저장 위치</legend>
      <p className="muted">
        승인과 전달이 완료되면 선택한 기기의 PC 폴더에 PDF를 저장합니다.{' '}
        <a href="/mypage?section=sources">PC 출력 폴더 연결 관리</a>
      </p>
      <QueryState query={sources}>
        {outputs.map((source, index) => (
          <label key={source.id} className="report-defaults-check">
            <input
              type="checkbox"
              checked={selected.includes(source.id)}
              onChange={(event) => onToggle(source.id, event.target.checked)}
            />
            {source.device_id === device ? '현재 기기' : '다른 기기'} · PC 출력 폴더 {index + 1}
          </label>
        ))}
        {sources.data && !sources.hasNextPage && outputs.length === 0 && (
          <p className="muted">선택할 수 있는 PC 출력 폴더가 없습니다.</p>
        )}
        {unavailable.length > 0 && (
          <div>
            <p role="status">
              선택한 위치 중 사용할 수 없는 폴더가 {unavailable.length}개 있습니다.
            </p>
            <button
              type="button"
              className="secondary"
              onClick={() => onRemoveUnavailable(unavailable)}
            >
              사용할 수 없는 폴더 선택 해제
            </button>
          </div>
        )}
        <PageMore query={sources} />
      </QueryState>
    </fieldset>
  );
}
