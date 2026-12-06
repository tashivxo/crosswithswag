import { describe, expect, it } from "vitest";
import { sizeGuideRows, sizeGuideMessageHref } from "@/lib/v4/size-guide";
import { productPage } from "@/lib/copy";
import { PRODUCT_SIZES } from "@/lib/v4/products";

const MAILTO = "mailto:support@crosswithswag.co.za";

const ROW_KEYS = [
  "size",
  "halfChestCm",
  "halfChestIn",
  "bodyLengthCm",
  "bodyLengthIn",
  "sleeveCm",
  "sleeveIn",
] as const;

describe("sizeGuideRows", () => {
  it("has one row per product size (6)", () => {
    expect(sizeGuideRows).toHaveLength(6);
    expect(sizeGuideRows.length).toBe(PRODUCT_SIZES.length);
  });

  it("lists sizes in order S through 3XL", () => {
    expect(sizeGuideRows.map((row) => row.size)).toEqual([
      "S",
      "M",
      "L",
      "XL",
      "2XL",
      "3XL",
    ]);
    expect(PRODUCT_SIZES).toEqual(["S", "M", "L", "XL", "2XL", "3XL"]);
  });

  it("each row exposes garment measurement fields", () => {
    for (const row of sizeGuideRows) {
      expect(Object.keys(row).sort()).toEqual([...ROW_KEYS].sort());
    }
  });

  it("S matches Figma cm and inch strings", () => {
    expect(sizeGuideRows[0]).toEqual({
      size: "S",
      halfChestCm: 49,
      halfChestIn: "19.3",
      bodyLengthCm: 69,
      bodyLengthIn: "27.2",
      sleeveCm: 20,
      sleeveIn: "7.9",
    });
  });

  it("M matches Figma cm and inch strings", () => {
    expect(sizeGuideRows[1]).toEqual({
      size: "M",
      halfChestCm: 52,
      halfChestIn: "20.5",
      bodyLengthCm: 71,
      bodyLengthIn: "28.0",
      sleeveCm: 21,
      sleeveIn: "8.3",
    });
  });

  it("L matches Figma cm and inch strings", () => {
    expect(sizeGuideRows[2]).toEqual({
      size: "L",
      halfChestCm: 55,
      halfChestIn: "21.7",
      bodyLengthCm: 73,
      bodyLengthIn: "28.7",
      sleeveCm: 22,
      sleeveIn: "8.7",
    });
  });

  it("XL matches Figma cm and inch strings", () => {
    expect(sizeGuideRows[3]).toEqual({
      size: "XL",
      halfChestCm: 58,
      halfChestIn: "22.8",
      bodyLengthCm: 75,
      bodyLengthIn: "29.5",
      sleeveCm: 23,
      sleeveIn: "9.1",
    });
  });

  it("2XL matches Figma cm and inch strings", () => {
    expect(sizeGuideRows[4]).toEqual({
      size: "2XL",
      halfChestCm: 61,
      halfChestIn: "24.0",
      bodyLengthCm: 77,
      bodyLengthIn: "30.3",
      sleeveCm: 24,
      sleeveIn: "9.4",
    });
  });

  it("3XL matches Figma cm and inch strings", () => {
    expect(sizeGuideRows[5]).toEqual({
      size: "3XL",
      halfChestCm: 64,
      halfChestIn: "25.2",
      bodyLengthCm: 79,
      bodyLengthIn: "31.1",
      sleeveCm: 25,
      sleeveIn: "9.8",
    });
  });
});

describe("productPage.sizeGuidePopup", () => {
  const popup = productPage.sizeGuidePopup;

  it("label is [ SIZE GUIDE ]", () => {
    expect(popup.label).toBe("[ SIZE GUIDE ]");
  });

  it("close is [ CLOSE ]", () => {
    expect(popup.close).toBe("[ CLOSE ]");
  });

  it("closeMobile is CLOSE with a cross (Figma 619:493)", () => {
    expect(popup.closeMobile).toBe("CLOSE ✕");
  });

  it("headline is FIND YOUR newline FIT.", () => {
    expect(popup.headline).toBe("FIND YOUR\nFIT.");
  });

  it("intro matches standard edition tee copy", () => {
    expect(popup.intro).toBe(
      "standard edition tee — 220gsm combed cotton, regular unisex cut. sizes s to 3xl.",
    );
  });

  it("chartLabel is garment measurements header", () => {
    expect(popup.chartLabel).toBe(
      "[ 01 — GARMENT MEASUREMENTS · CM + IN ]",
    );
  });

  it("chartLabelMobile drops GARMENT (Figma 619:493)", () => {
    expect(popup.chartLabelMobile).toBe("[ 01 — MEASUREMENTS · CM + IN ]");
  });

  it("columns list size and measurement headers", () => {
    expect(popup.columns).toEqual([
      "SIZE",
      "HALF-CHEST",
      "BODY LENGTH",
      "SLEEVE",
    ]);
  });

  it("columnsMobile uses the short headers (Figma 619:493)", () => {
    expect(popup.columnsMobile).toEqual(["SIZE", "CHEST", "LENGTH", "SLEEVE"]);
  });

  it("tableNote explains flat measurements and sizing between sizes", () => {
    expect(popup.tableNote).toBe(
      "flat garment measurements, seam to seam. allow ±1.5 cm across production batches. between two sizes? take the larger for a relaxed drape.",
    );
  });

  it("measureLabel is how to measure header", () => {
    expect(popup.measureLabel).toBe("[ 02 — HOW TO MEASURE ]");
  });

  it("measureIntro advises measuring an owned tee flat", () => {
    expect(popup.measureIntro).toBe(
      "measure a tee you already own — it is more accurate than measuring your body. lay it flat and smooth it out.",
    );
  });

  it("steps has exactly three measurement instructions in order", () => {
    expect(popup.steps).toHaveLength(3);
    expect(popup.steps).toEqual([
      {
        mark: "A",
        title: "HALF-CHEST",
        body: "straight across, armpit seam to armpit seam, 1 cm below the armhole.",
      },
      {
        mark: "B",
        title: "BODY LENGTH",
        body: "highest point of the shoulder, next to the collar, straight down to the bottom hem.",
      },
      {
        mark: "C",
        title: "SLEEVE LENGTH",
        body: "from the shoulder seam down to the cuff edge.",
      },
    ]);
  });

  it("fitLabel is fit and care header", () => {
    expect(popup.fitLabel).toBe("[ 03 — FIT + CARE ]");
  });

  it("fitRows has four fit and care rows in order", () => {
    expect(popup.fitRows).toHaveLength(4);
    expect(popup.fitRows).toEqual([
      {
        label: "FIT",
        value:
          "regular unisex cut — true to size, holds its shape without clinging.",
      },
      {
        label: "BETWEEN SIZES",
        value:
          "take your usual size for a clean everyday fit, or size up one for a looser drape.",
      },
      {
        label: "MODEL",
        value: "[ height · chest · size worn — to confirm ]",
      },
      {
        label: "CARE",
        value:
          "wash cold (30°c) inside out · line dry in the shade · cool iron on the reverse, never over the print.",
      },
    ]);
  });

  it("help invites messaging for sizing advice", () => {
    expect(popup.help).toBe(
      "still unsure? message us your height and usual size and we will help you pick.",
    );
  });

  it("messageUs is MESSAGE US arrow", () => {
    expect(popup.messageUs).toBe("MESSAGE US →");
  });

  it("backToProduct is BACK TO PRODUCT", () => {
    expect(popup.backToProduct).toBe("BACK TO PRODUCT");
  });

  it("messageUsHref is support mailto", () => {
    expect(popup.messageUsHref).toBe(MAILTO);
  });
});

describe("size guide mailto", () => {
  it("sizeGuideMessageHref is support mailto", () => {
    expect(sizeGuideMessageHref).toBe(MAILTO);
  });

  it("copy messageUsHref matches sizeGuideMessageHref", () => {
    expect(productPage.sizeGuidePopup.messageUsHref).toBe(
      sizeGuideMessageHref,
    );
  });
});