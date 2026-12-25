// Fails on any high or critical advisory in what we ship, except the ones
// accepted by name in security/accepted-advisories.json (each with a reason
// and a date after which it must be looked at again). Usage: npm run check:deps
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const accepted = JSON.parse(readFileSync(new URL("../security/accepted-advisories.json", import.meta.url), "utf8"));
const run = spawnSync("npm", ["audit", "--omit=dev", "--json"], { encoding: "utf8", maxBuffer: 1 << 26 });
let report;
try {
  report = JSON.parse(run.stdout);
} catch {
  report = null;
}
if (!report?.vulnerabilities) {
  console.error("npm audit gave no answer; nothing was checked.");
  process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
const bad = new Map();
const used = new Set();
for (const v of Object.values(report.vulnerabilities)) {
  for (const a of v.via) {
    if (typeof a !== "object" || !["high", "critical"].includes(a.severity)) continue;
    const id = a.url.split("/").pop();
    const ok = accepted[id];
    if (ok) used.add(id);
    if (!ok) bad.set(id, `${a.name}: ${a.title} (${a.severity}) ${a.url}`);
    else if (ok.until < today) bad.set(id, `${a.name}: accepted until ${ok.until}, look at it again. ${a.url}`);
  }
}
for (const id of Object.keys(accepted)) if (!used.has(id)) console.log(`${id} no longer applies: remove it from the accepted list.`);
if (bad.size) {
  console.error(`Vulnerable packages:\n${[...bad.values()].join("\n")}`);
  process.exit(1);
}
console.log(`No new high or critical advisories (${used.size} accepted).`);
