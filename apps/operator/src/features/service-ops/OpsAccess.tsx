'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ApiError, onOpsAccessDenied } from '@/shared/api/client';
import type { User } from '@/shared/api/generated/types';
import { formatErrorOwner } from '@/shared/ui/errorOwner';
import { OpsCat } from './OpsBrand';
import { clearOperatorCache } from './operator-cache';
import styles from './service-ops.module.css';

type OpsAccess = { reportError: (error: unknown) => void };
const AccessContext = createContext<OpsAccess | null>(null);

function isForbidden(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 403 || error.info?.code === 'ACCESS_DENIED')
  );
}

function AccessDenied({
  revoked = false,
  onSignOut,
}: {
  revoked?: boolean;
  onSignOut: () => void;
}) {
  return (
    <main className={styles.denied}>
      <OpsCat size={72} />
      <p className={styles.eyebrow}>서비스 운영</p>
      <h1>{revoked ? '서비스 운영 권한이 회수되었습니다.' : '접근 권한이 없습니다.'}</h1>
      <p>
        {revoked
          ? '운영 조회 결과를 화면과 캐시에서 제거했습니다.'
          : '서비스 운영 권한이 부여된 본인 계정으로 접근하세요.'}
      </p>
      <button type="button" onClick={onSignOut}>
        로그아웃 후 다시 로그인
      </button>
    </main>
  );
}

export function OpsAccessBoundary({
  user,
  children,
  onSignOut,
}: {
  user: User | null;
  children: ReactNode;
  onSignOut: () => void;
}) {
  const queryClient = useQueryClient();
  const revoking = useRef(false);
  const [revoked, setRevoked] = useState(false);
  const revokeAccess = useCallback(() => {
    if (revoking.current) return;
    revoking.current = true;
    setRevoked(true);
    void clearOperatorCache(queryClient);
  }, [queryClient]);
  const reportError = useCallback(
    (error: unknown) => {
      if (!isForbidden(error)) return;
      revokeAccess();
    },
    [revokeAccess],
  );
  useEffect(() => onOpsAccessDenied(revokeAccess), [revokeAccess]);

  if (revoked) return <AccessDenied revoked onSignOut={onSignOut} />;
  if (!user?.is_service_admin) return <AccessDenied onSignOut={onSignOut} />;

  return <AccessContext.Provider value={{ reportError }}>{children}</AccessContext.Provider>;
}

export function useOpsError(error: unknown): void {
  const access = useContext(AccessContext);
  useEffect(() => access?.reportError(error), [access, error]);
}

export function OpsQueryState({
  query,
  children,
}: {
  query: { isPending: boolean; error: unknown; refetch: () => unknown };
  children: ReactNode;
}) {
  useOpsError(query.error);
  if (query.isPending)
    return (
      <div className="query-loading" role="status">
        <span aria-hidden="true" className="loading-dot" />
        불러오는 중…
      </div>
    );
  if (query.error)
    return (
      <>
        <OpsError error={query.error} />
        <button type="button" onClick={() => void query.refetch()}>
          다시 조회
        </button>
      </>
    );
  return <>{children}</>;
}

export function OpsError({ error }: { error: unknown }) {
  useOpsError(error);
  if (!error) return null;
  const info = error instanceof ApiError ? error.info : undefined;
  return (
    <div className="error" role="alert">
      <strong>{error instanceof Error ? error.message : '운영 요청을 완료하지 못했습니다.'}</strong>
      {info && (
        <small>
          {info.code} · {info.stage} · 해결 담당: {formatErrorOwner(info.resolution_owner)}
          <br />
          요청 ID {info.request_id}
        </small>
      )}
    </div>
  );
}

export function useOpsReportError(): (error: unknown) => void {
  const access = useContext(AccessContext);
  return (error) => access?.reportError(error);
}
