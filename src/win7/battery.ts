"use client";
import { useEffect, useState } from "react";
/**
 * Does the device running the simulator have a battery?
 *
 * Windows 7 shows the battery meter, the battery flyout, the battery alarms and
 * the "On battery"/"Plugged in" line in Power Options **only on hardware that
 * has a battery**. A desktop with no battery has no battery icon at all: the
 * system tray shows the power icon for a laptop and nothing for a tower.
 *
 * The simulator used to draw the battery icon and the battery settings
 * unconditionally, so a desktop PC — the usual case — was shown a laptop's UI.
 * The question is answered from the device, not hard-coded:
 *
 *   1. `navigator.getBattery()` where the browser has it (Chromium);
 *   2. `navigator.connection.type === "wifi"`/the UA as a coarse fallback for
 *      engines without the API;
 *   3. a manual override in Power Options, because a battery-less laptop
 *      (battery removed, or a VM) still needs the UI, and a desktop with a UPS
 *      may want it.
 *
 * Everything is read lazily and cached; `subscribe()` pushes changes so the
 * tray and Power Options update together instead of disagreeing.
 */

export type BatteryState = {
  /** true when the device reports a battery and it is present */
  present: boolean;
  /** 0–100, or null when unknown */
  level: number | null;
  charging: boolean | null;
  /** how `present` was decided, for the Power Options explanation */
  source: "api" | "guess" | "override";
};

/** `null` = ask the device; `true`/`false` = the user overrode it. */
const OVERRIDE_KEY = "win7.power.batteryOverride";

const listeners = new Set<(s: BatteryState) => void>();
let cached: BatteryState = { present: false, level: null, charging: null, source: "guess" };
let started = false;

type BatteryManager = EventTarget & { level: number; charging: boolean };
type NavWithBattery = Navigator & { getBattery?: () => Promise<BatteryManager> };

export function batteryOverride(): boolean | null {
  try {
    const v = localStorage.getItem(OVERRIDE_KEY);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
}

export function setBatteryOverride(v: boolean | null) {
  try {
    if (v === null) localStorage.removeItem(OVERRIDE_KEY);
    else localStorage.setItem(OVERRIDE_KEY, v ? "1" : "0");
  } catch {
    /* storage blocked */
  }
  if (applyOverride()) return;
  void probe();
}

function emit() {
  listeners.forEach((l) => l(cached));
}

export function batteryState(): BatteryState {
  return cached;
}

/** Subscribe to changes; fires immediately with the current state. */
export function subscribe(fn: (s: BatteryState) => void) {
  listeners.add(fn);
  fn(cached);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * A coarse guess for browsers without the Battery Status API.
 *
 * There is no reliable way to tell a laptop from a desktop from the UA, so this
 * only claims a battery when the browser says it is on a battery-powered
 * network class, which is the sign the platform itself uses. Everything else
 * reports "no battery", which is the safe default: showing a battery on a
 * desktop is the bug being fixed, and a user whose laptop is misdetected can
 * turn the battery UI on in Power Options.
 */
function guessPresent(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: { type?: string } }).connection;
  if (conn?.type && ["wifi", "cellular", "bluetooth", "ethernet"].includes(conn.type)) {
    return conn.type !== "ethernet";
  }
  /* iPadOS reports itself as a Mac; a touch-first Mac is a laptop or tablet. */
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true;
  return false;
}

/**
 * A manual override is read synchronously and re-read on every probe, because it
 * must win over whatever the device claims: the choice is the user's, and a
 * setting that only takes effect after an await is a setting that appears not to
 * work for a frame or two.
 */
function applyOverride(): boolean {
  const override = batteryOverride();
  if (override === null) return false;
  cached = { present: override, level: override ? cached.level : null, charging: override ? cached.charging : null, source: "override" };
  emit();
  return true;
}

/** Ask the device, store the answer, and notify everyone. */
export async function probe() {
  if (applyOverride()) return cached;
  const nav = navigator as NavWithBattery;
  if (typeof nav !== "undefined" && typeof nav.getBattery === "function") {
    try {
      const bm = await nav.getBattery();
      /*
       * A resolved manager does **not** mean the device has a battery. Desktop
       * Chromium implements the Battery Status API on machines with no battery
       * at all, and reports the only state it can: 100 %, charging, infinite
       * time remaining. Treating that as "a battery is present" is what kept the
       * meter on a desktop tower — the exact bug this module exists to fix.
       *
       * The API can therefore only ever *raise* a doubt: full, plugged in and
       * never discharging is indistinguishable from a laptop on mains, so it is
       * treated as "no battery here" unless the platform declares itself
       * battery-powered. A laptop is identified from the platform signals
       * instead, and a wrong guess is one setting away from being corrected.
       */
      const onMains = bm.charging && bm.level >= 0.999;
      const declared = guessPresent();
      if (onMains && !declared) {
        cached = { present: false, level: null, charging: null, source: "api" };
        emit();
        return cached;
      }
      const apply = () => {
        /* an override can arrive after the listeners are attached */
        if (applyOverride()) return;
        const stillMains = bm.charging && bm.level >= 0.999;
        if (stillMains && !guessPresent()) {
          cached = { present: false, level: null, charging: null, source: "api" };
          emit();
          return;
        }
        cached = {
          present: true,
          level: Math.round(bm.level * 100),
          /* charging:false means the pack is discharging, which is real state */
          charging: bm.charging,
          source: "api",
        };
        emit();
      };
      apply();
      /* The API is live: charge and plug state change while the page is open. */
      bm.addEventListener("levelchange", apply);
      bm.addEventListener("chargingchange", apply);
      return cached;
    } catch {
      /* the API exists but was refused (permissions policy) — fall through */
    }
  }
  cached = { present: guessPresent(), level: null, charging: null, source: "guess" };
  emit();
  return cached;
}

/** React hook: the live battery state, re-rendering on change. */
export function useBattery(): BatteryState {
  const [state, setState] = useState<BatteryState>(cached);
  useEffect(() => subscribe(setState), []);
  return state;
}

/** Start watching once, from the shell. */
export function startBatteryWatch() {
  if (started || typeof window === "undefined") return;
  started = true;
  void probe();
}

/** The charge to show, preferring the live device reading. */
export function effectiveBattery(fallbackLevel: number, fallbackCharging: boolean) {
  return {
    level: cached.level ?? fallbackLevel,
    charging: cached.charging ?? fallbackCharging,
  };
}
