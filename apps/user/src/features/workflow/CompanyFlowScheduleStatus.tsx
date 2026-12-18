export type CompanyFlowCycleSnapshot = {
  scheduleVersion: number;
  templateTitle: string;
  templateVersion: number;
  scopeLabel: string;
  sourceLabels: readonly string[];
  roleMappings: readonly { roleLabel: string; sourceLabel: string }[];
};

export type CompanyFlowCycleStatus =
  | { kind: 'waiting-inputs'; missingRequiredRoles: readonly string[] }
  | { kind: 'offline'; unavailableSources: readonly string[] }
  | { kind: 'resumable'; resumeStage: string }
  | { kind: 'duplicate-blocked' }
  | { kind: 'running'; stage: string };

export function CompanyFlowScheduleStatus({
  snapshot,
  status,
}: {
  snapshot: CompanyFlowCycleSnapshot | null;
  status: CompanyFlowCycleStatus;
}) {
  return (
    <section aria-label="회사 계산형 예약 회차 상태" className="item">
      {snapshot ? (
        <>
          <h3>이 회차에 고정된 설정</h3>
          <dl>
            <dt>일정 버전</dt>
            <dd>v{snapshot.scheduleVersion}</dd>
            <dt>양식</dt>
            <dd>
              {snapshot.templateTitle} · v{snapshot.templateVersion}
            </dd>
            <dt>업무 범위</dt>
            <dd>{snapshot.scopeLabel}</dd>
            <dt>회차 자료</dt>
            <dd>{snapshot.sourceLabels.length ? snapshot.sourceLabels.join(', ') : '자료 없음'}</dd>
          </dl>
          <h4>계산 역할 연결</h4>
          {snapshot.roleMappings.length ? (
            <ul>
              {snapshot.roleMappings.map(({ roleLabel, sourceLabel }) => (
                <li key={`${roleLabel}:${sourceLabel}`}>
                  {roleLabel}: {sourceLabel}
                </li>
              ))}
            </ul>
          ) : (
            <p>이 회차에 고정된 계산 역할 연결이 없습니다.</p>
          )}
        </>
      ) : (
        <div role="status">
          <h3>회차 snapshot을 확인할 수 없습니다.</h3>
          <p>현재 일정 설정을 과거 회차의 설정으로 간주하지 않습니다.</p>
        </div>
      )}
      <CycleStatus status={status} />
      <p role="note">설정 변경은 이미 생성된 회차에 적용되지 않습니다.</p>
      <p role="note">정기 예약은 자동으로 녹음을 시작하지 않습니다.</p>
    </section>
  );
}

function CycleStatus({ status }: { status: CompanyFlowCycleStatus }) {
  switch (status.kind) {
    case 'waiting-inputs':
      return (
        <div role="status">
          <strong>필수 자료를 기다리는 중</strong>
          <p>같은 회차에 자료를 보완한 뒤 다시 진행할 수 있습니다.</p>
          <ul>
            {status.missingRequiredRoles.map((role) => (
              <li key={role}>{role}</li>
            ))}
          </ul>
        </div>
      );
    case 'offline':
      return (
        <div role="status">
          <strong>자료를 확인할 수 없어 이 회차가 대기 중입니다.</strong>
          <ul>
            {status.unavailableSources.map((source) => (
              <li key={source}>{source}</li>
            ))}
          </ul>
        </div>
      );
    case 'resumable':
      return (
        <div role="status">
          <strong>같은 회차를 이어서 진행할 수 있습니다.</strong>
          <p>재개 위치: {status.resumeStage}</p>
        </div>
      );
    case 'duplicate-blocked':
      return <p role="alert">이 예약 회차는 이미 처리되어 중복 실행을 막았습니다.</p>;
    case 'running':
      return <p role="status">현재 단계: {status.stage}</p>;
  }
}
