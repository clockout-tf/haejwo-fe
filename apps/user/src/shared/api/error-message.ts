export function getSafeErrorMessage(code: string, message: string): string {
  if (code === 'APPROVAL_OUTPUT_MISMATCH')
    return '검토용 PDF가 현재 보고서와 일치하지 않습니다. 작성자가 검토자 변경에서 PDF를 다시 준비하고 검토를 요청해야 합니다.';
  if (code === 'RESOURCE_NOT_FOUND')
    return '요청한 항목을 열 수 없습니다. 삭제되었거나 열람 권한이 없을 수 있습니다.';
  if (code === 'RESULT_UNKNOWN')
    return '서버 처리 결과를 확인하지 못했습니다. 잠시 후 상태를 다시 확인하시기 바랍니다. 같은 작업이 중복될 수 있습니다.';
  if (code === 'ACTIVE_SLOT_BUSY')
    return '진행 중이거나 대기 중인 업무가 있습니다. 진행 중인 업무에서 자료 준비를 열고 업무를 완료하거나 종료하시기 바랍니다.';
  if (code === 'JOB_NOT_RETRYABLE')
    return '현재 상태에서는 다시 시도할 수 없습니다. 작업 결과와 원본 자료를 확인하시기 바랍니다.';
  if (code === 'SENSITIVE_DATA_BLOCKED') return '민감정보가 감지되어 작업이 중단되었습니다.';
  if (code === 'SENSITIVE_CHECK_UNAVAILABLE')
    return '민감정보 검사를 완료하지 못해 작업이 보류되었습니다.';
  return message;
}
