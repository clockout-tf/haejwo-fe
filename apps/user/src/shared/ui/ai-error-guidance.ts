const guidanceByCode: Record<string, string> = {
  AI_COST_LIMIT:
    '동일 생성·검수 작업의 예약·실제 비용이 USD 0.30을 넘을 것으로 예상됩니다. 입력 범위를 조정하거나 운영 담당자에게 확인합니다. 미확인 사용량을 비용 0으로 간주하지 않습니다.',
  AI_POLICY_BLOCKED:
    '현재 기밀 등급·외부 전송·업무 정책이 AI 제공자 호출을 막았습니다. 금지된 입력이나 정책을 확인합니다. 정책을 우회해 자동 재시도하지 않아야 합니다.',
  AI_PROVIDER_CONFIG_UNAVAILABLE:
    '검증된 모델 지원 한도 또는 단가 설정을 확인할 수 없습니다. 호출을 보류하고 검증된 설정 복구를 요청합니다.',
  COMPANY_AI_BUDGET_CONFIG_UNAVAILABLE:
    '회사별 일간·월간 예산 설정을 확인할 수 없습니다. 검증된 운영 설정이 복구될 때까지 AI 제공자 호출을 보류합니다.',
  COMPANY_AI_BUDGET_EXCEEDED:
    '회사 UTC 일간·월간 공용 예산의 잔액이 부족합니다. 호출을 반복하지 말고 기간 갱신 또는 승인된 운영 설정 변경 후 다시 확인합니다.',
  SENSITIVE_DATA_BLOCKED:
    '보호가 필요한 정보가 감지되어 작업을 멈췄습니다. 원본 값은 표시하지 않습니다. 자동 재시도하지 말고 원문·본문을 수정한 뒤 새 버전으로 다시 진행합니다.',
  SENSITIVE_CHECK_UNAVAILABLE:
    '민감정보 검사를 완료하지 못해 작업을 보류했습니다. 통과 처리하거나 자동 재시도하지 않습니다. 검사 모듈 복구 후 다시 진행합니다.',
};

export function getAiErrorGuidance(code: string): string | undefined {
  return Object.hasOwn(guidanceByCode, code) ? guidanceByCode[code] : undefined;
}
