"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Wordmark } from "@/components/ui/Wordmark";
import { productPage } from "@/lib/copy";
import { getLenis } from "@/lib/lenis";
import { sizeGuideRows } from "@/lib/v4/size-guide";

const copy = productPage.sizeGuidePopup;
const DIAGRAM_SRC = "/assets/v4/size-guide/611-776@2x.svg";
const TITLE_ID = "size-guide-title";

type SizeGuidePopupProps = {
  open: boolean;
  onDismiss: () => void;
};

function subscribeNoop() {
  return () => {};
}

function readModalCloseMs(): number {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--modal-close-dur")
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : 150;
}

export function SizeGuidePopup({ open, onDismiss }: SizeGuidePopupProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const visible = open || closing;

  const dismissWithMotion = useCallback(() => {
    if (closing) return;
    setClosing(true);
    const closeMs = readModalCloseMs();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      onDismiss();
      setClosing(false);
    }, closeMs);
  }, [closing, onDismiss]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissWithMotion();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => el.getClientRects().length > 0);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [dismissWithMotion],
  );

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    getLenis()?.stop();
    document.body.classList.add("locked");
    if (open) closeRef.current?.focus({ preventScroll: true });
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      getLenis()?.start();
      document.body.classList.remove("locked");
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, open, onKeyDown]);

  const panelClass = [
    "sg-popup__panel",
    "t-modal",
    closing ? "is-closing" : open ? "is-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (!mounted) return null;

  return createPortal(
    <div
      ref={panelRef}
      id="size-guide"
      className={closing ? "sg-popup is-closing" : "sg-popup"}
      role="dialog"
      aria-modal={visible}
      aria-labelledby={TITLE_ID}
      data-open={visible ? "true" : "false"}
      aria-hidden={!visible}
      data-lenis-prevent
      inert={!visible ? true : undefined}
    >
      <button
        type="button"
        className="sg-popup__scrim"
        aria-label={copy.close}
        tabIndex={open ? 0 : -1}
        onClick={dismissWithMotion}
      />
      <div className={panelClass}>
        <header className="sg-popup__head sg-popup__chunk">
          <span className="sg-popup__mark-slot">
            <Wordmark className="sg-popup__logo" />
          </span>
          <span className="lbl sg-popup__label sg-popup__label--desktop">
            {copy.label}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="sg-popup__close"
            onClick={dismissWithMotion}
          >
            <span className="nav-label sg-popup__close-label sg-popup__close-label--desktop">
              {copy.close}
            </span>
            <span className="nav-label sg-popup__close-label sg-popup__close-label--mobile">
              {copy.closeMobile}
            </span>
          </button>
        </header>

        <div className="sg-popup__body">
        <span className="lbl sg-popup__label sg-popup__label--mobile sg-popup__chunk">
          {copy.label}
        </span>
        <h2 id={TITLE_ID} className="sg-popup__display sg-popup__chunk">
          {copy.headline}
        </h2>
        <p className="sg-popup__lede sg-popup__chunk">{copy.intro}</p>

        <div className="sg-popup__chart sg-popup__chunk">
          <span className="lbl sg-popup__section">
            <span className="sg-popup__chart-label sg-popup__chart-label--desktop">
              {copy.chartLabel}
            </span>
            <span className="sg-popup__chart-label sg-popup__chart-label--mobile">
              {copy.chartLabelMobile}
            </span>
          </span>
          <div className="sg-popup__table-wrap">
            <table className="sg-popup__table">
              <thead>
                <tr>
                  {copy.columns.map((column, index) => (
                    <th key={column} scope="col">
                      <span className="sg-popup__col sg-popup__col--desktop">
                        {column}
                      </span>
                      <span className="sg-popup__col sg-popup__col--mobile">
                        {copy.columnsMobile[index]}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sizeGuideRows.map((row) => (
                  <tr key={row.size}>
                    <th
                      scope="row"
                      className={
                        row.size === "M" ? "sg-popup__size--accent" : undefined
                      }
                    >
                      {row.size}
                    </th>
                    <td>
                      <span className="sg-popup__cm">{row.halfChestCm} cm</span>
                      <span className="sg-popup__in">{row.halfChestIn} in</span>
                    </td>
                    <td>
                      <span className="sg-popup__cm">{row.bodyLengthCm} cm</span>
                      <span className="sg-popup__in">{row.bodyLengthIn} in</span>
                    </td>
                    <td>
                      <span className="sg-popup__cm">{row.sleeveCm} cm</span>
                      <span className="sg-popup__in">{row.sleeveIn} in</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="sg-popup__note sg-popup__chunk">{copy.tableNote}</p>

        <div className="sg-popup__measure sg-popup__chunk">
          <span className="lbl sg-popup__section">{copy.measureLabel}</span>
          <p className="sg-popup__measure-intro">{copy.measureIntro}</p>
          <div className="sg-popup__measure-row">
            <div className="sg-popup__diagram">
              {/* SVG diagram — next/image does not optimize SVG. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={DIAGRAM_SRC}
                alt="Flat tee with measurement marks A, B, and C"
                width={560}
                height={500}
              />
            </div>
            <ol className="sg-popup__steps">
              {copy.steps.map((step) => (
                <li key={step.mark} className="sg-popup__step">
                  <p className="sg-popup__step-title">
                    <span className="sg-popup__mark">{step.mark}</span>{" "}
                    {step.title}
                  </p>
                  <p className="sg-popup__step-body">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="sg-popup__fit sg-popup__chunk">
          <span className="lbl sg-popup__section">{copy.fitLabel}</span>
          <dl className="sg-popup__fit-rows">
            {copy.fitRows.map((row) => (
              <div key={row.label} className="sg-popup__fit-row">
                <dt className="lbl">{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="sg-popup__help sg-popup__chunk">{copy.help}</p>

        <div className="sg-popup__actions sg-popup__chunk">
          <a
            className="btn sg-popup__btn sg-popup__btn--fill"
            href="mailto:support@crosswithswag.co.za"
          >
            {copy.messageUs}
          </a>
          <button
            type="button"
            className="btn sg-popup__btn sg-popup__btn--outline"
            onClick={dismissWithMotion}
          >
            {copy.backToProduct}
          </button>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
