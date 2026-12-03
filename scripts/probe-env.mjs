/**
 * Shared environment for the visual and sound probes.
 *
 * Probes used to hard-code `/tmp/chromium`, `/tmp/brow/al/lib` and an absolute
 * puppeteer entry, so a wiped environment produced an `ERR_MODULE_NOT_FOUND`
 * instead of a test result. Everything now comes from one place:
 *
 *   import { launch } from "./probe-env.mjs";
 *   const browser = await launch();
 *
 * Run `node scripts/setup-probe.mjs` first (or `npm run probe:setup`).
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const ROOT = path.resolve(import.meta.dirname, "..");
const PROBE_DIR = process.env.PROBE_DIR || "/tmp/w7-probe";
export const CHROMIUM = path.join(PROBE_DIR, "chromium");
const LIBS = path.join(PROBE_DIR, "al", "lib");
const ENTRY = path.join(ROOT, "node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js");

/** The Chromium flags a container needs; the rest match a normal desktop. */
export const ARGS = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--use-gl=swiftshader",
  "--enable-unsafe-swiftshader",
  "--autoplay-policy=no-user-gesture-required",
];

export function probeEnv() {
  return { ...process.env, LD_LIBRARY_PATH: `${LIBS}:${process.env.LD_LIBRARY_PATH || ""}` };
}

function requireProbe() {
  if (!existsSync(ENTRY) || !existsSync(CHROMIUM)) {
    throw new Error("Probe browser is not installed. Run: node scripts/setup-probe.mjs");
  }
}

/** Launch the probe browser the same way for every probe. */
export async function launch(opts = {}) {
  requireProbe();
  const puppeteer = await import(pathToFileURL(ENTRY).href);
  return (puppeteer.default || puppeteer).launch({
    executablePath: CHROMIUM,
    headless: "new",
    args: ARGS,
    env: probeEnv(),
    ...opts,
  });
}

/** A page whose `new Audio(...)` calls are recorded, for sound probes. */
export async function recordedAudioPage(browser, url) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
    const Real = window.Audio;
    window.__voices = [];
    window.Audio = function (src) {
      const el = new Real(src);
      window.__voices.push(el);
      return el;
    };
    window.Audio.prototype = Real.prototype;
  });
  if (url) await page.goto(url, { waitUntil: "networkidle2" });
  return page;
}
