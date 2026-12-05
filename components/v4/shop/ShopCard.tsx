"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { AtcPhaseLabel } from "@/components/v4/cart/AtcPhaseLabel";
import { productPage } from "@/lib/copy";
import { useAtcPhase } from "@/lib/v4/cart/use-atc-phase";
import { useCart } from "@/lib/v4/cart/CartProvider";
import {
  formatPrice,
  productCardImage,
  productCardLinkName,
  productHasBackPrint,
  sizeButtonState,
  type ProductSize,
  type StandardProduct,
} from "@/lib/v4/products";

// DRAFT: size range S to 3XL stays draft until Marcus signs off 3XL.
const SIZES: ProductSize[] = ["S", "M", "L", "XL", "2XL", "3XL"];

export function ShopCard({
  product,
  scroll = true,
}: {
  product: StandardProduct;
  /** False on the PDP related row so a same-shirt colourway card does not jump. */
  scroll?: boolean;
}) {
  const { addLine } = useCart();
  const [size, setSize] = useState<ProductSize | null>(null);
  const { phase, isLocked, feedbackActive, activate, flashNeedSize, ready: atcReady } =
    useAtcPhase(
      () => {
        if (size) addLine(product, size);
      },
      { productKey: product.slug, size },
    );

  const onAdd = () => {
    if (!atcReady || isLocked) return;
    if (!size) {
      flashNeedSize();
      return;
    }
    activate();
  };

  const frontSrc = productCardImage(product);
  const hoverSrc = product.images.hover;
  const backPrint = productHasBackPrint(product);
  const imageSizes = "(max-width: 599px) 100vw, (max-width: 899px) 50vw, 33vw";
  const href = `/current?product=${product.slug}`;
  const label =
    phase === "need-size"
      ? "pick a size ↑"
      : isLocked
        ? feedbackActive && phase === "added"
          ? "added ✓"
          : productPage.adding
        : "add to cart →";
  const cardState =
    phase === "need-size"
      ? "need-size"
      : isLocked && feedbackActive && phase === "added"
        ? "added"
        : isLocked
          ? "adding"
          : "idle";

  return (
    <article className="land-card">
      <Link
        href={href}
        scroll={scroll}
        className="land-card__media"
        data-hover={product.images.hoverView}
        aria-label={productCardLinkName(product)}
      >
        {frontSrc && backPrint && hoverSrc ? (
          <span className="land-card__flip">
            <Image
              className="land-card__media-img land-card__media-img--front"
              src={frontSrc}
              alt=""
              aria-hidden
              fill
              sizes={imageSizes}
            />
            <Image
              className="land-card__media-img land-card__media-img--back"
              src={hoverSrc}
              alt=""
              aria-hidden
              fill
              sizes={imageSizes}
              loading="eager"
              fetchPriority="low"
            />
          </span>
        ) : frontSrc ? (
          <>
            <Image
              className="land-card__media-img land-card__media-img--front"
              src={frontSrc}
              alt={`${product.shirtName.toLowerCase()} in ${product.colourwayName}`}
              fill
              sizes={imageSizes}
            />
            {hoverSrc ? (
              <Image
                className="land-card__media-img land-card__media-img--detail"
                src={hoverSrc}
                alt=""
                fill
                sizes={imageSizes}
                aria-hidden
              />
            ) : null}
          </>
        ) : (
          <span className="land-card__missing lbl">
            draft — image missing
            <br />
            {product.slug}
          </span>
        )}
      </Link>
      <div className="land-card__meta">
        <span className="land-card__name">{product.shirtName}</span>
        <span className="land-card__price">{formatPrice(product.priceCents)}</span>
      </div>
      <span className="land-card__cw">
        <span>{product.colourwayName}</span>
        {backPrint ? <span className="land-card__back">back print</span> : null}
      </span>
      <div
        className="land-sizes"
        role="group"
        aria-label={`size for ${product.colourwayName}`}
        data-need={phase === "need-size" ? "true" : undefined}
      >
        {SIZES.map((s) => {
          const { soldOut, selectable, label } = sizeButtonState(product, s);
          return (
            <button
              key={s}
              type="button"
              className="land-size"
              aria-pressed={size === s}
              aria-disabled={soldOut || undefined}
              aria-label={soldOut ? label : undefined}
              onClick={() => {
                if (selectable) flushSync(() => setSize(s));
              }}
            >
              {s}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="land-atc"
        data-atc-ready={atcReady ? "true" : "false"}
        data-state={cardState}
        disabled={!atcReady}
        onClick={onAdd}
        aria-live="polite"
        aria-disabled={isLocked || undefined}
      >
        <span className="land-atc__label">
          <AtcPhaseLabel text={label} />
        </span>
      </button>
    </article>
  );
}
