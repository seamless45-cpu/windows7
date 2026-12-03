#!/usr/bin/env node
/**
 * Sets up the headless browser this repo's visual/sound probes drive.
 *
 * The probe environment is disposable: `node_modules` and `/tmp` are wiped
 * between sessions, which used to mean every verification run began with a
 * failed `ERR_MODULE_NOT_FOUND` and a manual re-install. This script makes that
 * one command, and it is safe to re-run — it only does work that is missing.
 *
 *   node scripts/setup-probe.mjs
 *
 * Installs (into node_modules, not saved to package.json — these are tooling,
 * not runtime dependencies):
 *   puppeteer-core        — drives the browser over CDP
 *   @sparticuz/chromium   — a Chromium build that runs on a bare container
 *
 * Then extracts the browser binary and its shared libraries to PROBE_DIR and
 * prints the environment a probe needs. Anything importing puppeteer should use
 * `puppeteerPath()` from probe-env.mjs so the path is never hard-coded again.
 */
import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const PROBE_DIR = process.env.PROBE_DIR || "/tmp/w7-probe";
export const CHROMIUM = path.join(PROBE_DIR, "chromium");
export const LIBS = path.join(PROBE_DIR, "al");
export const PUPPETEER_ENTRY = path.join(
  ROOT, "node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js",
);

const PKGS = ["puppeteer-core@23", "@sparticuz/chromium@158"];

function haveDeps() {
  return (
    existsSync(PUPPETEER_ENTRY) &&
    existsSync(path.join(ROOT, "node_modules/@sparticuz/chromium/bin/chromium.br"))
  );
}

function installDeps() {
  /* One npm call for both packages: `--no-save` with a single package prunes
     the other, which is what broke this before. */
  execSync(`npm i --no-save ${PKGS.join(" ")}`, { cwd: ROOT, stdio: "pipe" });
}

function extractBinaries() {
  mkdirSync(PROBE_DIR, { recursive: true });
  const bin = path.join(ROOT, "node_modules/@sparticuz/chromium/bin");
  const tarball = path.join(PROBE_DIR, "al.tar");

  if (!existsSync(CHROMIUM)) {
    writeFileSync(CHROMIUM, brotliDecompressSync(readFileSync(path.join(bin, "chromium.br"))));
    chmodSync(CHROMIUM, 0o755);
  }
  if (!existsSync(LIBS)) {
    writeFileSync(tarball, brotliDecompressSync(readFileSync(path.join(bin, "al2023.tar.br"))));
    mkdirSync(LIBS, { recursive: true });
    execFileSync("tar", ["-xf", tarball, "-C", LIBS]);
  }
}

export function probeEnv() {
  return { ...process.env, LD_LIBRARY_PATH: `${path.join(LIBS, "lib")}:${process.env.LD_LIBRARY_PATH || ""}` };
}

function main() {
  if (!haveDeps()) {
    console.log("installing probe dependencies…");
    installDeps();
  }
  extractBinaries();
  const version = execFileSync(CHROMIUM, ["--version"], { env: probeEnv() }).toString().trim();
  console.log(`probe ready: ${version}`);
  console.log(`  chromium: ${CHROMIUM}`);
  console.log(`  libs:     ${path.join(LIBS, "lib")}`);
  console.log(`  import:   ${PUPPETEER_ENTRY}`);
}

main();
