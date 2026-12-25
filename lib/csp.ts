/**
 * What the browser may load, per part of the site. Everything comes from our
 * own address; the public site adds only Cloudflare Turnstile. The admin gets
 * a one-time number (nonce) per page, so a script that is not ours cannot
 * run there even if someone manages to write it into a page.
 */
const dev = process.env.NODE_ENV !== "production";
const evalInDev = dev ? " 'unsafe-eval'" : "";

const base = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
];
const own = ["default-src 'self'", "img-src 'self' data: blob:", "font-src 'self' data:", "style-src 'self' 'unsafe-inline'", ...base];
const TURNSTILE = "https://challenges.cloudflare.com";

/** The till and kitchen screen: the scanner needs wasm and workers. */
export const posCsp = [...own, `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${evalInDev}`, "worker-src 'self' blob:", "connect-src 'self' blob: data:"].join("; ");

/** Public pages are built ahead, so they cannot carry a nonce. */
export const siteCsp = [
  ...own,
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}${dev ? " https://va.vercel-scripts.com" : ""}${evalInDev}`,
  `connect-src 'self' ${TURNSTILE}`,
  `frame-src ${TURNSTILE}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
].join("; ");

export const adminCsp = (nonce: string) =>
  [...own, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalInDev}`, "connect-src 'self'", "worker-src 'self' blob:", "frame-src 'self'"].join("; ");
