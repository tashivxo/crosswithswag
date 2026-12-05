type AtcDelayWindow = Window & { __swagDelayAtcMs?: number };

/** E2E-only: `?delayAtc=<ms>` on `/current` defers data-atc-ready without affecting production URLs. */
export function atcReadyDelayMsFromLocation(): number {
  if (typeof window === "undefined") return 0;
  const win = window as AtcDelayWindow;
  if (win.__swagDelayAtcMs && win.__swagDelayAtcMs > 0) return win.__swagDelayAtcMs;
  if (!window.location.pathname.endsWith("/current")) return 0;
  const raw = new URLSearchParams(window.location.search).get("delayAtc");
  if (!raw) return 0;
  const ms = Number(raw);
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}