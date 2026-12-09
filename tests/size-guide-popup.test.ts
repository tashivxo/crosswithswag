import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { productPage } from "@/lib/copy";

const root = process.cwd();
const popupPath = join(root, "components/v4/pdp/SizeGuidePopup.tsx");
const purchasePanelPath = join(root, "components/v4/pdp/PurchasePanel.tsx");
const cssPath = join(root, "app/globals.css");

function readIfPresent(path: string): string {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

const popup = () => readIfPresent(popupPath);
const purchasePanel = readFileSync(purchasePanelPath, "utf8");
const css = readFileSync(cssPath, "utf8");

function regionAfter(selector: string, length = 4000): string {
  const start = css.indexOf(selector);
  if (start === -1) return "";
  return css.slice(start, start + length);
}

describe("SizeGuidePopup.tsx exists", () => {
  it("is present at components/v4/pdp/SizeGuidePopup.tsx", () => {
    expect(existsSync(popupPath)).toBe(true);
  });
});

describe("SizeGuidePopup dialog contract", () => {
  it('uses role="dialog"', () => {
    expect(popup()).toContain('role="dialog"');
  });

  it('uses id="size-guide" on the dialog', () => {
    expect(popup()).toContain('id="size-guide"');
  });

  it("uses t-modal for open/close motion", () => {
    expect(popup()).toContain("t-modal");
  });

  it("links support mailto for message us", () => {
    expect(popup()).toContain("mailto:support@crosswithswag.co.za");
  });

  it("includes BACK TO PRODUCT or backToProduct from copy", () => {
    const src = popup();
    expect(
      src.includes("BACK TO PRODUCT") || src.includes("backToProduct"),
    ).toBe(true);
  });

  it("references sizeGuidePopup copy object", () => {
    expect(popup()).toContain("sizeGuidePopup");
  });

  it("references fitRows or the MODEL placeholder substring", () => {
    const src = popup();
    expect(
      src.includes("fitRows") ||
        src.includes("height · chest · size worn"),
    ).toBe(true);
  });

  it("serves diagram assets under /assets/v4/size-guide/", () => {
    expect(popup()).toContain("/assets/v4/size-guide/");
  });

  it("closes on Escape", () => {
    const src = popup();
    expect(src.includes("Escape") || src.includes('event.key === "Escape"')).toBe(
      true,
    );
  });

  it("locks scroll via getLenis (same pattern as PlaylistPopup)", () => {
    expect(popup()).toContain("getLenis");
  });
});

describe("productPage.sizeGuidePopup MODEL row (data for popup)", () => {
  it("fitRows MODEL value is the height · chest · size worn placeholder", () => {
    const model = productPage.sizeGuidePopup.fitRows.find(
      (row) => row.label === "MODEL",
    );
    expect(model?.value).toBe("[ height · chest · size worn — to confirm ]");
  });
});

describe("PurchasePanel size guide control", () => {
  it("does not link to #size-guide via /current?product= hash URL", () => {
    expect(purchasePanel).not.toContain("href={`/current?product=");
  });

  it('does not put id="size-guide" on the size field wrapper', () => {
    expect(purchasePanel).not.toContain('id="size-guide"');
  });

  it("opens the guide with a button using pdp-size-guide and sizeGuide copy", () => {
    expect(purchasePanel).toContain("<button");
    expect(purchasePanel).toContain("pdp-size-guide");
    expect(purchasePanel).toContain("sizeGuide");
  });

  it("imports or references SizeGuidePopup", () => {
    expect(purchasePanel).toMatch(/SizeGuidePopup/);
  });
});

describe("globals.css .sg-popup", () => {
  it("defines .sg-popup", () => {
    expect(css).toContain(".sg-popup");
  });

  it("uses cream #f5f3e7 near .sg-popup", () => {
    const region = regionAfter(".sg-popup", 2500);
    expect(region.toLowerCase()).toContain("f5f3e7");
  });

  it("sets max-width 720px near .sg-popup", () => {
    expect(regionAfter(".sg-popup")).toContain("720px");
  });

  it("sets z-index 110 near .sg-popup", () => {
    const region = regionAfter(".sg-popup");
    expect(/z-index:\s*110/.test(region)).toBe(true);
  });

  it("sets scrim opacity 0.62 near .sg-popup", () => {
    expect(regionAfter(".sg-popup")).toContain("0.62");
  });
});

describe("SizeGuidePopup mobile sheet (Figma 619:493)", () => {
  it("mounts a popup-only Wordmark", () => {
    expect(popup()).toContain("Wordmark");
  });

  it("uses the mobile close label CLOSE ✕", () => {
    const src = popup();
    expect(src.includes("CLOSE ✕") || src.includes("closeMobile")).toBe(true);
  });

  it("renders short mobile column headers", () => {
    const src = popup();
    expect(src.includes("columnsMobile") || src.includes(">CHEST<")).toBe(true);
    expect(src.includes("columnsMobile") || src.includes(">LENGTH<")).toBe(true);
  });

  it("marks size M with sg-popup__size--accent", () => {
    expect(popup()).toContain("sg-popup__size--accent");
  });
});

function braceBlock(source: string, from: number): string {
  const open = source.indexOf("{", from);
  if (open === -1) return "";
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return "";
}

function mediaBlock(query: string): string {
  const needle = `@media ${query}`;
  const start = css.indexOf(needle);
  if (start === -1) return "";
  return braceBlock(css, start);
}

function ruleBody(block: string, selector: string): string {
  const collapsed = block.replace(/\s+/g, " ");
  const needle = `${selector.replace(/\s+/g, " ")} {`;
  const start = collapsed.indexOf(needle);
  if (start === -1) return "";
  return braceBlock(collapsed, start + needle.length - 1);
}

function declarations(body: string): string[] {
  return body
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
}

function declValue(body: string, property: string): string | undefined {
  const prefix = `${property}:`;
  for (const line of declarations(body)) {
    if (line.startsWith(prefix) || line.startsWith(`${property} :`)) {
      return line.slice(line.indexOf(":") + 1).trim();
    }
  }
  return undefined;
}

describe("globals.css mobile size-guide sheet", () => {
  function mobileSheet(): string {
    return mediaBlock("(max-width: 720px)");
  }

  it("gives the mobile chrome a 64px bar", () => {
    expect(mobileSheet()).toContain("64px");
  });

  it("stacks the actions", () => {
    expect(mobileSheet()).toMatch(/flex-direction:\s*column/);
  });

  it("keeps fit rows at a 104px key column", () => {
    expect(mobileSheet()).toContain("104px");
  });

  it("raises the sheet above the site header", () => {
    const sheet = mobileSheet();
    const match = sheet.match(/z-index:\s*(\d+)/);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBeGreaterThan(120);
  });
});

describe("globals.css mobile closed .sg-popup overlay", () => {
  const mobile = () => mediaBlock("(max-width: 720px)");
  const closedShell = () => ruleBody(mobile(), ".sg-popup");
  const hiddenShell = () =>
    ruleBody(mobile(), '.sg-popup:not([data-open="true"]):not(.is-closing)');
  const openShell = () => {
    const block = mobile();
    return (
      ruleBody(block, '.sg-popup[data-open="true"], .sg-popup.is-closing') ||
      `${ruleBody(block, '.sg-popup[data-open="true"]')} ${ruleBody(block, ".sg-popup.is-closing")}`
    );
  };

  it("keeps cream on .sg-popup__panel as a separate rule from the shell", () => {
    const panel = ruleBody(css, ".sg-popup__panel");
    expect(panel.toLowerCase()).toContain("f5f3e7");
    expect(closedShell().toLowerCase()).not.toContain("f5f3e7");
  });

  it("gives the closed 720px .sg-popup shell a transparent background", () => {
    const background = declValue(closedShell(), "background");
    expect(background).toBe("transparent");
    expect(closedShell().toLowerCase()).not.toMatch(
      /background(?:-color)?:\s*#?f5f3e7/,
    );
  });

  it("hides the shell when it is not open and not closing", () => {
    expect(declValue(hiddenShell(), "visibility")).toBe("hidden");
  });

  it("keeps cream on the open and closing shell, not only the panel", () => {
    const body = openShell().toLowerCase();
    expect(body).toMatch(/background(?:-color)?:\s*#f5f3e7/);
    expect(ruleBody(mobile(), ".sg-popup__panel")).not.toBe(openShell());
  });

  it("delays visibility on the closed shell so cream can fade", () => {
    const transition = declValue(closedShell(), "transition") ?? "";
    expect(transition).toMatch(
      /background-color\s+var\(--modal-close-dur\)/,
    );
    expect(transition).toMatch(
      /visibility\s+0s\s+linear\s+var\(--modal-close-dur\)/,
    );
  });

  it("opens with visibility 0s and no delay so cream never flashes solid", () => {
    const body = openShell();
    expect(declValue(body, "visibility")).toBe("visible");
    const transition = declValue(body, "transition") ?? "";
    expect(transition).toMatch(/visibility\s+0s(?!\s+linear)/);
  });

  it("uses the modal duration custom properties", () => {
    expect(css).toMatch(/--modal-open-dur:\s*250ms/);
    expect(css).toMatch(/--modal-close-dur:\s*150ms/);
  });
});