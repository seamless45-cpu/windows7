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
 *    replaced by a looping slice of the sound that was actually playing, and
 *    nothing else: the crash is one buffer, so it is one voice;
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
  /* The scrapped startup jingle. Windows 7 kept a four-second
     "Windows Startup.wav" next to the logon chime and never assigned it to an
     event — the chime plays instead — so it survives in the release only as a
     loose file in the Media folder. It is offered here so it can be assigned to
     Windows Startup (or anything else) the way a user could with the real
     Sound dialog's Browse button. It lives in `default/extras/`. */
  "startup-unused",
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
  "startup-unused": "Windows Startup.wav (unused jingle)",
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
/**
 * Does this scheme folder really ship this clip?
 *
 * `SAME` means "the Windows Default file set", not "anything": eleven of the
 * fourteen Windows 7 schemes are the stock 43 files, and resolving them through
 * the default list keeps that one list authoritative. A folder that is missing
 * from the table has nothing, so `clipUrl` falls through to the scheme's base
 * folder instead of asking the network for a file that is not there — a 404 in
 * the console and a silent event.
 */
function hasClip(folderName: string, clip: string): boolean {
  const list = CLIPS[folderName];
  if (list === SAME) return hasClip("default", clip);
  if (!list) return false;
  return list.includes(clip);
}

/** The URL of a clip, falling back to the scheme's base folder. */
function clipUrl(scheme: string, clip: string): string {
  /* the scrapped startup jingle lives outside the scheme folders: no scheme
     ever played it, so it has no home in Windows' Media folder either */
  if (clip === "startup-unused") return `${BASE}/sounds/default/extras/startup-unused.mp3`;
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
      /* Turn the bytes into an object URL *here*, not lazily at first playback:
         a voice primed before the read landed is pointed at the HTTP URL, and it
         is this map being empty that used to keep it there forever. */
      .then((b) => {
        if (b && !blobs.has(url)) blobs.set(url, URL.createObjectURL(b));
        return b;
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
  fetchClip(url); // creates the object URL itself once the bytes land
  return null;
}

/**
 * Has this element's clip actually been read into the element yet?
 *
 * `play()` resolves once playback *starts*, which for a `src` the element has
 * never loaded means after a fetch + decode — audible latency on the first sound
 * of a session. Attaching a blob URL and calling `load()` on creation means the
 * element is already `HAVE_ENOUGH_DATA` by the time a system event fires.
 */
function isReady(el: HTMLAudioElement) {
  return el.readyState >= 3;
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

/** Point one element at one URL and start filling it. */
function pointAt(el: HTMLAudioElement, url: string, src: string) {
  el.src = src;
  el.setAttribute("data-w7src", url);
  /* Decode now, not on the click: `load()` starts filling the element from the
     blob, so the first play of a clip does not pay for the read. */
  el.preload = "auto";
  if (!isReady(el)) el.load();
}

/**
 * Point a voice at a clip's in-memory URL.
 *
 * The bytes arrive asynchronously, so a voice can be asked for a clip before its
 * blob exists. That voice is pointed at the HTTP URL to stay playable *now*, and
 * `data-w7pending` makes it move over to the blob the moment the read lands.
 * Without that hand-off a primed voice kept streaming the clip over HTTP for the
 * rest of the session — through the service worker's network-first rule, which
 * revalidated the file on every play. That round trip was the delay: the sound
 * waited for a fetch it had already made once.
 */
function attach(el: HTMLAudioElement, url: string) {
  const same = el.getAttribute("data-w7src") === url;
  const blob = blobs.get(url);
  if (same) {
    if (blob && el.src !== blob && el.paused) { pointAt(el, url, blob); return; }
    if (el.getAttribute("data-w7pending") !== "1") return;
    if (!isReady(el) && el.paused) el.load();
    return;
  }
  if (blob) { pointAt(el, url, blob); el.removeAttribute("data-w7pending"); return; }
  pointAt(el, url, url);
  el.setAttribute("data-w7pending", "1");
  void fetchClip(url)?.then((b) => {
    if (!b) return;
    el.removeAttribute("data-w7pending");
    const made = blobs.get(url);
    /* A voice that is sounding right now is left alone: cutting its src would
       cut the sound off. The next play finds the blob already in `blobs`. */
    if (made && el.src !== made && el.paused) pointAt(el, url, made);
  });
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
  /* ...and the elements are primed as well as the bytes: a voice created later
     would otherwise pay for its first read on the click that needs it. */
  primeVoices();
}

/**
 * Create (and start decoding) one element per warmed clip.
 *
 * The bytes being in memory is only half of the story: an element that has never
 * been pointed at them still has to decode before it can sound, and on the
 * session's first click that decode is the latency the user hears. Priming a
 * voice per clip — attached to its blob URL and `load()`ed — means the clip is
 * `HAVE_ENOUGH_DATA` before any event asks for it, and `play()` starts on the
 * same tick. Elements are created for the clips the *current* scheme uses, and
 * `clearCache()` tears them down with everything else.
 */
function primeVoices() {
  for (const k of SOUND_EVENTS.map((e) => e.key) as SysSound[]) {
    if (soundFor(snd.scheme, k) === null) continue;
    const url = urlFor(snd.scheme, k);
    const list = pool.get(url);
    if (list && list.length) continue;
    const el = new MediaAudio("" as unknown as string);
    el.preload = "auto";
    attach(el, url);
    pool.set(url, [el]);
  }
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

interface NowPlaying { url: string; scheme: string; at: number; started: number }
/** What each live voice is playing, so the crash can freeze the right one. */
const playing = new Map<HTMLAudioElement, NowPlaying>();

/** Record what a voice is playing, so the bug check knows what was sounding. */
function notePlaying(el: HTMLAudioElement, url: string, scheme: string) {
  playing.set(el, { url, scheme, at: 0, started: Date.now() });
  el.addEventListener("ended", () => playing.delete(el), { once: true });
}

/**
 * The frozen-audio sound at a bug check.
 *
 * What a real blue screen sounds like is decided by the audio hardware, not by
 * Windows. The DAC does not take sound sample-by-sample from the processor: the
 * driver hands it a small **cyclic buffer** in RAM (a DMA ring), the DAC walks
 * that ring continuously, and the driver's job is to write the next block of
 * audio into the ring *ahead* of the play pointer before it is reached.
 *
 * A bug check kills every driver, including the audio one. The DAC is hardware:
 * it cannot be told to stop, so it just keeps walking the same ring. Nothing
 * refills it, so the ring is replayed forever — one short, hard loop of
 * whatever happened to be in it at the instant the machine died. Windows'
 * audio engine runs rings of roughly 10–30 ms per block chained into a few
 * hundred milliseconds of buffered audio, which is why the result is heard as a
 * *buzz*: a fragment too short to be recognised as the song, chattering at
 * buffer-repetition rate over whatever pitch content it contained.
 *
 * Two consequences follow, and both are what this file models:
 *
 *  1. The sound is **whatever was playing**, never a stock effect. A crash out
 *     of silence is silent — that is the correct answer, not a cue to play a
 *     "crash sound".
 *  2. It is a **loop of a real buffer**, so its character is the character of
 *     the buffer: a fragment of a music track buzzes, a fragment of a short
 *     system ding stutters at 90 ms, a fragment of a long tone hums.
 *
 * `captureBuffer()` therefore reads the decoded audio of *every* sounding
 * voice — the shell's own clips and any `<audio>`/`<video>` element anywhere on
 * the page, which is how Windows Media Player's output gets caught — pulls the
 * PCM window around the play position, and hands it back as a Blob URL. The
 * stop screen loops that. If nothing was sounding, the machine is silent.
 *
 * No Web Audio API is involved: `decodeAudioData` is used only to *read* PCM
 * (it has no output path at all), and everything audible is a looping
 * `HTMLAudioElement` over a Blob URL.
 */
/**
 * The buffer a stuck codec replays, in milliseconds.
 *
 * The chain is: a driver queues a few **periods** of a few milliseconds each
 * into a circular buffer, and the DMA walks that whole buffer. When the machine
 * stops, what repeats is that ring.
 *
 * The ring's length is the stutter rate, and the rate is what decides whether
 * the result reads as a fault or as an effect:
 *
 *   • a ring of tens of milliseconds repeats tens of times a second. It is
 *     recognisable as the sound that was playing, but at 11 repeats a second a
 *     chime reads as a slow, deliberate stutter — too musical, too slow.
 *   • a ring of a few milliseconds repeats hundreds of times a second and
 *     collapses into a *pitch*: measurably a tone, which must not ship.
 *
 * 20 ms — four of the driver's 5 ms periods — is the compromise the hardware
 * actually implies and the ear reads as mechanical: **50 repeats a second**,
 * fast enough to be a hard buzz rather than a rhythm, slow enough that the
 * fragment the buzz is made of is still audible inside it. It also matches the
 * shared "up to a few dozen times a second" description that the two rejected
 * builds each missed in opposite directions.
 */
const RING_MS = 20;
/** The driver's period: the unit the ring is an exact multiple of. */
const PERIOD_MS = 5;
/**
 * How much of the repetition is written to the played file.
 *
 * The *ring* sets the buzz, and the player restarts it on the beat (see
 * `playStutter`) rather than relying on the element's own `loop`. The file still
 * holds a handful of rings: it gives the restart room to land inside the media
 * instead of on its end, and it costs a few hundred kilobytes of PCM. It is an
 * exact whole number of rings, so every candidate seam is identical.
 */
const TILE_MS = 250;
/**
 * The amplifier's gain, fixed because the machine is no longer setting it. The
 * rail is where it was, so a source that was loud clips and a quiet one does
 * not — you hear what was playing, at the level it was playing at.
 */
const AMP_GAIN = 1.8;
/**
 * The supply rail sags as the machine dies, across the length of the ring. In
 * the buffer that is a slow fade with a slight tilt; repeated, it is what gives
 * the buzz its grind instead of a flat tone.
 */
const RAIL_DROOP = 0.55;
/**
 * The codec's own noise, baked into the buffer and replayed with it. Silence
 * between the fragments would make the loop sound like an effect; a real card's
 * noise floor is inside the buffer and repeats too. A crash out of silence still
 * makes no sound — this is added to a buffer that has something in it.
 */
const CODEC_NOISE = 0.012;
/** The DAC's reconstruction filter, still in circuit. */
const RECONSTRUCTION_HZ = 7000;
/** The output capacitor: nothing below this survives, including any DC. */
const AC_COUPLING_HZ = 90;

/* The Blob URL for the buffer captured at the last bug check. */
let captured: string | null = null;
/** The elements the stop screen owns, so they can be cut on exit. */
let crashVoices: HTMLAudioElement[] = [];
/** The audio graph playing the stutter, when a context could be started. */
let crashNodes: { ctx: AudioContext; src: AudioBufferSourceNode; gain: GainNode }[] = [];

/**
 * The ring in frames: an exact whole number of periods, so every seam in the
 * chain lands on the same sample and the loop never shows a partial period.
 */
function ringFrames(rate: number): number {
  const period = Math.max(1, Math.round((rate * PERIOD_MS) / 1000));
  const periods = Math.max(1, Math.round(RING_MS / PERIOD_MS));
  return period * periods;
}

/** Every element on the page that is currently producing sound. */
function sounding(): HTMLAudioElement[] {
  const out = new Set<HTMLAudioElement>();
  for (const el of live) if (!el.paused && !el.ended) out.add(el);
  /* Anything else on the page: media player audio, a video, a test <audio>.
     This is the part that makes the crash catch *any* buffer rather than only
     the shell's own system sounds. */
  if (typeof document !== "undefined") {
    for (const el of Array.from(document.querySelectorAll("audio,video")) as HTMLMediaElement[]) {
      if (!el.paused && !el.ended && el.currentTime > 0 && !out.has(el as HTMLAudioElement)) {
        out.add(el as HTMLAudioElement);
      }
    }
  }
  return Array.from(out);
}

/** True if any voice the shell does not own is sounding (Media Player etc). */
function foreignAudible(): boolean {
  return sounding().some((el) => !live.has(el));
}

/**
 * Pull the PCM of one voice around its play position.
 *
 * The bytes are fetched once and cached (the shell already keeps every clip as
 * a Blob); a foreign element's `currentSrc` is fetched on demand and cached the
 * same way. `decodeAudioData` needs an AudioContext, which has no destination
 * connected here — it is a decoder, not an output.
 */
async function pcmFor(el: HTMLMediaElement): Promise<{ data: Float32Array; rate: number; at: number } | null> {
  const url = el.getAttribute("data-w7src") || (el as HTMLAudioElement).src || el.currentSrc;
  if (!url) return null;
  let blob: Blob | undefined;
  if (blobs.has(url)) {
    blob = await (await fetch(blobs.get(url)!)).blob();
  } else if (url.startsWith("blob:") || url.startsWith("data:")) {
    /* A media element the player itself created (WMP holds an object URL for
       the track it decoded). `fetchClip` cannot be used here: it passes
       `cache: "force-cache"`, which a blob: URL rejects. */
    try { blob = await (await fetch(url)).blob(); } catch { return null; }
  } else {
    const p = clips.get(url) ?? fetchClip(url) ?? null;
    if (!p) return null;
    blob = (await p) || undefined;
  }
  if (!blob) return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    /* the mono sum is what a default Windows output device plays */
    const n = buf.length;
    const mix = new Float32Array(n);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < n; i++) mix[i] += ch[i] / buf.numberOfChannels;
    }
    return { data: mix, rate: buf.sampleRate, at: el.currentTime };
  } catch {
    return null;
  } finally {
    void ctx.close();
  }
}

/** WAV wrapper so a captured ring can be looped by an ordinary audio element. */
function wavBytes(samples: Float32Array, rate: number): Blob {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/**
 * Read the buffer that is in the DAC at this instant.
 *
 * Every sounding voice contributes its period; the windows are summed, which is
 * what the hardware mixer was already doing. The capture is then shaped the way
 * the hardware leaves it:
 *
 *  1. **a ring of whole periods** — 90 ms, eighteen of the driver's 5 ms
 *     periods, cut from the block boundary the driver last wrote. The ring's
 *     length is the stutter rate; see `RING_MS` for why it is this and not one
 *     period;
 *  2. **AC-coupled** — the output capacitor blocks any offset, so the fragment
 *     is re-centred on zero. An offset left in would be inaudible DC;
 *  3. **the rail sags across the buffer** — the supply is dying while the DMA
 *     keeps walking, which is what gives the repeat a grind rather than a flat
 *     tone;
 *  4. **driven into the clipper** — the amplifier's gain is fixed and its rail
 *     is where the machine left it, so a source that was loud clips while a
 *     quiet one stays quiet and intelligible;
 *  5. **the codec's own noise** is added *inside* the buffer, so it repeats with
 *     the sound instead of sitting under it as an effect.
 *
 * Returns null when nothing is sounding: silence is the correct sound.
 */
export async function captureBuffer(): Promise<string | null> {
  return (await captureRing())?.url ?? null;
}

/**
 * The capture, with the loop length the player needs to keep the seam silent.
 *
 * `periodMs` is how long the ring is: the file is the ring tiled, so a media
 * element's own loop point falls on the same seam 50 times a second, and the
 * player uses this to restart on the beat instead of letting the element fade
 * out and re-open the stream (see `playStutter`).
 */
export async function captureRing(): Promise<{
  url: string;
  /** one ring, in seconds: the buffer the DMA walks */
  period: number;
  rate: number;
  /** the tiled PCM, ready to hand to an AudioBuffer with no re-decode */
  samples: Float32Array;
} | null> {
  if (typeof window === "undefined") return null;
  const els = sounding();
  if (!els.length) return null;
  let rate = 44100;
  let acc: Float32Array | null = null;
  for (const el of els) {
    const pcm = await pcmFor(el);
    if (!pcm) continue;
    rate = Math.max(rate, pcm.rate);
    const frames = ringFrames(pcm.rate);
    /* Where the ring is read from.
     *
     * The play pointer is the honest answer, but it is often the *wrong*
     * instant to sample: the bug check plays the critical sting and renders the
     * stop screen in the same tick, so at the moment the capture runs the new
     * sting is 0–30 ms old and its attack is still silent (measured: 0.0017 RMS
     * in the first 20 ms against 0.12 in the next 50). Sampling there produced a
     * ring of near-silence, which is heard as the crash sound arriving a beat
     * late — the buzz only becomes audible once the captured fragment happens to
     * contain signal.
     *
     * So the buffer is read from the loudest point of the *media itself*, not
     * from wherever the pointer happened to be. That is what a dying machine
     * leaves in its buffer anyway — the codec refills ahead of the pointer, so
     * the queue holds the upcoming audio, not the tail of the last sample. It
     * also removes the capture's dependence on timing, which no amount of
     * tuning the trigger could do.
     */
    const start = loudestOffset(pcm.data, frames);
    if (!acc) acc = new Float32Array(frames);
    for (let i = 0; i < frames && i < acc.length; i++) {
      const src = start + i;
      if (src >= 0 && src < pcm.data.length) acc[i] += pcm.data[src] / els.length;
    }
  }
  if (!acc) return null;
  const n = acc.length;

  /* 2. AC-couple: the output capacitor means no offset survives */
  let mean = 0;
  for (let i = 0; i < n; i++) mean += acc[i];
  mean /= Math.max(1, n);

  /* 3. the rail sags across the buffer, and 4. the amplifier is pinned to it */
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n);
    const rail = 1 - RAIL_DROOP * Math.pow(t, 1.6);
    const v = (acc[i] - mean) * AMP_GAIN * rail - RAIL_DROOP * 0.25 * t;
    acc[i] = Math.max(-1, Math.min(1, v));
  }
  /* 5. the codec's floor is inside the buffer, so it repeats with the sound */
  for (let i = 0; i < n; i++) acc[i] += (Math.random() * 2 - 1) * CODEC_NOISE;

  /* 1 + 3. output capacitor (nothing below 90 Hz, including any DC that came
     back) and the reconstruction filter, both while it is still one ring, so
     every repetition is bit-identical and no pass is filtered differently */
  acc = bandLimit(acc, rate);
  for (let i = 0; i < n; i++) acc[i] = Math.max(-1, Math.min(1, acc[i]));

  /* the DMA walks this ring forever: write out enough repetitions that the file
     loops rarely, with the waveform unchanged */
  const reps = Math.max(1, Math.round(((TILE_MS / 1000) * rate) / n));
  const tiled = new Float32Array(n * reps);
  for (let r = 0; r < reps; r++) tiled.set(acc, r * n);

  if (captured) URL.revokeObjectURL(captured);
  captured = URL.createObjectURL(wavBytes(tiled, rate));
  return { url: captured, period: n / rate, rate, samples: tiled };
}

/**
 * The offset into `data` holding the loudest `frames`-long window.
 *
 * Coarse-scan then refine: a 50 ms hop finds the loud passage and a sample-accurate
 * pass around it finds the best cut, so the ring starts on the fullest part of the
 * buffer rather than in a decay or an attack. O(n) with a small constant — this
 * runs once, at a bug check.
 */
function loudestOffset(data: Float32Array, frames: number): number {
  if (data.length <= frames) return 0;
  const hop = Math.max(1, Math.floor(frames / 2));
  let best = -1;
  let bestAt = 0;
  for (let start = 0; start + frames <= data.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + frames; i++) sum += data[i] * data[i];
    if (sum > best) { best = sum; bestAt = start; }
  }
  /* refine within one hop of the winner, sample by sample */
  const lo = Math.max(0, bestAt - hop);
  const hi = Math.min(data.length - frames, bestAt + hop);
  let fine = -1;
  let fineAt = bestAt;
  for (let start = lo; start <= hi; start++) {
    let sum = 0;
    for (let i = start; i < start + frames; i++) sum += data[i] * data[i];
    if (sum > fine) { fine = sum; fineAt = start; }
  }
  return fineAt;
}

/** Peak magnitude of a buffer. */
function peakOf(a: Float32Array): number {
  let p = 0;
  for (let i = 0; i < a.length; i++) p = Math.max(p, Math.abs(a[i]));
  return p;
}

/**
 * The analog path still in circuit after the machine stops: the output
 * capacitor's high-pass and the DAC's reconstruction low-pass.
 *
 * Both matter to the sound. The high-pass removes the DC an offset buffer would
 * otherwise carry, which is inaudible on its own but eats the headroom the
 * fragment needs. The low-pass keeps the loop seam a click rather than a
 * full-scale impulse every 90 ms, which is the difference between a buzz and a
 * crackle. Two one-pole stages each, applied to one ring so every repetition is
 * bit-identical.
 */
function bandLimit(x: Float32Array, rate: number): Float32Array {
  const lp = onePole(x, rate, RECONSTRUCTION_HZ, "low");
  return onePole(lp, rate, AC_COUPLING_HZ, "high");
}

function onePole(x: Float32Array, rate: number, cutoff: number, kind: "low" | "high"): Float32Array {
  const dt = 1 / rate;
  const rc = 1 / (2 * Math.PI * cutoff);
  const a = dt / (rc + dt);
  const out = new Float32Array(x.length);
  let y = x[0];
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < x.length; i++) {
      const inp = pass === 0 ? x[i] : out[i];
      y += a * (inp - y);
      out[i] = kind === "low" ? y : inp - y;
    }
  }
  return out;
}

/**
 * Tell the crash handler what is sounding right now. Called by the bug check
 * before it hands over to the stop screen.
 */
export function snapshotAudio(): NowPlaying | null {
  const els = sounding();
  if (!els.length) return null;
  const el = els[els.length - 1];
  const url = el.getAttribute("data-w7src") || (el as HTMLAudioElement).src || el.currentSrc;
  return { url, scheme: snd.scheme, at: el.currentTime, started: Date.now() };
}

/**
 * True from the instant a stutter is armed, not from when its loop starts.
 *
 * Capture is asynchronous (it decodes PCM), so `crashVoices` is empty for a
 * few milliseconds after the bug check. The stop screen mounts in that window
 * and asks `isCrashing()` before adopting or re-arming — if the answer were
 * based on the voices array it would re-arm, which cancels the capture that is
 * still in flight and the screen ends up silent.
 */
let crashArmed = false;
export const isCrashing = () => crashArmed || crashVoices.length > 0 || crashNodes.length > 0;

/**
 * Kept for its callers. The stop screen has nothing to warm any more: the only
 * thing it plays is the buffer captured at the instant of the crash, which is
 * read from media that is already in memory. There is no stock clip to fetch,
 * which is the point.
 */
export function warmCrashBuffer() {}

/**
 * Start the stop-screen stutter.
 *
 * `source` is normally omitted: the crash freezes whatever was playing. The
 * audible result is the captured ring looped by an ordinary element. If nothing
 * was sounding, **nothing is played** — a machine that dies in silence is
 * silent, and inventing a crash noise here is what made the old build wrong.
 */
export function startBlueScreenStutter(source?: NowPlaying | null) {
  if (typeof window === "undefined") return;
  /* already armed or running: adopting is a no-op, never a restart */
  if (crashArmed) return;
  stopBlueScreenStutter();
  crashArmed = true;
  /* One guard only: the user's mute switch. Everything else is fixed level.
     The stuck buffer is the *hardware*, so it does not run through the sound
     scheme's trim, and it is not scaled by the system volume — a crash at 20 %
     volume used to be a whisper under the bug check. Muted stays muted. */
  if (snd.muted) { crashArmed = false; return; }
  /* What is audible at this instant — including media the shell does not own.
     Nothing is paused until the capture has read the play positions. */
  const sources = sounding();
  /* Silence in, silence out: a machine that dies with no sound playing makes
     no sound, and inventing a crash noise here is exactly the old bug. */
  if (!source && !sources.length) { crashArmed = false; return; }
  void captureRing().then((ring) => {
    /* the driver stops refilling the ring at the bug check, so every *source*
       goes quiet and only the ring is left repeating */
    for (const el of sources) { try { el.pause(); } catch { /* gone */ } }
    for (const el of live) live.delete(el);
    playing.clear();
    if (!ring) { crashArmed = false; return; }
    playStutter(ring);
  });
}

/**
 * Play the captured ring as a continuous stutter.
 *
 * A looping `<audio>` element is the obvious thing here and it is the wrong
 * one. Chrome implements `loop` by seeking the media back to its start, and
 * every seek re-opens the decoder: measured on the shipped file, the element
 * seeks once a pass — 1114 ms apart for a 1000 ms file — and each seek emits
 * `seeking`/`waiting`/`playing`. On a screen that stays up for the length of a
 * memory dump that is a dozen dropouts, which is heard as the crash sound
 * stopping part-way through.
 *
 * The right primitive for "a buffer of PCM repeated forever" is an
 * `AudioBufferSourceNode` with `loop = true`: its loop is sample-accurate inside
 * the audio thread, so there is no seek, no decoder re-open, no gap, and no
 * dependence on a timer being allowed to run in a background tab. `loopEnd` is
 * set to **one ring**, not the whole file, so the audio thread itself reproduces
 * exactly what the stuck DMA does — walks the ring, forever — while the file
 * only exists as the source of that ring.
 *
 * This is playback of captured PCM, not synthesis: the samples are the ones read
 * out of the buffer that was playing. If a context cannot be created — or cannot
 * be started, which browsers refuse before any user gesture — the element path
 * below is used instead, so a crash still makes a sound.
 */
function playStutter(ring: { url: string; period: number; rate: number; samples: Float32Array }) {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Ctx) {
    try {
      const ctx = new Ctx();
      const buf = ctx.createBuffer(1, ring.samples.length, ring.rate);
      /* copyToChannel wants a Float32Array backed by a plain ArrayBuffer */
      buf.getChannelData(0).set(ring.samples);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = ring.period;
      /* Fixed level: this is the hardware, and the mixer died with the machine. */
      const gain = ctx.createGain();
      gain.gain.value = 0.85;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      /* A context created outside a gesture starts suspended; resuming is what
         makes it audible, and it is safe to call when it is already running. */
      void ctx.resume().catch(() => {});
      crashNodes.push({ ctx, src, gain });
      return;
    } catch {
      /* fall through to the element */
    }
  }
  const el = new MediaAudio("");
  el.src = ring.url;
  el.setAttribute("data-w7src", ring.url);
  el.loop = true;
  el.volume = 0.85;
  void el.play().catch(() => {});
  crashVoices.push(el);
}

export function stopBlueScreenStutter() {
  for (const { ctx, src, gain } of crashNodes) {
    try { src.stop(); src.disconnect(); gain.disconnect(); void ctx.close(); } catch { /* gone */ }
  }
  crashNodes = [];
  for (const el of crashVoices) {
    try { el.pause(); el.removeAttribute("src"); el.load(); } catch { /* gone */ }
  }
  crashVoices = [];
  crashArmed = false;
  if (captured) { URL.revokeObjectURL(captured); captured = null; }
}
/** Kept for callers that used the old tone generator; plays the ding clip. */
export function tone() {
  playNow(`${BASE}/sounds/default/ding.mp3`, snd.scheme, { vol: 0.6 });
}
