import styles from './service-ops.module.css';

/** 고양이 표정(마스코트 모음에서 고름). 없으면 기본 노트북 고양이 */
export type OpsCatVariant = 'headband' | 'wave' | 'confused' | 'relax';

const VARIANT_CLASS: Record<OpsCatVariant, string> = {
  headband: styles.catHeadband,
  wave: styles.catWave,
  confused: styles.catConfused,
  relax: styles.catRelax,
};

/** 운영 콘솔에서 쓰는 해줘 고양이 그림. 장식이면 label을 비운다. */
export function OpsCat({
  size = 40,
  label,
  variant,
}: {
  size?: number;
  label?: string;
  variant?: OpsCatVariant;
}) {
  return (
    <span
      className={variant ? `${styles.cat} ${VARIANT_CLASS[variant]}` : styles.cat}
      style={{ width: size, height: size }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}

/**
 * 개요의 큰 고양이. 그림을 바탕·반짝이 2개·눈 2개로 나눠 겹쳐 두고,
 * 반짝이는 각자 다른 간격으로 가끔 돌고, 눈은 가끔 깜박이거나 반짝인다(움직임 줄이기 설정이면 멈춤).
 */
/** 장식으로 쓸 때는 label을 비운다(화면 읽기에서 건너뜀). */
export function OpsHeroCat({ size, label }: { size: number; label: string }) {
  return (
    <span
      className={styles.heroCat}
      style={{ width: size, height: size }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <span className={styles.heroCatSparkBig} aria-hidden="true" />
      <span className={styles.heroCatSparkSmall} aria-hidden="true" />
      <span className={styles.heroCatEyeL} aria-hidden="true">
        <i className={styles.heroCatGlint} />
      </span>
      <span className={styles.heroCatEyeR} aria-hidden="true">
        <i className={styles.heroCatGlint} />
      </span>
    </span>
  );
}
