import styles from './LoadingSkeleton.module.css';

/**
 * 불러오는 동안 보여 주는 뼈대(스켈레톤). 실제 화면 모양을 흉내 내 무엇이 올지 미리 보여 준다.
 * - line: 한 줄 · section: 목록 3줄(아이콘 + 두 줄 글 + 단추) · desk: 업무 데스크(큰 칸 + 숫자 카드 3개 + 목록 두 칸)
 * - page: 화면 전체(제목 + 목록)
 * 화면 읽기 프로그램에는 label만 읽히고, 뼈대 그림은 읽히지 않는다.
 * 0.3초가 지나야 보인다(빠르게 불러오면 깜박이지 않게). Win98 청록·남보라는 뼈대 없이 label 글자만 보인다(theme-win98.css).
 */
type Props = { label?: string; variant?: 'page' | 'section' | 'line' | 'desk' };

function Rows({ count }: { count: number }) {
  return (
    <span className={styles.rows}>
      {Array.from({ length: count }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 순서가 바뀌지 않는 꾸밈용 뼈대
        <span className={styles.row} key={index}>
          <span className={styles.icon} />
          <span className={styles.text}>
            <span className={styles.bone} />
            <span className={styles.bone} />
          </span>
          <span className={styles.button} />
        </span>
      ))}
    </span>
  );
}

export function LoadingSkeleton({ label = '불러오는 중…', variant = 'section' }: Props) {
  return (
    <span className={`${styles.skeleton} ${styles[variant]}`} role="status" data-skeleton={variant}>
      <span className={styles.message}>{label}</span>
      <span className={styles.shape} aria-hidden="true">
        {variant === 'line' && <span className={styles.bone} />}
        {variant === 'section' && <Rows count={3} />}
        {variant === 'page' && (
          <>
            <span className={styles.title} />
            <span className={styles.bone} />
            <Rows count={4} />
          </>
        )}
        {variant === 'desk' && (
          <>
            <span className={styles.hero}>
              <span className={styles.title} />
              <span className={styles.bone} />
              <span className={styles.stats}>
                <span className={styles.card} />
                <span className={styles.card} />
                <span className={styles.card} />
              </span>
            </span>
            <span className={styles.columns}>
              <span className={styles.panel}>
                <Rows count={3} />
              </span>
              <span className={styles.panel}>
                <Rows count={2} />
              </span>
            </span>
          </>
        )}
      </span>
    </span>
  );
}
