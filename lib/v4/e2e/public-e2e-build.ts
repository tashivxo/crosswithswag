/** True only when the bundle is built with `NEXT_PUBLIC_E2E=1` (Playwright dev server). */
export function isPublicE2eBuild(): boolean {
  return process.env.NEXT_PUBLIC_E2E === "1";
}