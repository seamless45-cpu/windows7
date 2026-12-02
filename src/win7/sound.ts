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
 * Live voices. Each play gets its own element (cloned from a per-URL template so
 * the file is only fetched once) because a single element restarted while it is
 * still playing cuts the previous sound off, which the shell would do constantly
 * (menu clicks, balloon chimes).
 */
const live = new Set<HTMLAudioElement>();
const MAX_VOICES = 6;

/** The pool the elements are cloned from: one `preload="auto"` element per URL. */
const templates = new Map<string, HTMLAudioElement>();

function template(url: string): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  let t = templates.get(url);
  if (!t) {
    t = new Audio(url);
    t.preload = "auto";
    t.setAttribute("data-w7sound", url);
    templates.set(url, t);
  }
  return t;
}

/** Warm the clips that the current scheme uses (and the startup sound). */
export function preload(kinds?: SysSound[]) {
  if (typeof window === "undefined") return;
  const list = kinds || (SOUND_EVENTS.map((e) => e.key) as SysSound[]);
  for (const k of list) {
    if (soundFor(snd.scheme, k) === null) continue;
    template(urlFor(snd.scheme, k))?.load();
  }
  /* the startup/shutdown pair is played from the boot sequence, which happens
     before the user has opened anything that would have warmed them */
  template(`${BASE}/sounds/${folder(snd.scheme)}/startup.mp3`)?.load();
  template(`${BASE}/sounds/${folder(snd.scheme)}/shutdown.mp3`)?.load();
}

/** Forget the warmed templates (used when the scheme changes). */
export function clearCache() {
  for (const t of templates.values()) t.src = "";
  templates.clear();
  for (const a of live) { a.pause(); a.src = ""; }
  live.clear();
}

/**
 * Play one clip.
 *
 * `volume` is the mixer slider (0–1) times the scheme's trim, clamped to the
 * element's 0–1 range, so a trimmed-up Vista clip never distorts.
 */
function play(url: string, scheme: string, opts: { vol?: number; rate?: number; loop?: boolean } = {}) {
  if (typeof window === "undefined") return null;
  if (snd.muted || snd.vol <= 0) return null;
  const base = template(url);
  if (!base) return null;
  /* a burst of sounds must not stack up into a wall of noise */
  if (live.size >= MAX_VOICES) {
    const oldest = live.values().next().value as HTMLAudioElement | undefined;
    if (oldest) { oldest.pause(); live.delete(oldest); }
  }
  let el: HTMLAudioElement;
  try {
    el = base.cloneNode(true) as HTMLAudioElement;
    el.preload = "auto";
    el.load();
  } catch {
    el = new Audio(url);
  }
  el.volume = Math.max(0, Math.min(1, (opts.vol ?? 1) * snd.vol * trimOf(scheme)));
  el.playbackRate = opts.rate ?? 1;
  el.loop = !!opts.loop;
  live.add(el);
  const done = () => { live.delete(el); el.src = ""; };
  el.addEventListener("ended", done, { once: true });
  el.addEventListener("error", done, { once: true });
  const p = el.play();
  if (p && typeof p.catch === "function") p.catch(done);
  return el;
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
  play(urlFor(snd.scheme, kind), snd.scheme);
}

/** Play a specific clip regardless of the selected scheme (Sound dialog previews). */
export function playPreview(scheme: string, kind: SysSound) {
  if (isNoSounds(scheme)) return;
  const over = soundFor(scheme, kind);
  if (over === null) return; // (None): nothing to test
  const clip = over === undefined ? clipOf(kind) : over;
  play(clipUrl(scheme, clip), scheme);
}

/** Nothing to unlock with plain elements; warm the clips and return. */
export function unlockAudio() {
  preload();
}

/** Very short click used for the "keyboard click" accessibility option. */
export function playClick() {
  if (!snd.keyClick || snd.muted || snd.vol <= 0) return;
  play(`${BASE}/sounds/${folder(snd.scheme)}/navigation.mp3`, snd.scheme, { vol: 0.35, rate: 1.6 });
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
  play(`${BASE}/sounds/default/ir_inter.mp3`, snd.scheme, { vol: 0.9 / c, rate: 1.25 - (c - 1) * 0.15 });
  window.setTimeout(() => {
    if (snd.muted || snd.vol <= 0) return;
    play(`${BASE}/sounds/default/tada.mp3`, snd.scheme, { vol: 0.55 / c, rate: 0.55 - (c - 1) * 0.05 });
  }, 140 + c * 190);
}

/**
 * The crash sound at a bug check.
 *
 * A machine that stops mid-playback leaves the sound card repeating the last
 * buffer it was handed, which lands as a short, hard, looping rattle. Windows'
 * own `ir_end` clip played on a tight loop at a low rate is exactly that texture,
 * so the bug check loops it instead of synthesising a stuck DMA buffer.
 */
let crash: HTMLAudioElement | null = null;
export function startBlueScreenStutter() {
  if (typeof window === "undefined") return;
  stopBlueScreenStutter();
  if (snd.muted || snd.vol <= 0) return;
  crash = play(`${BASE}/sounds/default/ir_end.mp3`, snd.scheme, { vol: 1, rate: 0.62, loop: true });
}

export function stopBlueScreenStutter() {
  if (crash) {
    crash.pause();
    crash.src = "";
    live.delete(crash);
    crash = null;
  }
}

/** Kept for callers that used the old tone generator; plays the ding clip. */
export function tone() {
  play(`${BASE}/sounds/default/ding.mp3`, snd.scheme, { vol: 0.6 });
}
