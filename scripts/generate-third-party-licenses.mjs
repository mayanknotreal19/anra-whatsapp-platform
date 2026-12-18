import { readFileSync, writeFileSync } from "node:fs";
const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
const packages = new Map();
for (const [path, metadata] of Object.entries(lock.packages)) {
  if (!path.includes("node_modules/") || metadata.link) continue;
  const name = path.split("node_modules/").pop();
  let license = metadata.license;
  if (!license) {
    try { license = JSON.parse(readFileSync(new URL(`../${path}/package.json`, import.meta.url), "utf8")).license; } catch { /* Optional or platform-specific package not installed. */ }
  }
  const entry = { name, version: metadata.version ?? "unknown", license: typeof license === "string" ? license : license?.type ?? "UNKNOWN" };
  packages.set(`${entry.name}@${entry.version}`, entry);
}
const entries = [...packages.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
const flags = entries.filter((item) => /(^|[^A-Za-z])(?:AGPL|GPL|LGPL)(?:[-+\d.]|$)/i.test(item.license));
const unknown = entries.filter((item) => item.license === "UNKNOWN");
const lines = ["# Third-party dependency licenses", "", "Generated from package-lock.json and locally installed package metadata by `node scripts/generate-third-party-licenses.mjs`. Includes development and optional dependencies, including packages not shipped in production. License expressions are package declarations, not legal advice; consult each package for complete license text and obligations.", "", `Packages: ${entries.length}. GPL, AGPL or LGPL declarations: ${flags.length}. Unknown declarations: ${unknown.length}.`, "", ...(flags.length ? ["## Copyleft declarations for review", "", ...flags.map((item) => `- ${item.name}@${item.version}: ${item.license}`), ""] : ["No GPL, AGPL or LGPL declarations were found in the available metadata.", ""]), "## Inventory", "", "| Package | Version | Declared license |", "| --- | --- | --- |", ...entries.map((item) => `| ${item.name} | ${item.version} | ${item.license.replaceAll("|", "\\|")} |`), ""];
writeFileSync(new URL("../THIRD_PARTY_LICENSES.md", import.meta.url), lines.join("\n"));
console.log(`Inventory generated: ${entries.length} packages, ${flags.length} copyleft declarations, ${unknown.length} unknown.`);
