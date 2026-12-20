'use client';

import { useApi } from '@/shared/api/hooks';
import { ThemeMascot } from '@/shared/theme/ThemeProvider';
import { Panel } from '@/shared/ui';
import styles from './service-status.module.css';

export function ServiceStatus() {
  const health = useApi('getHealth');
  const isUnavailable = Boolean(health.error || !health.data);
  const retryLabel = health.isFetching
    ? '다시 확인하는 중…'
    : isUnavailable
      ? '다시 확인'
      : '상태 다시 확인';

  return (
    <Panel title="서비스 상태" sub="서비스의 현재 응답 상태를 확인합니다.">
      <div className={styles.content}>
        <ThemeMascot />
        <div className={styles.message}>
          {health.isPending ? (
            <p role="status">서비스 상태를 확인하는 중입니다.</p>
          ) : (
            <div>
              {isUnavailable ? (
                <p className="error" role="alert">
                  현재 서비스 상태를 확인할 수 없습니다. 연결 상태를 확인한 뒤 다시 시도하시기
                  바랍니다.
                </p>
              ) : (
                <p className="notice" role="status">
                  {health.data?.status === 'ok'
                    ? '서비스가 정상적으로 응답하고 있습니다.'
                    : '일부 기능의 상태가 저하되어 있습니다.'}
                </p>
              )}
              <button
                type="button"
                disabled={health.isFetching}
                onClick={() => void health.refetch()}
              >
                {retryLabel}
              </button>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
