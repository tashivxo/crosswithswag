"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { Reveal } from "@/components/v3/Reveal";
import { AtcButtonContent } from "@/components/v4/cart/AtcButtonContent";
import { productPage } from "@/lib/copy";
import {
  atcCheckVisible,
  atcVisibleLabel,
} from "@/lib/v4/cart/atc-button-feedback";
import { ShopCard } from "@/components/v4/shop/ShopCard";
import { atcPoliteLiveAnnouncement } from "@/lib/v4/cart/atc-polite-live";
import { useAtcPhase } from "@/lib/v4/cart/use-atc-phase";
import { useCart } from "@/lib/v4/cart/CartProvider";
import {
  enqueuePdpSizeTap,
  takePendingPdpSizeWhenReady,
  takeQueuedPdpSize,
} from "@/lib/v4/pdp-pending-size";
import { bindPdpEarlySizeCapture } from "@/lib/v4/pdp-early-size-capture";
import { INITIAL_SIZE, stripSizeParam } from "@/lib/v4/pdp-url";
import {
  applyPdpProductChange,
  colourwayClickPlan,
  galleryIndexForView,
  pdpDocumentTitle,
  scrollPdpToTop,
  shirtKey,
  visiblePdpSlug,
  type PendingColourway,
} from "@/lib/v4/pdp-switch";
import { isStickyBarHidden } from "@/lib/v4/pdp-sticky";
import {
  STANDARD_EDITION_TOTAL,
  colourwaySiblings,
  formatPrice,
  isSizeSoldOut,
  productBySlug,
  productGalleryViews,
  productMakeTable,
  productSpecRows,
  sizeButtonState,
  relatedProducts,
  type ProductSize,
  type StandardProduct,
} from "@/lib/v4/products";

const SIZES: ProductSize[] = ["S", "M", "L", "XL", "2XL", "3XL"];
const DEFAULT_SLUG = "product-express-dispatch-black";
const SIZE_HINT_ID = "pdp-size-hint";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function isPrint(src: string | undefined): boolean {
  return Boolean(src && src.includes("print"));
}

function ProductGallery({ product }: { product: StandardProduct }) {
  const views = useMemo(() => productGalleryViews(product), [product]);
  const [viewLabel, setViewLabel] = useState(views[0]?.label ?? "");
  const safeIndex = galleryIndexForView(views, viewLabel);
  const active = views[safeIndex]?.src;

  return (
    <div className="pdp-gallery">
      <div
        className={`frame pdp-gallery__main${isPrint(active) ? " pdp-tile--print" : ""}`}
      >
        {active ? (
          <Image
            src={active}
            alt={`${product.colourwayName} — ${(views[safeIndex]?.label ?? "").toLowerCase()}`}
            fill
            sizes="(max-width: 899px) 100vw, 55vw"
            priority
          />
        ) : (
          <span className="shop-tile__fill voice">{product.colourwayName}</span>
        )}
      </div>
      {views.length > 1 ? (
        <div className="pdp-gallery__thumbs">
          {views.map(({ src, label }, i) =>
            i === safeIndex ? null : (
            <button
              key={src}
              type="button"
              className={`pdp-thumb${isPrint(src) ? " pdp-tile--print" : ""}`}
              aria-label={label}
              onClick={() => setViewLabel(label)}
            >
              <Image src={src} alt="" fill sizes="(max-width: 899px) 50vw, 25vw" />
            </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

function SizeLinks({
  product,
  selected,
  onSelect,
}: {
  product: StandardProduct;
  selected: ProductSize | null;
  onSelect: (size: ProductSize) => void;
}) {
  return (
    <div className="pdp-sizes" role="group" aria-label="Size">
      {SIZES.map((size) => {
        const { soldOut, selectable, label } = sizeButtonState(product, size);
        const isSelected = selected === size;
        return (
          <button
            key={size}
            type="button"
            className={[
              "pdp-size",
              isSelected ? "is-selected" : "",
              soldOut ? "is-sold-out" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-pressed={isSelected}
            aria-disabled={soldOut || undefined}
            aria-label={soldOut ? label : undefined}
            onClick={() => {
              if (selectable) onSelect(size);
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

function PurchasePanel({
  product,
  selectedSize,
  headingRef,
  onSelectSize,
  onSelectColourway,
  onAtcReadyChange,
  pendingSizeRef,
  onApplyPendingSize,
}: {
  product: StandardProduct;
  selectedSize: ProductSize | null;
  headingRef: Ref<HTMLHeadingElement>;
  onSelectSize: (size: ProductSize) => void;
  onSelectColourway: (slug: string) => void;
  onAtcReadyChange?: (ready: boolean) => void;
  pendingSizeRef: RefObject<ProductSize | null>;
  onApplyPendingSize: (size: ProductSize) => void;
}) {
  const { addLine } = useCart();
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
    onAtcReadyChange?.(atcReady);
    if (!atcReady) return;
    const { apply, nextPending } = takePendingPdpSizeWhenReady({
      atcReady: true,
      pending: pendingSizeRef.current,
    });
    pendingSizeRef.current = nextPending;
    if (apply) onApplyPendingSize(apply);
    // Parent handler is stable in behaviour; only `atcReady` edges apply pending size.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount/ready edge
  }, [atcReady]);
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
  const idleLabel = !selectedSize
    ? productPage.selectSize
    : soldOut
      ? productPage.soldOutIn(selectedSize)
      : productPage.addToCart;
  // Accepted identity draws the check then "added". A different size/colourway
  // stays locked on a neutral "adding…" so idle add-to-cart never appears and
  // the new choice is not announced as added. Missing/sold-out idle copy stays.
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

      <div className="pdp-field" id="size-guide">
        <div className="pdp-field__head">
          <span className="lbl">{productPage.sizeLabel}</span>
          <Link
            href={`/current?product=${product.slug}#size-guide`}
            className="lbl pdp-size-guide"
          >
            {productPage.sizeGuide}
          </Link>
        </div>
        <SizeLinks
          product={product}
          selected={selectedSize}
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
            addedLabel={productPage.added}
          />
        </button>
      </div>
    </div>
  );
}

export function ProductChapter() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlSlug = params.get("product") ?? DEFAULT_SLUG;
  const [pending, setPending] = useState<PendingColourway | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(() => {
    const queued = takeQueuedPdpSize();
    if (queued) return queued;
    const win =
      typeof window !== "undefined"
        ? (window as Window & { __swagQueuedPdpSize?: string | null })
        : null;
    const fromWindow = win?.__swagQueuedPdpSize ?? null;
    if (fromWindow && SIZES.includes(fromWindow as ProductSize)) {
      return fromWindow as ProductSize;
    }
    return INITIAL_SIZE;
  });
  const visible = visiblePdpSlug({
    urlSlug,
    pending,
    fallback: DEFAULT_SLUG,
  });
  if (visible.pending !== pending) {
    setPending(visible.pending);
  }
  const slug = visible.slug;
  const product = productBySlug(slug) ?? productBySlug(DEFAULT_SLUG);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevProductRef = useRef<StandardProduct | null>(null);
  const sizeRef = useRef(selectedSize);
  const atcReadyRef = useRef(false);
  const pendingSizeRef = useRef<ProductSize | null>(null);
  const routerOpGenRef = useRef(0);
  useEffect(() => {
    const genAtMount = routerOpGenRef.current;
    return () => {
      routerOpGenRef.current = genAtMount + 1;
    };
  }, []);
  useEffect(() => {
    sizeRef.current = selectedSize;
  }, [selectedSize]);

  useLayoutEffect(() => {
    bindPdpEarlySizeCapture((picked) => {
      pendingSizeRef.current = picked;
      sizeRef.current = picked;
      flushSync(() => setSelectedSize(picked));
    });
    const win =
      typeof window !== "undefined"
        ? (window as Window & { __swagQueuedPdpSize?: string | null })
        : null;
    const early = win?.__swagQueuedPdpSize ?? null;
    if (early && SIZES.includes(early as ProductSize)) {
      const picked = early as ProductSize;
      pendingSizeRef.current = picked;
      sizeRef.current = picked;
      flushSync(() => setSelectedSize(picked));
    }
  }, []);

  useEffect(() => {
    if (product) document.title = pdpDocumentTitle(product);
  }, [product]);

  // Shared URLs carry the colourway only: never read a size, and drop one if a link brought it.
  useEffect(() => {
    const cleaned = stripSizeParam(window.location.search);
    if (cleaned === null) return;
    const opGen = ++routerOpGenRef.current;
    startTransition(() => {
      if (opGen !== routerOpGenRef.current) return;
      router.replace(`${pathname}${cleaned}${window.location.hash}`, { scroll: false });
    });
  }, [params, pathname, router]);

  // Colourway clicks paint from pending state; the URL is still the source of
  // truth for loads, back/forward, and Links once router.replace catches up.
  useEffect(() => {
    if (!product) return;
    const prev = prevProductRef.current;
    prevProductRef.current = product;
    if (!prev || prev.slug === product.slug) return;
    const change = applyPdpProductChange(prev, product, sizeRef.current);
    setSelectedSize(change.size);
    if (change.announceShirt) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollPdpToTop(reduced);
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [product]);

  function handleAtcReadyChange(ready: boolean) {
    atcReadyRef.current = ready;
  }

  function applyPendingSize(size: ProductSize) {
    sizeRef.current = size;
    setSelectedSize(size);
  }

  function handleSelectSize(size: ProductSize) {
    const { queued, nextPending } = enqueuePdpSizeTap({
      atcReady: atcReadyRef.current,
      pending: pendingSizeRef.current,
      size,
    });
    pendingSizeRef.current = nextPending;
    sizeRef.current = size;
    if (queued) {
      setSelectedSize(size);
      return;
    }
    flushSync(() => setSelectedSize(size));
  }

  const selectColourway = (nextSlug: string) => {
    const plan = colourwayClickPlan({
      currentSlug: slug,
      nextSlug,
      pathname,
      hash: window.location.hash,
    });
    if (!plan) return;
    flushSync(() => {
      setPending(plan.pending);
    });
    window.history.replaceState(window.history.state, "", plan.url);
    const opGen = ++routerOpGenRef.current;
    startTransition(() => {
      if (opGen !== routerOpGenRef.current) return;
      router.replace(plan.url, { scroll: false });
    });
  };

  if (!product) {
    return (
      <section className="wrap pad">
        <p className="body-copy voice">{productPage.notFound}</p>
      </section>
    );
  }

  const related = relatedProducts();

  return (
    <section id="current" className="chapter pdp">
      <div id="current-head" className="wrap pdp-top" tabIndex={-1}>
        <nav className="lbl pdp-crumb" aria-label="Breadcrumb">
          <ol>
            <li>
              <Link href="/#shop">← {productPage.crumbAll}</Link>
            </li>
            <li>{product.shirtName.toLowerCase()}</li>
            <li aria-current="page">{product.colourwayName}</li>
          </ol>
        </nav>
        <span className="pdp-badge">{productPage.badge}</span>
      </div>

      <section className="wrap pad-sm pdp-main">
        <ProductGallery key={shirtKey(product)} product={product} />
        <PurchasePanel
          product={product}
          selectedSize={selectedSize}
          headingRef={headingRef}
          onSelectSize={handleSelectSize}
          onSelectColourway={selectColourway}
          onAtcReadyChange={handleAtcReadyChange}
          pendingSizeRef={pendingSizeRef}
          onApplyPendingSize={applyPendingSize}
        />
      </section>

      <section className="wrap pad-sm">
        <Reveal className="sect-head pdp-related-head">
          <span className="lbl">{productPage.relatedLabel}</span>
          <Link className="lbl lbl--clay" href="/#shop">
            {productPage.relatedAll}
          </Link>
        </Reveal>
        <Reveal className="land-family pdp-related">
          {related.map((item) => (
            <ShopCard key={item.id} product={item} scroll={false} />
          ))}
        </Reveal>
      </section>

      <section className="wrap pad-sm pdp-make">
        <Reveal className="feature current-spec">
          <div>
            <span className="lbl">{productPage.make.label}</span>
            <h2 className="sect current-spec__title">
              {productPage.make.title[0]}
              <br />
              {productPage.make.title[1]}
            </h2>
          </div>
          <table className="spec">
            <tbody>
              {productMakeTable.map((row) => (
                <tr key={row.label}>
                  <td>{row.label.toLowerCase()}</td>
                  <td className="voice">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </section>

      <section className="wrap pad pdp-director">
        <Reveal className="sig current-sig">
          <span className="lbl">{productPage.director.label}</span>
          <div className="body-copy voice current-sig__copy">
            <p>{productPage.director.note}</p>
          </div>
          <div className="sig-name voice">{productPage.director.name}</div>
          <div className="sig-ed voice">{productPage.director.edition}</div>
        </Reveal>
      </section>
    </section>
  );
}
