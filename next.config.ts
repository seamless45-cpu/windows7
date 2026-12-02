import type { NextConfig } from "next";

// The simulator is published as a static site on GitHub Pages, where it lives
// under https://<owner>.github.io/windows7/ instead of the domain root. The
// prefix is only applied when PAGES_BASE_PATH is set (the Pages workflow sets
// it), so local development and server hosting stay at /.
const basePath = process.env.PAGES_BASE_PATH || "";

/**
 * A stamp that changes on every build.
 *
 * The service worker names its caches after this value and the page registers
 * `/sw.js?v=<stamp>`, so a new deploy gets new cache names (the old ones are
 * deleted on activate) and a script URL the browser has never seen. Without it
 * the worker baked in a permanent "1" and kept serving the first build it ever
 * cached — which is exactly the "my site isn't updating" bug.
 */
const buildId =
  process.env.NEXT_PUBLIC_BUILD_ID ||
  process.env.GITHUB_SHA?.slice(0, 12) ||
  new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);

const nextConfig: NextConfig = {
  // The desktop simulation is served through a preview proxy in hosted
  // environments (https://<port>-<sandbox>.e2b.app). Next.js blocks
  // cross-origin requests for /_next/* in development by default, which
  // leaves the page as an empty black screen. Allow the proxy origins.
  allowedDevOrigins: [
    "*.e2b.app",
    "*.arena.ai",
    "*.arena.dev",
    "*.localhost",
    "localhost",
    "127.0.0.1",
  ],
  // Public assets (icons, sounds) are referenced by URL, so the base path has
  // to be available to client code as well.
  env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_BUILD_ID: buildId },
  // ---- static export for GitHub Pages ----
  output: "export",
  basePath,
  assetPrefix: basePath || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
