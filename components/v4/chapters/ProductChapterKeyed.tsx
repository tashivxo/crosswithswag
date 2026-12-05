"use client";

import { useSearchParams } from "next/navigation";
import { ProductChapter } from "@/components/v4/chapters/ProductChapter";
import { DEFAULT_PDP_SLUG, pdpChapterReactKey } from "@/lib/v4/pdp-switch";

/** Remount PDP state when the shirt changes; colourways share one key so ATC phase is not reset on URL sync. */
export function ProductChapterKeyed() {
  const params = useSearchParams();
  const urlSlug = params.get("product") ?? DEFAULT_PDP_SLUG;
  return <ProductChapter key={pdpChapterReactKey(urlSlug, DEFAULT_PDP_SLUG)} />;
}
