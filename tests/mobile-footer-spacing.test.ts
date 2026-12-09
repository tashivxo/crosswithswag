import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const css = readFileSync(join(root, "app/globals.css"), "utf8");
const footerMarkup = readFileSync(
  join(root, "components/v3/SiteFooter.tsx"),
  "utf8",
);

const FOOTER_560 = "@media (max-width: 560px)";
const FOOTER_899 = "@media (max-width: 899px)";

function mediaBlock(query: string, containing: string): string {
  let from = 0;
  while (from < css.length) {
    const start = css.indexOf(query, from);
    if (start === -1) return "";
    const next = css.indexOf("@media", start + query.length);
    const block = css.slice(start, next === -1 ? undefined : next);
    if (block.includes(containing)) return block;
    from = start + query.length;
  }
  return "";
}

function rule(block: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `(?:^|[}\\s])${escaped}\\s*(?:,[^{]+)?\\{([^}]+)\\}`,
  );
  const match = block.match(re);
  return match ? match[1] : "";
}

function decl(block: string, selector: string, property: string): string {
  const body = rule(block, selector);
  const match = body.match(new RegExp(`${property}:\\s*([^;]+);`));
  return match ? match[1].trim() : "";
}

function desktopFooter(): string {
  const start = css.indexOf(".site-footer");
  const tablet = css.indexOf(FOOTER_899, start);
  return css.slice(start, tablet === -1 ? start + 4000 : tablet);
}

describe("SiteFooter markup", () => {
  it("keeps lead, place, and company line as separate classes", () => {
    expect(footerMarkup).toContain('className="foot-base__lead"');
    expect(footerMarkup).toContain('className="foot-base__place"');
    expect(footerMarkup).toContain('className="foot-base__right"');
  });
});

describe("globals.css desktop footer (unchanged)", () => {
  const desktop = desktopFooter();

  it("keeps 11px line-height on the legal lines", () => {
    expect(decl(desktop, ".foot-base__left", "line-height")).toBe("11px");
    expect(decl(desktop, ".foot-base__right", "line-height")).toBe("11px");
  });

  it("does not force the place onto its own line", () => {
    expect(rule(desktop, ".foot-base__place")).not.toMatch(/display:\s*block/);
    expect(rule(desktop, ".foot-base__place")).not.toMatch(/margin-top:\s*6px/);
  });

  it("keeps the fluid grid gap on .foot", () => {
    expect(decl(desktop, ".foot", "gap")).toBe("clamp(24px, 4vw, 48px)");
  });
});

describe("globals.css mobile footer (max-width: 560px)", () => {
  const mobile = mediaBlock(FOOTER_560, ".foot-base");

  it("is the 560px query that stacks .foot-base", () => {
    expect(mobile).toContain(FOOTER_560);
    expect(decl(mobile, ".foot-base", "flex-direction")).toBe("column");
  });

  it("uses a 32px block scale: logo, editions+info, support, bottom row", () => {
    expect(decl(mobile, ".foot", "gap")).toBe("32px");
    expect(decl(mobile, ".foot-nav", "gap")).toMatch(/^32px(?: 32px)?$/);
    expect(decl(mobile, ".foot-base", "margin-top")).toBe("32px");
  });

  it("keeps 14px from each column heading to its links", () => {
    expect(decl(mobile, ".foot-col h5", "margin-bottom")).toBe("14px");
  });

  it("keeps 12px between the stacked bottom-row lines", () => {
    expect(decl(mobile, ".foot-base", "gap")).toBe("12px");
  });

  it("gives wrapped legal lines a 1.6 line-height", () => {
    expect(decl(mobile, ".foot-base__left", "line-height")).toBe("1.6");
    expect(decl(mobile, ".foot-base__right", "line-height")).toBe("1.6");
  });

  it("puts the place on its own line under the lead", () => {
    expect(decl(mobile, ".foot-base__place", "display")).toBe("block");
    expect(decl(mobile, ".foot-base__place", "margin-top")).toBe("6px");
  });
});

describe("globals.css tablet footer (max-width: 899px)", () => {
  it("does not apply the phone line-height or stacked place", () => {
    const tablet = mediaBlock(FOOTER_899, ".foot-nav");
    expect(tablet).not.toMatch(/line-height:\s*1\.6/);
    expect(tablet).not.toContain(".foot-base__place");
  });
});
