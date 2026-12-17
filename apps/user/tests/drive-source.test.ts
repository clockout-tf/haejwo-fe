import { describe, expect, it } from 'vitest';
import { eligibleDriveIntegrations } from '@/features/settings/DriveSourceForm';
import type { Integration } from '@/shared/api/generated/types';

const integration = (id: string, overrides: Partial<Integration> = {}): Integration => ({
  id,
  provider: 'google',
  granted_scopes: [],
  status: 'active',
  ...overrides,
});

describe('Drive 자료 폴더 연동 선택', () => {
  it('입력은 Drive 읽기 scope가 있는 활성 Google 연동만 허용한다', () => {
    expect(
      eligibleDriveIntegrations(
        [
          integration('read-short', { granted_scopes: ['drive_read'] }),
          integration('read-full', {
            granted_scopes: ['https://www.googleapis.com/auth/drive.readonly'],
          }),
          integration('write-only', { granted_scopes: ['drive_write'] }),
          integration('revoked', { status: 'revoked', granted_scopes: ['drive_read'] }),
          integration('other-provider', {
            provider: 'slack',
            granted_scopes: ['drive_read'],
          }),
        ],
        'input',
      ).map(({ id }) => id),
    ).toEqual(['read-short', 'read-full']);
  });

  it('저장은 Drive 쓰기 scope가 있는 활성 Google 연동만 허용한다', () => {
    expect(
      eligibleDriveIntegrations(
        [
          integration('write-short', { granted_scopes: ['drive_write'] }),
          integration('write-full', {
            granted_scopes: ['https://www.googleapis.com/auth/drive.file'],
          }),
          integration('read-only', { granted_scopes: ['drive_read'] }),
          integration('reauth', { status: 'reauth_required', granted_scopes: ['drive_write'] }),
        ],
        'output',
      ).map(({ id }) => id),
    ).toEqual(['write-short', 'write-full']);
  });
});
