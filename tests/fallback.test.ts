import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { playlists as sitePlaylists } from "../lib/playlists";
import nextConfig from "../next.config";
import { FallbackPage } from "../components/fallback/FallbackPage";
import {
  FALLBACK_STATUS,
  WHATSAPP_CATALOGUE_URL,
  fallbackPlaylists,
  isSiteDownExemptPath,
  siteDownFallbackEnabled,
} from "../lib/fallback";

const html = renderToStaticMarkup(createElement(FallbackPage));

describe("opt-in flag", () => {
  it("is off by default", () => {
    expect(siteDownFallbackEnabled({})).toBe(false);
    expect(siteDownFallbackEnabled({ SITE_DOWN_FALLBACK: "" })).toBe(false);
    expect(siteDownFallbackEnabled({ SITE_DOWN_FALLBACK: "true" })).toBe(false);
    expect(siteDownFallbackEnabled({ SITE_DOWN_FALLBACK: "0" })).toBe(false);
  });

  it("is on only when SITE_DOWN_FALLBACK is 1", () => {
    expect(siteDownFallbackEnabled({ SITE_DOWN_FALLBACK: "1" })).toBe(true);
  });

  it("does not install a catch-all redirect in next.config", async () => {
    expect(nextConfig.redirects).toBeUndefined();
  });

  it("keeps status 200 until search engines should see 503", () => {
    expect(FALLBACK_STATUS).toBe(200);
  });
});

describe("rewrite exemptions", () => {
  it("rewrites gallery, product, cart and checkout paths", () => {
    for (const p of [
      "/",
      "/archive",
      "/current",
      "/contact",
      "/manifesto",
      "/playlists",
      "/cart",
      "/checkout",
      "/a/b/c",
    ]) {
      expect(isSiteDownExemptPath(p), p).toBe(false);
    }
  });

  it("leaves api, assets, files and /site-down alone", () => {
    for (const p of [
      "/site-down",
      "/api/waitlist",
      "/_next/static/x.js",
      "/assets/a.svg",
      "/favicon.ico",
    ]) {
      expect(isSiteDownExemptPath(p), p).toBe(true);
    }
  });
});

describe("playlists", () => {
  it("renders the three rows from data", () => {
    expect(fallbackPlaylists.map((p) => p.name)).toEqual(["step.", "dala.", "freefall."]);
    expect((html.match(/class="fb-row"/g) ?? []).length).toBe(3);
    for (const p of fallbackPlaylists) {
      expect(html).toContain(`playlist: ${p.playlistName} · by crosswithswag`);
      expect(html).toContain(p.mood);
    }
    expect(html).not.toMatch(/listen for free/i);
  });
  it("uses the existing Spotify playlist urls", () => {
    for (const p of fallbackPlaylists) {
      expect(p.spotifyUrl).toMatch(/^https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]+$/);
    }
  });
  it("sources covers from lib/playlists.ts and the files exist", () => {
    const expected = ["stepwithswag", "dalawithswag", "freefallwithswag"].map(
      (slug) => sitePlaylists.find((p) => p.slug === slug)!.cover,
    );
    expect(fallbackPlaylists.map((p) => p.cover)).toEqual(expected);
    for (const cover of expected) {
      expect(existsSync(join(process.cwd(), "public", cover!))).toBe(true);
      expect(html).toContain(encodeURIComponent(cover!));
    }
  });
  it("has one h1 and an h2 per screen", () => {
    expect((html.match(/<h1/g) ?? []).length).toBe(1);
    expect((html.match(/<h2/g) ?? []).length).toBe(2);
    expect(html).toContain('id="playlists"');
  });
});

describe("external links", () => {
  const anchors = html.match(/<a [^>]*>/g) ?? [];
  const external = anchors.filter((a) => /href="https?:/.test(a));
  it("opens whatsapp and spotify in a new tab with noopener", () => {
    expect(external.length).toBe(5);
    for (const a of external) {
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
    expect(external.filter((a) => a.includes(WHATSAPP_CATALOGUE_URL))).toHaveLength(2);
  });
});
