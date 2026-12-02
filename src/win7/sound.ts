/**
 * Windows 7 sound schemes.
 *
 * The clips in `public/sounds/<scheme>` are the real Windows 7 sounds: the
 * fourteen schemes that shipped with the OS (Windows Default, Afternoon,
 * Calligraphy, Characters, Cityscape, Delta, Festival, Garden, Heritage,
 * Landscape, Quirky, Raga, Savannah and Sonata) plus the "No Sounds" scheme,
 * which Windows implements by simply not playing anything.
 *
 * Clips are decoded once per session and played through Web Audio so the
 * volume slider, mute and the selected scheme all apply, and several sounds
 * can overlap the way they do on Windows.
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
  { key: "mailbeep", label: "New Mail Notification" },
  { key: "tada", label: "Complete" },
  { key: "speech-on", label: "Speech Recognition — Listening" },
  { key: "speech-off", label: "Speech Recognition — Not listening" },
  { key: "speech-sleep", label: "Speech Recognition — Sleeping" },
  { key: "speech-misrecognition", label: "Speech Recognition — Misrecognition" },
  { key: "speech-disambiguation", label: "Speech Recognition — Disambiguation" },
];

/**
 * The sound schemes this PC offers: the fourteen Windows 7 sets, the four
 * Windows Vista sets (Vista Default, Glass, Pearl, Tinker) and No Sounds.
 *
 * The Vista sets are the genuine Vista RTM recordings, imported from the Vista
 * media by `scripts/import-vista-sounds.mjs` (44.1 kHz stereo WAV -> 22 kHz
 * mono MP3) and stored in `public/sounds/VistaDefault|VistaGlass|VistaPearl|
 * VistaTinker`. They are *different* clips from the Windows 7 ones, including
 * Vista Default: Vista and 7 shipped different recordings for the same events.
 */
export const SCHEMES = [
  "Windows Default",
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
  "No Sounds",
] as const;

export type Scheme = (typeof SCHEMES)[number];
export const isScheme = (v: unknown): v is Scheme => typeof v === "string" && (SCHEMES as readonly string[]).includes(v);

/** What each scheme is, for the Sound dialog's description line. */
export const SCHEME_META: Record<Scheme, { version: string; note: string }> = {
  "Windows Default": { version: "Windows 7", note: "The sounds Windows 7 uses out of the box." },
  Afternoon: { version: "Windows 7", note: "Warm, mellow chimes." },
  Calligraphy: { version: "Windows 7", note: "Brush-stroke bells." },
  Characters: { version: "Windows 7", note: "Playful, cartoonish set." },
  Cityscape: { version: "Windows 7", note: "Clean, urban tones." },
  Delta: { version: "Windows 7", note: "Low, earthy set." },
  Festival: { version: "Windows 7", note: "Bright celebratory set." },
  Garden: { version: "Windows 7", note: "Soft, breezy set." },
  Heritage: { version: "Windows 7", note: "Traditional, stately set." },
  Landscape: { version: "Windows 7", note: "Open, airy set." },
  Quirky: { version: "Windows 7", note: "Offbeat, comedic set." },
  Raga: { version: "Windows 7", note: "Indian-inspired set." },
  Savannah: { version: "Windows 7", note: "Wide, warm set." },
  Sonata: { version: "Windows 7", note: "Classical piano set." },
  "Vista Default": { version: "Windows Vista", note: "The sounds Windows Vista used out of the box." },
  "Vista Glass": { version: "Windows Vista", note: "Vista's Glass set: glassy bells. Covers part of the events; the rest play Vista Default." },
  "Vista Pearl": { version: "Windows Vista", note: "Vista's Pearl set: soft, rounded tones. Covers part of the events; the rest play Vista Default." },
  "Vista Tinker": { version: "Windows Vista", note: "Vista's Tinker set: short, wooden hits. Covers part of the events; the rest play Vista Default." },
  "No Sounds": { version: "Windows 7", note: "Silences every event." },
};

export const isNoSounds = (scheme: string) => scheme === "No Sounds";

/** "Vista Glass" lives in the folder "VistaGlass"; Windows Default in "default". */
const folder = (scheme: string) => (scheme === "Windows Default" ? "default" : scheme.replace(/^Vista /, "Vista"));


// Inlined by next.config.ts (`env`): "" locally, "/windows7" on GitHub Pages.
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

let ctx: AudioContext | null = null;
/**
 * Everything the simulator plays goes through one master gain, and a rolling
 * recorder keeps the last 1.5 s of that output. The bug check screen uses that
 * ring buffer to freeze and repeat the very last audio fragment it can hear,
 * which is what a real machine does when the driver dies mid-playback.
 */
let master: GainNode | null = null;
let tap: ScriptProcessorNode | null = null;
const RING_SECONDS = 1.5;
let ringL: Float32Array = new Float32Array(0);
let ringR: Float32Array = new Float32Array(0);
let ringPos = 0;
const cache = new Map<string, AudioBuffer | "loading" | "failed">();
const pending = new Set<string>();

export function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (!master) {
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    // ScriptProcessor is deprecated but is the only tap that works everywhere
    // without shipping an AudioWorklet module.
    try {
      const n = 2048;
      tap = ctx.createScriptProcessor(n, 2, 2);
      ringL = new Float32Array(Math.ceil(ctx.sampleRate * RING_SECONDS));
      ringR = new Float32Array(ringL.length);
      tap.onaudioprocess = (ev) => {
        const l = ev.inputBuffer.getChannelData(0);
        const r = ev.inputBuffer.numberOfChannels > 1 ? ev.inputBuffer.getChannelData(1) : l;
        for (let i = 0; i < l.length; i++) {
          ringL[ringPos] = l[i];
          ringR[ringPos] = r[i];
          ringPos = (ringPos + 1) % ringL.length;
        }
      };
      master.connect(tap);
      // A ScriptProcessor with a silent output still receives audio; connecting
      // it to a 0-gain node keeps the graph running without doubling the sound.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      tap.connect(mute);
      mute.connect(ctx.destination);
    } catch {
      // No ScriptProcessor available: play normally, just without the recorder
      // the bug check uses. Do NOT reconnect master — that doubles the volume.
      tap = null;
    }
  }
  return ctx;
}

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
 * Per-scheme sound assignments.
 *
 * Windows stores a scheme as event -> .wav assignments, so an event can be
 * silenced or pointed at a different clip without touching the others. The
 * overrides live in localStorage and are keyed by scheme + event.
 */
export const SOUND_CLIPS = [
  "default", "logon", "logoff", "startup", "shutdown", "minimize", "restore",
  "ding", "error", "exclaim", "critical", "balloon", "notify", "recycle",
  "menu", "uac", "print", "hardware-insert", "hardware-remove", "hardware-fail",
  "battery-low", "battery-critical", "feed", "infobar", "popup", "navigation",
  "ringin", "ringout", "tada", "chimes", "chord",
  // Windows' Media folder also carries these, and the Sounds drop-down lists
  // every .wav in the folder, so they are selectable here too.
  "ir_begin", "ir_end", "ir_inter", "shutdown-long",
] as const;

const CLIP_LABEL: Record<string, string> = {
  default: "Windows Default",
  logon: "Windows Logon Sound",
  logoff: "Windows Logoff Sound",
  startup: "Windows Startup",
  shutdown: "Windows Shutdown",
  minimize: "Windows Minimize",
  restore: "Windows Restore",
  ding: "Windows Ding",
  error: "Windows Error",
  exclaim: "Windows Exclamation",
  critical: "Windows Critical Stop",
  balloon: "Windows Balloon",
  notify: "Windows Notify",
  recycle: "Windows Recycle",
  menu: "Windows Menu Command",
  uac: "Windows User Account Control",
  print: "Windows Print complete",
  "hardware-insert": "Windows Hardware Insert",
  "hardware-remove": "Windows Hardware Remove",
  "hardware-fail": "Windows Hardware Fail",
  "battery-low": "Windows Battery Low",
  "battery-critical": "Windows Battery Critical",
  feed: "Windows Feed Discovered",
  infobar: "Windows Information Bar",
  popup: "Windows Pop-up Blocked",
  navigation: "Windows Navigation Start",
  ringin: "Windows Ringin",
  ringout: "Windows Ringout",
  tada: "Windows Tada",
  chimes: "chimes",
  chord: "chord",
  ir_begin: "ir_begin",
  ir_end: "ir_end",
  ir_inter: "ir_inter",
  "shutdown-long": "Windows Shutdown (long)",
};
export const clipLabel = (clip: string) => CLIP_LABEL[clip] || clip;

type Overrides = Record<string, string | null>;

function readOverrides(): Overrides {
  try {
    return JSON.parse(localStorage.getItem("win7.soundmap") || "{}") as Overrides;
  } catch {
    return {};
  }
}
function writeOverrides(o: Overrides) {
  try {
    localStorage.setItem("win7.soundmap", JSON.stringify(o));
  } catch {
    /* storage disabled */
  }
}

/**
 * The clip an event plays in a scheme: the override if the user assigned one,
 * `null` when they chose (None), otherwise the scheme default.
 */
export function soundFor(scheme: string, kind: SysSound): string | null | undefined {
  const o = readOverrides();
  const key = scheme + "/" + kind;
  if (key in o) return o[key];
  return undefined;
}

/** Assign a clip to an event, or `null` for (None); `undefined` restores. */
export function setSoundFor(scheme: string, kind: SysSound, clip: string | null | undefined) {
  const o = readOverrides();
  const key = scheme + "/" + kind;
  if (clip === undefined) delete o[key];
  else o[key] = clip;
  writeOverrides(o);
  clearCache();
}

/**
 * Where a scheme's unassigned events come from. Windows' alternative schemes
 * only redefine part of the program-event list; the rest play from the base
 * scheme. Vista's base is Vista Default, never Windows 7's set.
 */
const fallbackScheme = (scheme: string) =>
  scheme.startsWith("Vista ") && scheme !== "Vista Default" ? "Vista Default" : "Windows Default";

const clipOf = (kind: SysSound) => CLIP[kind] ?? kind;
const url = (scheme: string, kind: SysSound) => {
  const over = soundFor(scheme, kind);
  const clip = over === undefined ? clipOf(kind) : over;
  // Every scheme folder ships MP3s, including the imported Vista ones.
  return `${BASE}/sounds/${folder(scheme)}/${clip}.mp3`;
};

/** Fetch and decode a clip; safe to call repeatedly. */
function load(scheme: string, kind: SysSound) {
  const c = ac();
  if (!c || isNoSounds(scheme)) return;
  if (soundFor(scheme, kind) === null) return; // the user chose (None)
  const key = scheme + "/" + kind;
  if (cache.has(key)) return;
  cache.set(key, "loading");
  pending.add(key);
  fetch(url(scheme, kind))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((ab) => c.decodeAudioData(ab))
    .then((buf) => {
      if (needsEqualise(scheme)) equalise(buf);
      cache.set(key, buf);
      pending.delete(key);
    })
    .catch(() => {
      // Windows' alternative schemes only redefine 20 of the program events;
      // for the rest the OS keeps using the Windows Default clip. Fall back to
      // it so every scheme is complete instead of silently dropping a sound.
      const base = fallbackScheme(scheme);
      if (scheme !== base) {
        const dkey = base + "/" + kind;
        if (!cache.has(dkey)) {
          load(base, kind);
          // retry once the default clip arrives
          const wait = (n: number) => {
            const b = cache.get(dkey);
            if (b && typeof b === "object") { cache.set(key, b); pending.delete(key); return; }
            if (n < 40) setTimeout(() => wait(n + 1), 60);
            else { cache.set(key, "failed"); pending.delete(key); }
          };
          setTimeout(() => wait(0), 60);
          return;
        }
        const d = cache.get(dkey);
        if (d && typeof d === "object") { cache.set(key, d); pending.delete(key); return; }
      }
      cache.set(key, "failed");
      pending.delete(key);
    });
}

/** Warm the clips for the current scheme (and the startup sound). */
export function preload(kinds?: SysSound[]) {
  const list = kinds || (SOUND_EVENTS.map((e) => e.key) as SysSound[]);
  list.forEach((k) => load(snd.scheme, k));
}

/** Forget cached clips (used when the scheme changes). */
export function clearCache() {
  cache.clear();
  pending.clear();
}

/**
 * Level of the imported Vista sets.
 *
 * Measured on the decoded PCM (all clips in `public/sounds/VistaDefault`):
 *
 * | set             | peak        | RMS over active audio |
 * | --------------- | ----------- | --------------------- |
 * | Windows Default | −1 … −7 dBFS | ≈ −18 dBFS            |
 * | Vista Default   | −17 … −41 dBFS | ≈ −38 dBFS          |
 *
 * The Vista recordings are ~18–20 dB down and *unmastered* — their own peaks
 * spread over 24 dB, so `menu` (−41) and `ringout` (−17) are wildly different
 * from each other. A single master fader cannot fix that: turning everything up
 * makes the loud clips clip and leaves the quiet ones quiet.
 *
 * So the mixer equalises the Vista sets once, at decode time, by measured RMS
 * over the clip's active content, then limits the result so the peak cannot
 * exceed −2 dBFS. Measured on the shipped files this lifts the set's median RMS
 * from −35.6 to −20.6 dBFS (Windows 7's own set sits at −17.6) with no clip
 * clipping; the remaining spread is crest factor in the recordings themselves.
 * Windows 7's own set is left exactly as shipped — this is a fix for the
 * imported material only.
 */
const VISTA_EQ_TARGET_RMS = 0.11; // ≈ −19 dBFS over active audio
const VISTA_EQ_MAX_PEAK = 0.98;

function equalise(buf: AudioBuffer, targetRms = VISTA_EQ_TARGET_RMS, maxPeak = VISTA_EQ_MAX_PEAK) {
  const chans = buf.numberOfChannels;
  let sum = 0;
  let n = 0;
  let peak = 0;
  for (let ch = 0; ch < chans; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const v = d[i];
      const a = v < 0 ? -v : v;
      if (a > peak) peak = a;
      /* silence between phrases must not drag the measurement down, or an
         orchestral chime ends up 10 dB louder than a blip with the same body */
      if (a > 0.001) { sum += v * v; n++; }
    }
  }
  if (n === 0 || peak <= 0) return;
  const rms = Math.sqrt(sum / n);
  if (rms <= 0) return;
  const gain = Math.min(targetRms / rms, maxPeak / peak, 32);
  if (Math.abs(gain - 1) < 0.05) return;
  for (let ch = 0; ch < chans; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] *= gain;
  }
}

/** Only the imported Vista recordings need equalising. */
const needsEqualise = (scheme: string) => scheme.startsWith("Vista ");

function playBuffer(buf: AudioBuffer, scheme: string) {
  const c = ac();
  if (!c) return;
  const src = c.createBufferSource();
  const gain = c.createGain();
  src.buffer = buf;
  gain.gain.value = Math.min(1, Math.max(0, snd.vol));
  src.connect(gain);
  gain.connect(master || c.destination);
  src.start();
}

/**
 * Play a Windows program event. `key` is the on-screen keyboard click, which
 * Windows does not have; it stays synthesised and is only heard when the
 * "keyboard click" accessibility option is on.
 */
export function playSys(kind: SysSound | "key") {
  if (snd.muted || snd.vol <= 0 || isNoSounds(snd.scheme)) return;
  if (kind === "key") return; // keyboard clicks are generated by playClick
  if (soundFor(snd.scheme, kind) === null) return; // silenced by (None)
  const buf = cache.get(snd.scheme + "/" + kind);
  if (buf && typeof buf === "object") {
    playBuffer(buf, snd.scheme);
    return;
  }
  if (buf === undefined || buf === "loading") load(snd.scheme, kind);
}

/** Play a specific clip regardless of the selected scheme (used by the Sound dialog previews). */
export function playPreview(scheme: string, kind: SysSound) {
  if (isNoSounds(scheme)) return;
  if (soundFor(scheme, kind) === null) return; // (None): nothing to test
  const key = scheme + "/" + kind;
  const buf = cache.get(key);
  if (buf && typeof buf === "object") {
    playBuffer(buf, snd.scheme);
    return;
  }
  load(scheme, kind);
  // play as soon as it arrives
  const wait = () => {
    const b = cache.get(key);
    if (b && typeof b === "object") playBuffer(b, scheme);
    else if (b === "loading") setTimeout(wait, 40);
  };
  setTimeout(wait, 40);
}

/** Resume the audio context after the first user gesture. */
export function unlockAudio() {
  const c = ac();
  if (c && c.state === "suspended") c.resume().catch(() => {});
  preload();
}

/** Very short click used for the "keyboard click" accessibility option. */
export function playClick() {
  if (!snd.keyClick || snd.muted || snd.vol <= 0) return;
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "square";
  o.frequency.value = 1400;
  g.gain.setValueAtTime(0.02 * snd.vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.02);
  o.connect(g);
  g.connect(master || c.destination);
  o.start();
  o.stop(c.currentTime + 0.03);
}

/** Simple synthesised note, kept for the few places that wanted a tone. */
export function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.2) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(master || c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}


/**
 * The bug check sound.
 *
 * A real Windows 7 machine does not play a sound when it bug checks — it stops
 * being able to. What people hear is the sound card still running the last DMA
 * buffer it was handed (the "stuck buffer" buzz: a few milliseconds of whatever
 * was playing, repeated forever, which lands as a harsh 30-100 Hz rattle at the
 * loop rate), or, on boards with only a PC speaker, a long continuous high beep
 * from the firmware. Both are reproduced here:
 *
 *  - if audio was audible just before the stop, the tail of the master output is
 *    frozen and looped — that is the authentic "the last buffer keeps repeating"
 *    sound, bit-crushed the way an 8-bit latch would;
 *  - if nothing was playing, a stuck-buffer buzz is synthesised: a 900 Hz square
 *    (the PC-speaker tone users report) gated at ~50 Hz by the buffer repeat,
 *    with a 110 Hz body and filtered noise, driven through a hard clipper.
 *
 * Either way every other voice is cut to silence first: on a real stop the rest
 * of the audio graph is dead, only the frozen fragment is left.
 */
let stutter: { gain: GainNode; nodes: AudioNode[]; sources: (AudioScheduledSourceNode | AudioBufferSourceNode)[] } | null = null;

function shapecurve(drive: number) {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

export function startBlueScreenStutter() {
  const c = ac();
  if (!c || !master) return;
  if (stutter) return;

  // 1. Cut everything else dead. A crashed machine's audio graph is gone; the
  //    only thing left is the frozen buffer. (The stutter is routed past the
  //    master gain so silencing the master does not silence it.)
  master.gain.cancelScheduledValues(c.currentTime);
  master.gain.setTargetAtTime(0.0006, c.currentTime, 0.004);

  const out = c.createGain();
  out.gain.value = 0;
  // the DAC latching produces a short thump before the tone settles
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(0.62, c.currentTime + 0.012);
  out.gain.linearRampToValueAtTime(0.5, c.currentTime + 0.06);
  const shaper = c.createWaveShaper();
  shaper.curve = shapecurve(2.4);
  shaper.oversample = "2x";
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 4200;
  const nodes: AudioNode[] = [out, shaper, lp];
  shaper.connect(lp);
  lp.connect(out);

  const len = ringL.length;
  let peak = 0;
  if (len) {
    const n = Math.max(512, Math.round(c.sampleRate * 0.035));
    for (let i = 0; i < n; i++) {
      const idx = (ringPos - n + i + len * 2) % len;
      peak = Math.max(peak, Math.abs(ringL[idx] || 0));
    }
    if (peak >= 1e-3) {
      // 2a. Freeze the last ~35 ms of real output. Looping a short buffer at an
      //     odd length against the device rate gives the characteristic rattle.
      const n2 = Math.max(512, Math.round(c.sampleRate * 0.037));
      const buf = c.createBuffer(2, n2, c.sampleRate);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      for (let i = 0; i < n2; i++) {
        const idx = (ringPos - n2 + i + len * 2) % len;
        // 8-bit latch quantisation, then hold every other pair of samples
        const q = (v: number) => Math.round(v * 96) / 96;
        l[i] = q((ringL[idx] || 0) * 1.35);
        r[i] = q((ringR[idx] || 0) * 1.35);
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = 0.985;
      src.connect(shaper);
      src.start();
      out.connect(c.destination);
      stutter = { gain: out, nodes, sources: [src] };
      return;
    }
  }

  // 2b. Nothing was playing: the PC-speaker / stuck-buffer buzz.
  const buzz = c.createGain();
  buzz.gain.value = 0.5;
  buzz.connect(shaper);
  // the 900 Hz tone users describe, hard-clipped by the dead amplifier
  const beep = c.createOscillator();
  beep.type = "square";
  beep.frequency.value = 900;
  const beepGain = c.createGain();
  beepGain.gain.value = 0.16;
  beep.connect(beepGain);
  beepGain.connect(buzz);
  // the buffer-repeat gate: a ~48 Hz square that chops the tone into a rattle
  const gate = c.createOscillator();
  gate.type = "square";
  gate.frequency.value = 48;
  const gateGain = c.createGain();
  gateGain.gain.value = 0.42;
  gate.connect(gateGain);
  gateGain.connect(buzz.gain);
  // a 110 Hz body under it, plus filtered noise for the amplifier hiss
  const body = c.createOscillator();
  body.type = "square";
  body.frequency.value = 110;
  const bodyGain = c.createGain();
  bodyGain.gain.value = 0.13;
  body.connect(bodyGain);
  bodyGain.connect(buzz);
  const noiseBuf = c.createBuffer(1, Math.round(c.sampleRate * 0.5), c.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  // sample-and-hold noise: coarse, the way a stuck DAC hisses
  let hold = 0;
  for (let i = 0; i < nd.length; i++) {
    if (i % 24 === 0) hold = Math.random() * 2 - 1;
    nd[i] = hold * 0.3;
  }
  const noise = c.createBufferSource();
  noise.buffer = noiseBuf;
  noise.loop = true;
  const nGain = c.createGain();
  nGain.gain.value = 0.16;
  noise.connect(nGain);
  nGain.connect(buzz);

  beep.start();
  gate.start();
  body.start();
  noise.start();
  out.connect(c.destination);
  stutter = {
    gain: out,
    nodes: [...nodes, buzz, beepGain, gateGain, bodyGain, nGain],
    sources: [beep, gate, body, noise],
  };
}

export function stopBlueScreenStutter() {
  const c = ctx;
  if (master && c) {
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setTargetAtTime(1, c.currentTime, 0.06);
  }
  if (!stutter) return;
  // an abrupt stop is what a power-off does; no fade, just cut
  stutter.sources.forEach((n) => {
    try { n.stop(); } catch { /* already stopped */ }
    try { n.disconnect(); } catch { /* already gone */ }
  });
  stutter.nodes.forEach((n) => { try { n.disconnect(); } catch { /* already gone */ } });
  stutter.gain.disconnect();
  stutter = null;
}

/* --------------------------------------------------------------- thunder */
/**
 * Storm thunder, synthesised: a low rumble with a slow attack, a body of
 * filtered noise and a long decay, plus a sharp crack when the strike is close.
 * `distance` (km-ish) shifts the whole thing later and muffles the highs,
 * exactly the way real thunder works.
 */
let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext) {
  if (noiseBuf) return noiseBuf;
  const n = Math.round(c.sampleRate * 2.5);
  const b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lastV = 0;
    for (let i = 0; i < n; i++) {
      // brown-ish noise: integrate white noise for the low rumble
      const w = Math.random() * 2 - 1;
      lastV = (lastV + 0.04 * w) / 1.04;
      d[i] = lastV * 3.2;
    }
  }
  noiseBuf = b;
  return b;
}

export function playThunder(distance = 1.4) {
  if (snd.muted || snd.vol <= 0 || isNoSounds(snd.scheme)) return;
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + Math.min(1.4, distance * 0.22);
  const gain = c.createGain();
  const peak = Math.max(0.05, Math.min(0.95, (snd.vol * 0.85) / (1 + distance * 0.85)));
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.12 + distance * 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2 + distance * 0.6);

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900 / (1 + distance * 0.55);
  lp.Q.value = 0.6;

  const src = c.createBufferSource();
  src.buffer = noise(c);
  src.loop = true;
  src.playbackRate.value = 0.9 + Math.random() * 0.12;
  src.connect(lp);
  lp.connect(gain);
  gain.connect(master);

  // the crack: a short bright transient when the strike is near
  let crack: AudioBufferSourceNode | null = null;
  let crackGain: GainNode | null = null;
  if (distance < 1.6) {
    crack = c.createBufferSource();
    crack.buffer = noise(c);
    crack.playbackRate.value = 2.4;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 700;
    crackGain = c.createGain();
    const cp = peak * (1.0 - distance / 1.8);
    crackGain.gain.setValueAtTime(0.0001, t0);
    crackGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, cp), t0 + 0.012);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    crack.connect(hp);
    hp.connect(crackGain);
    crackGain.connect(master);
    crack.start(t0);
    crack.stop(t0 + 0.6);
  }

  src.start(t0);
  src.stop(t0 + 3.2 + distance * 0.6);
  src.onended = () => { src.disconnect(); gain.disconnect(); lp.disconnect(); crack?.disconnect(); crackGain?.disconnect(); };
}
