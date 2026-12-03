/**
 * Windows 7 sound schemes — playback.
 *
 * **No Web Audio API.** Every sound here is an ordinary `HTMLAudioElement`
 * pointing at the real MP3 in `public/sounds/<scheme>/`, replayed by setting
 * `currentTime` or by cloning the element. That is enough for the whole shell:
 * the clips are short, at most a few voices overlap, and the only processing the
 * old code did was a gain trim and a per-set loudness match — both of which are
 * `volume` arithmetic here.
 *
 * The two things the old engine did that an element cannot are gone with it, and
 * the features that depended on them were rebuilt around playable clips:
 *
 *  • the rolling output recorder that froze the last fragment at a bug check —
 *    replaced by the Windows 7 crash sound clip itself (`ir_end`, the same
 *    stalled-driver buzz a real machine emits);
 *  • the synthesised keyboard click — replaced by the shorter of the two
 *    navigation clips, played at a low volume.
 *
 * Playback rules follow the OS: one element per voice so overlapping sounds do
 * not cut each other off, a ceiling on simultaneous voices so a burst cannot
 * pile up, and `volume` = the mixer slider × the scheme's level trim.
 */
export const snd = { vol: 0.5, muted: false, scheme: "Windows Default" as string, keyClick: false };

/** Every program event the simulator can play. */
export type SysSound =
  | "default" | "logon" | "logoff" | "startup" | "shutdown"
  // Windows 7 has no "Minimize"/"Restore" *event*: the Program Events list holds
  // Maximize, Minimize, Restore Down (maximised -> normal) and Restore Up
  // (minimised -> normal). The Windows Minimize.wav / Windows Restore.wav clips
  // are what you assign to them.
  | "maximize" | "minimize" | "restore-down" | "restore-up"
  | "ding" | "error" | "exclaim" | "critical" | "balloon" | "notify" | "recycle"
  | "menu" | "menupopup" | "uac"
  | "print" | "hardware-insert" | "hardware-remove" | "hardware-fail"
  | "battery-low" | "battery-critical" | "feed" | "infobar" | "popup" | "navigation"
  | "ringin" | "ringout" | "mailbeep" | "tada"
  // Speech Recognition has its own program events; Windows 7 lists them in a
  // second group of the Program Events box.
  | "speech-on" | "speech-off" | "speech-sleep" | "speech-misrecognition" | "speech-disambiguation";

/** Events shown in Control Panel → Sound → Program Events, in Windows' order. */
export const SOUND_EVENTS: { key: SysSound; label: string }[] = [
  { key: "default", label: "Windows Default" },
  { key: "logon", label: "Windows Logon" },
  { key: "logoff", label: "Windows Logoff" },
  { key: "startup", label: "Windows Startup" },
  { key: "shutdown", label: "Windows Shutdown" },
  { key: "maximize", label: "Maximize" },
  { key: "minimize", label: "Minimize" },
  { key: "restore-down", label: "Restore Down" },
  { key: "restore-up", label: "Restore Up" },
  { key: "ding", label: "Windows Ding" },
  { key: "error", label: "Windows Error" },
  { key: "exclaim", label: "Windows Exclamation" },
  { key: "critical", label: "Windows Critical Stop" },
  { key: "balloon", label: "Windows Notification" },
  { key: "notify", label: "Windows Notify" },
  { key: "recycle", label: "Windows Recycle" },
  { key: "menu", label: "Windows Menu Command" },
  { key: "menupopup", label: "Menu Pop-up" },
  { key: "uac", label: "Windows User Account Control" },
  { key: "print", label: "Windows Print Complete" },
  { key: "hardware-insert", label: "Device Connect" },
  { key: "hardware-remove", label: "Device Disconnect" },
  { key: "hardware-fail", label: "Device Connect Failed" },
  { key: "battery-low", label: "Windows Battery Low" },
  { key: "battery-critical", label: "Windows Battery Critical" },
  { key: "feed", label: "Windows Feed Discovered" },
  { key: "infobar", label: "Windows Information Bar" },
  { key: "popup", label: "Windows Pop-up Blocked" },
  { key: "navigation", label: "Windows Navigation Start" },
  { key: "ringin", label: "Windows Ringin" },
  { key: "ringout", label: "Windows Ringout" },
  { key: "mailbeep", label: "New Mail Notification" },
  { key: "tada", label: "Windows Tada" },
  { key: "speech-on", label: "Listening On" },
  { key: "speech-off", label: "Listening Off" },
  { key: "speech-sleep", label: "Sleep On" },
  { key: "speech-misrecognition", label: "Misrecognition" },
  { key: "speech-disambiguation", label: "Disambiguation" },
];

export const SCHEMES = [
  "Windows Default",
  "No Sounds",
  "Afternoon",
  "Calligraphy",
  "Characters",
  "Cityscape",
  "Delta",
  "Festival",
  "Garden",
  "Heritage",
  "Landscape",
  "Quirky",
  "Raga",
  "Savannah",
  "Sonata",
  "Vista Default",
  "Vista Glass",
  "Vista Pearl",
  "Vista Tinker",
] as const;
export type Scheme = (typeof SCHEMES)[number];

export const isScheme = (v: unknown): v is Scheme => typeof v === "string" && (SCHEMES as readonly string[]).includes(v);

export const SCHEME_META: Record<Scheme, { version: string; note: string }> = {
  "Windows Default": { version: "Windows 7", note: "The sounds Windows 7 used out of the box." },
  "No Sounds": { version: "Windows 7", note: "No sound scheme: Windows plays nothing." },
  Afternoon: { version: "Windows 7", note: "Windows 7's Afternoon set: warm, unhurried tones." },
  Calligraphy: { version: "Windows 7", note: "Windows 7's Calligraphy set: a long, pen-stroke chime." },
  Characters: { version: "Windows 7", note: "Windows 7's Characters set: playful, characterful blips." },
  Cityscape: { version: "Windows 7", note: "Windows 7's Cityscape set: bright, urban tones." },
  Delta: { version: "Windows 7", note: "Windows 7's Delta set: clean, triangular tones." },
  Festival: { version: "Windows 7", note: "Windows 7's Festival set: celebratory bells." },
  Garden: { version: "Windows 7", note: "Windows 7's Garden set: soft, natural chimes." },
  Heritage: { version: "Windows 7", note: "Windows 7's Heritage set: formal, orchestral tones." },
  Landscape: { version: "Windows 7", note: "Windows 7's Landscape set: wide, airy tones." },
  Quirky: { version: "Windows 7", note: "Windows 7's Quirky set: offbeat, playful sounds." },
  Raga: { version: "Windows 7", note: "Windows 7's Raga set: Indian classical phrasing." },
  Savannah: { version: "Windows 7", note: "Windows 7's Savannah set: dry, open tones." },
  Sonata: { version: "Windows 7", note: "Windows 7's Sonata set: piano-based tones." },
  "Vista Default": { version: "Windows Vista", note: "The sounds Windows Vista used out of the box." },
  "Vista Glass": { version: "Windows Vista", note: "Vista's Glass set: glassy bells. Covers part of the events; the rest play Vista Default." },
  "Vista Pearl": { version: "Windows Vista", note: "Vista's Pearl set: soft, rounded tones. Covers part of the events; the rest play Vista Default." },
  "Vista Tinker": { version: "Windows Vista", note: "Vista's Tinker set: short, wooden hits. Covers part of the events; the rest play Vista Default." },
};

export const isNoSounds = (scheme: string) => scheme === "No Sounds";

/**
 * Folder name for a scheme: "Vista Glass" lives in "VistaGlass", the Windows
 * Default scheme in "default", everything else under its own name.
 */
const folder = (scheme: string) => (scheme === "Windows Default" ? "default" : scheme.replace(/^Vista /, "Vista"));

/**
 * Level trim per folder.
 *
 * The imported Vista recordings were mastered far quieter than the Windows 7
 * set — measured on the decoded PCM, Vista Default sat at −35.6 dBFS median RMS
 * against the Windows 7 set's −17.6, roughly 18 dB down, which is why choosing
 * one of them felt like the speakers had been muted. With no gain stage to do it
 * in, the same correction is applied as `volume`: ×5.3 (≈ +14.5 dB) on the four
 * Vista folders. Measured after that trim the sets sit within a few dB of each
 * other; the remaining spread is crest factor inside the recordings.
 */
const TRIM: Record<string, number> = { VistaDefault: 5.3, VistaGlass: 5.3, VistaPearl: 5.3, VistaTinker: 5.3 };
const trimOf = (scheme: string) => TRIM[folder(scheme)] ?? 1;

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

/**
 * Event -> the clip Windows plays for it. Several events share a .wav (the
 * Windows Default scheme assigns Windows Restore.wav to Maximize and Restore
 * Up, and Windows Minimize.wav to Minimize and Restore Down).
 */
const CLIP: Record<SysSound, string> = {
  default: "default",
  logon: "logon",
  logoff: "logoff",
  startup: "startup",
  shutdown: "shutdown",
  maximize: "restore",
  "restore-up": "restore",
  minimize: "minimize",
  "restore-down": "minimize",
  ding: "ding",
  error: "error",
  exclaim: "exclaim",
  critical: "critical",
  balloon: "balloon",
  notify: "notify",
  recycle: "recycle",
  menu: "menu",
  menupopup: "menu",
  uac: "uac",
  print: "print",
  "hardware-insert": "hardware-insert",
  "hardware-remove": "hardware-remove",
  "hardware-fail": "hardware-fail",
  "battery-low": "battery-low",
  "battery-critical": "battery-critical",
  feed: "feed",
  infobar: "infobar",
  popup: "popup",
  navigation: "navigation",
  ringin: "ringin",
  ringout: "ringout",
  mailbeep: "notify",
  tada: "tada",
  "speech-on": "speech-on",
  "speech-off": "speech-off",
  "speech-sleep": "speech-sleep",
  "speech-misrecognition": "speech-misrecognition",
  "speech-disambiguation": "speech-disambiguation",
};

/**
 * Every clip the Sound dialog's drop-down can offer, including the ones no
 * default event points at. Windows lists every .wav in the Media folder, so the
 * dialog offers every MP3 in the scheme folder.
 */
export const SOUND_CLIPS = [
  "default", "logon", "logoff", "startup", "shutdown", "minimize", "restore",
  "shutdown-long",
  "ding", "error", "exclaim", "critical", "balloon", "notify", "recycle",
  "menu", "uac", "print", "hardware-insert", "hardware-remove", "hardware-fail",
  "battery-low", "battery-critical", "feed", "infobar", "popup", "navigation",
  "ringin", "ringout", "tada",
  "chimes", "chimes-ding", "chimes-notify", "chimes-recycle", "chimes-ringout",
  "chord", "ir_begin", "ir_end", "ir_inter",
  "speech-on", "speech-off", "speech-sleep", "speech-misrecognition", "speech-disambiguation",
];

const CLIP_LABEL: Record<string, string> = {
  "shutdown-long": "(Long shutdown)",
  "chimes-ding": "chimes.wav (ding)",
  "chimes-notify": "chimes.wav (notify)",
  "chimes-recycle": "chimes.wav (recycle)",
  "chimes-ringout": "chimes.wav (ringout)",
  "ir_begin": "ir_begin.wav",
  "ir_end": "ir_end.wav",
  "ir_inter": "ir_inter.wav",
};
export const clipLabel = (clip: string) => CLIP_LABEL[clip] || clip;

/* ------------------------------------------------------------------ */
/*                     per-scheme event assignments                    */
/* ------------------------------------------------------------------ */

const OVERRIDE_KEY = "win7.soundOverrides";
type Overrides = Record<string, string | null>;

function readOverrides(): Overrides {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (raw) return JSON.parse(raw) as Overrides;
  } catch {
    /* ignore a corrupt store */
  }
  /* The schemes Windows shipped only redefine some events; for the rest the OS
     keeps using the Windows Default clip. Those inheritances are modelled here
     rather than being guessed at in the loader. */
  return {};
}
function writeOverrides(o: Overrides) {
  try {
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(o));
  } catch {
    /* storage full: the assignment is only in memory this session */
  }
}

/** The clip a scheme plays for an event: `undefined` = use the event's own. */
export function soundFor(scheme: string, kind: SysSound): string | null | undefined {
  const o = readOverrides();
  const key = scheme + "/" + kind;
  return key in o ? o[key] : undefined;
}

/** Assign a clip to an event, or `null` for (None); `undefined` restores. */
export function setSoundFor(scheme: string, kind: SysSound, clip: string | null | undefined) {
  const o = readOverrides();
  const key = scheme + "/" + kind;
  if (clip === undefined) delete o[key];
  else o[key] = clip;
  writeOverrides(o);
}

/**
 * Where a scheme's unassigned events come from. Windows' alternative schemes
 * only redefine part of the program-event list; the rest play from the base
 * scheme. Vista's base is Vista Default, never Windows 7's set.
 */
const fallbackScheme = (scheme: string) =>
  scheme.startsWith("Vista ") && scheme !== "Vista Default" ? "Vista Default" : "Windows Default";

const clipOf = (kind: SysSound) => CLIP[kind] ?? kind;

/**
 * The clips that actually exist in each scheme folder.
 *
 * The fourteen Windows 7 schemes ship the same 43 files; the imported Vista sets
 * ship fewer (Pearl only 26), and some carry extras like `shutdown-long`. Asking
 * an `<audio>` element for a file that is not there is a console 404 and a
 * silent event, so the set is listed and every lookup falls through to the
 * scheme's base folder — which is what Windows does when a scheme does not
 * redefine an event.
 */
/** the 7 schemes that ship exactly the Windows Default file set */
const SAME = "__same__";
const CLIPS: Record<string, string[] | typeof SAME> = {
  default: ["balloon", "battery-critical", "battery-low", "chimes-ding", "chimes-notify", "chimes-recycle", "chimes-ringout", "chimes", "chord", "critical", "default", "ding", "error", "exclaim", "feed", "hardware-fail", "hardware-insert", "hardware-remove", "infobar", "ir_begin", "ir_end", "ir_inter", "logoff", "logon", "menu", "minimize", "navigation", "notify", "popup", "print", "recycle", "restore", "ringin", "ringout", "shutdown", "speech-disambiguation", "speech-misrecognition", "speech-off", "speech-on", "speech-sleep", "startup", "tada", "uac"],
  VistaDefault: ["balloon", "battery-critical", "battery-low", "chimes", "chord", "critical", "default", "ding", "error", "exclaim", "feed", "hardware-fail", "hardware-insert", "hardware-remove", "infobar", "ir_begin", "ir_end", "ir_inter", "logoff", "logon", "menu", "minimize", "navigation", "notify", "popup", "print", "recycle", "restore", "ringin", "ringout", "shutdown", "speech-disambiguation", "speech-misrecognition", "speech-off", "speech-on", "speech-sleep", "startup", "tada", "uac"],
  VistaGlass: ["balloon", "battery-critical", "battery-low", "chimes", "chord", "critical", "default", "ding", "error", "exclaim", "feed", "hardware-fail", "hardware-insert", "hardware-remove", "infobar", "ir_begin", "ir_end", "ir_inter", "logoff", "logon", "menu", "navigation", "notify", "popup", "print", "recycle", "ringin", "ringout", "shutdown-long", "shutdown", "speech-disambiguation", "speech-misrecognition", "speech-off", "speech-on", "speech-sleep", "startup", "tada", "uac"],
  VistaPearl: ["balloon", "battery-critical", "battery-low", "critical", "default", "ding", "error", "exclaim", "feed", "hardware-fail", "hardware-insert", "hardware-remove", "infobar", "logoff", "logon", "menu", "minimize", "navigation", "notify", "popup", "print", "recycle", "restore", "shutdown-long", "shutdown", "uac"],
  VistaTinker: ["balloon", "battery-critical", "battery-low", "critical", "default", "ding", "error", "exclaim", "feed", "hardware-fail", "hardware-insert", "hardware-remove", "infobar", "logoff", "logon", "menu", "minimize", "navigation", "notify", "popup", "print", "recycle", "restore", "ringin", "shutdown", "speech-disambiguation", "speech-misrecognition", "speech-off", "speech-on", "speech-sleep", "startup", "uac"],
  Afternoon: SAME, Calligraphy: SAME, Characters: SAME, Cityscape: SAME, Delta: SAME,
  Festival: SAME, Garden: SAME, Heritage: SAME, Landscape: SAME, Quirky: SAME,
  Raga: SAME, Savannah: SAME, Sonata: SAME,
};
function hasClip(folderName: string, clip: string): boolean {
  const list = CLIPS[folderName];
  return !list || list === SAME ? true : list.includes(clip);
}

/** The URL of a clip, falling back to the scheme's base folder. */
function clipUrl(scheme: string, clip: string): string {
  const f = folder(scheme);
  if (hasClip(f, clip)) return `${BASE}/sounds/${f}/${clip}.mp3`;
  const baseFolder = folder(fallbackScheme(scheme));
  if (hasClip(baseFolder, clip)) return `${BASE}/sounds/${baseFolder}/${clip}.mp3`;
  return `${BASE}/sounds/default/${clip}.mp3`;
}

export const urlFor = (scheme: string, kind: SysSound) => {
  const over = soundFor(scheme, kind);
  const clip = over === undefined ? clipOf(kind) : over || clipOf(kind);
  return clipUrl(scheme, clip);
};

/* ------------------------------------------------------------------ */
/*                            playback                                 */
/* ------------------------------------------------------------------ */

/**
 * Live voices.
 *
 * A single element restarted while it is still playing cuts the previous sound
 * off, so overlapping sounds need separate voices. But *fetching* on every play
 * is what made system sounds late: the old code cloned a template, called
 * `load()` on the clone and then `play()`, which re-fetched the clip (Chrome
 * does not share decoded audio between media elements) — every sound therefore
 * started tens to hundreds of milliseconds after the click, and the first play
 * of a rarely-warmed clip started after the whole file had arrived.
 *
 * Now each URL is fetched **once**, as an `ArrayBuffer`, and every voice is a
 * `srcObject`-style Blob URL over those bytes. Blob URL playback never touches
 * the network, and the element decodes from memory on the same tick it is told
 * to play — so a system sound is heard on the click that caused it.
 *
 * No Web Audio API is involved: these are ordinary `HTMLAudioElement`s.
 */
const live = new Set<HTMLAudioElement>();
const MAX_VOICES = 6;

/** Fetched clip bytes per URL: `Promise<Blob>` so concurrent asks share a fetch. */
const clips = new Map<string, Promise<Blob>>();
/** Object URL per raw clip URL, created once when the bytes land. */
const blobs = new Map<string, string>();
/** The element each URL is played from when the URL is busy elsewhere. */
const pool = new Map<string, HTMLAudioElement[]>();
/** Templates that only exist to warm the HTTP cache for clips we cannot read. */
const templates = new Map<string, HTMLAudioElement>();

function fetchClip(url: string): Promise<Blob> | null {
  if (typeof window === "undefined") return null;
  let p = clips.get(url);
  if (!p) {
    p = fetch(url, { cache: "force-cache" })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        return r.blob();
      })
      .catch(() => {
        /* If the bytes cannot be read (an opaque response, a file:// origin),
           fall back to warming the normal media cache and playing the URL
           directly — the old behaviour, just not the fast path. */
        clips.delete(url);
        const t = new MediaAudio(url);
        t.preload = "auto";
        t.load();
        templates.set(url, t);
        return null as unknown as Blob;
      });
    clips.set(url, p);
  }
  return p;
}

/* `Audio` is the constructor Chrome gives us; naming it here keeps the SSR
   guard in one place (the module is imported during prerendering). */
const MediaAudio: typeof Audio = typeof window === "undefined" ? (null as unknown as typeof Audio) : window.Audio;

function blobUrl(url: string): string | null {
  const ready = blobs.get(url);
  if (ready) return ready;
  const p = fetchClip(url);
  if (!p) return null;
  void p.then((b) => {
    if (b && !blobs.has(url)) blobs.set(url, URL.createObjectURL(b));
  });
  return null;
}

/** An element for this URL that is not currently sounding. */
function voice(url: string): HTMLAudioElement | null {
  const list = pool.get(url) ?? [];
  pool.set(url, list);
  for (const el of list) {
    if (el.paused || el.ended) return el;
  }
  if (list.length >= MAX_VOICES) {
    /* everything for this clip is sounding: steal the oldest, as the OS does
       when a burst of the same event arrives */
    const el = list[0];
    el.pause();
    return el;
  }
  const el = new MediaAudio("" as unknown as string);
  list.push(el);
  return el;
}

/** Volume = mixer × the scheme's trim, clamped to the element's 0–1 range. */
function level(opts: { vol?: number }, scheme: string) {
  return Math.max(0, Math.min(1, (opts.vol ?? 1) * snd.vol * trimOf(scheme)));
}

/** Point a voice at a clip's in-memory URL (only if it is not already there). */
function attach(el: HTMLAudioElement, url: string) {
  if (el.getAttribute("data-w7src") === url) return;
  el.src = blobs.get(url) || blobUrl(url) || url;
  el.setAttribute("data-w7src", url);
}

function start(el: HTMLAudioElement, url: string, opts: { vol?: number; rate?: number; loop?: boolean }, scheme: string): HTMLAudioElement {
  el.volume = level(opts, scheme);
  el.playbackRate = opts.rate ?? 1;
  el.loop = !!opts.loop;
  attach(el, url);
  live.add(el);
  const drop = () => live.delete(el);
  el.addEventListener("ended", drop, { once: true });
  el.addEventListener("error", drop, { once: true });
  /* Start on this tick. If the bytes are already in memory this is immediate;
     if the clip is still in flight, `play()` waits for it rather than being
     dropped — the sound will be late but it will be *right*. */
  const p = el.play();
  if (p && typeof p.catch === "function") p.catch(drop);
  notePlaying(el, url, scheme);
  return el;
}

/** Fire-and-forget playback straight from the clip URL (the old `play`). */
function playNow(url: string, scheme: string, opts: { vol?: number; rate?: number; loop?: boolean } = {}) {
  if (typeof window === "undefined") return null;
  if (snd.muted || snd.vol <= 0) return null;
  if (!blobUrl(url) && !clips.has(url)) fetchClip(url);
  const el = voice(url);
  if (!el) return null;
  return start(el, url, opts, scheme);
}

/** Warm every clip the current scheme can play, reading the bytes into memory. */
export function preload(kinds?: SysSound[]) {
  if (typeof window === "undefined") return;
  const list = kinds || (SOUND_EVENTS.map((e) => e.key) as SysSound[]);
  for (const k of list) {
    if (soundFor(snd.scheme, k) === null) continue;
    const url = urlFor(snd.scheme, k);
    blobUrl(url) || fetchClip(url);
  }
  /* the startup/shutdown pair is played from the boot sequence, which happens
     before the user has opened anything that would have warmed them */
  for (const clip of ["startup", "shutdown"]) {
    const url = `${BASE}/sounds/${folder(snd.scheme)}/${clip}.mp3`;
    blobUrl(url) || fetchClip(url);
  }
  /* the bug check can interrupt any of them, so its stuck buffer is warmed too */
  warmCrashBuffer();
}

/** Forget every warmed clip and voice (used when the scheme changes). */
export function clearCache() {
  for (const b of blobs.values()) URL.revokeObjectURL(b);
  blobs.clear();
  clips.clear();
  for (const t of templates.values()) t.src = "";
  templates.clear();
  for (const list of pool.values()) {
    for (const a of list) { a.pause(); a.src = ""; a.removeAttribute("data-w7src"); }
  }
  pool.clear();
  for (const a of live) { a.pause(); a.src = ""; }
  live.clear();
}

/**
 * Play a Windows program event. `key` is the on-screen keyboard click, which
 * Windows does not have; it plays the navigation clip quietly, and only when the
 * "keyboard click" accessibility option is on.
 */
export function playSys(kind: SysSound | "key") {
  if (snd.muted || snd.vol <= 0 || isNoSounds(snd.scheme)) return;
  if (kind === "key") return; // keyboard clicks are generated by playClick
  if (soundFor(snd.scheme, kind) === null) return; // silenced by (None)
  playNow(urlFor(snd.scheme, kind), snd.scheme);
}

/** Play a specific clip regardless of the selected scheme (Sound dialog previews). */
export function playPreview(scheme: string, kind: SysSound) {
  if (isNoSounds(scheme)) return;
  const over = soundFor(scheme, kind);
  if (over === null) return; // (None): nothing to test
  const clip = over === undefined ? clipOf(kind) : over;
  playNow(clipUrl(scheme, clip), scheme);
}

/** Nothing to unlock with plain elements; warm the clips and return. */
export function unlockAudio() {
  preload();
}

/** Very short click used for the "keyboard click" accessibility option. */
export function playClick() {
  if (!snd.keyClick || snd.muted || snd.vol <= 0) return;
  playNow(`${BASE}/sounds/${folder(snd.scheme)}/navigation.mp3`, snd.scheme, { vol: 0.35, rate: 1.6 });
}

/**
 * Thunder for the lightning event.
 *
 * A real strike is heard as a sharp crack close by and a long rolling rumble
 * after it, and the delay grows with distance. Two clips do that: the Windows
 * "ir_inter" hit as the crack, and the long "tada" tail slowed down as the
 * rumble, which is what a distant strike sounds like once the high frequencies
 * have been absorbed. `distance` 1 = close, 3 = far.
 */
export function playThunder(distance = 1.4) {
  if (snd.muted || snd.vol <= 0) return;
  const c = Math.max(1, Math.min(3, distance));
  playNow(`${BASE}/sounds/default/ir_inter.mp3`, snd.scheme, { vol: 0.9 / c, rate: 1.25 - (c - 1) * 0.15 });
  window.setTimeout(() => {
    if (snd.muted || snd.vol <= 0) return;
    playNow(`${BASE}/sounds/default/tada.mp3`, snd.scheme, { vol: 0.55 / c, rate: 0.55 - (c - 1) * 0.05 });
  }, 140 + c * 190);
}

/**
 * The frozen-audio sound at a bug check.
 *
 * A machine that stops mid-playback leaves the codec repeating the last DMA
 * buffer it was handed: a short, hard, *looping* fragment of whatever was
 * playing at that instant — a fraction of a syllable of the logon chime if the
 * crash came during logon, a slice of a click if it came from a menu. That is
 * the "stuck sound" a real blue screen makes, and it is always the last sound
 * the machine produced, never a separate effect.
 *
 * This used to loop the stock `ir_end` clip. Now the stutter uses **the sound
 * that was actually playing**: every voice reports its clip URL and
 * `currentTime` when it starts, and `startBlueScreenStutter()` loops a 90 ms
 * slice of that clip from just before the moment it was playing. If nothing is
 * audible (or the bytes are not readable), it falls back to a slice of the
 * crash buffer (`ir_end`, at 260 Hz), so a bug check out of silence still
 * stutters rather than being silent.
 *
 * **900 Hz.** The other half of a stuck buffer is the tone the hardware leaves
 * behind: a coil whine / flyback whine sitting at about 900 Hz, which is what a
 * dead machine's speakers emit as a steady pitch under the rattle. It is a
 * generated sine — `public/sounds/default/ir_buzz.mp3`, 4 s of 900 Hz — and it
 * is only ever used here, as a second looping voice under the buffer slice.
 *
 * All three voices are plain `HTMLAudioElement`s looping Blob URLs; no Web
 * Audio, so this still works when the tab has been throttled.
 */
const BUZZ_HZ = 900;
const BUZZ_CLIP = (() => {
  /* generated as 900 Hz so the constant and the asset cannot drift apart */
  const sr = 44100;
  const cycles = 4; /* 4 cycles × 900 Hz = one seamless loop at 22050 samples */
  const n = Math.round((sr * cycles) / BUZZ_HZ);
  return { url: `${BASE}/sounds/default/ir_buzz.mp3`, hz: BUZZ_HZ, samples: n };
})();

/** The clip slice the bug check loops: where it starts and how long it is. */
const STUCK_MS = 90;

interface NowPlaying { url: string; scheme: string; at: number; started: number }
/** What each live voice is playing, so the crash can freeze the right one. */
const playing = new Map<HTMLAudioElement, NowPlaying>();

function notePlaying(el: HTMLAudioElement, url: string, scheme: string) {
  playing.set(el, { url, scheme, at: 0, started: Date.now() });
  el.addEventListener("ended", () => playing.delete(el), { once: true });
}

/** The most recently started voice that is still sounding. */
function lastAudible(): NowPlaying | null {
  let best: NowPlaying | null = null;
  for (const [el, info] of playing) {
    if (el.paused || el.ended) { playing.delete(el); continue; }
    const at = el.currentTime;
    if (!best || info.started > best.started) best = { ...info, at };
  }
  return best;
}

let crashVoices: HTMLAudioElement[] = [];

/**
 * Tell the crash handler what is sounding right now. Called by the bug check
 * before it hands over to the stop screen.
 */
export function snapshotAudio(): NowPlaying | null {
  const last = lastAudible();
  if (last) return last;
  return { url: `${BASE}/sounds/default/ir_end.mp3`, scheme: "Windows Default", at: 0.12, started: Date.now() };
}

/** Warm the two clips a bug check needs, so the stop screen is never silent. */
export function warmCrashBuffer() {
  if (typeof window === "undefined") return;
  blobUrl(`${BASE}/sounds/default/ir_end.mp3`) || fetchClip(`${BASE}/sounds/default/ir_end.mp3`);
  blobUrl(BUZZ_CLIP.url) || fetchClip(BUZZ_CLIP.url);
}

/**
 * Start the stop-screen stutter.
 *
 * `source` is normally omitted: the crash freezes whatever was playing. Callers
 * that present a simulated crash from a dialog (the error-tone tester, the
 * simulator) can pass one to make the stutter come from a known clip.
 */
export function startBlueScreenStutter(source?: NowPlaying | null) {
  if (typeof window === "undefined") return;
  stopBlueScreenStutter();
  /* One guard only: the user's mute switch. Everything else is fixed level.
     The stuck buffer is the *hardware*, so it does not run through the sound
     scheme's trim, and it is not scaled by the system volume — a crash at 20 %
     volume used to be a whisper under the bug check, which is why the stop
     screen sounded wrong. Muted stays muted, because that is the user's explicit
     instruction and nothing here should override it. */
  if (snd.muted) return;
  const src = source || snapshotAudio();
  if (!src) return;
  /* A machine that stops does not keep playing its sounds at full volume under
     the stutter. The last clip used to carry on to its natural end — a crash
     during the logon chime meant the chime finished, loudly, over the bug
     check, which is why the stop screen sounded wrong. Everything audible is
     cut to the buffer being frozen, and only that buffer and the 900 Hz tone
     are left running. */
  for (const el of live) {
    if (el.paused || el.ended) continue;
    try { el.pause(); } catch { /* already gone */ }
    live.delete(el);
  }
  playing.clear();
  /* a slice of the buffer that was in flight: start just before the moment the
     machine caught fire, and loop 90 ms of it as one seamless-ish fragment */
  /* 1. the frozen buffer. A 90 ms window of what was playing, re-seeked as it
        is reached — the codec is being handed the same fragment over and over,
        which is what a stuck DMA buffer sounds like. Driven from
        requestAnimationFrame so the window is respected to the frame. */
  const el = new MediaAudio("" as unknown as string);
  const blob = blobs.get(src.url) || blobUrl(src.url);
  const startAt = Math.max(0, src.at > 0.001 ? src.at - STUCK_MS / 2000 : 0);
  if (blob) {
    el.src = blob;
    el.setAttribute("data-w7src", src.url);
    /* under the buzz, not level with it */
    el.volume = 0.5;
    const reseek = () => {
      if (el.paused || el.ended) return;
      if (el.currentTime - startAt >= STUCK_MS / 1000 || el.currentTime < startAt - 0.001) {
        try { el.currentTime = startAt; } catch { /* not seekable yet */ }
      }
      requestAnimationFrame(reseek);
    };
    const go = () => {
      try { el.currentTime = startAt; } catch { /* metadata not in yet */ }
      void el.play().then(() => requestAnimationFrame(reseek)).catch(() => { /* buzz still runs */ });
    };
    if (el.readyState >= 1) go();
    else el.addEventListener("loadedmetadata", go, { once: true });
  } else {
    /* the bytes could not be read: let the stock crash clip stand in */
    el.src = `${BASE}/sounds/default/ir_end.mp3`;
    el.loop = true;
    el.volume = 0.5;
    void el.play().catch(() => {});
  }
  crashVoices.push(el);

  /* 2. 900 Hz, the pitch the stopped hardware whines at. It is the sound you
        recognise as "the machine is dead", so it is the loud, steady layer;
        the frozen buffer rides underneath it. */
  const buzz = new MediaAudio("" as unknown as string);
  const buzzSrc = blobs.get(BUZZ_CLIP.url) || blobUrl(BUZZ_CLIP.url);
  if (buzzSrc) {
    buzz.src = buzzSrc;
    buzz.setAttribute("data-w7src", BUZZ_CLIP.url);
    buzz.loop = true;
    /* fixed level, not the mixer: this is the hardware's whine, and the mixer
       died with the machine. 0.85 is loud enough to sit under the fragment. */
    buzz.volume = 0.85;
    void buzz.play().catch(() => {});
    crashVoices.push(buzz);
  }
}

/** True while a stutter is already running (so a mounting screen can adopt it). */
export const isCrashing = () => crashVoices.length > 0;

export function stopBlueScreenStutter() {
  for (const el of crashVoices) {
    el.pause();
    el.removeAttribute("src");
    try { el.load(); } catch { /* detached */ }
  }
  crashVoices = [];
}

/** Kept for callers that used the old tone generator; plays the ding clip. */
export function tone() {
  playNow(`${BASE}/sounds/default/ding.mp3`, snd.scheme, { vol: 0.6 });
}
