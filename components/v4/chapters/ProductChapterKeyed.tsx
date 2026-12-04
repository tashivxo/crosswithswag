"use client";

import { useSearchParams } from "next/navigation";
import { ProductChapter } from "@/components/v4/chapters/ProductChapter";

const DEFAULT_SLUG = "product-express-dispatch-black";

/** Remount PDP state when the URL product slug changes so colourway pending cannot leak across navigations. */
export function ProductChapterKeyed() {
  const params = useSearchParams();
  const urlSlug = params.get("product") ?? DEFAULT_SLUG;
  return <ProductChapter key={urlSlug} />;
}