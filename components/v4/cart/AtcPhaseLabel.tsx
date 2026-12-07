"use client";

import { useLayoutEffect, useState } from "react";
import styles from "./AtcPhaseLabel.module.css";

function readTextSwapMs(): number {
  if (typeof window === "undefined") return 200;
  const value = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--text-swap-dur"),
  );
  return Number.isFinite(value) ? value : 200;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function AtcPhaseLabel({
  text,
  align = "start",
}: {
  text: string;
  align?: "start" | "center";
}) {
  const [incoming, setIncoming] = useState(text);
  const [outgoing, setOutgoing] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);

  if (text !== incoming) {
    if (prefersReducedMotion()) {
      setIncoming(text);
      setOutgoing(null);
      setArmed(false);
    } else {
      setOutgoing(incoming);
      setIncoming(text);
      setArmed(false);
    }
  }

  useLayoutEffect(() => {
    if (!outgoing) return;
    const frame = window.requestAnimationFrame(() => setArmed(true));
    const id = window.setTimeout(() => {
      setOutgoing(null);
      setArmed(false);
    }, readTextSwapMs());
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(id);
    };
  }, [outgoing, incoming]);

  return (
    <span className={`${styles.slot}${align === "center" ? ` ${styles.center}` : ""}`}>
      {outgoing ? (
        <span
          className={`${styles.layer}${armed ? ` ${styles.exit}` : ""}`}
          aria-hidden
        >
          {outgoing}
        </span>
      ) : null}
      <span
        className={`${styles.layer}${
          outgoing && !armed ? ` ${styles.enterStart}` : ""
        }`}
      >
        {incoming}
      </span>
    </span>
  );
}
