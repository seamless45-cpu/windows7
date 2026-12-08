import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { firstPaintScript, PAINT_STYLE } from "@/win7/paint";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "Windows 7 Ultimate",
  description: "A browser-based recreation of the Microsoft Windows 7 Ultimate desktop environment.",
  applicationName: "Windows 7 Ultimate",
  manifest: `${BASE}/manifest.webmanifest`,
  appleWebApp: {
    // iOS only reads the apple-prefixed tag for the full-screen (installed) mode.
    capable: true,
    title: "Windows 7",
    statusBarStyle: "black-translucent",
  },
  other: {
    // Android/Chrome read the unprefixed one.
    "apple-mobile-web-app-capable": "yes",
    "mobile-web-app-capable": "yes",
  },
  formatDetection: { telephone: false, email: false, address: false },
  icons: {
    icon: [
      { url: `${BASE}/icons/pwa/favicon-32.png`, sizes: "32x32", type: "image/png" },
      { url: `${BASE}/icons/pwa/icon-192.png`, sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: `${BASE}/icons/pwa/apple-touch-icon.png`, sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // The Aero taskbar and the glass frame sit on a dark desktop; colouring the
  // OS chrome to match is what makes an installed copy look like a desktop app.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0a2c5c" },
    { media: "(prefers-color-scheme: dark)", color: "#061627" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* GitHub Pages serves `main` verbatim and offers no way to set response
            headers, so the document itself has to say "do not cache me" — a
            long-lived HTML entry is what makes a deploy look like it never
            happened, no matter what the service worker does. `no-cache` still
            allows a conditional request, so the 304s keep working. */}
        <meta httpEquiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
        <meta httpEquiv="Pragma" content="no-cache" />
        <meta httpEquiv="Expires" content="0" />
        {/* Paint the resumed desktop before the first frame. A reload resumes the
            saved session (see store.ts), so the prerendered boot screen must not
            be what the user sees during the bundle load — that flash is what
            made a refresh look like the machine had rebooted. */}
        <style dangerouslySetInnerHTML={{ __html: PAINT_STYLE }} />
        <script dangerouslySetInnerHTML={{ __html: firstPaintScript(BASE) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
