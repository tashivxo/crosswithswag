import { describe, expect, it } from "vitest";
import {
  INITIAL_SIZE,
  isSizeGuideHash,
  pdpPath,
  stripSizeParam,
  withoutSizeGuideHash,
} from "@/lib/v4/pdp-url";
import { sizeAfterColourwaySwitch, productBySlug } from "@/lib/v4/products";

describe("PDP initial size", () => {
  it("opens with no size selected", () => {
    expect(INITIAL_SIZE).toBeNull();
  });

  it("switching colourway from the initial state still has no size", () => {
    const white = productBySlug("product-express-dispatch-white")!;
    expect(sizeAfterColourwaySwitch(white, INITIAL_SIZE)).toBeNull();
  });
});

describe("PDP URL", () => {
  it("carries only the colourway", () => {
    const url = pdpPath("/current", "product-express-dispatch-black", "#size-guide");
    expect(url).toBe("/current?product=product-express-dispatch-black#size-guide");
    expect(url).not.toMatch(/size=/);
  });

  it("strips a size param and keeps the rest", () => {
    expect(stripSizeParam("?product=x&size=M")).toBe("?product=x");
    expect(stripSizeParam("?size=3XL&product=x")).toBe("?product=x");
    expect(stripSizeParam("?size=M")).toBe("");
  });

  it("leaves a URL with no size alone", () => {
    expect(stripSizeParam("?product=x")).toBeNull();
    expect(stripSizeParam("")).toBeNull();
  });
});

describe("PDP size-guide hash", () => {
  it("recognises size-guide with or without #", () => {
    expect(isSizeGuideHash("#size-guide")).toBe(true);
    expect(isSizeGuideHash("size-guide")).toBe(true);
  });

  it("rejects non-size-guide hashes (exact, case-sensitive)", () => {
    expect(isSizeGuideHash("")).toBe(false);
    expect(isSizeGuideHash("#shop")).toBe(false);
    expect(isSizeGuideHash("#size-guide-extra")).toBe(false);
    expect(isSizeGuideHash("#Size-Guide")).toBe(false);
  });

  it("strips size-guide hash and keeps query", () => {
    expect(withoutSizeGuideHash("/current?product=foo#size-guide")).toBe(
      "/current?product=foo",
    );
    expect(withoutSizeGuideHash("?product=foo&x=1#size-guide")).toBe(
      "?product=foo&x=1",
    );
    expect(withoutSizeGuideHash("/current?product=foo#size-guide")).not.toContain(
      "size-guide",
    );
  });

  it("leaves other hashes and URLs without hash unchanged", () => {
    expect(withoutSizeGuideHash("/current?product=foo#shop")).toBe(
      "/current?product=foo#shop",
    );
    expect(withoutSizeGuideHash("/current?product=foo")).toBe(
      "/current?product=foo",
    );
  });
});
