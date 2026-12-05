"use client";

import "@/lib/v4/pdp-early-size-capture";
import { useSearchParams } from "next/navigation";
import { ProductChapter } from "@/components/v4/chapters/ProductChapter";
import { pdpChapterReactKey } from "@/lib/v4/pdp-switch";

const DEFAULT_SLUG = "product-express-dispatch-black";

/** Remount PDP state when the shirt changes; colourways share one key so ATC phase is not reset on URL sync. */
export function ProductChapterKeyed() {
  const params = useSearchParams();
  const urlSlug = params.get("product") ?? DEFAULT_SLUG;
  return <ProductChapter key={pdpChapterReactKey(urlSlug, DEFAULT_SLUG)} />;
}