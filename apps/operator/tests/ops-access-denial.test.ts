import { afterEach, describe, expect, it, vi } from 'vitest';

const requestMock = vi.hoisted(() => vi.fn());
vi.mock('axios', () => {
  const isAxiosError = (error: unknown) =>
    typeof error === 'object' && error !== null && 'isAxiosError' in error;
  return {
    default: { create: () => ({ request: requestMock }), isAxiosError },
    isAxiosError,
  };
});

import { ApiError, callRaw, onOpsAccessDenied, resetApi } from '../src/shared/api/client';

const deniedOperatorQueries = [
  ['고객 문의', 'listOpsSupportTickets'],
  ['회사', 'listOpsCompanies'],
  ['팀', 'listOpsTeams'],
  ['사용량', 'getOpsUsage'],
] as const;

afterEach(() => {
  requestMock.mockReset();
  resetApi();
});

describe.each(deniedOperatorQueries)('%s 권한 거부', (_label, operation) => {
  it('공통 경계의 권한 회수 처리를 호출한다', async () => {
    const reportRevoked = vi.fn();
    const unsubscribe = onOpsAccessDenied(reportRevoked);
    requestMock.mockRejectedValueOnce({ isAxiosError: true, response: { status: 403 } });

    try {
      await expect(callRaw(operation)).rejects.toBeInstanceOf(ApiError);
      expect(reportRevoked).toHaveBeenCalledOnce();
    } finally {
      unsubscribe();
    }
  });
});

it('운영 API가 아닌 권한 거부는 운영자 접근 회수로 처리하지 않는다', async () => {
  const reportRevoked = vi.fn();
  const unsubscribe = onOpsAccessDenied(reportRevoked);
  requestMock.mockRejectedValueOnce({ isAxiosError: true, response: { status: 403 } });

  try {
    await expect(callRaw('getMe')).rejects.toBeInstanceOf(ApiError);
    expect(reportRevoked).not.toHaveBeenCalled();
  } finally {
    unsubscribe();
  }
});

it('이전 세션 세대의 운영 API 403은 현재 세션 권한 회수로 처리하지 않는다', async () => {
  const reportRevoked = vi.fn();
  const unsubscribe = onOpsAccessDenied(reportRevoked);
  let rejectRequest!: (error: unknown) => void;
  requestMock.mockImplementationOnce(
    () => new Promise((_resolve, reject) => (rejectRequest = reject)),
  );

  try {
    const pendingRequest = callRaw('listOpsTeams');
    resetApi();
    rejectRequest({ isAxiosError: true, response: { status: 403 } });

    await expect(pendingRequest).rejects.toMatchObject({ status: 403 });
    expect(reportRevoked).not.toHaveBeenCalled();
  } finally {
    unsubscribe();
  }
});
