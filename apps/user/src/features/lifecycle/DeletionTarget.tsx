import { useState } from 'react';
import type { DeletePreviewInput } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { PageMore } from '@/shared/ui';

type Props = {
  target: DeletePreviewInput['target_kind'];
  value: string;
  disabled: boolean;
  onSelect: (id: string) => void;
};

export function DeletionTarget({ target, value, disabled, onSelect }: Props) {
  const [manual, setManual] = useState(false);
  const documents = usePagedApi(
    'listDocuments',
    { query: { q: '', limit: 100 } },
    target === 'document',
  );
  const integrations = usePagedApi('listIntegrations', {}, target === 'integration');
  const sources = usePagedApi('listSources', {}, target === 'source');
  const workflows = usePagedApi('listWorkflows', {}, target === 'report');
  if (target === 'account')
    return <p className="muted">현재 로그인한 계정의 자료와 소속 팀에 미치는 영향을 확인합니다.</p>;
  const query = {
    document: documents,
    integration: integrations,
    source: sources,
    report: workflows,
    file_ref: null,
  }[target];
  const options =
    target === 'document'
      ? documents.data?.items.map((d) => ({ id: d.id, name: d.title }))
      : target === 'source'
        ? sources.data?.items.map((s) => ({
            id: s.id,
            name:
              (s.kind === 'drive' ? s.locator : 'PC 폴더') +
              ' · ' +
              (s.purpose === 'input' ? '자료 수집' : '보고서 저장'),
          }))
        : target === 'integration'
          ? integrations.data?.items.map((i) => ({ id: i.id, name: i.provider }))
          : workflows.data?.items.flatMap((w) =>
              w.latest_report_id
                ? [
                    {
                      id: w.latest_report_id,
                      name: `${new Date(w.created_at).toLocaleDateString('ko-KR')} 시작 업무`,
                    },
                  ]
                : [],
            );
  return (
    <>
      {query && (
        <>
          <label>
            삭제할 항목
            <select
              disabled={disabled}
              value={manual ? 'manual' : value}
              onChange={(e) => {
                const next = e.target.value;
                setManual(next === 'manual');
                onSelect(next === 'manual' ? '' : next);
              }}
            >
              <option value="">{query.isPending ? '불러오는 중…' : '항목 선택'}</option>
              {options?.map((o) => (
                <option value={o.id} key={o.id}>
                  {o.name}
                  {options.some((other) => other.id !== o.id && other.name === o.name) &&
                    ' · ' + o.id.slice(-6)}
                </option>
              ))}
              <option value="manual">ID 직접 입력</option>
            </select>
          </label>
          {query.isError && (
            <p role="alert">
              목록을 불러오지 못했습니다.{' '}
              <button type="button" className="quiet" onClick={() => void query.refetch()}>
                다시 조회
              </button>
            </p>
          )}
          <PageMore query={query} />
        </>
      )}
      {(manual || !query) && (
        <label>
          {target === 'file_ref' ? '첨부파일 ID' : '항목 ID'}
          <input
            disabled={disabled}
            placeholder="삭제할 항목의 ID"
            value={value}
            onChange={(e) => onSelect(e.target.value.trim())}
          />
        </label>
      )}
    </>
  );
}
