import { isPublicE2eBuild } from "@/lib/v4/e2e/public-e2e-build";

type AtcDelayWindow = Window & { __swagDelayAtcMs?: number };

export function atcReadyDelayMsFromSearch(
  pathname: string,
  search: string,
  windowOverrideMs: number,
): number {
  if (!isPublicE2eBuild()) return 0;
  if (windowOverrideMs > 0) return windowOverrideMs;
  if (!pathname.endsWith("/current")) return 0;
  const raw = new URLSearchParams(search).get("delayAtc");
  if (!raw) return 0;
  const ms = Number(raw);
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

/** E2E-only: `?delayAtc=<ms>` on `/current` defers data-atc-ready (stripped from prod bundles). */
export function atcReadyDelayMsFromLocation(): number {
  if (typeof window === "undefined") return 0;
  const win = window as AtcDelayWindow;
  return atcReadyDelayMsFromSearch(
    window.location.pathname,
    window.location.search,
    win.__swagDelayAtcMs ?? 0,
  );
}