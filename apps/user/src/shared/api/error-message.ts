export function getSafeErrorMessage(code: string, message: string): string {
  if (code === 'RESULT_UNKNOWN')
    return '서버 처리 결과를 확인하지 못했어요. 잠시 후 상태를 다시 확인해 주세요. 같은 작업이 중복될 수 있어요.';
  if (code === 'ACTIVE_SLOT_BUSY')
    return '진행 중이거나 대기 중인 업무가 있어요. 진행 중인 업무에서 자료 준비를 열고 업무를 완료하거나 종료해 주세요.';
  if (code === 'JOB_NOT_RETRYABLE')
    return '현재 상태에서는 다시 시도할 수 없어요. 작업 결과와 원본 자료를 확인해 주세요.';
  if (code === 'SENSITIVE_DATA_BLOCKED') return '민감정보가 감지되어 작업이 중단되었습니다.';
  if (code === 'SENSITIVE_CHECK_UNAVAILABLE')
    return '민감정보 검사를 완료하지 못해 작업이 보류되었습니다.';
  return message;
}
