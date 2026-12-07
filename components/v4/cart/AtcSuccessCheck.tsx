import styles from "./AtcSuccessCheck.module.css";

export function AtcSuccessCheck({ visible }: { visible: boolean }) {
  return (
    <span
      className={styles.check}
      data-atc-check=""
      data-visible={visible ? "true" : undefined}
      aria-hidden
    >
      <svg
        viewBox="0 0 16 16"
        width={16}
        height={16}
        fill="none"
        aria-hidden
      >
        <path
          className={styles.path}
          d="M2.8 8.4 6.4 12 13.2 3.8"
          pathLength={1}
        />
      </svg>
    </span>
  );
}
