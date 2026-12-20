import styles from './LoadingSkeleton.module.css';

type Props = { label?: string; variant?: 'page' | 'section' | 'line' };

export function LoadingSkeleton({ label = '불러오는 중…', variant = 'section' }: Props) {
  return (
    <span className={styles[variant]} role="status">
      <span className={styles.message}>{label}</span>
      <span className={styles.bars} aria-hidden="true">
        <span />
        {variant !== 'line' && (
          <>
            <span />
            <span />
          </>
        )}
      </span>
    </span>
  );
}
