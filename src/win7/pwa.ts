"use client";
/**
 * PWA plumbing for the desktop.
 *
 * - registers the service worker so the simulator works offline and installs;
 * - exposes `canInstall` / `promptInstall()` for the "Install this PC" entry in
 *   the Start menu, using Chrome's `beforeinstallprompt` where available and
 *   falling back to the browser's own instructions (Safari, Firefox);
 * - reports whether the app is already running installed, so the shell can hide
 *   the install affordance.
 *
 * Registration is skipped in development: a service worker caching dev chunks
 * makes hot reload miserable, and there is nothing to install from localhost
 * that a real build would not show.
 */
import { useEffect, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

type BipEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: BipEvent | null = null;
const listeners = new Set<(v: boolean) => void>();

function emit() {
  listeners.forEach((l) => l(!!deferred));
}

export function installPwaListener() {
  if (typeof window === "undefined") return () => {};
  const onPrompt = (e: Event) => {
    e.preventDefault();
    deferred = e as BipEvent;
    emit();
  };
  const onInstalled = () => {
    deferred = null;
    emit();
    clearInstallFlag();
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

/** True when the browser offered an install prompt that has not been used yet. */
export function useCanInstall() {
  const [can, setCan] = useState(!!deferred);
  useEffect(() => {
    listeners.add(setCan);
    return () => {
      listeners.delete(setCan);
    };
  }, []);
  return can;
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  const ios = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

/**
 * Why the browser has not offered an install prompt yet.
 *
 * Chrome is deliberately conservative: it withholds `beforeinstallprompt` until
 * the app meets its installability criteria *and* it has seen enough engagement,
 * and it never offers it inside an iframe. Every one of those cases used to end
 * with the Start menu simply hiding "Install this PC", which reads as "this app
 * cannot be installed" when the truth is usually "not yet, or not here".
 * The menu now shows the entry and explains which case it is.
 */
export type InstallBlocker =
  /** No prompt yet, but the app does meet the criteria — Chrome is waiting on engagement. */
  | "pending"
  /** Running inside a frame: browsers do not install frameless-hosted apps. */
  | "framed"
  /** Already running as an installed app. */
  | "installed"
  /** A real blocker: no service worker, or no manifest, or an insecure origin. */
  | "unsupported";

export function installBlocker(): InstallBlocker {
  if (typeof window === "undefined") return "unsupported";
  if (isStandalone()) return "installed";
  if (window.self !== window.top) return "framed";
  if (!window.isSecureContext) return "unsupported";
  if (!("serviceWorker" in navigator)) return "unsupported";
  return "pending";
}

/** Where the browser's own install UI lives, per engine. */
export function installHint(): string {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/Firefox\//.test(ua)) return "Use the address bar's page-actions menu and choose Install.";
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return "Use Share, then Add to Home Screen.";
  return "Use the install icon in the address bar, or the browser menu (⋮) → Install Windows 7 Ultimate.";
}

/** Runs the browser's install prompt. Resolves to the user's choice. */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferred) return "unavailable";
  const ev = deferred;
  deferred = null;
  emit();
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome;
}

/**
 * The install flag lives in localStorage rather than the event alone: the
 * `source=pwa` query parameter and `display-mode` are the only other signals,
 * and neither survives a browser that installs silently. Read as "(simulated)
 * installed" — the real state is `isStandalone()`.
 */
const FLAG = "win7.pwa.installed";

export function markInstallFlag() {
  try {
    localStorage.setItem(FLAG, "1");
  } catch {
    /* storage blocked */
  }
}
export function clearInstallFlag() {
  try {
    localStorage.removeItem(FLAG);
  } catch {
    /* storage blocked */
  }
}
export function hasInstallFlag() {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

/**
 * Registers /sw.js once the window has loaded, and makes sure a new deploy
 * actually replaces the running one.
 *
 * Three things keep the site from freezing on an old build:
 *
 * 1. the registration URL carries the build stamp, so a new deploy is a URL the
 *    browser has never seen and it installs the new worker instead of comparing
 *    bytes with the old one;
 * 2. `updateViaCache: "none"` stops the HTTP cache from answering the worker
 *    script request, and `registration.update()` is called on every load — a
 *    tab left open for a week still notices the next deploy;
 * 3. the new worker calls `skipWaiting()`/`clients.claim()`, so it takes over
 *    immediately; when control changes under a page that was already running,
 *    that page reloads itself exactly once to pick up the new chunks.
 *
 * The reload is skipped for the very first install (there is nothing older to
 * replace) and guarded by a session flag, so a broken deploy cannot reload-loop.
 */
export function registerServiceWorker() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production") return;
  const v = process.env.NEXT_PUBLIC_BUILD_ID || "1";
  const url = `${BASE}/sw.js?base=${encodeURIComponent(BASE)}&v=${encodeURIComponent(v)}`;

  /* Was this page already controlled by a worker when it loaded? If not, the
     first `controllerchange` is the initial install, not an update. */
  const hadController = !!navigator.serviceWorker.controller;
  const RELOAD_KEY = "win7.sw.reloaded";

  if (hadController) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      let seen = "";
      try {
        seen = sessionStorage.getItem(RELOAD_KEY) || "";
      } catch {
        /* storage blocked */
      }
      if (seen === v) return;
      try {
        sessionStorage.setItem(RELOAD_KEY, v);
      } catch {
        /* storage blocked */
      }
      window.location.reload();
    });
  }

  const go = () => {
    navigator.serviceWorker
      .register(url, { scope: `${BASE}/`, updateViaCache: "none" })
      .then((reg) => {
        /* A worker that is already installed but waiting on an old page must be
           promoted, and the update check must not be served from HTTP cache. */
        reg.waiting?.postMessage("skip-waiting");
        reg.update().catch(() => {});
      })
      .catch(() => {
        /* private mode / blocked storage: the app still runs online */
      });
  };
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
}

/** Mounts the whole PWA lifecycle. Rendered once by the shell. */
export function usePwa() {
  const canInstall = useCanInstall();
  useEffect(() => {
    registerServiceWorker();
    return installPwaListener();
  }, []);
  return { canInstall };
}
