"use client";

import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import { AtcButtonContent } from "@/components/v4/cart/AtcButtonContent";
import { SizeGuidePopup } from "@/components/v4/pdp/SizeGuidePopup";
import { productPage } from "@/lib/copy";
import { getLenis } from "@/lib/lenis";
import { isSizeGuideHash, withoutSizeGuideHash } from "@/lib/v4/pdp-url";
import {
  atcCheckVisible,
  atcHoverPrompt,
  atcIdleLabel,
  atcVisibleLabel,
} from "@/lib/v4/cart/atc-button-feedback";
import { atcPoliteLiveAnnouncement } from "@/lib/v4/cart/atc-polite-live";
import { useAtcPhase } from "@/lib/v4/cart/use-atc-phase";
import { useCart } from "@/lib/v4/cart/CartProvider";
import { pdpSizeAtcGated } from "@/lib/v4/pdp-size-atc-gate";
import { shirtKey } from "@/lib/v4/pdp-switch";
import { isStickyBarHidden } from "@/lib/v4/pdp-sticky";
import {
  PRODUCT_SIZES,
  STANDARD_EDITION_TOTAL,
  colourwaySiblings,
  formatPrice,
  isSizeSoldOut,
  productSpecRows,
  sizeButtonState,
  type ProductSize,
  type StandardProduct,
} from "@/lib/v4/products";

const SIZE_HINT_ID = "pdp-size-hint";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function SizeLinks({
  product,
  selected,
  atcReady,
  onSelect,
}: {
  product: StandardProduct;
  selected: ProductSize | null;
  atcReady: boolean;
  onSelect: (size: ProductSize) => void;
}) {
  return (
    <div
      className="pdp-sizes"
      role="group"
      aria-label="Size"
      data-atc-sizes-ready={atcReady ? "true" : "false"}
    >
      {PRODUCT_SIZES.map((size) => {
        const { soldOut, selectable, label } = sizeButtonState(product, size);
        const isSelected = selected === size;
        const atcGated = pdpSizeAtcGated(atcReady, selectable, soldOut);
        return (
          <button
            key={size}
            type="button"
            className={[
              "pdp-size",
              isSelected ? "is-selected" : "",
              soldOut ? "is-sold-out" : "",
              atcGated ? "is-atc-gated" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-pressed={isSelected}
            disabled={atcGated || undefined}
            aria-disabled={soldOut || atcGated || undefined}
            aria-label={soldOut ? label : undefined}
            onClick={() => {
              if (!selectable || !atcReady) return;
              onSelect(size);
            }}
          >
            {size}
          </button>
        );
      })}
    </div>
  );
}

function SoldOutNotify({ size }: { size: ProductSize }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sent" | "invalid">("idle");

  return (
    <div className="pdp-notify">
      <p className="body-copy voice">
        {productPage.notify.body(size.toLowerCase())}
      </p>
      <form
        className="pdp-notify__form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!email.trim().includes("@")) {
            setStatus("invalid");
            return;
          }
          setStatus("sent");
        }}
      >
        <label className="sr-only" htmlFor="pdp-notify-email">
          {productPage.notify.emailLabel}
        </label>
        <input
          id="pdp-notify-email"
          type="email"
          autoComplete="email"
          placeholder={productPage.notify.placeholder}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status !== "idle") setStatus("idle");
          }}
          className="pdp-notify__input"
        />
        <button type="submit" className="btn btn--clay">
          {productPage.notify.submit}
        </button>
      </form>
      {status === "sent" ? (
        <p className="lbl lbl--clay">{productPage.notify.sent}</p>
      ) : null}
      {status === "invalid" ? <p className="lbl">{productPage.notify.invalid}</p> : null}
    </div>
  );
}

export function PurchasePanel({
  product,
  selectedSize,
  headingRef,
  onSelectSize,
  onSelectColourway,
}: {
  product: StandardProduct;
  selectedSize: ProductSize | null;
  headingRef: Ref<HTMLHeadingElement>;
  onSelectSize: (size: ProductSize) => void;
  onSelectColourway: (slug: string) => void;
}) {
  const { addLine } = useCart();
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const sizeGuideTriggerRef = useRef<HTMLButtonElement>(null);
  const { phase, isLocked, feedbackActive, activate, ready: atcReady } = useAtcPhase(
    () => {
      if (selectedSize) addLine(product, selectedSize);
    },
    { productKey: product.slug, size: selectedSize },
    { persistKey: shirtKey(product) },
  );
  const mainAtcRef = useRef<HTMLButtonElement>(null);
  const [mainAtcInView, setMainAtcInView] = useState<boolean | null>(null);
  useEffect(() => {
    const el = mainAtcRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setMainAtcInView(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const allColourways = [product, ...colourwaySiblings(product)].sort((a, b) =>
    a.colourwayName.localeCompare(b.colourwayName),
  );
  const soldOut = selectedSize ? isSizeSoldOut(product, selectedSize) : false;
  const needsSize = selectedSize === null;
  const canAdd = selectedSize !== null && !soldOut;
  const busy = isLocked;
  const idleLabel = atcIdleLabel({
    soldOut,
    soldOutLabel: selectedSize
      ? productPage.soldOutIn(selectedSize)
      : productPage.addToCart,
    addToCart: productPage.addToCart,
  });
  const hoverText = atcHoverPrompt({
    needsSize,
    selectSize: productPage.selectSize,
  });
  // Accepted identity draws the check then "added". A different size/colourway
  // stays locked on a neutral "adding…" so idle add-to-cart never appears and
  // the new choice is not announced as added. Sold-out idle copy stays.
  const showLockPhase = isLocked && canAdd;
  const lockPhaseLabel =
    phase === "adding" ? productPage.adding : productPage.added;
  const liveAnnouncement = atcPoliteLiveAnnouncement({
    phase,
    isLocked,
    canAdd,
    adding: productPage.adding,
    added: productPage.added,
  });
  const atcLabel = atcVisibleLabel({
    feedbackActive,
    phase,
    showLockPhase,
    idleLabel,
    adding: productPage.adding,
  });
  const checkVisible = atcCheckVisible({ feedbackActive, phase });
  // The success layer is aria-hidden and the idle layer is visibility:hidden,
  // so the button needs an explicit name for the whole success window.
  const successAriaLabel = checkVisible ? lockPhaseLabel : undefined;
  const onAtcClick = () => {
    if (!atcReady || !canAdd || isLocked) return;
    activate();
  };

  useEffect(() => {
    const syncFromHash = () => {
      if (isSizeGuideHash(window.location.hash)) setSizeGuideOpen(true);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const replaceLocation = useCallback((next: string) => {
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next === current) return;
    const x = window.scrollX;
    const y = window.scrollY;
    window.history.replaceState(window.history.state, "", next);
    window.scrollTo(x, y);
  }, []);

  const openSizeGuide = () => {
    getLenis()?.stop();
    setSizeGuideOpen(true);
    replaceLocation(
      `${window.location.pathname}${window.location.search}#size-guide`,
    );
  };

  const closeSizeGuide = useCallback(() => {
    setSizeGuideOpen(false);
    replaceLocation(
      withoutSizeGuideHash(
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
      ),
    );
    sizeGuideTriggerRef.current?.focus({ preventScroll: true });
  }, [replaceLocation]);

  return (
    <div className="pdp-panel">
      <span className="lbl pdp-kicker">
        {productPage.kicker(pad(product.shirtIndex), pad(STANDARD_EDITION_TOTAL))}
      </span>
      <h1 ref={headingRef} tabIndex={-1} className="pdp-title voice">
        {product.shirtName.toLowerCase()}
      </h1>
      <p className="pdp-colourway-name voice">{product.colourwayName}</p>
      <div className="pdp-price">
        <span className="pdp-price__amount">
          {formatPrice(product.priceCents)}
        </span>
        <span className="lbl">{productPage.priceNote}</span>
      </div>
      <p className="pdp-desc voice">{productPage.description}</p>

      <dl className="pdp-spec">
        {productSpecRows.map((row) => (
          <div key={row.label} className="pdp-spec__row">
            <dt className="lbl">{row.label}</dt>
            <dd className="voice">{row.value}</dd>
          </div>
        ))}
      </dl>

      {allColourways.length > 1 ? (
        <div className="pdp-field pdp-field--colourway">
          <span className="lbl">{productPage.colourwayLabel}</span>
          <div className="pdp-links">
            {allColourways.map((cw) => (
              <button
                key={cw.slug}
                type="button"
                className="pdp-link"
                aria-pressed={cw.slug === product.slug}
                onClick={() => onSelectColourway(cw.slug)}
              >
                {cw.colourwayName}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="pdp-field">
        <div className="pdp-field__head">
          <span className="lbl">{productPage.sizeLabel}</span>
          <button
            ref={sizeGuideTriggerRef}
            type="button"
            className="lbl pdp-size-guide"
            onMouseDown={(event) => event.preventDefault()}
            onClick={openSizeGuide}
          >
            {productPage.sizeGuide}
          </button>
        </div>
        <SizeLinks
          product={product}
          selected={selectedSize}
          atcReady={atcReady}
          onSelect={onSelectSize}
        />
      </div>

      {soldOut && selectedSize ? <SoldOutNotify size={selectedSize} /> : null}

      {needsSize ? (
        <span id={SIZE_HINT_ID} className="sr-only">
          {productPage.sizeHint}
        </span>
      ) : null}

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </span>

      <button
        type="button"
        ref={mainAtcRef}
        className="btn btn--clay pdp-atc"
        data-atc-ready={atcReady ? "true" : "false"}
        disabled={soldOut || !atcReady}
        aria-busy={busy || undefined}
        aria-disabled={needsSize || undefined}
        aria-label={successAriaLabel}
        aria-describedby={needsSize ? SIZE_HINT_ID : undefined}
        onClick={onAtcClick}
      >
        <AtcButtonContent
          success={checkVisible}
          idleText={atcLabel}
          hoverText={hoverText}
          addedLabel={productPage.added}
        />
      </button>

      <div className="pdp-notes">
        <p className="lbl pdp-notes__open">{productPage.notes.open}</p>
        <p className="pdp-notes__body">{productPage.notes.delivery}</p>
        <p className="lbl pdp-notes__guest">{productPage.notes.guest}</p>
      </div>

      <div className="pdp-sticky" data-hidden={isStickyBarHidden(mainAtcInView) || undefined}>
        <span className="lbl pdp-sticky__label">
          {formatPrice(product.priceCents)}
          <span className="pdp-sticky__cw"> · {product.colourwayName}</span>
          {selectedSize ? ` · ${selectedSize}` : null}
        </span>
        <button
          type="button"
          className="btn btn--clay pdp-sticky__atc"
          data-atc-ready={atcReady ? "true" : "false"}
          disabled={soldOut || !atcReady}
          aria-busy={busy || undefined}
          aria-disabled={needsSize || undefined}
          aria-label={successAriaLabel}
          aria-describedby={needsSize ? SIZE_HINT_ID : undefined}
          onClick={onAtcClick}
        >
          <AtcButtonContent
            success={checkVisible}
            idleText={atcLabel}
            hoverText={hoverText}
            addedLabel={productPage.added}
          />
        </button>
      </div>

      <SizeGuidePopup open={sizeGuideOpen} onDismiss={closeSizeGuide} />
    </div>
  );
}
