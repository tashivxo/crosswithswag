import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FallbackPage } from "@/components/fallback/FallbackPage";
import { siteDownFallbackEnabled } from "@/lib/fallback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "swag. — the site is down. the store isn't.",
  description:
    "the store is open on whatsapp. pick your pieces in the catalogue, confirm size, pay by eft.",
  robots: { index: false, follow: false },
};

export default function SiteDownPage() {
  if (!siteDownFallbackEnabled()) notFound();
  return <FallbackPage />;
}
