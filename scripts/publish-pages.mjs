#!/usr/bin/env node
/**
 * Publishes the static export to the repository root for GitHub Pages.
 *
 * Pages for this repository is configured as a legacy branch build that serves
 * `main` from `/`, so there is no place for a `docs/` folder or a CI artifact:
 * the site has to live next to the source. This script copies the contents of
 * `out/` (built with PAGES_BASE_PATH=/windows7) to the repository root, so
 * https://<owner>.github.io/windows7/ serves the simulator itself instead of
 * the README rendered by Jekyll.
 *
 * Rules:
 *  - `out/_next` is replaced wholesale; Next.js fingerprints those file names.
 *  - `out/index.html` becomes the root `index.html`.
 *  - every other generated file is copied only if it is not a source path.
 *  - files the build no longer emits are pruned from the published copy, so a
 *    renamed or deleted asset (an old sound set, a stale wallpaper) does not
 *    linger in the branch forever.
 *  - `.nojekyll` is written so GitHub serves the files verbatim.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile, access } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");

// Never overwrite anything that is part of the project itself.
const PROTECTED = new Set([
  ".git",
  ".next",
  "out",
  "node_modules",
  "src",
  "scripts",
  "public",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.ts",
  "postcss.config.mjs",
  "eslint.config.mjs",
  "README.md",
  "LICENSE",
  ".gitignore",
  "next-env.d.ts",
]);

const exists = async (p) => {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
};

if (!(await exists(path.join(out, "index.html")))) {
  console.error("out/index.html is missing — run the Next.js build first.");
  process.exit(1);
}

await rm(path.join(root, "_next"), { recursive: true, force: true });
await cp(path.join(out, "_next"), path.join(root, "_next"), { recursive: true });

// Route payloads for pages that are not the desktop (the not-found boundary and
// the client-side router's segment files) are not needed and would litter the
// repository root.
// 404.html is kept, because GitHub Pages serves it for unknown paths.
const IGNORED = [/^__next\./, /^_not-found$/, /^404$/, /^index\.txt$/];


/**
 * Delete files in `published/` that `built/` no longer contains, recursively.
 * Only ever called on directories that are pure build output.
 */
async function prune(published, built, label) {
  const inBuilt = new Set(await readdir(built));
  let removed = 0;
  for (const entry of await readdir(published, { withFileTypes: true })) {
    if (!inBuilt.has(entry.name)) {
      await rm(path.join(published, entry.name), { recursive: true, force: true });
      removed += 1;
      continue;
    }
    if (entry.isDirectory()) {
      const b = path.join(built, entry.name);
      const isDir = await readdir(b).then(() => true, () => false);
      if (isDir) removed += await prune(path.join(published, entry.name), b, label);
    }
  }
  return removed;
}

let pruned = 0;
const entries = await readdir(out, { withFileTypes: true });
let copied = 0;
for (const entry of entries) {
  if (entry.name === "_next") continue;
  if (IGNORED.some((re) => re.test(entry.name))) {
    // keep the styled 404 page for GitHub Pages, drop the router-only payloads
    if (entry.name !== "404.html") continue;
  }
  if (PROTECTED.has(entry.name)) {
    console.log(`skipped (protected): ${entry.name}`);
    continue;
  }
  await cp(path.join(out, entry.name), path.join(root, entry.name), {
    recursive: true,
    force: true,
  });
  if (entry.isDirectory()) pruned += await prune(path.join(root, entry.name), path.join(out, entry.name), entry.name);
  copied += 1;
}

/**
 * Stamp the published service worker with this build.
 *
 * The registration URL already carries `?v=<build id>`, but the *file* has to
 * differ too: GitHub Pages serves `sw.js` with a long-lived cache header, so a
 * byte-identical script is a script the browser may never re-fetch — and then
 * the worker that is running is the one from the first deploy, still holding
 * the first deploy's cache names. Writing the stamp into the script means every
 * publish changes its bytes, and a changed worker script always updates.
 */
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
const publishedSw = path.join(root, "sw.js");
const swText = await readFile(publishedSw, "utf8").catch(() => null);
if (swText) {
  if (!swText.includes("__W7_BUILD__")) {
    console.warn("sw.js has no __W7_BUILD__ stamp — the published worker will not be versioned.");
  }
  await writeFile(
    publishedSw,
    `/* build ${BUILD_ID} — published ${new Date().toISOString()} */\n` +
      swText.replace(/__W7_BUILD__/g, BUILD_ID)
  );
}

await writeFile(path.join(root, ".nojekyll"), "");
await mkdir(path.join(root, "_next"), { recursive: true });

console.log(`Published the static site to the repository root (${copied} entries + _next, .nojekyll).`);
if (pruned) console.log(`Pruned ${pruned} stale file(s) that the build no longer emits.`);
