import { AtcPhaseLabel } from "@/components/v4/cart/AtcPhaseLabel";
import { AtcSuccessCheck } from "@/components/v4/cart/AtcSuccessCheck";
import styles from "./AtcButtonContent.module.css";

export function AtcButtonContent({
  success,
  idleText,
  hoverText,
  addedLabel,
}: {
  success: boolean;
  idleText: string;
  hoverText?: string;
  addedLabel: string;
}) {
  return (
    <span
      className={styles.stack}
      data-atc-stack=""
      data-success={success ? "true" : undefined}
    >
      <span className={styles.idle} data-atc-idle-layer="">
        <span className={styles.idleRest} data-atc-idle-rest="">
          <AtcPhaseLabel text={idleText} align="center" />
        </span>
        {hoverText ? (
          <span
            className={styles.idleHover}
            data-atc-size-prompt=""
            aria-hidden
          >
            {hoverText}
          </span>
        ) : null}
      </span>
      <span
        className={styles.success}
        data-atc-success-layer=""
        aria-hidden
      >
        <AtcSuccessCheck visible={success} />
        {addedLabel}
      </span>
    </span>
  );
}
