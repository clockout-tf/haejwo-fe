export const reportSteps = ['자료 준비', '초안 작성', '검토자 지정', '전달·확인'] as const;
export function ReportProgress({ personal, current }: { personal: boolean; current: number }) {
  const steps = personal ? [...reportSteps.slice(0, 2), '개인 보고서 완료'] : reportSteps;
  return (
    <ol className="run-progress" aria-label="보고 업무 진행 단계">
      {steps.map((title, index) => (
        <li key={title} aria-current={index === current ? 'step' : undefined}>
          <span>{index + 1}</span>
          <strong>{title}</strong>
        </li>
      ))}
    </ol>
  );
}
