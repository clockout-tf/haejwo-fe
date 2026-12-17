'use client';

import type { Followup, SourceRef } from '@/shared/api/generated/types';
import { useStableItemKeys } from './useStableItemKeys';

export function FollowupCandidatesEditor({
  value,
  onChange,
}: {
  value: Followup;
  onChange: (update: Partial<Followup>) => void;
}) {
  const candidates = value.assignee_candidates ?? [];
  const refs = value.source_refs ?? [];
  const candidateKeys = useStableItemKeys(candidates.length);
  const sourceKeys = useStableItemKeys(refs.length);

  function updateSourceRef(index: number, update: Partial<SourceRef>) {
    onChange({
      source_refs: refs.map((source, position) =>
        position === index ? { ...source, ...update } : source,
      ),
    });
  }

  return (
    <details className="report-followup-details">
      <summary>AI 후보와 원문 근거</summary>
      <div className="report-followup-details-content">
        <div className="report-followup-field-list">
          <div className="report-followup-subsection-heading">
            <h5>담당자 이름 후보</h5>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                candidateKeys.add();
                onChange({ assignee_candidates: [...candidates, ''] });
              }}
            >
              후보 추가
            </button>
          </div>
          {candidates.map((candidate, index) => (
            <div className="report-followup-inline-row" key={candidateKeys.keys[index]}>
              <label>
                후보 이름
                <input
                  value={candidate}
                  onChange={(event) =>
                    onChange({
                      assignee_candidates: candidates.map((item, position) =>
                        position === index ? event.target.value : item,
                      ),
                    })
                  }
                />
              </label>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  candidateKeys.remove(index);
                  onChange({
                    assignee_candidates: candidates.filter((_, position) => position !== index),
                  });
                }}
              >
                삭제
              </button>
            </div>
          ))}
          {!candidates.length && <p className="report-followup-hint">저장된 후보가 없습니다.</p>}
        </div>
        <label>
          AI가 제안한 마감 후보
          <input
            value={value.deadline_candidate ?? ''}
            onChange={(event) => onChange({ deadline_candidate: event.target.value || null })}
          />
        </label>
        <label>
          AI가 제안한 증빙 조건 후보
          <textarea
            rows={2}
            value={value.condition_candidate ?? ''}
            onChange={(event) => onChange({ condition_candidate: event.target.value || null })}
          />
        </label>
        <label>
          독립 증빙 판정자 ID
          <input
            placeholder="가입 사용자 UUID"
            value={value.judge_id ?? ''}
            onChange={(event) => onChange({ judge_id: event.target.value || null })}
          />
        </label>
        <div className="report-followup-field-list">
          <div className="report-followup-subsection-heading">
            <h5>원문 근거 위치</h5>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                sourceKeys.add();
                onChange({
                  source_refs: [...refs, { kind: 'document', version_id: '', locator: '' }],
                });
              }}
            >
              근거 추가
            </button>
          </div>
          {refs.map((source, index) => (
            <div className="report-followup-source" key={sourceKeys.keys[index]}>
              <label>
                자료 유형
                <select
                  value={source.kind}
                  onChange={(event) =>
                    updateSourceRef(index, {
                      kind: event.target.value as SourceRef['kind'],
                    })
                  }
                >
                  <option value="document">문서</option>
                  <option value="transcript">전사</option>
                </select>
              </label>
              <label>
                버전 ID
                <input
                  value={source.version_id}
                  onChange={(event) => updateSourceRef(index, { version_id: event.target.value })}
                />
              </label>
              <label>
                원문 위치
                <input
                  value={source.locator}
                  onChange={(event) => updateSourceRef(index, { locator: event.target.value })}
                />
              </label>
              <label>
                추출 버전 (선택)
                <input
                  value={source.extraction_version ?? ''}
                  onChange={(event) =>
                    updateSourceRef(index, { extraction_version: event.target.value || undefined })
                  }
                />
              </label>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  sourceKeys.remove(index);
                  onChange({ source_refs: refs.filter((_, position) => position !== index) });
                }}
              >
                근거 삭제
              </button>
            </div>
          ))}
          {!refs.length && <p className="report-followup-hint">등록된 원문 근거가 없습니다.</p>}
        </div>
      </div>
    </details>
  );
}
