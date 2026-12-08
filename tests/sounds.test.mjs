/**
 * Sound completeness.
 *
 * The simulator shipped with eleven program events defined, labelled in
 * Control Panel and backed by real .mp3 files — and never triggered anywhere.
 * These checks make that class of bug impossible to reintroduce: every event in
 * `SOUND_EVENTS` must map to a clip that exists on disk, and must be reachable
 * from a `playSys(...)` call in the shipped source.
 *
 * Run: node tests/sounds.test.mjs
 */
import { readFile, readdir, access, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
let failures = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${name}${ok || !detail ? "" : " — " + detail}`);
  if (!ok) failures++;
};

const soundTs = await readFile(path.join(root, "src/win7/sound.ts"), "utf8");
const exists = async (rel) => {
  try { await access(path.join(root, rel)); return true; } catch { return false; }
};

/* The crash bed. Like the tone it replaced it is a generated asset, so the
   *recipe* ships with the repo (`scripts/make-crash-loop.py`) and is checked
   alongside the file it wrote: the file exists and loops sample-exactly, and
   the recipe is built from the real Windows Default critical-stop clip rather
   than from a sine. */
const bedPath = path.join(root, "public/sounds/default/ir_crash_loop.mp3");
let bedBytes = 0;
let bedRecipe = "";
try {
  bedBytes = (await stat(bedPath)).size;
  bedRecipe = await readFile(path.join(root, "scripts/make-crash-loop.py"), "utf8");
} catch { /* missing */ }

/* --------------------------------------------------- event -> clip mapping */
// parse SOUND_EVENTS and CLIP without executing the module (it needs a browser)
// the event table ends at the next top-level export; anchoring on a comment
// breaks as soon as a new comment mentions "sound schemes" too
const eventsStart = soundTs.indexOf("export const SOUND_EVENTS");
const eventsBlock = soundTs.slice(eventsStart, soundTs.indexOf("export const", eventsStart + 1));
const eventKeys = [...eventsBlock.matchAll(/\{ key: "([^"]+)", label: "/g)].map((m) => m[1]);
check("SOUND_EVENTS is non-empty", eventKeys.length > 20, `${eventKeys.length} events`);

const clipBlock = soundTs.slice(soundTs.indexOf("const CLIP: Record<SysSound, string>"), soundTs.indexOf("const clipOf"));
const clipMap = Object.fromEntries([...clipBlock.matchAll(/^ {2}"?([a-z-]+)"?: "([a-z-]+)",$/gm)].map((m) => [m[1], m[2]]));

const missingMap = eventKeys.filter((k) => !clipMap[k]);
check("every event maps to a clip", missingMap.length === 0, missingMap.join(", "));

/* ------------------------------------------------- the clips really are there */
const schemes = ["default", "Afternoon", "Calligraphy", "Characters", "Cityscape", "Delta", "Festival", "Garden", "Heritage", "Landscape", "Quirky", "Raga", "Savannah", "Sonata"];
const clips = [...new Set(Object.values(clipMap))];
for (const scheme of schemes) {
  const dir = path.join(root, "public/sounds", scheme);
  let files;
  try {
    files = new Set((await readdir(dir)).map((f) => f.replace(/\.mp3$/, "")));
  } catch {
    check(`scheme folder exists: ${scheme}`, false, "missing directory");
    continue;
  }
  const absent = clips.filter((c) => !files.has(c));
  check(`scheme "${scheme}" has every mapped clip (${clips.length})`, absent.length === 0, absent.join(", "));
}

/* ------------------------------------ the Windows Vista schemes are genuine */
// Every Vista set is a real, imported folder of MP3s. A Vista *set* only
// overrides the events it was authored for; sound.ts falls back to the Windows
// Default clip for the rest, exactly as Windows does, so partial folders are
// correct as long as they are not empty and every file is real audio.
const vista = ["VistaDefault", "VistaGlass", "VistaPearl", "VistaTinker"];
const setOwnFiles = (scheme) =>
  readdir(path.join(root, "public/sounds", scheme)).then((f) => new Set(f.filter((x) => x.endsWith(".mp3")).map((x) => x.replace(/\.mp3$/, ""))));
for (const scheme of vista) {
  let files;
  try {
    files = await setOwnFiles(scheme);
  } catch {
    check(`Vista scheme folder exists: ${scheme}`, false, "missing directory");
    continue;
  }
  check(`Vista scheme "${scheme}" has clips`, files.size >= 20, `${files.size} files`);
  const known = new Set([...clips, ...(soundTs.slice(soundTs.indexOf("export const SOUND_CLIPS"), soundTs.indexOf("const CLIP_LABEL")).match(/"([a-z_-]+)"/g) || []).map((x) => x.replace(/"/g, ""))]);
  const unknown = [...files].filter((c) => !known.has(c));
  check(`Vista scheme "${scheme}" only contains known clip names`, unknown.length === 0, unknown.join(", "));
  // every file must be a real MP3 with audio in it, not a placeholder
  const broken = [];
  let total = 0;
  for (const c of files) {
    const st = await stat(path.join(root, "public/sounds", scheme, `${c}.mp3`));
    total += st.size;
    if (st.size < 1024) broken.push(`${c} (${st.size}B)`);
  }
  check(`Vista scheme "${scheme}" clips are real audio, not placeholders`, broken.length === 0, broken.join(", "));
  check(`Vista scheme "${scheme}" is a full-size set`, total > 80_000, `${total} bytes`);
}
// The point of this pass: these must be the genuine Vista recordings, so the
// importer and the source WAVs (not a synthesiser) are what produced them.
const importer = await readFile(path.join(root, "scripts/import-vista-sounds.mjs"), "utf8");
check("the importer reads the real Vista media folders", /Windows Vista/.test(importer) && /Glass/.test(importer) && /Tinker/.test(importer));
check("the importer converts WAV to MP3 rather than generating tones", /wavToMono/.test(importer) && /toMp3/.test(importer));
check("no synthesiser script remains", !(await readdir(path.join(root, "scripts"))).includes("gen-vista-sounds.mjs"));
check("a partial Vista set falls back to Vista Default, not Windows 7", /fallbackScheme/.test(soundTs) && /\? "Vista Default" : "Windows Default"/.test(soundTs));
check("the fallback is actually used when a clip is missing", /const baseFolder = folder\(fallbackScheme\(scheme\)\)/.test(soundTs) && /hasClip\(baseFolder, clip\)/.test(soundTs));
check("Vista Default has its own recordings, not the Windows 7 folder", /scheme === "Windows Default" \? "default"/.test(soundTs) && !/\|\| scheme === "Vista Default"/.test(soundTs));
const vd = await setOwnFiles("VistaDefault");
check("Vista Default covers the program events", clips.filter((c) => vd.has(c)).length >= 30, `${clips.filter((c) => vd.has(c)).length} of ${clips.length}`);
check("the Vista schemes are listed in SCHEMES", /"Vista Glass"/.test(soundTs) && /"Vista Pearl"/.test(soundTs) && /"Vista Tinker"/.test(soundTs) && /"Vista Default"/.test(soundTs));
check("every scheme has a description", /export const SCHEME_META/.test(soundTs) && /"Vista Tinker": \{ version: "Windows Vista"/.test(soundTs));

/* --------------------------------------------------------- every event fires */
// collect playSys("...") call sites across the app
const walk = async (dir) => {
  const out = [];
  for (const e of await readdir(path.join(root, dir), { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...(await walk(path.join(dir, e.name))));
    else if (/\.tsx?$/.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
};
const files = await walk("src");
let joined = "";
for (const f of files) joined += "\n" + (await readFile(path.join(root, f), "utf8"));

const called = new Set([...joined.matchAll(/playSys\("([a-z-]+)"\)/g)].map((m) => m[1]));
// a few are played through a variable / ternary rather than a literal
// the exclamation sound is chosen by a ternary inside msgBox (icon-dependent)
const dynamic = ["maximize", "minimize", "restore-up", "restore-down", "startup", "logon", "exclaim"];
for (const d of dynamic) if (new RegExp(`"${d}"`).test(joined)) called.add(d);

const neverPlayed = eventKeys.filter((k) => !called.has(k));
check("every program event is triggered somewhere", neverPlayed.length === 0, neverPlayed.join(", "));

/* ------------------------------------- Windows 7 has no Minimize/Restore event */
check("no invented 'Windows Minimize' event label", !/"Windows Minimize"/.test(eventsBlock));
check("no invented 'Windows Restore' event label", !/"Windows Restore"/.test(eventsBlock));
// the clip *names* Windows gives the files are a different thing from event
// labels, and the Vista notes mention them; scope those checks to SOUND_EVENTS.
check(
  "the four real window events are present",
  ["maximize", "minimize", "restore-down", "restore-up"].every((k) => eventKeys.includes(k)),
);
check("Restore Down shares the Minimize clip", clipMap["restore-down"] === "minimize");
check("Maximize shares the Restore clip", clipMap["maximize"] === "restore");

/* ------------------------------------- the Sounds tab can reassign an event */
check("an event's sound can be changed", /export function setSoundFor/.test(soundTs));
check("(None) silences an event", /soundFor\(snd\.scheme, kind\) === null\) return;/.test(soundTs));
check("silenced events are never played", /soundFor\(snd\.scheme, kind\) === null\) return;/.test(soundTs));
// The rule is "no Web Audio *output*": nothing may be routed through a graph.
// `decodeAudioData` is allowed and is the only AudioContext use — it reads PCM
// for the crash capture and has no destination at all. Everything audible is
// still an HTMLAudioElement.
check(
  "nothing is synthesised: Web Audio plays captured PCM, never generates it",
  /* The ban is on *generating* audio — an oscillator or a gate is a synthesiser,
     and a synthesised crash is the thing this engine must never be. Playing back
     a buffer that was cut from real audio is the opposite of that, and it is the
     only way to loop 20 ms of PCM without a gap (see the stutter checks below). */
  !/createOscillator|createMediaElementSource/.test(soundTs) &&
    !/ctx\.createGain\(\)[\s\S]{0,200}Oscillator/.test(soundTs) &&
    /decodeAudioData\(await blob\.arrayBuffer\(\)\)/.test(soundTs) &&
    /new MediaAudio\(/.test(soundTs) &&
    /el\.play\(\)/.test(soundTs) &&
    /* the one graph is fed by the captured samples, not by a generator */
    /buf\.getChannelData\(0\)\.set\(ring\.samples\)/.test(soundTs) &&
    /src\.buffer = buf;/.test(soundTs)
);
check("the Vista sets are levelled by element volume, not a gain node", /VistaDefault: 5\.3/.test(soundTs) && /el\.volume = level\(opts, scheme\)/.test(soundTs));
// The delay the user reported: playback used to clone a template, call load()
// and then play, which re-fetched the clip on every sound. Clips are now read
// once into Blob URLs, so a voice plays from memory on the same tick.
check("clips are fetched once and played from memory", /const clips = new Map<string, Promise<Blob>>\(\)/.test(soundTs) && /URL\.createObjectURL/.test(soundTs) && !/cloneNode\(true\) as HTMLAudioElement/.test(soundTs));
check("preload reads the bytes, not just the element", /function preload/.test(soundTs) && /blobUrl\(url\) \|\| fetchClip\(url\)/.test(soundTs));
check("every scheme folder's real clip list is known", /VistaPearl: \["balloon"/.test(soundTs) && /const SAME = "__same__"/.test(soundTs));
const storeTs = await readFile(path.join(root, "src/win7/store.ts"), "utf8");
check("Ringin and Ringout fire around a call", /playSys\("ringin"\)/.test(storeTs) && /playSys\("ringout"\)/.test(storeTs) && /export function dial/.test(storeTs));
check("assignments persist", /localStorage\.setItem\(OVERRIDE_KEY/.test(soundTs) && /const OVERRIDE_KEY = "win7\.soundOverrides"/.test(soundTs));
check("the Sounds drop-down lists clips", /SOUND_CLIPS/.test(soundTs) && /clipLabel/.test(soundTs));
check("the Sounds tab offers (None)", /\(None\)/.test(joined) && /setSoundFor\(s\.soundScheme, ev/.test(joined));
check("the scheme can be restored", /Restore this scheme/.test(joined));

/* ------------------------------------------------ the bug check's stuck sound */
/*
 * The stuck sound is the audio hardware's DMA ring, not an effect: the driver
 * never refills it, so the DAC replays the same buffer forever. That makes two
 * requirements the old design missed:
 *
 *   • the capture must see *any* sounding media, including elements the shell
 *     does not own (Windows Media Player, a <video>), not just its own clips;
 *   • a crash out of silence must be silent — playing a stock "crash sound" is
 *     the bug, because a real machine with nothing in the ring makes no noise.
 */
check(
  "the crash captures the ring from every sounding source, not just the shell's own",
  /function sounding\(\): HTMLAudioElement\[\]/.test(soundTs) &&
    /for \(const el of live\) if \(!el\.paused && !el\.ended\) out\.add\(el\);/.test(soundTs) &&
    /querySelectorAll\("audio,video"\)/.test(soundTs) &&
    /export async function captureBuffer\(\)/.test(soundTs)
);
check(
  "the captured ring is the DMA window: period-aligned, sample-exact, loopable",
  /const RING_MS = 20;/.test(soundTs) &&
    /const PERIOD_MS = 5;/.test(soundTs) &&
    /function ringFrames\(rate: number\): number/.test(soundTs) &&
    /return period \* periods;/.test(soundTs) &&
    /function loudestOffset\(data: Float32Array, frames: number\): number/.test(soundTs) &&
    /const start = loudestOffset\(pcm\.data, frames\);/.test(soundTs) &&
    /function wavBytes\(samples: Float32Array, rate: number\): Blob/.test(soundTs)
);
/*
 * The ring length is the stutter rate, and that is the whole character of the
 * sound — but the accounts of the real thing disagree about it, so this is one
 * of the few places where the number was settled by listening rather than by
 * deriving it.
 *
 * The line that matters is between a *stutter* and a *tone*. A ring of a period
 * or two repeats at 200 Hz with nearly all of its energy on harmonics of the
 * repeat rate: measurably a musical tone, which is the synthetic buzz this
 * project has twice been told not to ship. A ring of tens of milliseconds still
 * repeats fast enough to grind, slow enough that the fragment is recognisable.
 * 90 ms sits there at ~11 repeats a second; the 5 ms ring shipped before it did
 * not, and was rejected on listening.
 */
const repeatHz = (ms) => 1000 / ms;
check(
  "the ring is fast enough to buzz, not a beat you can count",
  repeatHz(20) === 50 &&
    repeatHz(20) > 25 &&
    repeatHz(20) < 80 &&
    /const RING_MS = 20;/.test(soundTs),
  `${repeatHz(20).toFixed(0)} stutters/s`
);
check(
  "the ring is an exact whole number of the driver's periods",
  /const periods = Math\.max\(1, Math\.round\(RING_MS \/ PERIOD_MS\)\);/.test(soundTs) &&
    /const period = Math\.max\(1, Math\.round\(\(rate \* PERIOD_MS\) \/ 1000\)\);/.test(soundTs)
);
/*
 * The stutter is played by the audio thread, not by a media element.
 *
 * A looping `<audio>` seeks the media back to its start on every pass and each
 * seek re-opens the decoder; measured on the shipped file that was a seek every
 * 1114 ms for a 1000 ms file, each with a `waiting` gap. Over a crash screen
 * that stays up for a memory dump it is a dozen audible dropouts, which is the
 * "sound stops mid-crash" bug. An AudioBufferSourceNode loops inside the audio
 * thread, so there is no seek and nothing to gap.
 */
check(
  "the stutter loops in the audio thread, with no seek to gap on",
  /src\.loop = true;/.test(soundTs) &&
    /src\.loopEnd = ring\.period;/.test(soundTs) &&
    /src\.start\(\);/.test(soundTs)
);
check(
  "the fallback still makes a sound when no audio context can start",
  /if \(Ctx\) \{/.test(soundTs) &&
    /fall through to the element/.test(soundTs) &&
    /el\.loop = true;/.test(soundTs)
);
check(
  "the hardware's artifacts are in the buffer, not layered under it",
  /const RAIL_DROOP = 0\.55;/.test(soundTs) &&
    /const CODEC_NOISE = 0\.012;/.test(soundTs) &&
    /acc\[i\] \+= \(Math\.random\(\) \* 2 - 1\) \* CODEC_NOISE;/.test(soundTs) &&
    /const rail = 1 - RAIL_DROOP \* Math\.pow\(t, 1\.6\);/.test(soundTs) &&
    /const AMP_GAIN = 1\.8;/.test(soundTs)
);
check(
  "the analog path is still in circuit: AC coupling and reconstruction",
  /function bandLimit\(x: Float32Array, rate: number\): Float32Array/.test(soundTs) &&
    /const AC_COUPLING_HZ = 90;/.test(soundTs) &&
    /const RECONSTRUCTION_HZ = 7000;/.test(soundTs) &&
    /acc\[i\] = Math\.max\(-1, Math\.min\(1, v\)\)/.test(soundTs)
);
check(
  "silence in, silence out — no stock crash effect is played",
  /if \(!source && !sources\.length\) \{ crashArmed = false; return; \}/.test(soundTs) &&
    !/snapshotAudio\(\)[\s\S]{0,400}ir_end\.mp3/.test(soundTs)
);
check(
  "the source stream stops at the crash, so only the ring is left",
  /for \(const el of sources\) \{ try \{ el\.pause\(\); \}/.test(soundTs) &&
    /for \(const el of live\) live\.delete\(el\);/.test(soundTs)
);
check(
  "arming is synchronous, so the stop screen cannot cancel a capture in flight",
  /let crashArmed = false;/.test(soundTs) &&
    /export const isCrashing = \(\) => crashArmed \|\| crashVoices\.length > 0 \|\| crashNodes\.length > 0;/.test(soundTs) &&
    /if \(crashArmed\) return;/.test(soundTs)
);
check(
  "a foreign element's blob URL is readable (force-cache is skipped for blob:)",
  /url\.startsWith\("blob:"\) \|\| url\.startsWith\("data:"\)/.test(soundTs) &&
    /cache: "force-cache"/.test(soundTs)
);
check(
  "the crash bed is a real recording, not a synthesised tone",
  bedBytes > 2000 &&
    /ir_end\.mp3/.test(bedRecipe) &&
    !/np\.sin\(2 \* np\.pi \* 900/.test(bedRecipe) &&
    /round\(SR \* 0\.36\)/.test(bedRecipe) &&
    /fr > 840\) & \(fr < 960\)/.test(bedRecipe),
  `${bedBytes} bytes`
);
/*
 * The crash is one buffer, so it is one voice.
 *
 * The stop screen used to loop the captured ring *and* a recorded crash bed
 * under it whenever the ring came from a short system sting — two unrelated
 * sounds playing at once, which is what made a bug check sound like a sound
 * effect rather than like a machine. A real machine has nothing else to play.
 */
check(
  "the crash is one voice: no bed, no second sound layered in",
  /el\.volume = 0\.85;/.test(soundTs) &&
    !/const CRASH_BED/.test(soundTs) &&
    !/ir_crash_loop/.test(soundTs) &&
    !/new MediaAudio\(""\)[\s\S]{0,80}bed/.test(soundTs) &&
    /* exactly one element is created and pushed in the crash path */
    (soundTs.match(/crashVoices\.push\(el\);/g) || []).length === 1
);
const storeSrc2 = await readFile(path.join(root, "src/win7/store.ts"), "utf8");
check(
  "the crash freezes the buffer before the stop screen mounts",
  /export function bugCheck[\s\S]{0,900}startBlueScreenStutter\(\);/.test(storeSrc2)
);
check(
  "restoring from the taskbar plays Restore Up",
  /if \(w\.min && !w\.closing\) playSys\("restore-up"\);/.test(storeSrc2)
);

/* ---------------------------------- the crash is the hardware, not the mixer */
check(
  "the crash cuts every other sound instead of playing over them",
  /for \(const el of sources\) \{ try \{ el\.pause\(\); \}/.test(soundTs) &&
    /for \(const el of live\) live\.delete\(el\);/.test(soundTs) &&
    /playing\.clear\(\);/.test(soundTs)
);
check(
  "the ring does not run through the scheme trim or the volume slider",
  /if \(snd\.muted\) \{ crashArmed = false; return; \}/.test(soundTs) &&
    !/level\(\{ vol: [\d.]+ \}, src\.scheme\)/.test(soundTs) &&
    /el\.volume = 0\.85;/.test(soundTs) &&
    !/const CRASH_BED/.test(soundTs)
);

/* ------------------------------------------- Speech Recognition events wired */
for (const k of ["speech-on", "speech-off", "speech-sleep", "speech-misrecognition", "speech-disambiguation"]) {
  check(`speech event "${k}" is played`, joined.includes(`playSys("${k}")`));
}
check("Speech Recognition has a sleeping state", /"sleep"/.test(joined) && /Sleeping/.test(joined));

/* ------------------------- sound helpers are reachable, not just defined */
// a helper that plays an event but is never called is the same bug as an
// event that is never played
for (const fn of ["deviceConnected", "deviceFailed", "deviceRemoved", "checkBattery", "newMail", "jobComplete", "printDocument"]) {
  const defined = new RegExp(`export function ${fn}\\(`).test(joined);
  const callSites = (joined.match(new RegExp(`\\b${fn}\\(`, "g")) || []).length;
  check(`${fn} is defined and called`, defined && callSites >= 2, defined ? `defined but ${callSites - 1} caller(s)` : "not defined");
}

/* --------------------------------------------------- UAC has its own sound */
check("UAC plays its own event", /playSys\("uac"\)/.test(joined));

/* ------------------------------------------------- printing is not a dead end */
check("print goes through the XPS Document Writer", /export function printDocument/.test(joined));
check("Print Complete fires after a job", /playSys\("print"\)/.test(joined));
check("no app still claims no printer is installed", !/No printer is installed/.test(joined));


/* --------------------------------------------- the catalogue is reachable */
// Every clip the Sound dialog offers must resolve to a real file somewhere.
// `shutdown-long` was offered for a long time with no file in `default/`, and
// the Windows 7 scheme folders were addressed directly even when they do not
// carry a clip, so the event 404'd and played nothing. Both are silent failures
// in the UI; this closes them.
const labelBlock = soundTs.slice(soundTs.indexOf("const CLIP_LABEL"), soundTs.indexOf("export const clipLabel"));
const labelKeys = [...labelBlock.matchAll(/^ {2}"?([a-z_-]+)"?:/gm)].map((m) => m[1]);
const clipFiles = new Set();
for (const dir of ["default", "default/extras", ...vista]) {
  try {
    for (const f of await readdir(path.join(root, "public/sounds", dir))) {
      if (f.endsWith(".mp3")) clipFiles.add(f.replace(/\.mp3$/, ""));
    }
  } catch { /* no such folder */ }
}
const unreachable = labelKeys.filter((k) => !clipFiles.has(k));
check("every offered clip has a file", unreachable.length === 0, unreachable.join(", "));

// The fourteen Windows 7 schemes ship the identical 43 files; a scheme that is
// missing one must not be addressed for it (it inherits from Windows Default).
const defaultFiles = new Set(
  (await readdir(path.join(root, "public/sounds/default"))).filter((f) => f.endsWith(".mp3")).map((f) => f.replace(/\.mp3$/, ""))
);
defaultFiles.delete("ir_crash_loop"); // the bug-check bed, not a program event
for (const scheme of schemes.slice(1)) {
  const own = await setOwnFiles(scheme).catch(() => new Set());
  const absent = [...defaultFiles].filter((f) => !own.has(f));
  check(`Windows 7 scheme "${scheme}" is a complete set`, absent.length === 0, absent.join(", "));
}

// `hasClip` must answer for the folder it is asked about: `SAME` resolves
// through Windows Default, and an unlisted folder has nothing, so `clipUrl`
// falls through to the scheme's base folder instead of 404ing.
check(
  "an unlisted scheme folder is not assumed to carry every clip",
  /if \(list === SAME\) return hasClip\("default", clip\);/.test(soundTs) && /if \(!list\) return false;/.test(soundTs)
);

/* ------------------------------------- the scrapped startup jingle, kept */
// Windows 7 shipped a four-second "Windows Startup.wav" in \Windows\Media that
// no program event used — the logon chime plays instead — so the release cut it
// without deleting it. It is offered as `startup-unused` so it can be assigned
// to Windows Startup the way Browse… would; it lives outside the scheme
// folders because no scheme ever played it.
const unusedPath = path.join(root, "public/sounds/default/extras/startup-unused.mp3");
let unusedSize = 0;
try { unusedSize = (await stat(unusedPath)).size; } catch { /* missing */ }
check("the scrapped startup jingle is shipped", unusedSize > 20_000, `${unusedSize} bytes`);
check("it is offered in the Sound dialog", /"startup-unused"/.test(soundTs) && /Windows Startup\.wav \(unused jingle\)/.test(soundTs));
check(
  "it is longer than the logon chime it replaces",
  unusedSize > (await stat(path.join(root, "public/sounds/default/logon.mp3"))).size * 2,
  `${unusedSize} bytes`
);
check(
  "it is addressed from the extras folder, not a scheme folder",
  /clip === "startup-unused"\) return `\$\{BASE\}\/sounds\/default\/extras\/startup-unused\.mp3`/.test(soundTs)
);

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
