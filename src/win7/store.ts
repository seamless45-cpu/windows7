import { useSyncExternalStore } from "react";
import { APPS } from "./registry";
import { seedFs, WALLPAPERS } from "./data";
import { snd, playSys, SCHEMES, isScheme, clearCache, preload, startBlueScreenStutter } from "./sound";
import { bugcheckText, logEvent, EVENT_IDS, type StopCode } from "./kernel";

/* ------------------------------------------------------------------ types */
export interface FsNode {
  id: string;
  name: string;
  type: "folder" | "file";
  parent: string | null;
  content?: string;
  size: number;
  created: number;
  modified: number;
  trash?: { from: string; at: number } | null;
  hidden?: boolean;
  letter?: string;
  label?: string;
  total?: number;
  free?: number;
  meta?: { artist?: string; album?: string; len?: number };
}
export type Fs = Record<string, FsNode>;

export interface MenuItem {
  label?: string;
  sep?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  checked?: boolean;
  radio?: boolean;
  sub?: MenuItem[];
  bold?: boolean;
  icon?: string;
  shortcut?: string;
}

export interface User { name: string; pic: string; pass?: string; admin: boolean }
export interface GadgetInst {
  id: string;
  type: string;
  x: number;
  y: number;
  top?: boolean;
  /** per-gadget options set from the gadget's Options dialog */
  opts?: { seconds?: boolean; tint?: string; tz?: number; folder?: string; every?: number; feed?: string; city?: string; unit?: "C" | "F" };
}
export interface Installed { id: string; name: string; publisher: string; size: string; date: string; version: string }

export interface Settings {
  theme: "aero" | "basic" | "classic" | "hc";
  wallpaper: string;
  wpPos: "fill" | "fit" | "stretch" | "tile" | "center";
  /** play the audio of a video background (desktop slideshow sound) */
  wpSound: boolean;
  colorKey: string;
  transparency: boolean;
  intensity: number;
  soundScheme: string;
  /** the Sounds tab's "Play Windows Startup sound" checkbox */
  playStartupSound: boolean;
  screensaver: "none" | "bubbles" | "ribbons" | "photos" | "blank" | "mystify" | "text3d" | "bluescreen" | "mystify2";
  /** Bubbles: the count, size and the two colours Windows lets you pick */
  ssBubbles: { count: number; size: number; shadow: boolean; colors: string[] };
  /** Ribbons: number of ribbons and how long their trails are */
  ssRibbons: { count: number; trail: number };
  /** Photos: how long each picture stays up */
  ssPhotos: { every: number; shuffle: boolean };
  /** BlueScreen (.scr): the stop code and the reboot/chkdsk simulation */
  ssBsod: BsodCfg;
  /** 3D Text screen saver: the words, font size and spin speed */
  ssText: string;
  ssText3D: { text: string; size: number; spin: number; surface: "solid" | "texture" | "reflective"; font: string };
  ssPassword: boolean;
  ssWait: number;
  showIcons: boolean;
  iconSize: "large" | "medium" | "small";
  sysIcons: Record<string, boolean>;
  autoArrange: boolean;
  alignGrid: boolean;
  resolution: string;
  dpi: number;
  pointer: "aero" | "large" | "black";
  trails: boolean;
  /** pointer speed (1-11) and the "Enhance pointer precision" checkbox */
  pointerSpeed: number;
  pointerPrecision: boolean;
  snapTo: boolean;
  hidePointer: boolean;
  ptrLocate: boolean;
  /** lines per wheel notch (0 = one screen) */
  wheelLines: number;
  wheelHorz: number;
  /** Sound > Communications: none | 80 | 50 | mute */
  commActivity: "none" | "80" | "50" | "mute";
  /** up to two additional clocks: offset in minutes, 0 = off */
  extraClocks: Record<number, number>;
  extraClockNames: Record<number, string>;
  ntpServer: string;
  lastSync: number;
  homeLocation: string;
  displayLanguage: string;
  keyClick: boolean;
  users: User[];
  currentUser: string;
  volume: number;
  muted: boolean;
  taskbar: { lock: boolean; autohide: boolean; small: boolean; pos: "bottom" | "top" | "left" | "right"; combine: "always" | "never"; peek: boolean; bars: TaskbarBar[] };
  pinned: string[];
  recent: string[];
  gadgets: GadgetInst[];
  clock24: boolean;
  tz: number | null;
  region: string;
  /** batteryLevel is the simulated charge, charging whether it is on AC */
  power: { plan: string; display: number; sleep: number; batteryLevel?: number; charging?: boolean;
    /** hiberfil.sys exists (powercfg /hibernate on) so the power menu shows Hibernate */
    hibernate: boolean;
    /** "hybrid" writes the hiberfile before sleeping, as Windows does on a desktop */
    hybridSleep: boolean;
    /** idle minutes before hibernating (0 = never); Windows 7 default is 180 */
    hibernateAfter: number;
  };
  firewall: boolean;
  autoUpdate: string;
  uac: "always" | "default" | "never";
  folder: {
    showHidden: boolean; showExt: boolean; preview: boolean; details: boolean; navPane: boolean;
    /** single-click or double-click to open */ openDouble: boolean;
    searchContent: boolean; searchSubfolders: boolean; searchNatural: boolean; searchHidden: boolean;
    alwaysIcons: boolean; tips: boolean; compact: boolean;
  };
  ie: { home: string; favs: { title: string; url: string }[]; history: string[] };
  installed: Installed[];
  hiddenTray: string[];
  defaults: Record<string, string>;
  highContrastText: boolean;
  /** ClearType font smoothing (Control Panel → Display → Adjust ClearType text) */
  clearType: boolean;
  deviceDisabled: string[];
  wpShuffle: boolean;
  wpInterval: number;
  /** Aero Snap: dragging a window to an edge tiles it (Win 7, on by default) */
  aeroSnap: boolean;
  shake: boolean;
  aero: { animations: boolean; shadows: boolean; taskbarAnim: boolean; smoothScroll: boolean };
  recentDocs: { id: string; app: string; at: number }[];
}

export interface Win {
  id: string;
  app: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  min: boolean;
  max: boolean;
  z: number;
  props: any;  
  snap?: "l" | "r" | "v" | null;
  prev?: { x: number; y: number; w: number; h: number } | null;
  progress?: number | null;
  closing?: boolean;
  modal?: boolean;
  /** true while a maximize/snap/restore animation is running */
  changing?: boolean;
}

/** One window as it is written to the session snapshot (see `saveSession`). */
export interface SavedWin {
  app: string; title: string;
  x: number; y: number; w: number; h: number;
  min: boolean; max: boolean;
  snap?: "l" | "r" | "v" | null;
  props?: unknown;
  z: number;
}
/** The last desktop session, kept in localStorage so a reload does not lose it. */
export interface SavedSession {
  user: string;
  at: number;
  windows: SavedWin[];
  focus: string | null;
}

export interface Notif { id: number; title: string; text: string; icon: string; time: number }
/** taskbar toolbars, in the order they are added */
export type TaskbarBar = "address" | "links" | "desktop" | "quicklaunch";
export const TASKBAR_BAR_IDS: TaskbarBar[] = ["address", "links", "desktop", "quicklaunch"];

export type Power =
  | "boot" | "login" | "welcome" | "desktop" | "locked" | "lockedsecure"
  | "shuttingdown" | "off" | "sleep" | "restarting" | "logoff" | "hibernating" | "resuming";

export interface State {
  settings: Settings;
  fs: Fs;
  iconPos: Record<string, { x: number; y: number }>;
  windows: Win[];
  focus: string | null;
  clipboard: { ids: string[]; mode: "copy" | "cut" } | null;
  power: Power | "bsod";
  /** set when the kernel bug-checked, so the blue screen can name the stop code */
  crash: { stop: string; driver?: string; text: string; params: string[] } | null;
  /** diagnostics: force a driver to fail on the next boot (Control Panel) */
  brokenDriver: string | null;
  safeMode: boolean;
  startOpen: boolean;
  flyout: null | "clock" | "volume" | "network" | "action" | "overflow" | "battery";
  peek: null | "all" | string;
  desktopShown: boolean;
  hiddenIds: string[];
  notifications: Notif[];
  balloon: Notif | null;
  menu: { x: number; y: number; items: MenuItem[] } | null;
  altTab: { idx: number; ids: string[] } | null;
  mag: { on: boolean; level: number };
  screen: { w: number; h: number };
  runDialog: boolean;
  screensaverOn: boolean;
  /** a full-screen "event" the user started from a program and ends from its own
   *  bubble control (Lightning Tap Tap). It owns the screen like a screen saver
   *  but is not on a timer and does not lock. */
  event: "lightning" | null;
  rev: number;
  flip: { ids: string[]; idx: number } | null;
  taskbarIdx: number | null;
  jumplist: { app: string; x: number; y: number; pinned: string[] } | null;
  altTabHover: string | null;
  windowIds: string[];
  notifyToast: { title: string; text: string; icon: string; at: number } | null;
  /** full-screen fade overlay: "out" fades to black, "in" fades back */
  fade: { mode: "out" | "in"; token: number } | null;
  /** cross-fade the desktop when the theme changes */
  /** has a user session ever been started since this page loaded? */
  everLoggedIn: boolean;
  /** hiberfil.sys holds a saved session, so powering on must resume rather than cold boot */
  hibernated: boolean;
  /** Windows 7's "Welcome"->desktop dissolve: how far through the logon transition we are */
  logonStage: "none" | "welcome" | "fade";
  /** where Ctrl+Alt+Del was pressed from, so Cancel can go back there */
  secureFrom: Power | null;
}

/* --------------------------------------------------------------- defaults */
export const DEFAULTS: Settings = {
  theme: "aero",
  wallpaper: "win7",
  wpPos: "fill",
  wpSound: false,
  colorKey: "sky",
  transparency: true,
  intensity: 50,
  soundScheme: "Windows Default",
  playStartupSound: true,
  screensaver: "none",
  ssBubbles: { count: 28, size: 60, shadow: true, colors: ["#8fd0ff", "#ffffff", "#ffd28f"] },
  ssRibbons: { count: 4, trail: 0.06 },
  ssPhotos: { every: 6, shuffle: true },
  ssBsod: { stop: "random", simulateBoot: true, cycle: 15, restart: true },
  ssWait: 10,
  ssPassword: true,
  ssText: "Windows 7",
  ssText3D: { text: "Windows 7", size: 72, spin: 40, surface: "reflective", font: "Segoe UI Light" },
  showIcons: true,
  iconSize: "medium",
  sysIcons: { computer: true, user: true, network: true, recycle: true, cpanel: true },
  autoArrange: false,
  alignGrid: true,
  resolution: "native",
  dpi: 100,
  pointer: "aero",
  trails: false,
  pointerSpeed: 6,
  pointerPrecision: true,
  snapTo: false,
  hidePointer: true,
  ptrLocate: false,
  wheelLines: 3,
  wheelHorz: 3,
  commActivity: "80",
  extraClocks: { 1: 0, 2: 0 },
  extraClockNames: { 1: "", 2: "" },
  ntpServer: "time.windows.com",
  lastSync: 0,
  homeLocation: "United States",
  displayLanguage: "English (United States)",
  keyClick: false,
  users: [
    { name: "User", pic: "flower", admin: true },
    { name: "Guest", pic: "star", admin: false },
  ],
  currentUser: "User",
  volume: 60,
  muted: false,
  taskbar: { lock: true, autohide: false, small: false, pos: "bottom", combine: "always", peek: true, bars: [] as TaskbarBar[] },
  pinned: ["ie", "explorer", "wmp"],
  recent: ["notepad", "paint", "calc"],
  gadgets: [
    { id: "g1", type: "clock", x: -190, y: 20 },
    { id: "g2", type: "cpu", x: -190, y: 190 },
  ],
  clock24: false,
  tz: null,
  region: "en-US",
  power: { plan: "balanced", display: 10, sleep: 30, batteryLevel: 100, charging: true, hibernate: true, hybridSleep: false, hibernateAfter: 180 },
  firewall: true,
  autoUpdate: "auto",
  uac: "default",
  folder: { showHidden: false, showExt: true, preview: false, details: true, navPane: true, openDouble: true, searchContent: true, searchSubfolders: true, searchNatural: false, searchHidden: false, alwaysIcons: false, tips: true, compact: false },
  ie: { home: "about:home", favs: [{ title: "Windows Live", url: "about:home" }, { title: "Wikipedia", url: "https://en.m.wikipedia.org" }, { title: "Bing", url: "about:bing" }], history: [] },
  installed: [
    { id: "ie8", name: "Windows Internet Explorer 8", publisher: "Microsoft Corporation", size: "—", date: "7/14/2009", version: "8.0.7600" },
    { id: "wmp12", name: "Windows Media Player 12", publisher: "Microsoft Corporation", size: "—", date: "7/14/2009", version: "12.0.7600" },
    { id: "net", name: "Microsoft .NET Framework 3.5 SP1", publisher: "Microsoft Corporation", size: "38.2 MB", date: "7/14/2009", version: "3.5.30729" },
    { id: "vc", name: "Microsoft Visual C++ 2008 Redistributable", publisher: "Microsoft Corporation", size: "592 KB", date: "7/14/2009", version: "9.0.30729" },
  ],
  hiddenTray: ["net-tools"],
  defaults: { browser: "ie", music: "wmp", photos: "photos", text: "notepad", email: "none" },
  highContrastText: false,
  clearType: true,
  deviceDisabled: [],
  wpShuffle: false,
  wpInterval: 30,
  aeroSnap: true,
  shake: true,
  // `taskbarAnim` is Windows 7's "Animate controls and elements inside windows".
  // It is off by default in this build: every menu, panel, flyout and taskbar
  // button changes state instantly, which is the "remove animations on the
  // taskbar / start menu" behaviour. The window min/max flights are the separate
  // `animations` flag and stay on.
  aero: { animations: true, shadows: true, taskbarAnim: false, smoothScroll: true },
  recentDocs: [],
};

export const view = { scale: 1 };
export let locale = "en-US";

/* --------------------------------------------------------------- storage */
export function lsGet<T>(k: string, d: T): T {
  try {
    if (typeof localStorage === "undefined") return d;
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
}
export function lsSet(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------------------------- state sanitisation
 * Saved settings come from localStorage, which may hold values written by an
 * older build of the simulation, a half-finished write, or a manually edited
 * entry. A single unexpected value (e.g. an unknown icon size) used to throw
 * while the shell mounted and left the user with a black screen, so every
 * persisted setting is validated here and falls back to its default.
 */
const oneOf = <T extends string | number>(v: unknown, allowed: readonly T[], fb: T): T =>
  (allowed as readonly unknown[]).includes(v) ? (v as T) : fb;
const bool = (v: unknown, fb: boolean): boolean => (typeof v === "boolean" ? v : fb);
const num = (v: unknown, fb: number, min = -Infinity, max = Infinity): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;
const str = (v: unknown, fb: string): string => (typeof v === "string" && v.length ? v : fb);
const arr = <T,>(v: unknown, fb: T[]): T[] => (Array.isArray(v) ? (v as T[]) : fb);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strArr = (v: unknown, fb: string[] = []): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : fb);

export const THEMES = ["aero", "basic", "classic", "hc"] as const;
export const ICON_SIZES = ["large", "medium", "small"] as const;
export const WP_POSITIONS = ["fill", "fit", "stretch", "tile", "center"] as const;
export const SCREENSAVERS = ["none", "bubbles", "ribbons", "photos", "blank", "mystify", "text3d", "bluescreen", "mystify2"] as const;
/** Sysinternals' BlueScreen screen saver: what the simulated stop screen plays */
export interface BsodCfg {
  /** which stop code the saver shows, or "random" */
  stop: string;
  /** the boot/chkdsk screen between blue screens */
  simulateBoot: boolean;
  /** seconds each screen is held before the next one */
  cycle: number;
  /** reboot after the blue screen, the way the real .scr does with /crash */
  restart: boolean;
}
export const POINTERS = ["aero", "large", "black"] as const;
export const TASKBAR_SIDES = ["bottom", "top", "left", "right"] as const;
export const COMBINE_MODES = ["always", "never"] as const;
export const GADGET_TYPES_KNOWN = ["clock", "calendar", "cpu", "weather", "puzzle", "slideshow", "rss"] as const;

function sanitizeUsers(v: unknown): User[] {
  const list = arr<unknown>(v, []).filter((u): u is Record<string, unknown> => !!u && typeof u === "object");
  const users: User[] = list.map((u) => ({
    name: str(u.name, "User").slice(0, 40),
    pic: str(u.pic, "flower"),
    admin: bool(u.admin, false),
    ...(typeof u.pass === "string" && u.pass ? { pass: u.pass } : {}),
  }));
  const seen = new Set<string>();
  const unique = users.filter((u) => (seen.has(u.name.toLowerCase()) ? false : (seen.add(u.name.toLowerCase()), true)));
  return unique.length ? unique : DEFAULTS.users.map((u) => ({ ...u }));
}

function sanitizeGadgets(v: unknown): GadgetInst[] {
  return arr<unknown>(v, [])
    .filter((g): g is Record<string, unknown> => !!g && typeof g === "object")
    .map((g, i) => ({
      id: str(g.id, "g" + i),
      type: oneOf(g.type, GADGET_TYPES_KNOWN, "clock"),
      x: num(g.x, 0, -10000, 10000),
      y: num(g.y, 20, -10000, 10000),
      top: bool(g.top, false),
      opts: g.opts && typeof g.opts === "object" ? (g.opts as GadgetInst["opts"]) : undefined,
    }));
}

function sanitizeSettings(savedRaw: unknown): Settings {
  const saved = obj(savedRaw) as Partial<Settings>;
  const d = DEFAULTS;
  const taskbar = obj(saved.taskbar);
  const power = obj(saved.power);
  const folder = obj(saved.folder);
  const ieSaved = obj(saved.ie);
  const aero = obj(saved.aero);
  const o3 = obj(saved.ssText3D);
  const oB = obj(saved.ssBubbles);
  const oR = obj(saved.ssRibbons);
  const oP = obj(saved.ssPhotos);
  const oBs = obj(saved.ssBsod);
  const ec = obj(saved.extraClocks);
  const ecn = obj(saved.extraClockNames);
  const defaults = obj(saved.defaults);
  const sysIconsRaw = obj(saved.sysIcons);
  const sysIcons: Record<string, boolean> = { ...d.sysIcons };
  Object.keys(sysIcons).forEach((k) => { sysIcons[k] = bool(sysIconsRaw[k], true); });

  const users = sanitizeUsers(saved.users);
  const currentUser = users.some((u) => u.name === saved.currentUser) ? (saved.currentUser as string) : users[0].name;

  const installed = arr<unknown>(saved.installed, d.installed)
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x, i) => ({
      id: str(x.id, "pkg" + i),
      name: str(x.name, "Program"),
      publisher: str(x.publisher, "Unknown"),
      size: str(x.size, "—"),
      date: str(x.date, "—"),
      version: str(x.version, "1.0"),
    }));

  const wp = saved.wallpaper;
  const knownWp = WALLPAPERS.some((w) => w.key === wp);
  const wallpaper = typeof wp === "string" && (knownWp || wp.startsWith("fs:") || wp.startsWith("media:")) ? wp : d.wallpaper;

  const defaultsOut: Record<string, string> = { ...d.defaults };
  Object.keys(defaultsOut).forEach((k) => { defaultsOut[k] = str(defaults[k], defaultsOut[k]); });

  return {
    theme: oneOf(saved.theme, THEMES, d.theme),
    wallpaper,
    wpPos: oneOf(saved.wpPos, WP_POSITIONS, d.wpPos),
    wpSound: bool(saved.wpSound, d.wpSound),
    colorKey: str(saved.colorKey, d.colorKey),
    transparency: bool(saved.transparency, d.transparency),
    intensity: num(saved.intensity, d.intensity, 0, 100),
    // legacy saves stored "default"/"none"; the scheme names are Windows' own
    playStartupSound: bool(saved.playStartupSound, d.playStartupSound),
    soundScheme: saved.soundScheme === "none" ? "No Sounds"
      : isScheme(saved.soundScheme) ? saved.soundScheme
      : "Windows Default",
    screensaver: oneOf(saved.screensaver, SCREENSAVERS, d.screensaver),
    ssBubbles: {
      count: num(oB.count, d.ssBubbles.count, 3, 80),
      size: num(oB.size, d.ssBubbles.size, 12, 160),
      shadow: bool(oB.shadow, d.ssBubbles.shadow),
      colors: Array.isArray(oB.colors) && oB.colors.length >= 2 ? (oB.colors as unknown[]).filter((c): c is string => typeof c === "string").slice(0, 3) : d.ssBubbles.colors,
    },
    ssRibbons: { count: num(oR.count, d.ssRibbons.count, 1, 10), trail: num(oR.trail, d.ssRibbons.trail, 0.01, 0.4) },
    ssPhotos: { every: num(oP.every, d.ssPhotos.every, 1, 120), shuffle: bool(oP.shuffle, d.ssPhotos.shuffle) },
    ssBsod: {
      stop: str(oBs.stop, d.ssBsod.stop),
      simulateBoot: bool(oBs.simulateBoot, d.ssBsod.simulateBoot),
      cycle: num(oBs.cycle, d.ssBsod.cycle, 5, 600),
      restart: bool(oBs.restart, d.ssBsod.restart),
    },
    ssPassword: bool(obj(saved).ssPassword, d.ssPassword),
    ssText: str(obj(saved).ssText, d.ssText),
    ssText3D: {
      text: str(o3.text, d.ssText3D.text),
      size: num(o3.size, d.ssText3D.size, 12, 240),
      spin: num(o3.spin, d.ssText3D.spin, 0, 100),
      surface: oneOf(o3.surface, ["solid", "texture", "reflective"] as const, d.ssText3D.surface),
      font: str(o3.font, d.ssText3D.font),
    },
    ssWait: num(saved.ssWait, d.ssWait, 1, 240),
    showIcons: bool(saved.showIcons, d.showIcons),
    iconSize: oneOf(saved.iconSize, ICON_SIZES, d.iconSize),
    sysIcons,
    autoArrange: bool(saved.autoArrange, d.autoArrange),
    alignGrid: bool(saved.alignGrid, d.alignGrid),
    resolution: str(saved.resolution, d.resolution),
    dpi: num(saved.dpi, d.dpi, 100, 200),
    pointer: oneOf(saved.pointer, POINTERS, d.pointer),
    trails: bool(saved.trails, d.trails),
    pointerSpeed: num(saved.pointerSpeed, d.pointerSpeed, 1, 11),
    pointerPrecision: bool(saved.pointerPrecision, d.pointerPrecision),
    snapTo: bool(saved.snapTo, d.snapTo),
    hidePointer: bool(saved.hidePointer, d.hidePointer),
    ptrLocate: bool(saved.ptrLocate, d.ptrLocate),
    wheelLines: num(saved.wheelLines, d.wheelLines, 0, 100),
    wheelHorz: num(saved.wheelHorz, d.wheelHorz, 0, 100),
    commActivity: oneOf(saved.commActivity, ["none", "80", "50", "mute"] as const, d.commActivity),
    extraClocks: { 1: num(ec[1], 0, -720, 840), 2: num(ec[2], 0, -720, 840) },
    extraClockNames: { 1: str(ecn[1], ""), 2: str(ecn[2], "") },
    ntpServer: str(saved.ntpServer, d.ntpServer),
    lastSync: num(saved.lastSync, d.lastSync, 0, Number.MAX_SAFE_INTEGER),
    homeLocation: str(saved.homeLocation, d.homeLocation),
    displayLanguage: str(saved.displayLanguage, d.displayLanguage),
    keyClick: bool(saved.keyClick, d.keyClick),
    users,
    currentUser,
    volume: num(saved.volume, d.volume, 0, 100),
    muted: bool(saved.muted, d.muted),
    taskbar: {
      lock: bool(taskbar.lock, d.taskbar.lock),
      autohide: bool(taskbar.autohide, d.taskbar.autohide),
      small: bool(taskbar.small, d.taskbar.small),
      pos: oneOf(taskbar.pos, TASKBAR_SIDES, d.taskbar.pos),
      combine: oneOf(taskbar.combine, COMBINE_MODES, d.taskbar.combine),
      peek: bool(taskbar.peek, d.taskbar.peek),
      bars: (Array.isArray(taskbar.bars) ? taskbar.bars : d.taskbar.bars).filter((b: string) => (TASKBAR_BAR_IDS as string[]).includes(b)) as TaskbarBar[],
    },
    pinned: strArr(saved.pinned, d.pinned).filter((a) => !!APPS[a]),
    recent: strArr(saved.recent, d.recent).filter((a) => !!APPS[a]),
    gadgets: sanitizeGadgets(saved.gadgets),
    clock24: bool(saved.clock24, d.clock24),
    tz: typeof saved.tz === "number" && Number.isFinite(saved.tz) ? saved.tz : null,
    region: str(saved.region, d.region),
    power: {
      plan: str(power.plan, d.power.plan),
      display: num(power.display, d.power.display, 1, 240),
      sleep: num(power.sleep, d.power.sleep, 0, 600),
      hibernate: bool(power.hibernate, d.power.hibernate),
      hybridSleep: bool(power.hybridSleep, d.power.hybridSleep),
      hibernateAfter: num(power.hibernateAfter, d.power.hibernateAfter, 0, 1440),
      batteryLevel: num(power.batteryLevel, d.power.batteryLevel ?? 100, 0, 100),
      charging: bool(power.charging, d.power.charging ?? true),
    },
    firewall: bool(saved.firewall, d.firewall),
    autoUpdate: str(saved.autoUpdate, d.autoUpdate),
    uac: oneOf(saved.uac, ["always", "default", "never"] as const, d.uac),
    folder: {
      showHidden: bool(folder.showHidden, d.folder.showHidden),
      showExt: bool(folder.showExt, d.folder.showExt),
      preview: bool(folder.preview, d.folder.preview),
      details: bool(folder.details, d.folder.details),
      navPane: bool(folder.navPane, d.folder.navPane),
      openDouble: bool(folder.openDouble, d.folder.openDouble),
      searchContent: bool(folder.searchContent, d.folder.searchContent),
      searchSubfolders: bool(folder.searchSubfolders, d.folder.searchSubfolders),
      searchNatural: bool(folder.searchNatural, d.folder.searchNatural),
      searchHidden: bool(folder.searchHidden, d.folder.searchHidden),
      alwaysIcons: bool(folder.alwaysIcons, d.folder.alwaysIcons),
      tips: bool(folder.tips, d.folder.tips),
      compact: bool(folder.compact, d.folder.compact),
    },
    ie: {
      home: str(ieSaved.home, d.ie.home),
      favs: arr<unknown>(ieSaved.favs, d.ie.favs)
        .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
        .map((f) => ({ title: str(f.title, "Favorite"), url: str(f.url, "about:home") })),
      history: strArr(ieSaved.history, []),
    },
    installed,
    hiddenTray: strArr(saved.hiddenTray, d.hiddenTray),
    defaults: defaultsOut,
    highContrastText: bool(saved.highContrastText, d.highContrastText),
    clearType: bool(saved.clearType, d.clearType),
    deviceDisabled: strArr(saved.deviceDisabled, []),
    wpShuffle: bool(saved.wpShuffle, d.wpShuffle),
    wpInterval: num(saved.wpInterval, d.wpInterval, 1, 1440),
    aeroSnap: bool(saved.aeroSnap, d.aeroSnap),
    shake: bool(saved.shake, d.shake),
    aero: {
      animations: bool(aero.animations, d.aero.animations),
      shadows: bool(aero.shadows, d.aero.shadows),
      taskbarAnim: bool(aero.taskbarAnim, d.aero.taskbarAnim),
      smoothScroll: bool(aero.smoothScroll, d.aero.smoothScroll),
    },
    recentDocs: arr<unknown>(saved.recentDocs, [])
      .map((x) => obj(x))
      .filter((x) => typeof x.id === "string")
      .map((x) => ({ id: x.id as string, app: str(x.app, "notepad"), at: num(x.at, 0) })),
  };
}

/** The desktop needs at least a bootable C: drive; anything else is reseeded. */
function sanitizeFs(raw: unknown): Fs | null {
  const fs = obj(raw) as Fs;
  const keys = Object.keys(fs);
  if (!keys.length) return null;
  const root = fs["c"];
  if (!root || root.type !== "folder" || typeof root.name !== "string") return null;
  const ok = keys.every((k) => {
    const n = fs[k];
    return !!n && typeof n === "object" && typeof n.id === "string" && typeof n.name === "string" && (n.type === "file" || n.type === "folder");
  });
  return ok ? fs : null;
}

function sanitizeIconPos(raw: unknown): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  const src = obj(raw);
  Object.keys(src).forEach((k) => {
    const p = obj(src[k]);
    if (typeof p.x === "number" && typeof p.y === "number" && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      out[k] = { x: p.x, y: p.y };
    }
  });
  return out;
}

export function resetSettings() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("win7."))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

function init(): State {
  const settings = sanitizeSettings(lsGet<unknown>("win7.settings", {}));
  let fs = sanitizeFs(lsGet<unknown>("win7.fs.v1", null));
  if (!fs) {
    // first run, cleared storage, or a file system that cannot be read back
    fs = seedFs();
  }
  locale = settings.region;
  snd.vol = settings.volume / 100;
  snd.muted = settings.muted;
  snd.scheme = settings.soundScheme;
  snd.keyClick = settings.keyClick;
  /* Pick up the session that was open when this page was last closed. The boot
     sequence is deliberately skipped: a reload is not a reboot, and replaying
     the logo + kernel log + logon on every visit means the desktop is gone every
     time the tab is refreshed (or the service worker updates). A real boot —
     first run, Restart, Shut down, a crash — still goes through `power: "boot"`. */
  const saved = lsGet<unknown>("win7.session", null) as SavedSession | null;
  const back = saved && Array.isArray(saved.windows) ? restoreSession(saved) : null;
  const base: State = {
    settings,
    fs,
    iconPos: sanitizeIconPos(lsGet<unknown>("win7.icons", {})),
    windows: back?.windows ?? [],
    focus: back?.focus ?? null,
    clipboard: null,
    power: back ? "desktop" : "boot", // eslint-disable-line
    crash: null,
    brokenDriver: null,
    safeMode: false,
    startOpen: false,
    flyout: null,
    peek: null,
    desktopShown: false,
    hiddenIds: [],
    notifications: [],
    balloon: null,
    menu: null,
    altTab: null,
    mag: { on: false, level: 2 },
    screen: { w: 1280, h: 720 },
    runDialog: false,
    screensaverOn: false,
    event: null,
    rev: 0,
    flip: null,
    taskbarIdx: null,
    jumplist: null,
    altTabHover: null,
    windowIds: [],
    notifyToast: null,
    fade: null,
    everLoggedIn: false,
    hibernated: false,
    logonStage: "none",
    secureFrom: null,
  };
  if (back) base.everLoggedIn = true;
  return base;
}

/**
 * Rebuild `Win` records from a saved session.
 *
 * Windows that belong to an app that no longer exists are dropped rather than
 * restored as a blank frame, and geometry is clamped to the current viewport so
 * a session saved on a big screen does not come back off the edge of a small
 * one. Positions are restored exactly when they still fit, which is what the
 * user expects from a refresh.
 */
function restoreSession(s: SavedSession): { windows: Win[]; focus: string | null } | null {
  if (!s.user) return null;
  const maxW = typeof window === "undefined" ? 1280 : window.innerWidth;
  const maxH = typeof window === "undefined" ? 720 : window.innerHeight;
  const wins: Win[] = [];
  for (const w of s.windows.slice(0, 24)) {
    if (!w || !APPS[w.app]) continue;
    const reg = APPS[w.app];
    const width = Math.max(240, Math.min(w.w || reg.w || 640, maxW));
    const height = Math.max(160, Math.min(w.h || reg.h || 480, maxH));
    const x = Math.max(-width + 80, Math.min(w.x || 0, maxW - 80));
    const y = Math.max(0, Math.min(w.y || 0, maxH - 40));
    wins.push({
      id: w.app + "-restored-" + wins.length,
      app: w.app,
      title: w.title || reg.title,
      x, y, w: width, h: height,
      min: !!w.min,
      max: !!w.max,
      z: typeof w.z === "number" ? w.z : 10 + wins.length,
      props: w.props && typeof w.props === "object" ? w.props : {},
      snap: w.snap ?? null,
      prev: null,
    });
  }
  if (!wins.length) return null;
  /* the focused window keeps focus; if it is gone (or was minimised), the one
     that was in front does */
  const want = wins.find((w) => w.id === s.focus && !w.min);
  const top = [...wins].filter((w) => !w.min).sort((a, b) => a.z - b.z).pop();
  return { windows: wins, focus: (want ?? top ?? wins[wins.length - 1]).id };
}

export let state: State = init();
const listeners = new Set<() => void>();
let fsTimer: ReturnType<typeof setTimeout> | null = null;

export function getState() {
  return state;
}

export function setState(p: Partial<State> | ((s: State) => Partial<State>)) {
  const patch = typeof p === "function" ? p(state) : p;
  state = { ...state, ...patch };
  if ("settings" in patch) {
    lsSet("win7.settings", state.settings);
  }
  if ("iconPos" in patch) lsSet("win7.icons", state.iconPos);
  if ("fs" in patch) {
    if (fsTimer) clearTimeout(fsTimer);
    fsTimer = setTimeout(() => {
      if (!lsSet("win7.fs.v1", state.fs)) {
        notify({ title: "Disk full", text: "The browser storage quota is full. Recent changes may not be saved.", icon: "error" });
      }
    }, 350);
  }
  listeners.forEach((l) => l());
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => sel(state),
    () => sel(state)
  );
}

export function setSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  if (patch.region) locale = patch.region;
  if ("volume" in patch) snd.vol = settings.volume / 100;
  if ("muted" in patch) snd.muted = settings.muted;
  if ("soundScheme" in patch && patch.soundScheme !== state.settings.soundScheme) {
    snd.scheme = settings.soundScheme;
    clearCache();
    /* Windows plays the *new* scheme's "Windows Default" sting the moment you
       press Apply. This used to be on a 120 ms timer, which is exactly the kind
       of invented pause that makes a click feel ignored — and it also raced the
       preload, so the first time you changed scheme the sting could be missing
       its clip and play nothing at all. Play it now, then warm the rest. */
    playSys("default");
    preload();
  }
  if ("keyClick" in patch) snd.keyClick = settings.keyClick;
  // Applying a theme (or a wallpaper/colour that belongs to one) is a
  // cross-dissolve in DWM, not a jump cut.
  const themed = ("theme" in patch && patch.theme !== state.settings.theme)
    || ("wallpaper" in patch && patch.wallpaper !== state.settings.wallpaper)
    || ("colorKey" in patch && patch.colorKey !== state.settings.colorKey);
  /* The cross-dissolve itself is owned by <ThemeMix/>, which keys off the
     wallpaper/theme values and unmounts when its own transition ends. There
     used to be a `themeMix` timestamp here with a matching timer to clear it,
     but nothing ever read it: two timers doing bookkeeping for a transition
     that is already self-limiting. */
  void themed;
  setState({ settings });
}

/* ------------------------------------------------------- session snapshot */
const SESSION_KEY = "win7.session";

/**
 * Write the current desktop to localStorage.
 *
 * Called from a single subscription in `Shell` whenever the window list
 * changes, plus on `pagehide` so a tab that is closed or refreshed still comes
 * back the way it was. It is deliberately *not* a store side effect: it must not
 * run on every keystroke in a Notepad window, only when the set of windows or
 * their geometry changes.
 *
 * Apps are responsible for a window's `props`; `title` is captured so a
 * restored Explorer shows the folder it was showing.
 */
export function saveSession() {
  if (state.power !== "desktop") return;
  const windows: SavedWin[] = state.windows.map((w) => ({
    app: w.app, title: w.title,
    x: w.x, y: w.y, w: w.w, h: w.h,
    min: w.min, max: w.max,
    snap: w.snap ?? null,
    props: w.props ?? undefined,
    z: w.z,
  }));
  lsSet(SESSION_KEY, {
    user: state.settings.currentUser,
    at: Date.now(),
    windows,
    focus: state.focus,
  } satisfies SavedSession);
}

/** Forget the saved session: the next load must boot, not resume. */
export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage blocked */
  }
}

export function resetAll() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith("win7.")).forEach((k) => localStorage.removeItem(k));
  } catch {}
  location.reload();
}

/* --------------------------------------------------------------- helpers */
let uidSeq = 0;
export const uid = () => "n" + Date.now().toString(36) + (uidSeq++).toString(36) + Math.floor(Math.random() * 1e4).toString(36);
export const extOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
};
export const baseOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
};

export function fmtSize(b: number): string {
  if (b <= 0) return "0 KB";
  if (b < 1024) return "1 KB";
  return Math.ceil(b / 1024).toLocaleString("en-US") + " KB";
}
export function fmtBig(b: number): string {
  if (b >= 1e9) return (b / 1e9).toFixed(1) + " GB";
  if (b >= 1e6) return (b / 1e6).toFixed(1) + " MB";
  if (b >= 1e3) return (b / 1e3).toFixed(1) + " KB";
  return b + " bytes";
}
export function fmtDate(ts: number): string {
  return new Date(ts).toLocaleString(locale, { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const KINDS: Record<string, string> = {
  txt: "Text Document", log: "Text Document", ini: "Configuration settings", rtf: "Rich Text Document", doc: "Microsoft Word Document", html: "HTML Document", htm: "HTML Document",
  jpg: "JPEG image", jpeg: "JPEG image", png: "PNG image", bmp: "Bitmap image", gif: "GIF image", svg: "SVG image", mp3: "MP3 Format Sound", wma: "Windows Media audio file", wav: "Wave Sound",
  wmv: "Windows Media video file", mp4: "MP4 Video", webm: "WebM Video", exe: "Application", lnk: "Shortcut", zip: "Compressed (zipped) Folder", iso: "Disc Image File", ttf: "TrueType font file", dll: "Application extension", bat: "Windows Batch File",
};
export function kindOf(n: FsNode): string {
  if (n.type === "folder") return n.parent === null ? "Local Disk" : "File folder";
  const e = extOf(n.name);
  return KINDS[e] || (e ? e.toUpperCase() + " File" : "File");
}

export function pathOf(id: string, fs: Fs = state.fs): string {
  const parts: string[] = [];
  let n: FsNode | undefined = fs[id];
  while (n) {
    parts.unshift(n.parent === null ? n.letter || n.name : n.name);
    n = n.parent ? fs[n.parent] : undefined;
  }
  return parts.join("\\") + (parts.length === 1 ? "\\" : "");
}

/* ------------------------------------------------------------------ libraries
 * A Windows 7 library is a virtual folder that gathers real folders from
 * anywhere on the disk. The four the OS ships with are always there; the user
 * can add folders to one, pick its default save location, or make a new
 * library of their own.
 */
export interface LibraryDef { id: string; name: string; folder: string }

const DEFAULT_LIBRARIES: LibraryDef[] = [
  { id: "lib-docs", name: "Documents", folder: "docs" },
  { id: "lib-music", name: "Music", folder: "music" },
  { id: "lib-pics", name: "Pictures", folder: "pics" },
  { id: "lib-vids", name: "Videos", folder: "vids" },
];

/**
 * The Libraries root. Windows 7 keeps user libraries in
 * `%USERPROFILE%\Libraries`, so the shell creates that folder lazily the first
 * time a custom library is made.
 */
function ensureLibrariesRoot(): string {
  if (state.fs["libraries"]) return "libraries";
  const id = "libraries";
  setState({ fs: { ...state.fs, [id]: { id, name: "Libraries", type: "folder", parent: "home", size: 0, created: Date.now(), modified: Date.now() } } });
  return id;
}

/** The four libraries Windows ships with, then any the user created. */
export function userLibs(): LibraryDef[] {
  const custom = (lsGet<LibraryDef[]>("win7.libs", []) || []).filter((l) => l && l.folder && state.fs[l.folder]);
  return [...DEFAULT_LIBRARIES, ...custom];
}

/** True when the folder id is a library rather than a plain folder. */
export function isLibraryFolderId(id: string): boolean {
  return userLibs().some((l) => l.folder === id);
}

/** Extra folders gathered by a library, on top of its own folder. */
export function libraryFolders(libFolderId: string): string[] {
  const m = lsGet<Record<string, string[]>>("win7.libinc", {}) || {};
  return (m[libFolderId] || []).filter((id) => state.fs[id]);
}

/** "Include a folder..." — adds a real folder to the library's view. */
export function addFolderToLibrary(libFolderId: string, folderId?: string) {
  const pick = (id: string) => {
    const m = lsGet<Record<string, string[]>>("win7.libinc", {}) || {};
    const cur = m[libFolderId] || [];
    if (cur.includes(id)) return;
    lsSet("win7.libinc", { ...m, [libFolderId]: [...cur, id] });
    notify({ title: "Library", text: `${state.fs[id]?.name || id} was added to the library.`, icon: "info" });
    setState({ fs: { ...state.fs } });
  };
  if (folderId) return pick(folderId);
  openApp("filedlg", {
    mode: "open",
    title: "Include Folder",
    start: "c",
    onDone: (id: string | null) => { if (id && state.fs[id]?.type === "folder") pick(id); },
  }, { title: "Include Folder", w: 640, h: 440 });
}

/** "Set as default save location". */
export function setLibraryDefault(libFolderId: string) {
  lsSet("win7.libdefault." + libFolderId, true);
  notify({ title: "Library", text: "The default save location was updated.", icon: "info" });
}

export function isCustomLibrary(folderId: string): boolean {
  return !DEFAULT_LIBRARIES.some((l) => l.folder === folderId);
}

/** "Restore default libraries" — only custom libraries can be removed. */
export function removeLibrary(folderId: string) {
  const custom = (lsGet<LibraryDef[]>("win7.libs", []) || []).filter((l) => l.folder !== folderId);
  lsSet("win7.libs", custom);
  setState({ fs: { ...state.fs } });
}

export function newLibrary(name: string): string {
  const root = ensureLibrariesRoot();
  const folder = mkdir(root, name);
  const custom = lsGet<LibraryDef[]>("win7.libs", []) || [];
  lsSet("win7.libs", [...custom, { id: "lib-" + folder, name, folder }]);
  return folder;
}

export function children(id: string, fs: Fs = state.fs): FsNode[] {
  return Object.values(fs).filter((n) => n.parent === id && !n.trash);
}
export function trashed(fs: Fs = state.fs): FsNode[] {
  return Object.values(fs).filter((n) => n.trash);
}
export function isDesc(fs: Fs, id: string, anc: string): boolean {
  let n: FsNode | undefined = fs[id];
  while (n) {
    if (n.id === anc) return true;
    n = n.parent ? fs[n.parent] : undefined;
  }
  return false;
}
export function resolvePath(p: string, cwd?: string, fs: Fs = state.fs): string | null {
  let str = p.trim().replace(/\//g, "\\").replace(/^"|"$/g, "");
  if (!str) return cwd || null;
  let cur: string | null = cwd || null;
  const m = /^([a-zA-Z]:)(.*)$/.exec(str);
  if (m) {
    const dr = Object.values(fs).find((n) => n.parent === null && n.letter?.toLowerCase() === m[1].toLowerCase());
    if (!dr) return null;
    cur = dr.id;
    str = m[2];
  } else if (str.startsWith("\\")) {
    let r: string | null = cwd || null;
    while (r && fs[r]?.parent) r = fs[r].parent;
    cur = r;
  }
  for (const part of str.split("\\").filter(Boolean)) {
    if (part === ".") continue;
    if (part === "..") {
      cur = cur && fs[cur]?.parent ? fs[cur].parent : cur;
      continue;
    }
    if (!cur) return null;
    const c = children(cur, fs).find((n) => n.name.toLowerCase() === part.toLowerCase());
    if (!c) return null;
    cur = c.id;
  }
  return cur;
}

export function uniqueName(fs: Fs, parent: string, name: string, mode: "num" | "copy" = "num"): string {
  const sibs = new Set(Object.values(fs).filter((n) => n.parent === parent && !n.trash).map((n) => n.name.toLowerCase()));
  if (!sibs.has(name.toLowerCase())) return name;
  const e = extOf(name);
  const b = e ? name.slice(0, name.length - e.length - 1) : name;
  for (let i = mode === "copy" ? 1 : 2; i < 999; i++) {
    const cand = mode === "copy" ? `${b} - Copy${i > 1 ? ` (${i})` : ""}${e ? "." + e : ""}` : `${b} (${i})${e ? "." + e : ""}`;
    if (!sibs.has(cand.toLowerCase())) return cand;
  }
  return name + uid();
}

function fsEdit(fn: (fs: Fs) => void) {
  const fs = { ...state.fs };
  fn(fs);
  setState({ fs });
}

export function mkdir(parent: string, name = "New folder"): string {
  const id = uid();
  fsEdit((fs) => {
    fs[id] = { id, name: uniqueName(fs, parent, name), type: "folder", parent, size: 0, created: Date.now(), modified: Date.now() };
  });
  return id;
}
export function mkfile(parent: string, name: string, content = "", size?: number): string {
  const id = uid();
  fsEdit((fs) => {
    fs[id] = { id, name: uniqueName(fs, parent, name), type: "file", parent, content, size: size ?? content.length, created: Date.now(), modified: Date.now() };
  });
  return id;
}
export function writeFile(id: string, content: string) {
  fsEdit((fs) => {
    if (fs[id]) fs[id] = { ...fs[id], content, size: content.length, modified: Date.now() };
  });
}
export function renameNode(id: string, name: string): boolean {
  name = name.trim();
  const n = state.fs[id];
  if (!n || !name) return false;
  if (/[\\/:*?"<>|]/.test(name)) {
    msgBox({ title: "Rename", text: 'A file name cannot contain any of the following characters:\n\\ / : * ? " < > |', icon: "warn" });
    return false;
  }
  if (name.toLowerCase() !== n.name.toLowerCase() && n.parent && children(n.parent).some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    msgBox({ title: "Rename Folder", text: "A file with the name you specified already exists. Specify a different file name.", icon: "warn" });
    return false;
  }
  fsEdit((fs) => {
    fs[id] = { ...fs[id], name, modified: Date.now() };
  });
  return true;
}
export function trashNodes(ids: string[]) {
  fsEdit((fs) => {
    ids.forEach((id) => {
      const n = fs[id];
      if (n && n.parent) fs[id] = { ...n, trash: { from: n.parent, at: Date.now() } };
    });
  });
  playSys("recycle");
}
export function restoreNodes(ids: string[]) {
  fsEdit((fs) => {
    ids.forEach((id) => {
      const n = fs[id];
      if (!n?.trash) return;
      let to = n.trash.from;
      if (!fs[to] || fs[to].trash) to = "desk";
      fs[id] = { ...n, parent: to, name: uniqueName(fs, to, n.name), trash: null };
    });
  });
}
export function deleteForever(ids: string[]) {
  fsEdit((fs) => {
    const rm = (id: string) => {
      Object.values(fs).filter((c) => c.parent === id).forEach((c) => rm(c.id));
      delete fs[id];
    };
    ids.forEach(rm);
  });
}
export function emptyTrash() {
  deleteForever(trashed().map((n) => n.id));
}
export function copyNodes(ids: string[], to: string): string[] {
  const out: string[] = [];
  fsEdit((fs) => {
    const dup = (id: string, parent: string, top: boolean) => {
      const n = fs[id];
      if (!n) return;
      const nid = uid();
      const kids = Object.values(fs).filter((c) => c.parent === id && !c.trash);
      fs[nid] = { ...n, id: nid, parent, name: top ? uniqueName(fs, parent, n.name, "copy") : n.name, created: Date.now(), modified: Date.now(), trash: null };
      if (top) out.push(nid);
      kids.forEach((k) => dup(k.id, nid, false));
    };
    ids.forEach((id) => {
      if (fs[id] && !isDesc(fs, to, id)) dup(id, to, true);
    });
  });
  return out;
}
export function moveNodes(ids: string[], to: string) {
  fsEdit((fs) => {
    ids.forEach((id) => {
      const n = fs[id];
      if (!n || n.id === to || isDesc(fs, to, id) || n.parent === to) return;
      fs[id] = { ...n, parent: to, name: uniqueName(fs, to, n.name, "copy"), modified: Date.now() };
    });
  });
}
export function searchFs(root: string | null, q: string): FsNode[] {
  q = q.toLowerCase();
  const out: FsNode[] = [];
  const fs = state.fs;
  const all = Object.values(fs).filter((n) => !n.trash);
  const byParent: Record<string, FsNode[]> = {};
  all.forEach((n) => {
    const k = n.parent || "";
    (byParent[k] ||= []).push(n);
  });
  const walk = (id: string) => {
    for (const c of byParent[id] || []) {
      if (c.name.toLowerCase().includes(q)) out.push(c);
      if (c.type === "folder") walk(c.id);
      if (out.length > 200) return;
    }
  };
  if (root) walk(root);
  else Object.values(fs).filter((n) => n.parent === null).forEach((d) => walk(d.id));
  // Control Panel → Indexing Options decides which locations Windows Search
  // looks in; a location that has been removed from the index still matches by
  // name if it is asked for directly (root set), which is how the real index
  // behaves, but not in the global Start-menu search.
  return out;
}

/**
 * True when a folder is included in the search index. The Start menu calls this
 * so un-ticking a location in Indexing Options really removes its files from the
 * results, instead of being a settings page that does nothing.
 */
export function isIndexed(folderId: string): boolean {
  const locs = lsGet<string[]>("win7.index.locs", ["docs", "music", "pics", "vids", "desk"]);
  return locs.includes(folderId);
}

/* --------------------------------------------------------------- windows */
let winSeq = 1;
let zTop = 10;
const guards = new Map<string, () => boolean>();
export function setGuard(id: string, fn: (() => boolean) | null) {
  if (fn) guards.set(id, fn);
  else guards.delete(id);
}

export function tbThick(s: Settings): number {
  const t = s.taskbar;
  if (t.pos === "left" || t.pos === "right") return t.small ? 46 : 64;
  return t.small ? 30 : 40;
}
export function workArea(s: State) {
  const t = s.settings.taskbar;
  const { w, h } = s.screen;
  if (t.autohide) return { x: 0, y: 0, w, h };
  const th = tbThick(s.settings);
  switch (t.pos) {
    case "top": return { x: 0, y: th, w, h: h - th };
    case "left": return { x: th, y: 0, w: w - th, h };
    case "right": return { x: 0, y: 0, w: w - th, h };
    default: return { x: 0, y: 0, w, h: h - th };
  }
}

export function topWindow(exclude?: string): Win | undefined {
  return state.windows.filter((w) => !w.min && !w.closing && w.id !== exclude).sort((a, b) => b.z - a.z)[0];
}

function patchWin(id: string, p: Partial<Win>) {
  setState({ windows: state.windows.map((w) => (w.id === id ? { ...w, ...p } : w)) });
}
export function setWin(id: string, p: Partial<Win>) {
  patchWin(id, p);
}

export function openApp(app: string, props: any = {}, opts: Partial<Win> = {}): string {  
  const meta = APPS[app];
  if (!meta) return "";
  /* Programs that take over the screen (the lightning storm) never open a
     window at all: launching them starts the event and returns no window id. */
  if (app === "lightning") { startLightning(); return ""; }
  if (meta.exe && !meta.noTask && !meta.hidden) {
    const e = EVENT_IDS.appError;
    logEvent("Information", e.source, 1000, `${meta.exe} started (${meta.title}).`, "Application");
  }
  if (props && props.file && state.fs[props.file]) {
    try { jumpTouch(app, props.file); } catch {}
  }
  if (meta.single) {
    const ex = state.windows.find((w) => w.app === app && !w.closing);
    if (ex) {
      if (Object.keys(props).length) patchWin(ex.id, { props: { ...ex.props, ...props } });
      focusWin(ex.id);
      return ex.id;
    }
  }
  const wa = workArea(state);
  const count = state.windows.filter((w) => !APPS[w.app].noTask).length;
  const w = Math.min(opts.w ?? meta.w, wa.w - 8);
  const h = Math.min(opts.h ?? meta.h, wa.h - 8);
  let x: number, y: number;
  if (meta.noTask || meta.modal) {
    const n = state.windows.filter((q) => APPS[q.app].noTask).length;
    x = wa.x + Math.round((wa.w - w) / 2) + (n % 5) * 20;
    y = wa.y + Math.round((wa.h - h) / 2.4) + (n % 5) * 20;
  } else {
    x = wa.x + Math.max(0, Math.round((wa.w - w) / 2 - 70 + (count % 8) * 30));
    y = wa.y + Math.max(0, Math.round((wa.h - h) / 2 - 40 + (count % 8) * 26));
  }
  const win: Win = { id: "w" + winSeq++, app, title: opts.title || meta.title, x: opts.x ?? x, y: opts.y ?? y, w, h, min: false, max: false, z: ++zTop, props, modal: meta.modal, ...opts };
  const settings = !meta.noTask && !meta.hidden && !state.settings.recent.includes(app) ? { ...state.settings, recent: [app, ...state.settings.recent].slice(0, 6) } : state.settings;
  setState({ windows: [...state.windows, win], focus: win.id, startOpen: false, flyout: null, desktopShown: false, hiddenIds: [], settings });
  return win.id;
}

export function focusWin(id: string) {
  const w = state.windows.find((q) => q.id === id);
  if (!w || w.closing) return;
  /* Restoring from the taskbar plays "Restore Up" on Windows 7, and it was the
     one window transition with no sound at all. It fires *before* the early
     returns below, so restoring an already-focused window is still silent while
     bringing a minimized one back is not. */
  if (w.min && !w.closing) playSys("restore-up");
  if (state.focus === id && !w.min && w.z === zTop && !state.startOpen && !state.flyout) return;
  const modal = state.windows.find((q) => q.modal && q.id !== id && !q.closing);
  if (modal) {
    patchWin(modal.id, { z: ++zTop });
    setState({ focus: modal.id });
    return;
  }
  setState({ windows: state.windows.map((q) => (q.id === id ? { ...q, min: false, z: ++zTop } : q)), focus: id, desktopShown: false, hiddenIds: [] });
}

/**
 * DWM's window-open and window-close durations, from its theme constants
 * (`OPEN_DURATION_MS` / `CLOSE_DURATION_MS`, as published in the Windhawk DWM
 * animation mods). Everything that has to line up with a window appearing or
 * disappearing — the close teardown, the sound, the taskbar button — uses these
 * two numbers, so nothing can drift a frame or two out of step again.
 */
export const OPEN_MS = 250;
export const CLOSE_MS = 166;

export function closeWin(id: string, force = false) {
  const g = guards.get(id);
  if (!force && g && g()) return;
  guards.delete(id);
  const w = state.windows.find((q) => q.id === id);
  if (!w) return;
  patchWin(id, { closing: true });
  /* DWM's close is 155 ms. The frame used to be held for 300 ms, which put a
     visible gap between "the window is gone" and "the taskbar button reacts":
     the entry is removed when the animation is over, not when it feels safe. */
  setTimeout(() => {
    const wins = state.windows.filter((q) => q.id !== id);
    const top = wins.filter((q) => !q.min && !q.closing).sort((a, b) => b.z - a.z)[0];
    setState({ windows: wins, focus: state.focus === id ? top?.id ?? null : state.focus, peek: state.peek === id ? null : state.peek });
  }, CLOSE_MS);
}

export function minWin(id: string) {
  playSys("minimize");
  const wins = state.windows.map((q) => (q.id === id ? { ...q, min: true } : q));
  const top = wins.filter((q) => !q.min && !q.closing).sort((a, b) => b.z - a.z)[0];
  setState({ windows: wins, focus: top?.id ?? null });
}
/**
 * Marks a window as being in the middle of a maximise/restore/snap animation.
 * The frame then transitions its geometry for `ms` (Aero's DWM animation),
 * instead of teleporting to the new bounds.
 */
function animateChange(id: string, ms: number) {
  patchWin(id, { changing: true });
  clearTimeout(changeTimers.get(id));
  changeTimers.set(
    id,
    setTimeout(() => {
      changeTimers.delete(id);
      patchWin(id, { changing: false });
    }, ms)
  );
}
const changeTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Exact, hand-edited window geometry (drag/resize) — no animation. */
export function setGeom(id: string, geom: { x: number; y: number; w: number; h: number }) {
  patchWin(id, { ...geom, max: false, snap: null });
}

export function maxWin(id: string) {
  const w = state.windows.find((q) => q.id === id);
  if (!w || APPS[w.app].fixed) return;
  if (w.max || w.snap) {
    const p = w.prev;
    // DWM's maximize/restore flight is 250 ms long (RESTORE_DURATION_MS), and
    // it is linear — no easing curve. Coming down from maximised is "Restore
    // Down", going up is "Maximize" — two separate program events in Windows 7,
    // both assigned Windows Restore.wav.
    animateChange(id, 250);
    patchWin(id, { max: false, snap: null, ...(p ? { x: p.x, y: p.y, w: p.w, h: p.h } : {}), prev: null });
    playSys(w.snap ? "restore-up" : "restore-down");
  } else {
    animateChange(id, 250);
    patchWin(id, { max: true, prev: { x: w.x, y: w.y, w: w.w, h: w.h } });
    playSys("maximize");
  }
  focusWin(id);
}
export function snapWin(id: string, side: "l" | "r") {
  const w = state.windows.find((q) => q.id === id);
  if (!w || APPS[w.app].fixed) return;
  playSys("restore-up");
  const wa = workArea(state);
  /* A snapped frame does not sit flush against the edge and against the other
     half: Windows leaves a gap around it so the frame's shadow and border are
     visible. The gap is the same one a maximized window leaves, and it is on
     every side the frame touches. */
  const gap = 0;
  const hw = Math.floor(wa.w / 2);
  animateChange(id, 250);
  patchWin(id, {
    max: false,
    snap: side,
    prev: w.prev || { x: w.x, y: w.y, w: w.w, h: w.h },
    x: side === "l" ? wa.x + gap : wa.x + hw,
    y: wa.y,
    w: hw - gap,
    h: wa.h,
  });
}

/**
 * Aero Snap, vertical only — Win+Shift+Up and Win+Shift+Down.
 *
 * Windows 7 has a "maximized vertically" frame besides a fully maximized one:
 * it takes the whole work area's height but keeps its width and its horizontal
 * position. The pair is reversible — Down on a vertically maximized frame puts
 * it back exactly where it was — and it comes down with Restore Down, the same
 * event a normal maximize uses.
 */
export function vmaxWin(id: string) {
  const w = state.windows.find((q) => q.id === id);
  if (!w || APPS[w.app].fixed) return;
  const wa = workArea(state);
  animateChange(id, 250);
  if (w.snap === "v") {
    const p = w.prev;
    patchWin(id, { snap: null, prev: null, ...(p ? { x: p.x, y: p.y, w: p.w, h: p.h } : {}) });
    playSys("restore-down");
  } else {
    patchWin(id, { max: false, snap: "v", prev: w.prev || { x: w.x, y: w.y, w: w.w, h: w.h }, x: w.x, y: wa.y, w: w.w, h: wa.h });
    playSys("maximize");
  }
  focusWin(id);
}

/**
 * Aero Shake — grab a window and shake it and every other window minimises.
 * Shaking again is not required: Windows restores with the same gesture, so a
 * second shake brings back the windows it hid.
 */
export function shakeWin(id: string) {
  if (state.desktopShown) {
    setState({ windows: state.windows.map((w) => (state.hiddenIds.includes(w.id) ? { ...w, min: false } : w)), desktopShown: false, hiddenIds: [], peek: null });
    return;
  }
  const others = state.windows.filter((w) => !w.min && !w.closing && w.id !== id && !APPS[w.app].noTask).map((w) => w.id);
  if (!others.length) return;
  playSys("minimize");
  setState({
    windows: state.windows.map((w) => (others.includes(w.id) ? { ...w, min: true } : w)),
    desktopShown: true,
    hiddenIds: others,
    focus: id,
    peek: null,
  });
}

/** Win+M: minimize the current set once, remembering exactly what was hidden. */
export function minimizeAll() {
  const vis = state.windows.filter((w) => !w.min && !w.closing && !APPS[w.app].noTask).map((w) => w.id);
  setState({
    windows: state.windows.map((w) => (vis.includes(w.id) ? { ...w, min: true } : w)),
    desktopShown: true,
    hiddenIds: vis,
    focus: null,
    startOpen: false,
    flyout: null,
    peek: null,
  });
}

/** Win+Shift+M restores only windows hidden by minimize-all, not older ones. */
export function restoreMinimized() {
  if (!state.desktopShown) return;
  const windows = state.windows.map((w) => (state.hiddenIds.includes(w.id) ? { ...w, min: false } : w));
  const top = windows.filter((w) => state.hiddenIds.includes(w.id) && !w.closing).sort((a, b) => b.z - a.z)[0];
  setState({ windows, desktopShown: false, hiddenIds: [], focus: top?.id ?? null, peek: null });
}

export function showDesktop() {
  if (state.desktopShown) restoreMinimized();
  else minimizeAll();
}
export function closeAllMenus() {
  if (state.startOpen || state.flyout || state.menu) setState({ startOpen: false, flyout: null, menu: null });
}
export function toggleStart() {
  setState({ startOpen: !state.startOpen, flyout: null, menu: null });
}
export function toggleFlyout(f: State["flyout"]) {
  setState({ flyout: state.flyout === f ? null : f, startOpen: false, menu: null });
}
export function showMenu(e: { clientX: number; clientY: number } | { x: number; y: number }, items: MenuItem[]) {
  const x = "clientX" in e ? e.clientX / view.scale : e.x;
  const y = "clientY" in e ? e.clientY / view.scale : e.y;
  // A menu appearing is the "Menu Pop-up" program event; picking an item is
  // "Menu Command". Windows 7 defaults both to Windows Menu Command.wav.
  playSys("menupopup");
  setState({ menu: { x, y, items }, startOpen: false, flyout: null });
}
export function hideMenu() {
  if (state.menu) setState({ menu: null });
}

/* ------------------------------------------------------------ jump lists */
export const JL_PINNED = "win7.jlp"; // { [app]: string[] } pinned file ids

export function jumpRecent(app: string): string[] {
  return lsGet<string[]>("win7.jl." + app, []).filter((id) => state.fs[id] && !state.fs[id].trash);
}
export function jumpTouch(app: string, id: string) {
  const l = jumpRecent(app);
  lsSet("win7.jl." + app, [id, ...l.filter((x) => x !== id)].slice(0, 8));
  const docs = state.settings.recentDocs.filter((d) => d.id !== id);
  setSettings({ recentDocs: [{ id, app, at: Date.now() }, ...docs].slice(0, 25) });
}
export function jumpPinnedAll(): Record<string, string[]> {
  return lsGet<Record<string, string[]>>(JL_PINNED, {});
}
export function jumpPinned(app: string): string[] {
  return (jumpPinnedAll()[app] || []).filter((id) => state.fs[id] && !state.fs[id].trash);
}
export function jumpPin(app: string, id: string, on: boolean) {
  const all = jumpPinnedAll();
  const cur = all[app] || [];
  all[app] = on ? [id, ...cur.filter((x) => x !== id)] : cur.filter((x) => x !== id);
  lsSet(JL_PINNED, all);
  bumpRev();
}

export function openJumpList(app: string, at: { x: number; y: number }) {
  setState({ jumplist: { app, x: at.x, y: at.y, pinned: jumpPinned(app) }, menu: null, startOpen: false, flyout: null });
}
export function closeJumpList() {
  if (state.jumplist) setState({ jumplist: null });
}

/* -------------------------------------------------- Flip 3D / taskbar nav */
export function flipStart(dir = 1) {
  const ids = state.windows.filter((w) => !w.min && !w.closing && !APPS[w.app].noTask).sort((a, b) => b.z - a.z).map((w) => w.id);
  if (!ids.length) return;
  if (!state.flip) setState({ flip: { ids, idx: dir > 0 ? 1 % ids.length : ids.length - 1 }, startOpen: false, flyout: null, menu: null });
  else setState({ flip: { ...state.flip, idx: (state.flip.idx + dir + ids.length) % ids.length } });
}
export function flipCommit() {
  const f = state.flip;
  if (!f) return;
  const id = f.ids[f.idx % f.ids.length];
  setState({ flip: null });
  if (id) focusWin(id);
}
export function flipCancel() {
  if (state.flip) setState({ flip: null });
}

export interface TaskbarSlot { key: string; app: string; wins: Win[] }

/** Pinned programs first, then unpinned running programs — the visual taskbar order. */
export function taskbarSlots(): TaskbarSlot[] {
  const slots: TaskbarSlot[] = [];
  state.settings.pinned.filter((app) => !!APPS[app]).forEach((app) => {
    slots.push({ app, key: APPS[app].group || app, wins: [] });
  });
  state.windows.filter((w) => !APPS[w.app].noTask && !w.closing).forEach((w) => {
    const key = APPS[w.app].group || w.app;
    let slot = slots.find((s) => s.key === key);
    if (!slot) {
      slot = { app: w.app, key, wins: [] };
      slots.push(slot);
    }
    slot.wins.push(w);
  });
  return slots;
}

export function taskbarFocus(idx: number) {
  const count = taskbarSlots().length + 1; // final stop is the notification area
  if (idx < 0) idx = count - 1;
  if (idx >= count) idx = 0;
  setState({ taskbarIdx: idx });
}

export function taskbarActivate(dir = 0) {
  const i = state.taskbarIdx;
  if (i === null) return;
  const slot = taskbarSlots()[i];
  if (!slot) return; // notification area
  if (!slot.wins.length) { openApp(slot.app); return; }
  activateTaskbarSlot(i, dir ? "cycle" : "activate");
}

/** Win+1…0 and its Shift/Ctrl/Alt variants. Slot zero is keyboard key 1. */
export function activateTaskbarSlot(index: number, mode: "activate" | "new" | "cycle" | "jump" = "activate") {
  const slot = taskbarSlots()[index];
  if (!slot) return;
  if (mode === "new") { openApp(slot.app); return; }
  if (mode === "jump") {
    if (typeof document !== "undefined") {
      const el = document.querySelector<HTMLElement>(`[data-tbkey="${slot.key}"]`);
      const r = el?.getBoundingClientRect();
      openJumpList(slot.app, r ? { x: r.left / view.scale, y: r.bottom / view.scale } : { x: 48 + index * 48, y: state.screen.h - tbThick(state.settings) });
    }
    return;
  }
  const sorted = [...slot.wins].sort((a, b) => b.z - a.z);
  if (!sorted.length) { openApp(slot.app); return; }
  const active = sorted.findIndex((w) => w.id === state.focus && !w.min);
  if (mode === "activate" && sorted.length === 1 && active === 0) { minWin(sorted[0].id); return; }
  // Ctrl+Win+number repeatedly cycles, including minimized windows.
  const next = active >= 0 ? sorted[(active + 1) % sorted.length] : sorted[0];
  focusWin(next.id);
  setState({ taskbarIdx: null, peek: null });
}

/* ------------------------------------------------------------- snap assist */
export function snappedHalf(): string | null {
  const w = state.windows.find((q) => q.id === state.focus);
  if (!w || w.max || !w.snap || w.min) return null;
  return w.id;
}

/* ------------------------------------------------------------- lock/sleep */
/* ----------------------------------------------------------- dialogs etc */
let notifSeq = 1;
/** Windows' "device connected" announcement for removable drives. */
export function deviceConnected(name: string) {
  playSys("hardware-insert");
  notify({ title: "Device connected", text: `${name} was connected. Click to see what happens with this device.`, icon: "info" });
}

/**
 * A device that enumerated but whose driver failed. Windows plays the
 * "Device Connect Failed" program event (Windows Hardware Fail.wav) and puts a
 * warning balloon in the notification area.
 */
export function deviceFailed(name: string, code = "Code 43") {
  playSys("hardware-fail");
  logEvent("Error", "Microsoft-Windows-User-PnP", 442, `Device ${name} could not be started (${code}).`, "System");
  notify({ title: "Device driver software was not successfully installed", text: `${name}: ${code}. Click here for details.`, icon: "warn" });
}

/** A device that disappeared; plays the "Device Disconnect" event. */
export function deviceRemoved(name: string) {
  playSys("hardware-remove");
  notify({ title: "Device removed", text: `${name} was removed from this PC.`, icon: "info" });
}

/**
 * Battery alarms. Windows 7 fires "Battery Low" at the low level and
 * "Battery Critical" at the reserve level, each exactly once until the state
 * changes back, which is what the `batteryWarned` guard reproduces.
 */
let batteryWarned: "low" | "critical" | null = null;
export function checkBattery(level: number, charging: boolean) {
  if (charging) {
    batteryWarned = null;
    return;
  }
  // Windows 7's defaults: Low = 10%, Reserve (critical) = 5%.
  const low = 10;
  const crit = 5;
  if (level <= crit && batteryWarned !== "critical") {
    batteryWarned = "critical";
    playSys("battery-critical");
    notify({ title: "Consider changing your battery now", text: `Your battery is at ${level}%. Save your work and connect the PC to a power outlet.`, icon: "warn" });
  } else if (level <= low && batteryWarned === null) {
    batteryWarned = "low";
    playSys("battery-low");
    notify({ title: "Low battery", text: `Your battery is at ${level}%. Connect the PC to a power outlet soon.`, icon: "warn" });
  }
}

/**
 * The "Complete" program event (Windows Ding / tada), raised when a long job
 * finishes successfully — Windows uses it for a finished backup, scan or
 * download in the notification area.
 */
export function jobComplete(title: string, text: string) {
  playSys("tada");
  notify({ title, text, icon: "info" });
}

/**
 * Place a simulated call to a contact.
 *
 * Windows raises **Ringin** when a call starts and **Ringout** when it ends, and
 * those two are the reason the Media folder carries `ringin.wav`/`ringout.wav` at
 * all. The call is a balloon tip with a hang-up, not a phone stack.
 */
export function dial(name: string) {
  playSys("ringin");
  notify({ title: `Calling ${name}`, text: "Click the balloon to hang up.", icon: "info" });
  setTimeout(() => playSys("ringout"), 4200);
}

/** The "New Mail Notification" event, raised when a message arrives. */
export function newMail(from: string, subject: string) {
  playSys("mailbeep");
  notify({ title: `New message from ${from}`, text: subject, icon: "info" });
}

export function notify(o: { title: string; text: string; icon?: string }) {
  const n: Notif = { id: notifSeq++, title: o.title, text: o.text, icon: o.icon || "info", time: Date.now() };
  setState({ notifications: [n, ...state.notifications].slice(0, 30), balloon: n });
  playSys("balloon");
  // Windows 7 keeps a balloon tip up for 9 s (the notification-area default),
  // then fades it out over 280 ms — see the .balloon animation delays.
  setTimeout(() => {
    if (state.balloon?.id === n.id) setState({ balloon: null });
  }, 9280);
}

export function msgBox(o: { title?: string; text: string; icon?: "error" | "warn" | "info" | "question" | "shield"; buttons?: string[]; onResult?: (b: string) => void }): string {
  const lines = o.text.split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 52)), 0);
  playSys(o.icon === "error" ? "error" : o.icon === "info" ? "ding" : "exclaim");
  return openApp("msgbox", { buttons: ["OK"], icon: "info", ...o }, { title: o.title || "Windows", h: Math.min(420, 130 + lines * 17) });
}

export function uac(o: { name: string; publisher?: string; path?: string; onAllow: () => void }) {
  if (state.settings.uac === "never") return o.onAllow();
  // The UAC prompt has its own program event and its own clip; it borrowed the
  // "exclamation" sound before, so "Windows User Account Control" never played.
  playSys("uac");
  logEvent("Information", EVENT_IDS.uac.source, EVENT_IDS.uac.id, EVENT_IDS.uac.text.replace("%s", o.name), "Security");
  openApp("uac", o);
}

/**
 * Print, the way this PC can actually print.
 *
 * Windows 7 ships the **Microsoft XPS Document Writer**, so "no printer is
 * installed" was simply wrong. Printing really does something: the job runs
 * through a printer queue and drops a .xps file in Documents, which the XPS
 * Viewer opens, and the Print Complete program event fires when it lands —
 * exactly the sequence the real shell goes through.
 */
export function printDocument(o: { name?: string; body?: string }) {
  const name = (o.name || "Document").replace(/\.[^.]+$/, "");
  const body = o.body ?? "";
  progressDialog({
    title: "Microsoft XPS Document Writer",
    text: `Printing ${name}.xps…`,
    ms: 1400,
    icon: "printer",
    onDone: () => {
      const id = mkfile("docs", name + ".xps", body, Math.max(1024, body.length));
      logEvent("Information", "Microsoft-Windows-PrintService", 307, `Document 1, ${name}.xps owned by ${state.settings.currentUser} was printed on Microsoft XPS Document Writer through port XPSPort:.`, "Application");
      setTimeout(() => playSys("print"), 240);
      notify({ title: "Print complete", text: `${name}.xps was saved to Documents.`, icon: "info" });
      void id;
    },
  });
}

export function promptBox(o: { title: string; text: string; value?: string; onOk: (v: string) => void }) {
  openApp("inputbox", o, { title: o.title });
}

export function progressDialog(o: { title: string; text: string; ms?: number; onDone?: () => void; parent?: string; icon?: string }) {
  openApp("progress", o, { title: o.title });
}

/* ---------------------------------------------------------------- opening */
export function openCP(page?: string) {
  const ex = state.windows.find((w) => w.app === "controlpanel" && !w.closing);
  if (ex) {
    patchWin(ex.id, { props: { ...ex.props, page: page || "home", nonce: Math.random() } });
    focusWin(ex.id);
  } else openApp("controlpanel", { page: page || "home" });
}

export function openPath(path: string) {
  openApp("explorer", { path });
}

export function runShortcut(t: string, v: string) {
  if (t === "app") openApp(v);
  else if (t === "path") {
    if (state.fs[v]) openNode(v);
    else openPath(v);
  }
  else if (t === "cp") openCP(v);
  else if (t === "url") openApp("ie", { url: v });
}

export function openNode(id: string) {
  const n = state.fs[id];
  if (!n) return;
  if (n.type === "folder") return openPath(id);
  const e = extOf(n.name);
  if (e === "lnk") {
    try {
      const o = JSON.parse(n.content || "{}");
      runShortcut(o.t, o.v);
    } catch {}
    return;
  }
  if (e === "exe") {
    const c = n.content || "";
    if (c.startsWith("app:")) {
      const a = c.slice(4);
      if (a === "setup") return openApp("setup", { name: n.name.replace(/\.exe$/i, "") });
      return openApp(a);
    }
    return msgBox({ title: n.name, text: `${n.name} is not a valid Win32 application.`, icon: "error" });
  }
  const df = state.settings.defaults;
  if (["txt", "log", "ini", "cfg", "bat", "js", "css", "md", "xml", "json", "csv"].includes(e)) return openApp(df.text === "wordpad" ? "wordpad" : "notepad", { file: id });
  if (["rtf", "doc", "docx"].includes(e)) return openApp("wordpad", { file: id });
  if (["html", "htm"].includes(e)) return openApp("ie", { url: "file:" + id });
  if (["jpg", "jpeg", "png", "bmp", "gif", "svg"].includes(e)) return openApp(df.photos === "paint" ? "paint" : "photos", { file: id });
  if (["mp3", "wma", "wav", "wmv", "mp4", "avi", "webm", "mpg", "m4a", "ogg"].includes(e)) return openApp("wmp", { file: id });
  if (e === "iso") return msgBox({ title: "Windows Disc Image Burner", text: "To burn this disc image, insert a blank recordable disc into your drive.", icon: "info" });
  if (e === "ttf") return msgBox({ title: n.name, text: "This font preview is not available in this simulation.", icon: "info" });
  if (e === "xps" || e === "oxps") return openApp("xps", { file: id });
  if (e === "jnt") return openApp("journal");
  msgBox({
    title: "Windows",
    text: `Windows can't open this file:\n\n${n.name}\n\nTo open this file, Windows needs to know what program you want to use to open it.`,
    icon: "info",
    buttons: ["Open with Notepad", "Cancel"],
    onResult: (b) => b !== "Cancel" && openApp("notepad", { file: id }),
  });
}

const RUN_MAP: Record<string, string> = {
  notepad: "notepad", calc: "calc", mspaint: "paint", paint: "paint", cmd: "cmd", explorer: "explorer", iexplore: "ie", taskmgr: "taskmgr", wmplayer: "wmp", write: "wordpad", wordpad: "wordpad",
  snippingtool: "snip", charmap: "charmap", magnify: "magnifier", stikynot: "sticky2", soundrecorder: "recorder", dvdmaker: "dvdmaker", winver: "winver", minesweeper: "minesweeper", helppane: "help",
  sol: "solitaire", solitaire: "solitaire", spider: "spider", hearts: "hearts", gameexplorer: "gamecenter", journal: "journal", xpsrchvw: "xps",
  sysdiag: "sysdiag", msinfo32: "sysdiag", msinfo: "sysdiag", eventvwr: "eventvwr", cleanmgr: "cleanmgr", dfrgui: "defrag", defrag: "defrag", regedit: "regedit", optionalfeatures: "features", features: "features", freecell: "freecell", mahjong: "mahjong", mahjongtitans: "mahjong", chess: "chess", chesstitans: "chess", purbleplace: "purble", purble: "purble",
    speechux: "speech", mblctr: "mobility", windowsanytimeupgradeui: "trust", notepad2: "notepad", sticky: "sticky2",
  services: "services", msconfig: "msconfig", osk: "osk", narrator: "narrator", psr: "psr", mip: "mip",
  slui: "activation", wusa: "wusa",
  fxscover: "faxcover", tabcal: "touchcal", wincal: "calendar", helpwin: "helpwin", winhlp32: "helpwin",
  tasksched: "tasksched", resmon: "resmon", compmgmt: "compmgmt", devmgr: "devmgr", diskmgmt: "diskmgmt",
  fw: "fw", wf: "fw", secpol: "secpol", rdp: "rdp", mstsc: "rdp", sync: "sync", mobsync: "sync", migwiz: "migwiz",
  mdsched: "mdsched", memdiag: "mdsched", perfmon: "perfmon",
  cardspace: "cardspace", openwith: "openwith", fun: "fun", crash: "fun", gettingstarted: "gettingstarted", dccw: "dccw", powershell_ise: "ise", ise: "ise", wab: "contacts",
  backup: "backup", sdclt: "backup", bitlocker: "bitlocker", homegroup: "homegroup", credmgr: "credmgr", wei: "wei", msra: "ra", eudcedit: "eudc", tabtip: "tabtip", msdt: "support", wfs: "wfs", mce: "mce", ehshell: "mce", mediacenter: "mce",
  powershell: "powershell", sysrestore: "sysrestore", defender: "defender", calendar: "calendar", lusrmgr: "lusrmgr", msascui: "defender", rstrui: "sysrestore", control_management: "compmgmt",
  // Administrative Tools consoles and the display / printer subsystems
  printmanagement: "printmgmt", printmgmt: "printmgmt", printui: "printmgmt", dcomcnfg: "compsvc", compsvc: "compsvc",
  odbcad32: "odbcad", odbcad: "odbcad", sigverif: "sigverif", recdisc: "recdisc", colorcpl: "colorcpl",
  displayswitch: "displayswitch", netproj: "netproj", // Ctrl+P (projector) and the Accessories verb
  admintools: "admintools", iscsi: "iscsi", iscsicpl: "iscsi", azman: "azman",
  bsod: "bsod", crashsim: "bsod", bscrnsim: "bsod",
  lightning: "lightning", tap: "lightning", tapstrike: "lightning", lightningtaptap: "lightning",
};
export function runCommand(raw: string): boolean {
  let cmd = raw.trim();
  if (!cmd) return false;
  const lc = cmd.toLowerCase().replace(/\.exe$/, "");
  // "cmd /k ipconfig" / "cmd /c ver" — open a console that replays the command.
  const m = /^cmd(?:\.exe)?\s+\/[ck]\s+(.+)$/i.exec(cmd);
  if (m) {
    openApp("cmd", { boot: m[1].replace(/^"|"$/g, "") });
    return true;
  }
  if (RUN_MAP[lc]) {
    openApp(RUN_MAP[lc]);
    return true;
  }
  if (lc === "control" || lc === "control panel") return openCP(), true;
  if (/^control(\.exe)?\s+.*bitlocker/i.test(cmd)) return openApp("bitlocker"), true;
  if (/^control(\.exe)?\s+.*homegroup/i.test(cmd)) return openApp("homegroup"), true;
  if (/^control(\.exe)?\s+.*(credmgr|credential)/i.test(cmd)) return openApp("credmgr"), true;
  if (/^control(\.exe)?\s+.*(perfcenter|wei)/i.test(cmd)) return openApp("wei"), true;
  if (lc.startsWith("control ")) return openCP(lc.slice(8).trim() || "home"), true;
  if (lc === "desk.cpl") return openCP("display"), true;
  if (lc === "main.cpl") return openCP("mouse"), true;
  if (lc === "timedate.cpl") return openCP("datetime"), true;
  if (lc === "appwiz.cpl") return openCP("programs"), true;
  if (lc === "sysdm.cpl") return openCP("system"), true;
  if (lc === "mmsys.cpl") return openCP("sound"), true;
  if (lc === "powercfg.cpl") return openCP("power"), true;
  if (lc === "intl.cpl") return openCP("region"), true;
  if (lc === "firewall.cpl") return openCP("firewall"), true;
  if (lc === "wscui.cpl") return openCP("actioncenter"), true;
  if (lc === "mblctr" || lc === "mblctr.exe") return openApp("mobility"), true;
  if (lc === "sol" || lc === "sol.exe") return openApp("solitaire"), true;
  if (lc === "shell:games") return openApp("gamecenter"), true;
  if (lc === "shell:controlpanelfolder") return openCP(), true;
  if (lc === "shell:documents") return openPath("docs"), true;
  if (lc === "shell:pictures") return openPath("pics"), true;
  if (lc === "shell:music") return openPath("music"), true;
  if (lc === "shell:downloads") return openPath("dl"), true;
  if (lc === "shell:computer") return openPath("computer"), true;
  if (lc === "inetcpl.cpl") return openCP("inetopts"), true;
  if (lc === "shutdown") return shutdown(), true;
  /* powercfg: /hibernate on|off, /h on|off, /a. Windows' own hibernation switch. */
  const pc = /^powercfg(?:\.exe)?\s+(.*)$/i.exec(cmd);
  if (pc) {
    const rest = pc[1].trim();
    if (/^\/?(hibernate|h)\s+(on|off)$/i.test(rest)) {
      const on = /on$/i.test(rest);
      setSettings({ power: { ...state.settings.power, hibernate: on } });
      msgBox({ title: "PowerCfg", text: on
        ? "Hibernation is now enabled. The hiberfil.sys file was created and Hibernate now appears on the Start menu's power button menu."
        : "Hibernation is now disabled. The hiberfil.sys file was deleted and Hibernate no longer appears on the power button menu.", icon: "info" });
      lsSet("win7.hiberfil", on);
      return true;
    }
    if (/^\/?a$/i.test(rest) || !rest) {
      const p = state.settings.power;
      const lines = [
        "The following sleep states are available on this system:",
        "    Standby ( S1 )",
        "    Standby ( S3 )",
        ...(p.hibernate ? ["    Hibernate"] : []),
        ...(p.hibernate && p.hybridSleep ? ["    Hybrid Sleep"] : []),
        "    Fast Startup",
        "",
        "The following sleep states are not available on this system:",
        ...(p.hibernate ? [] : ["    Hibernate", "        The hibernate settings have been disabled (powercfg /hibernate off)."]),
        ...(p.hybridSleep ? [] : ["    Hybrid Sleep", "        Hibernation is not enabled on this system."]),
      ];
      msgBox({ title: "PowerCfg", text: lines.join("\n"), icon: "info" });
      return true;
    }
    msgBox({ title: "PowerCfg", text: "Usage: powercfg /hibernate [on|off]\n       powercfg /a", icon: "info" });
    return true;
  }
  if (lc === "services.msc" || lc === "services") return openApp("services"), true;
  if (lc === "msconfig" || lc === "msconfig.exe") return openApp("msconfig"), true;
  if (lc === "osk" || lc === "osk.exe") return openApp("osk"), true;
  if (lc === "narrator" || lc === "narrator.exe") return openApp("narrator"), true;
  if (lc === "psr" || lc === "psr.exe") return openApp("psr"), true;
  if (lc === "mip" || lc === "mip.exe") return openApp("mip"), true;
  if (lc === "taskschd.msc" || lc === "taskschd") return openApp("tasksched"), true;
  if (lc === "resmon" || lc === "resmon.exe") return openApp("resmon"), true;
  if (lc === "compmgmt.msc" || lc === "compmgmt") return openApp("compmgmt"), true;
  if (lc === "devmgmt.msc") return openApp("devmgr"), true;
  if (lc === "diskmgmt.msc" || lc === "diskmgmt") return openApp("diskmgmt"), true;
  if (lc === "powershell" || lc === "powershell.exe" || lc === "ise") return openApp("powershell"), true;
  if (lc === "rstrui" || lc === "rstrui.exe") return openApp("sysrestore"), true;
  if (lc === "msascui" || lc === "msascui.exe" || lc === "windefend") return openApp("defender"), true;
  if (lc === "calendar" || lc === "calendar.exe" || lc === "wincal") return openApp("calendar"), true;
  if (lc === "lusrmgr.msc" || lc === "lusrmgr") return openApp("lusrmgr"), true;
  if (lc === "wf.msc" || lc === "wf" || lc === "firewall.cpl.advanced") return openApp("fw"), true;
  if (lc === "secpol.msc" || lc === "secpol") return openApp("secpol"), true;
  if (lc === "mstsc" || lc === "mstsc.exe") return openApp("rdp"), true;
  if (lc === "mobsync" || lc === "mobsync.exe") return openApp("sync"), true;
  if (lc === "migwiz" || lc === "migwiz.exe") return openApp("migwiz"), true;
  if (lc === "mdsched" || lc === "mdsched.exe") return openApp("mdsched"), true;
  if (lc === "eudcedit" || lc === "eudcedit.exe") return openApp("eudc"), true;
  if (lc === "sdclt" || lc === "sdclt.exe") return openApp("backup"), true;
  if (lc === "msra" || lc === "msra.exe") return openApp("ra"), true;
  if (lc === "cardspace" || lc === "cardspace.exe") return openApp("cardspace"), true;
  if (lc === "dccw" || lc === "dccw.exe") return openApp("dccw"), true;
  if (lc === "powershell_ise" || lc === "powershell_ise.exe") return openApp("ise"), true;
  if (lc === "wab" || lc === "wab.exe" || lc === "contacts") return openApp("contacts"), true;
  if (lc === "gettingstarted" || lc === "gettingstarted.exe") return openApp("gettingstarted"), true;
  if (lc === "sidebar" || lc === "sidebar.exe") return openApp("gadgets"), true;
  if (lc === "tabtip" || lc === "tabtip.exe") return openApp("tabtip"), true;
  if (lc === "msdt" || lc === "msdt.exe") return openApp("support"), true;
  if (lc === "wfs" || lc === "wfs.exe") return openApp("wfs"), true;
  if (lc === "ehshell" || lc === "ehshell.exe" || lc === "mediacenter" || lc === "mce") return openApp("mce"), true;
  if (lc === "perfmon.msc" || lc === "perfmon.exe" || lc === "perfmon") return openApp("perfmon"), true;
  if (lc === "printmanagement.msc") return openApp("printmgmt"), true;
  if (lc === "iscsicpl.exe" || lc === "iscsicpl") return openApp("iscsi"), true;
  if (lc === "bsod" || lc === "bsod.exe" || lc === "crashsim" || lc === "bluescreen" || lc === "bscrnsim") return openApp("bsod"), true;
  if (lc === "lightning" || lc === "lightning.exe" || lc === "tap" || lc === "lightningtaptap") return startLightning(), true;
  if (lc === "azman.msc" || lc === "azman") return openApp("azman"), true;
  if (lc === "admintools" || lc === "administrative tools" || lc === "admin tools" || lc === "administrative_tools.msc") return openApp("admintools"), true;
  if (lc === "odbcad32.exe") return openApp("odbcad"), true;
  if (lc === "ccm" || lc === "control color") return openCP("colorcpl"), true;
  if (lc === "dpiscaling" || lc === "dpi") return openCP("display"), true;
  if (lc === "gpedit.msc") {
    msgBox({ title: cmd, text: "Registry editing has been disabled by your administrator.", icon: "error" });
    return true;
  }
  if (/^https?:\/\//i.test(cmd) || /^www\./i.test(cmd)) return openApp("ie", { url: cmd }), true;
  // `webframe <url>` (or `frame`) is the paste-a-link program: it takes the
  // address as an argument so Run, the address bar and shell shortcuts all
  // land on the same page.
  const fm = /^(?:webframe|frame)(?:\.exe)?\s+(.+)$/i.exec(cmd);
  if (fm) return openApp("frame", { url: fm[1].replace(/^"|"$/g, "") }), true;
  if (lc === "webframe" || lc === "webframe.exe" || lc === "frame" || lc === "frame.exe") return openApp("frame"), true;
  cmd = cmd.replace(/^"|"$/g, "");
  if (cmd === "." || cmd === "..") return openPath("home"), true;
  if (cmd.startsWith("\\\\")) return openPath("network"), true;
  if (cmd.toLowerCase() === "shell:desktop") return openPath("desk"), true;
  const id = resolvePath(cmd);
  if (id) {
    openNode(id);
    return true;
  }
  msgBox({ title: cmd, text: `Windows cannot find '${cmd}'. Make sure you typed the name correctly, and then try again.`, icon: "error" });
  return false;
}

/* ---------------------------------------------------- kernel / bug check */
/**
 * Bug check: the kernel has stopped. Windows 7 shows the blue screen for a
 * moment and then restarts; here it stays until you click, then reboots.
 */
/**
 * The four parameters a real stop screen prints after the code. Windows takes
 * them from the fault registers at the point of the bug check; here they are
 * derived from the stop code and the failing driver so a given combination
 * always reports the same numbers (and so the screen looks exactly as long as
 * the real one, which always has four).
 */
export function crashParams(stop: string, driver = "ntoskrnl.exe", seed = 0) {
  let h = 0x811c9dc5;
  const src = stop + "|" + driver + "|" + seed;
  for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  const next = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h; };
  return [0, 1, 2, 3].map((i) => {
    const v = i === 0 ? (next() | 0x80000000) >>> 0 : next();
    return "0x" + v.toString(16).toUpperCase().padStart(8, "0");
  });
}

export function bugCheck(stop: string, driver?: string) {
  /* Freeze the audio *before* the store changes hands: `startBlueScreenStutter`
     in the stop screen asks the mixer what was audible at this instant and
     loops a fragment of exactly that clip. Calling it here (rather than from
     an effect after the component mounts) is what makes the stutter the sound
     the machine was making when it died, not the sound it makes after dying. */
  startBlueScreenStutter();
  /* a bug check ends the session; a reload after one must boot, not resume */
  clearSession();
  /* Nothing that reaches the stop screen may be undefined: a caller can hand
     over any code string, and an old save can carry an empty one. Normalise
     first, so the screen always has a code, a title and four parameters. */
  const code = (stop || "").toString().trim() || "0x0000007E";
  if (code !== stop) stop = code;
  const text = bugcheckText(stop as StopCode, driver);
  logEvent("Critical", EVENT_IDS.bugCheck.source, EVENT_IDS.bugCheck.id, `${EVENT_IDS.bugCheck.text} Stop code ${stop}${driver ? ` (${driver})` : ""}.`);
  if (driver) logEvent("Error", EVENT_IDS.driverFail.source, 7000, EVENT_IDS.driverFail.text.replace("%s", driver), "System");
  setState({
    power: "bsod",
    crash: { stop, driver, text, params: crashParams(stop, driver || "ntoskrnl.exe") },
    startOpen: false,
    flyout: null,
    menu: null,
  });
}

/** Reboot after a bug check (or from the diagnostics page). */
export function reboot(opts: { safeMode?: boolean } = {}) {
  setState({ windows: [], focus: null, crash: null, safeMode: !!opts.safeMode, power: "restarting" });
  setTimeout(() => setState({ power: "boot" }), 1400);
}

/* -------------------------------------------------------------- power */

/* ---------------------------------------------------------- fade overlay */
/**
 * Fade to black, run `mid`, then fade back in. Windows uses this everywhere a
 * secure desktop or a session change happens: logon, logoff, shutdown, restart,
 * UAC and the screen saver password prompt. `ms` is one half of the fade.
 */
export function fadeThrough(mid: () => void, ms = 220, hold = 90) {
  const token = Date.now();
  setState({ fade: { mode: "out", token }, startOpen: false, flyout: null, menu: null });
  /* `hold` is the fully black beat DWM leaves between the two halves. The
     screen swap happens *on* black, so the old session and the new one are
     never on screen together — which is the whole point of the transition. */
  window.setTimeout(() => {
    mid();
    window.setTimeout(() => {
      const token2 = Date.now();
      setState({ fade: { mode: "in", token: token2 } });
      window.setTimeout(() => {
        if (state.fade?.token === token2) setState({ fade: null });
      }, ms + 60);
    }, hold);
  }, ms);
}

/** Fade the desktop when a theme is applied (Windows cross-fades the shell). */
export function mixTheme(patch: Partial<Settings>) {
  setSettings(patch);
}

/**
 * Hibernate (Windows 7: Start menu ▸ arrow ▸ Hibernate, or `shutdown /h`).
 *
 * Windows writes the whole session to hiberfil.sys, shows "Hibernating…" over
 * the same blue session screen it uses for sleep, and powers the machine off.
 * Pressing power afterwards replays the boot manager and shows
 * **"Resuming Windows"** — not "Starting Windows" — because winresume.exe
 * restored the saved image instead of starting a fresh kernel.
 */
export function hibernate() {
  if (!state.settings.power.hibernate) {
    msgBox({
      title: "Hibernate",
      text: "Hibernation is not enabled on this computer.\n\nOpen an elevated command prompt and type \"powercfg /hibernate on\" to create hiberfil.sys.",
      icon: "warn",
    });
    return;
  }
  logEvent("Information", "Microsoft-Windows-Kernel-Power", 42, "The system is entering hibernation.", "System");
  fadeThrough(() => setState({ power: "hibernating" }), 260);
  setTimeout(() => fadeThrough(() => setState({ power: "off", hibernated: true, windows: getState().windows, focus: null }), 300), 2600);
}

/** Power on after hibernation: winresume.exe replays the saved image. */
export function resumeFromHibernate() {
  if (!state.hibernated) {
    fadeThrough(() => setState({ power: "boot" }), 200);
    return;
  }
  fadeThrough(() => setState({ power: "resuming" }), 200);
}

/** The Simulate Power Button on the chassis / the power dialog's Hibernate. */
export function powerButton() {
  if (state.power === "off") {
    if (state.hibernated) return resumeFromHibernate();
    return setState({ power: "boot" });
  }
  if (state.power === "desktop") return hibernate();
}

/**
 * Start a full-screen event. The program that launches it gets out of the way:
 * no window, no taskbar button, just the event and its own bubble controls.
 */
export function startLightning() {
  if (state.power !== "desktop") return;
  setState({ event: "lightning", startOpen: false, flyout: null, menu: null, jumplist: null });
  logEvent("Information", "Application", 1000, "lightning.exe started the Lightning Tap Tap event.", "Application");
}

export function endEvent() {
  setState({ event: null });
}

export function shutdown() {
  logEvent("Information", "User32", 1074, `The process explorer.exe has initiated the power off of computer on behalf of user ${state.settings.currentUser}.`);
  // Windows fades the session out, shows "Shutting down" and only then paints
  // black; the shutdown sound is a session sound, not the logoff one.
  playSys("shutdown");
  clearSession();
  fadeThrough(() => setState({ power: "shuttingdown" }), 260);
  setTimeout(() => fadeThrough(() => setState({ power: "off", windows: [], focus: null }), 240), 2400);
}
export function restart() {
  logEvent("Information", "User32", 1074, `The process explorer.exe has initiated the restart of computer on behalf of user ${state.settings.currentUser}.`);
  playSys("shutdown");
  clearSession();
  fadeThrough(() => setState({ power: "restarting" }), 260);
  setTimeout(() => fadeThrough(() => setState({ power: "boot", windows: [], focus: null }), 240), 2400);
}
export function sleep() {
  fadeThrough(() => setState({ power: "sleep" }), 260);
}
export function wake() {
  /* waking from sleep is a black screen coming back up: the display powers on
     to black before the logon screen is painted */
  fadeThrough(() => setState({ power: "locked" }), 260);
  playSys("logon");
}
/**
 * Ctrl+Alt+Del — the Windows Security screen.
 *
 * This is *not* Task Manager and not the logon screen. Windows 7 swaps the whole
 * session for a secure desktop listing Lock this computer / Switch user / Log
 * off / Change a password / Start Task Manager / Cancel, over a dimmed, monochrome
 * field. Nothing reaches the foreground session while it is up, which is why the
 * screen is its own power state rather than a dialog: the taskbar, the windows
 * and every menu are gone until it is dismissed.
 *
 * `secureFrom` remembers where to return to, because Ctrl+Alt+Del can be pressed
 * on the logon screen too — and there it is the same screen minus the session
 * commands, exactly as Windows does it.
 */
export function secureAttention() {
  if (state.power !== "desktop" && state.power !== "login" && state.power !== "locked") return;
  setState({ secureFrom: state.power, power: "lockedsecure", startOpen: false, flyout: null, menu: null, jumplist: null, peek: null });
}

/** Leave the Windows Security screen without doing anything to the session. */
export function cancelSecureAttention() {
  if (state.power !== "lockedsecure") return;
  const back = state.secureFrom;
  setState({ power: back === "login" || back === "locked" ? back : "desktop", secureFrom: null });
}

export function lock() {
  // Locking is not signing out: Windows starts the logon screen saver without a
  // logoff sound, and plays the logon phrase only when you unlock.
  fadeThrough(() => setState({ power: "locked" }), 260);
}
export function logoff() {
  // Windows Logoff is the short two-note phrase played after you confirm;
  // it is not the shutdown sound and not the logon sound.
  playSys("logoff");
  clearSession();
  fadeThrough(() => setState({ power: "logoff", windows: [], focus: null, desktopShown: false }), 240);
  setTimeout(() => fadeThrough(() => setState({ power: "login" }), 240), 2200);
}
export function login(name: string) {
  const fresh = state.power === "login" || state.power === "boot" || state.settings.currentUser !== name;
  if (!fresh) {
    setState({ power: "desktop" });
    return;
  }
  if (state.settings.currentUser !== name) setState({ windows: [], focus: null });
  setSettings({ currentUser: name });
  logEvent("Information", "Microsoft-Windows-Winlogon", 7001, `User Logon Notification for Customer Experience Improvement Program (${name}).`);
  logEvent("Information", EVENT_IDS.serviceStart.source, 7036, EVENT_IDS.serviceStart.text.replace("%s", "Themes"), "System");
  fadeThrough(() => setState({ power: "welcome" }), 200);
  // Windows distinguishes the two: "Windows Startup" is the four-note chime the
  // OS plays the first time a session comes up after boot, and "Windows Logon"
  // is the shorter phrase played when you sign in later (switch user, unlock,
  // or a second account). They were swapped here before.
  const firstSession = !state.everLoggedIn;
  if (firstSession) setState({ everLoggedIn: true });
  const wantsStartup = firstSession ? state.settings.playStartupSound : false;
  /* The session sound starts *now*, on the click that signed in. It used to be
     on a 260 ms timer "to let the fade finish", which is the exact delay the
     user hears: the Welcome screen is already on black by 200 ms and the sound
     is not tied to the fade in any case — Windows starts the logon phrase as the
     secure desktop swaps. A one-shot does not care what is painted over it. */
  playSys(wantsStartup ? "startup" : "logon");
  setTimeout(() => {
    fadeThrough(() => setState({ power: "desktop" }), 200);
    if (!lsGet("win7.welcomed", false)) {
      lsSet("win7.welcomed", true);
      setTimeout(() => notify({ title: "Welcome to Windows 7", text: "Press the Windows key to open the Start menu, or right-click the desktop to personalize it.", icon: "info" }), 900);
    }
  }, 2300);
}

/* ------------------------------------------------------------ icon pos */
export function setIconPos(map: Record<string, { x: number; y: number }>) {
  setState({ iconPos: { ...state.iconPos, ...map } });
}

export function bumpRev() {
  setState({ rev: state.rev + 1 });
}
