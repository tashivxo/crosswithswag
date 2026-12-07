"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { galleryIndexForView } from "@/lib/v4/pdp-switch";
import { productGalleryViews, type StandardProduct } from "@/lib/v4/products";

function isPrint(src: string | undefined): boolean {
  return Boolean(src && src.includes("print"));
}

export function ProductGallery({ product }: { product: StandardProduct }) {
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
