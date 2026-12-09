import { describe, expect, it } from "vitest";
import {
  formatPrice,
  productBySlug,
  STANDARD_EDITION_PRICE_CENTS,
  SUPER_EDITION_PRICE_CENTS,
} from "@/lib/v4/products";

describe("PRODUCT SUPER edition pricing", () => {
  it("charges R450 for super-rush and super-pulse", () => {
    const rush = productBySlug("product-super-rush")!;
    const pulse = productBySlug("product-super-pulse")!;

    expect(rush.priceCents).toBe(SUPER_EDITION_PRICE_CENTS);
    expect(pulse.priceCents).toBe(SUPER_EDITION_PRICE_CENTS);
    expect(formatPrice(rush.priceCents)).toBe("R450");
    expect(formatPrice(pulse.priceCents)).toBe("R450");
  });

  it("keeps express, halo, and daily at R350", () => {
    const express = productBySlug("product-express-dispatch-black")!;
    const halo = productBySlug("product-halo-orbit-pink")!;
    const daily = productBySlug("product-daily-grey-department")!;

    for (const product of [express, halo, daily]) {
      expect(product.priceCents).toBe(STANDARD_EDITION_PRICE_CENTS);
      expect(formatPrice(product.priceCents)).toBe("R350");
    }
  });
});
