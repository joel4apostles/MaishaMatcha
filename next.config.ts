import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { posCsp, siteCsp } from "./lib/csp";
import { withPayload } from "@payloadcms/next/withPayload";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/**
 * Security headers on every route. Framing is refused everywhere: nothing
 * here is meant to be embedded. Camera stays available to our own origin for
 * the receipt scanner. Content rules per area: lib/csp.ts (the admin's are
 * set in proxy.ts, because they change with every page).
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(self), usb=()" },
];
const csp = (value: string) => [{ key: "Content-Security-Policy", value }];
const hidden = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // This project lives inside a parent folder that also has a lockfile;
  // pin the tracing root so Next resolves files from this app only.
  outputFileTracingRoot: process.cwd(),
  // Next 16 only serves listed qualities: 50 for textures under a veil.
  images: { qualities: [50, 75] },
  // The Spanish carta moved from /es/menu to /es/carta (2026-11-05):
  // keep old links and search results working.
  async redirects() {
    return [{ source: "/es/menu", destination: "/es/carta", permanent: true }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/((?!admin(?:/|$)).*)", headers: csp(siteCsp) },
      // Later rules win for the same header: the counter gets its own.
      ...["/pos", "/pos/:path*", "/kds"].map((source) => ({ source, headers: [...csp(posCsp), ...hidden] })),
      { source: "/admin/:path*", headers: hidden },
      { source: "/video/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    ];
  },
};

export default withPayload(withNextIntl(nextConfig));
