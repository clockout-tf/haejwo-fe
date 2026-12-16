import { expect, test, vi } from 'vitest';
import { addDirectInput, supportedDirectFile } from '@/features/document/upload';
import { call } from '@/shared/api/client';
import type { InputItem, InputRole } from '@/shared/api/generated/types';

vi.mock('@/shared/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/client')>()),
  call: vi.fn(),
}));

const csvRole: InputRole = {
  id: 'records',
  formats: ['csv', 'parquet'],
  columns: [],
  key_columns: [],
  time_column: null,
  timezone: 'Asia/Seoul',
  duplicate_policy: 'reject',
  required: true,
};

test('직접 자료 입력 정책에 따라 구조화 파일 형식을 허용한다', () => {
  expect(supportedDirectFile('report.PDF', false)).toBe(true);
  expect(supportedDirectFile('data.csv', false)).toBe(false);
  expect(supportedDirectFile('data.csv', true)).toBe(true);
  expect(supportedDirectFile('input.json', true)).toBe(true);
  expect(supportedDirectFile('file.csv.exe', true)).toBe(false);
});

test('계산 역할과 일치하는 파일 선택에는 서버 역할 ID를 보내고 파싱 미지원 형식은 차단한다', async () => {
  const api = vi.mocked(call);
  const failure = new Error('선택 요청에서 시험 종료');
  api.mockRejectedValue(failure);
  await expect(
    addDirectInput('run', new File(['data'], 'records.parquet'), { role: csvRole }),
  ).rejects.toThrow('records 역할');
  expect(api).not.toHaveBeenCalled();
  await expect(
    addDirectInput('run', new File(['status\nclosed'], 'records.csv'), { role: csvRole }),
  ).rejects.toBe(failure);
  expect(api).toHaveBeenCalledExactlyOnceWith('selectInput', {
    path: { run_id: 'run' },
    body: { source_kind: 'direct', client_filename: 'records.csv', role_id: 'records' },
  });
});

test('직접 자료의 최초 업로드와 재확보에는 서버에 고정된 회사 소유자를 전달한다', async () => {
  const api = vi.mocked(call);
  const failure = new Error('업로드 예약에서 시험 종료');
  const file = new File(['합성 회의 기록'], 'company-note.txt', { type: 'text/plain' });
  const companyOwner = { kind: 'company', company_id: 'company' } as const;
  const existing = { id: 'input' } as InputItem;

  api.mockReset();
  api.mockResolvedValueOnce(existing).mockRejectedValueOnce(failure);
  await expect(addDirectInput('run', file, { companyOwner })).rejects.toBe(failure);
  expect(api).toHaveBeenNthCalledWith(1, 'selectInput', {
    path: { run_id: 'run' },
    body: { source_kind: 'direct', client_filename: 'company-note.txt' },
  });
  const reservation = expect.objectContaining({
    purpose: 'input',
    run_id: 'run',
    input_id: 'input',
    owner: companyOwner,
  });
  expect(api).toHaveBeenNthCalledWith(2, 'reserveUpload', { body: reservation });

  api.mockReset();
  api.mockRejectedValueOnce(failure);
  await expect(addDirectInput('run', file, { companyOwner, existing })).rejects.toBe(failure);
  expect(api).toHaveBeenCalledExactlyOnceWith('reserveUpload', { body: reservation });

  api.mockReset();
  api.mockRejectedValueOnce(failure);
  await expect(addDirectInput('personal-run', file, { existing })).rejects.toBe(failure);
  const request = api.mock.calls[0]?.[1];
  expect(api.mock.calls[0]?.[0]).toBe('reserveUpload');
  expect(request?.body).toMatchObject({ run_id: 'personal-run', input_id: 'input' });
  expect(request?.body).not.toHaveProperty('owner');
});
