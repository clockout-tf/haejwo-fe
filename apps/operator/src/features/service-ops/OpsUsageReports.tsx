import { AiUsagePanel } from './AiUsagePanel';
import { StorageUsagePanel } from './StorageUsagePanel';
import styles from './service-ops.module.css';

function UsageDisclaimer() {
  return (
    <p className={styles.disclaimer}>
      팀 필터는 현재 팀 소속으로 분류한 개인 사용량이며 파일 소유권·업무 귀속을 뜻하지 않습니다.
      다중 팀 필터 합계와 팀별 AI 비용은 제공하지 않습니다. 확인 비용과 예약 비용은 합산 청구액이
      아닙니다.
    </p>
  );
}

export function OpsAiReports() {
  return (
    <section className={styles.content} aria-label="개인 AI 사용량 조회">
      <AiUsagePanel />
      <p className={styles.disclaimer}>
        팀별 AI 비용은 제공하지 않습니다. 확인 비용과 예약 비용은 합산 청구액이 아닙니다.
      </p>
    </section>
  );
}

export function OpsStorageReports() {
  return (
    <section className={styles.content} aria-label="저장량 조회">
      <StorageUsagePanel />
      <UsageDisclaimer />
    </section>
  );
}
