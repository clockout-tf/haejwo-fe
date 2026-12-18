import { EvidenceRefs } from '@/features/report';
import type { Finding } from '@/shared/api/generated/types';
import { Empty } from '@/shared/ui';
import { keyed } from '@/shared/ui/keys';
import { safetyWarningLabel } from './findingPresentation';

export function ReviewFindings({ findings }: { findings: Finding[] }) {
  const safetyWarnings = findings.filter((finding) => safetyWarningLabel(finding.kind));
  const aiFindings = findings.filter((finding) => !safetyWarningLabel(finding.kind));

  return (
    <>
      {safetyWarnings.length > 0 && (
        <section className="review-check" aria-label="안전 경고">
          <h3>안전 경고</h3>
          {keyed(safetyWarnings).map(({ value: finding, key }) => {
            const warningLabel = safetyWarningLabel(finding.kind);
            const sensitive = finding.kind === 'sensitive_warning';
            return (
              <div key={key} className="item">
                <div className="notice" role="note" aria-label={warningLabel}>
                  <strong>안전 경고 · {warningLabel}</strong>
                  <p>
                    {sensitive
                      ? '보호가 필요한 정보일 수 있어 세부 내용과 위치를 표시하지 않습니다.'
                      : finding.message}
                  </p>
                </div>
                {!sensitive && <EvidenceRefs refs={finding.source_refs} />}
              </div>
            );
          })}
        </section>
      )}
      <details className="review-check">
        <summary>
          AI 검수 후보 <small>{aiFindings.length}개</small>
        </summary>
        {keyed(aiFindings).map(({ value: finding, key }) => (
          <div key={key} className="item">
            {finding.message}
            <EvidenceRefs refs={finding.source_refs} />
          </div>
        ))}
        {!aiFindings.length && <Empty text="표시할 검수 후보가 없습니다." />}
      </details>
    </>
  );
}
