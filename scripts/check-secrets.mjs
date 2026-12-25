// Fails if a tracked file holds something that looks like a live secret.
// Prints the file and line, never the value. Usage: npm run check:secrets
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PATTERNS = [
  ["Stripe key", /\b[sr]k_(live|test)_[A-Za-z0-9]{16,}/],
  ["Stripe webhook secret", /\bwhsec_[A-Za-z0-9+/=]{24,}/],
  ["Resend key", /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/],
  ["Supabase key", /\bsb_secret_[A-Za-z0-9_-]{16,}|\beyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{20,}/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{30,}/],
  ["AWS key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Private key", /-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  // A database address with a password, unless it is the local one.
  ["Database password", /postgres(ql)?:\/\/[^\s:/@"'`]+:[^\s@"'`$]+@(?!127\.0\.0\.1|localhost|db\b)[^\s"'`]+/],
  ["Env value", /^(PAYLOAD_SECRET|TURNSTILE_SECRET_KEY|RESEND_API_KEY|STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET)=["']?[A-Za-z0-9+/_=-]{16,}/],
];
const SKIP = /^(package-lock\.json|public\/vendor\/)|\.(jpg|jpeg|png|webp|avif|mp4|ico|woff2?|pdf|traineddata|wasm|gz)$/i;

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter((f) => f && !SKIP.test(f));
const found = [];
for (const file of files) {
  if (/(^|\/)\.env(\.|$)/.test(file) && !file.endsWith(".env.example")) found.push(`${file}: an env file must not be committed`);
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue; // Deleted in the working tree.
  }
  text.split("\n").forEach((line, i) => {
    for (const [what, re] of PATTERNS) if (re.test(line)) found.push(`${file}:${i + 1}: ${what}`);
  });
}
if (found.length) {
  console.error(`Possible secrets in the code. Change the secret first, then remove it:\n${found.join("\n")}`);
  process.exit(1);
}
console.log(`No secrets found in ${files.length} files.`);
