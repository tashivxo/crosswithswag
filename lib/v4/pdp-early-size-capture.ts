import { stashQueuedPdpSize } from "@/lib/v4/pdp-pending-size";
import type { ProductSize } from "@/lib/v4/products";

const PDP_SIZES: ProductSize[] = ["S", "M", "L", "XL", "2XL", "3XL"];

type PickHandler = (size: ProductSize) => void;

const pickRef: { current: PickHandler | null } = { current: null };

function onDocumentCapture(event: MouseEvent) {
  const atc = document.querySelector("button.pdp-atc");
  if (atc?.getAttribute("data-atc-ready") === "true") return;
  const target = event.target;
  const btn =
    target instanceof Element ? target.closest("button.pdp-size") : null;
  if (!(btn instanceof HTMLButtonElement)) return;
  if (btn.getAttribute("aria-disabled") === "true") return;
  const label = btn.textContent?.trim() ?? "";
  if (!PDP_SIZES.includes(label as ProductSize)) return;
  const picked = label as ProductSize;
  stashQueuedPdpSize(picked);
  pickRef.current?.(picked);
  if (typeof window !== "undefined") {
    (window as Window & { __swagCaptureFired?: boolean }).__swagCaptureFired =
      true;
  }
}

let installed = false;

export function bindPdpEarlySizeCapture(onPick: PickHandler): void {
  pickRef.current = onPick;
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", onDocumentCapture, true);
  (window as Window & { __swagEarlyCaptureInstalled?: boolean }).__swagEarlyCaptureInstalled =
    true;
}

if (typeof document !== "undefined") {
  bindPdpEarlySizeCapture(() => {});
}