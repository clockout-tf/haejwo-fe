export function getSafeErrorMessage(code: string, message: string): string {
  if (code === 'SENSITIVE_DATA_BLOCKED') return '민감정보가 감지되어 작업이 중단되었습니다.';
  if (code === 'SENSITIVE_CHECK_UNAVAILABLE')
    return '민감정보 검사를 완료하지 못해 작업이 보류되었습니다.';
  return message;
}
