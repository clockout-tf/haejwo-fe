'use client';
import { type FormEvent, useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type { Integration } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { type MutationIdentity, mutationIdentity } from '@/shared/api/mutation-identity';
import { Result } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';

const DRIVE_READ_SCOPES = new Set(['drive_read', 'https://www.googleapis.com/auth/drive.readonly']);
const DRIVE_WRITE_SCOPES = new Set(['drive_write', 'https://www.googleapis.com/auth/drive.file']);

export type DrivePurpose = 'input' | 'output';

export function eligibleDriveIntegrations(
  integrations: Integration[],
  purpose: DrivePurpose,
): Integration[] {
  const requiredScopes = purpose === 'input' ? DRIVE_READ_SCOPES : DRIVE_WRITE_SCOPES;
  return integrations.filter(
    (integration) =>
      integration.provider === 'google' &&
      integration.status === 'active' &&
      integration.granted_scopes.some((scope) => requiredScopes.has(scope)),
  );
}

export function DriveSourceForm({
  integrations,
  loaded,
  loading,
  loadError,
  pageLoadError,
  retryPage,
}: {
  integrations: Integration[];
  loaded: boolean;
  loading: boolean;
  loadError: boolean;
  pageLoadError: boolean;
  retryPage: () => void;
}) {
  const action = useAction();
  const request = useRef<MutationIdentity | null>(null);
  const [purpose, setPurpose] = useState<DrivePurpose>('input');
  const [locator, setLocator] = useState('');
  const eligible = loaded ? eligibleDriveIntegrations(integrations, purpose) : [];

  const readHint =
    loaded && purpose === 'input' && eligible.length === 0
      ? 'Drive 읽기 연결이 필요합니다.'
      : undefined;

  async function requestConsent() {
    const scope = 'drive_write';
    const redirect = await call('startGoogleLogin', {
      body: { requested_scopes: ['identity', scope], return_to: '/mypage' },
    });
    window.location.assign(redirect.authorization_url);
  }

  async function registerSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || eligible.length !== 1 || !locator.trim()) return;
    const body = {
      kind: 'drive' as const,
      purpose,
      integration_id: eligible[0].id,
      locator: locator.trim(),
    };
    await action.run(async () => {
      const identity = mutationIdentity(body, request.current);
      request.current = identity;
      const source = await call('registerSource', { body, key: identity.key });
      request.current = null;
      setLocator('');
      return source;
    });
  }

  return (
    <section aria-label="Google Drive 폴더 등록" className="stack">
      <form className="stack" onSubmit={(event) => void registerSource(event)}>
        <label>
          사용 목적
          <select
            value={purpose}
            onChange={(event) => setPurpose(event.target.value as DrivePurpose)}
          >
            <option value="input">자료 입력</option>
            <option value="output">보고서 저장</option>
          </select>
        </label>
        <label>
          Drive 폴더 주소 또는 ID
          <input
            className="drive-locator"
            placeholder={readHint}
            aria-description={readHint}
            value={locator}
            onChange={(event) => setLocator(event.target.value)}
            required
          />
        </label>
        {!loaded && (
          <>
            <p role={loadError ? 'alert' : 'status'}>
              {loadError
                ? pageLoadError
                  ? '추가 Google 연동 목록을 불러오지 못했습니다.'
                  : 'Google 연동 목록을 확인하지 못했습니다.'
                : 'Google 연동 목록 전체를 확인 중입니다.'}
            </p>
            {pageLoadError && (
              <button type="button" onClick={retryPage} disabled={loading}>
                추가 연동 목록 다시 불러오기
              </button>
            )}
          </>
        )}
        {loaded && purpose === 'output' && eligible.length === 0 && (
          <div>
            <p role="status">
              보고서 저장에 사용할 활성 Google 연동과 Drive 저장 동의가 필요합니다.
            </p>
            <button
              type="button"
              onClick={() => void action.run(requestConsent)}
              disabled={action.busy}
            >
              Drive 저장 동의
            </button>
          </div>
        )}
        {loaded && eligible.length > 1 && (
          <p role="status">
            조건에 맞는 Google 연결을 하나로 특정할 수 없습니다. 사용할 연결이 명확해질 때까지 Drive
            폴더를 등록할 수 없습니다.
          </p>
        )}
        <button
          type="submit"
          disabled={!loaded || eligible.length !== 1 || !locator.trim() || action.busy}
        >
          Drive 폴더 등록
        </button>
      </form>
      {loading && <LoadingSkeleton variant="line" label="추가 연동 정보를 불러오는 중입니다." />}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
