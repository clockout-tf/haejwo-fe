import type { Evidence } from '@/shared/api/generated/types';

type EvidenceSummary = { id: string; title: string; details: string[] };

export function describeBoundEvidence(
  ids: string[],
  provenance: Record<string, Evidence> = {},
): EvidenceSummary[] {
  return ids.map((id) => {
    const source = Object.hasOwn(provenance, id) ? provenance[id] : undefined;
    switch (source?.kind) {
      case 'calculation':
        return {
          id,
          title: `서버 계산 · ${source.rule_key} v${source.rule_version}`,
          details: [
            `집계 기간 ${source.scope.start} ~ ${source.scope.end} (${source.scope.timezone})`,
            `반영한 원자료 버전 ${source.input_version_ids.length}개`,
            ...(source.numerator !== null || source.denominator !== null
              ? [`분자 ${source.numerator ?? '값 없음'} · 분모 ${source.denominator ?? '값 없음'}`]
              : []),
            ...Object.entries(source.counts).map(
              ([name, count]) => `${name} · ${count.toLocaleString('ko-KR')}`,
            ),
          ],
        };
      case 'direct':
        return {
          id,
          title: '원문 근거',
          details: source.refs.map((ref) =>
            ref.locator
              ? `${ref.kind === 'document' ? '문서' : '전사'} · ${ref.locator}`
              : ref.kind === 'document'
                ? '문서'
                : '전사',
          ),
        };
      case 'system':
        return { id, title: '서버 확인값', details: [source.field] };
      case 'sample':
        return { id, title: '양식 예시', details: [source.label] };
      default:
        return { id, title: `근거 ${id}`, details: [] };
    }
  });
}
