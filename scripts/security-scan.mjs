import { spawnSync } from "node:child_process";
let failed = false;
for (const args of [["detect", "--source", ".", "--config", "scripts/gitleaks.toml", "--redact", "--no-banner"], ["detect", "--source", ".", "--config", "scripts/gitleaks.toml", "--no-git", "--redact", "--no-banner"]]) {
  const result = spawnSync("gitleaks", args, { stdio: "inherit" });
  if (result.error) console.error("Gitleaks is unavailable; install it to scan Git history and the working tree.");
  if (result.error || result.status !== 0) failed = true;
}
const npm = process.env.npm_execpath;
if (!npm) { console.error("Run this script through npm to perform the audit."); failed = true; }
else { const result = spawnSync(process.execPath, [npm, "audit", "--audit-level=high"], { stdio: "inherit" }); if (result.error || result.status !== 0) failed = true; }
if (failed) process.exitCode = 1;
