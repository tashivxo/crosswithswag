"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Reveal } from "@/components/v3/Reveal";
import { ProductGallery } from "@/components/v4/pdp/ProductGallery";
import { PurchasePanel } from "@/components/v4/pdp/PurchasePanel";
import { ShopCard } from "@/components/v4/shop/ShopCard";
import { productPage } from "@/lib/copy";
import { INITIAL_SIZE, stripSizeParam } from "@/lib/v4/pdp-url";
import {
  applyPdpProductChange,
  colourwayClickPlan,
  DEFAULT_PDP_SLUG,
  pdpDocumentTitle,
  scrollPdpToTop,
  shirtKey,
  visiblePdpSlug,
  type PendingColourway,
} from "@/lib/v4/pdp-switch";
import {
  productBySlug,
  productMakeTable,
  relatedProducts,
  type ProductSize,
  type StandardProduct,
} from "@/lib/v4/products";

export function ProductChapter() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlSlug = params.get("product") ?? DEFAULT_PDP_SLUG;
  const [pending, setPending] = useState<PendingColourway | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(INITIAL_SIZE);
  const visible = visiblePdpSlug({
    urlSlug,
    pending,
    fallback: DEFAULT_PDP_SLUG,
  });
  if (visible.pending !== pending) {
    setPending(visible.pending);
  }
  const slug = visible.slug;
  const product = productBySlug(slug) ?? productBySlug(DEFAULT_PDP_SLUG);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevProductRef = useRef<StandardProduct | null>(null);
  const sizeRef = useRef(selectedSize);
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

  function handleSelectSize(size: ProductSize) {
    sizeRef.current = size;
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
