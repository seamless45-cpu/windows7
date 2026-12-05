/**
 * New-feature guards for the "iframe program / Vista sound sets / more programs /
 * game art / no panel animations" pass.
 *
 * Run: node tests/features7.test.mjs
 */
import { readFile, access } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = async (p) => {
  try {
    return await readFile(path.join(root, p), "utf8");
  } catch {
    return "";
  }
};
let failures = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${name}${ok || !detail ? "" : " — " + detail}`);
  if (!ok) failures++;
};
const exists = async (p) => {
  try {
    await access(path.join(root, p));
    return true;
  } catch {
    return false;
  }
};

const registry = await src("src/win7/registry.ts");
const appmap = await src("src/win7/appmap.tsx");
const css = await src("src/app/win7.css");
const shell = await src("src/win7/Shell.tsx");
const store = await src("src/win7/store.ts");
const menu = await src("src/win7/StartMenu.tsx");

/* ------------------------------------------------ the paste-a-link program */
const frame = await src("src/win7/apps/FrameViewer.tsx");
check("Web Frame program exists", frame.length > 1000);
check("Web Frame is registered", /frame: \{ title: "Web Frame"/.test(registry));
check("Web Frame is mounted", /frame: FrameViewer/.test(appmap));
check("Web Frame appears in the Start menu", /app\("frame"\)/.test(menu));
check("`webframe <url>` works from Run", /\(?:\?:webframe\|frame\)?\(?:\\\.exe\)\?/.test(store) || /webframe/.test(store));
check("Web Frame loads an arbitrary address in an iframe", /<iframe[\s\S]{0,400}src=\{loaded\}/.test(frame));
check("the frame is sandboxed with the shared helpers, not a hand-rolled policy", /sandboxForRemote\(\)/.test(frame) && /EMBED_ALLOW/.test(frame));
// A page can refuse framing; the program must explain it and offer a real tab.
check("a refused frame is explained, not left blank", /refuses to open inside a frame/.test(frame));
check("X-Frame-Options / frame-ancestors are named", /X-Frame-Options/.test(frame) && /frame-ancestors/.test(frame));
check("there is an open-in-a-real-tab escape hatch", /Open in a real browser tab/.test(frame));
check("the user can report a blank frame immediately", /Came up blank\?/.test(frame));
// Known-framable sites must be suggested, and every one must be a real URL.
const cards = [...frame.matchAll(/url: "([^"]+)"/g)].map((m) => m[1]);
check("embed-friendly example sites are listed", cards.length >= 6, `${cards.length} listed`);
check("every example is an absolute http(s) URL", cards.every((u) => /^https?:\/\//.test(u)), cards.filter((u) => !/^https?:\/\//.test(u)).join(", "));
check("a bare host gets a scheme", /return "https:\/\/" \+ t/.test(frame));
check("prose becomes a search instead of a broken URL", /lite\.duckduckgo\.com\/lite\/\?q=/.test(frame));
check("the address bar runs on Enter", /e\.key === "Enter"/.test(frame));
check("saved addresses persist", /win7\.frame\.bookmarks/.test(frame));
check("recent addresses persist", /win7\.frame\.recent/.test(frame));

/* --------------------------------------- animations are off for the panels */
// One switch, and it is the real Windows option: "Animate controls and
// elements inside windows" — separate from the min/max flight switch.
check("panel animations have their own setting", /taskbarAnim: boolean/.test(store));
check("panel animations default to off", /taskbarAnim: false/.test(store));
check("the shell tags the root when they are off", /nomotion-panels/.test(shell));
check("the Start menu, menus and flyouts are covered", /\.nomotion-panels \.start-menu/.test(css) && /\.nomotion-panels \.flyout/.test(css) && /\.nomotion-panels \.ctx/.test(css));
check("taskbar buttons and the tray are covered", /\.nomotion-panels \.tb-btn/.test(css) && /\.nomotion-panels \.tray-ico/.test(css));
check("the window min/max flights are a separate switch", /aero\.animations/.test(css) && /settings\.aero\.animations/.test(shell));
check("Control Panel explains the split", /Animate controls and elements inside windows/.test(await src("src/win7/apps/ControlPanel.tsx")));

/* ---------------------------------------------------- Vista sound schemes */
const sound = await src("src/win7/sound.ts");
for (const s of ["Vista Glass", "Vista Pearl", "Vista Tinker", "Vista Default"]) {
  check(`scheme "${s}" is offered`, new RegExp(`"${s}"`).test(sound));
}
check("schemes carry a description", /export const SCHEME_META/.test(sound));
check("Vista sets are described as Windows Vista", /version: "Windows Vista"/.test(sound));
// Pearl does not override startup, so probe a clip every Vista set carries.
for (const dir of ["VistaDefault", "VistaGlass", "VistaPearl", "VistaTinker"]) {
  check(`sound folder ${dir} exists`, await exists(`public/sounds/${dir}/notify.mp3`));
}
check("the Vista importer is in the repo", await exists("scripts/import-vista-sounds.mjs"));
check("no tone synthesiser is shipped", !(await exists("scripts/gen-vista-sounds.mjs")));
check("the Sound dialog has a schemes browser", /Sound Schemes/.test(await src("src/win7/apps/ControlPanel.tsx")));

/* ------------------------------------------------------- more Win 7 programs */
const NEW_APPS = [
  ["activation", "WindowsActivation"],
  ["wusa", "UpdateInstaller"],
  ["netwiz", "ConnectToNetwork"],
  ["windowcolor", "WindowColor"],
  ["helpwin", "HelpTopics"],
  ["touchcal", "TouchCalibration"],
  ["faxcover", "FaxCoverEditor"],
  ["defrag", "DiskDefragmenter"],
  ["syncw", "SyncCenterWizard"],
];
for (const [id, comp] of NEW_APPS) {
  check(`program "${id}" is registered`, new RegExp(`\\b${id}: \\{ title:`).test(registry));
  check(`program "${id}" is mounted to ${comp}`, new RegExp(`\\b${id}: ${comp}`).test(appmap));
}
check("no program is registered without a component", !/windowcolor: \{ title:/.test(registry) || /windowcolor: WindowColor/.test(appmap));
// dfrgui used to open Disk Cleanup, which is a different program
check("dfrgui.exe opens Disk Defragmenter, not Disk Cleanup", /dfrgui: "defrag"/.test(store));
check("Disk Defragmenter really analyses and defragments", /run\("analyzing"\)/.test(await src("src/win7/apps/SystemTools7.tsx")) && /run\("defragging"\)/.test(await src("src/win7/apps/SystemTools7.tsx")));

/* --------------------------------------------------------- game visual rework */
const cardArt = await src("src/win7/apps/CardArt.tsx");
check("card faces are drawn with real pip layouts", /const PIPS: Record<number, \[number, number, boolean\]\[\]>/.test(cardArt));
check("cards have both indexed corners", /cf-corner tl/.test(cardArt) && /cf-corner br/.test(cardArt));
check("court cards get the framed panel", /cf-court/.test(cardArt));
check("the old single-glyph face is gone", !/cf-big/.test(await src("src/win7/apps/Games.tsx")));
check("Solitaire and Spider share the art", /from "\.\/CardArt"/.test(await src("src/win7/apps/Games.tsx")));
check("FreeCell uses the same art", /from "\.\/CardArt"/.test(await src("src/win7/apps/Games7.tsx")));
check("the card back is the Win 7 lattice", /\.card\.back \.card-back-art/.test(await src("src/app/win7-apps.css")));
const g7 = await src("src/win7/apps/Games7.tsx");
check("Mahjong draws character tiles as Chinese numerals", /CN_NUM/.test(g7) && /萬/.test(g7));
check("Mahjong draws dot tiles as dot patterns", /mj-dots/.test(g7));
check("Mahjong draws bamboo tiles as sticks", /mj-bam/.test(g7));
check("Minesweeper uses Win 7 Aero tiles", /\.mc:hover \{ background: linear-gradient\(#ffffff/.test(await src("src/app/win7-apps.css")));

/* ------------------------------------------- second completeness pass (inbox) */
const inbox = await src("src/win7/apps/Inbox7.tsx");
for (const id of ["printmgmt", "compsvc", "odbcad", "sigverif", "recdisc", "colorcpl", "displayswitch", "netproj"]) {
  check(`${id} is registered and mounted`, new RegExp(`\\b${id}:`).test(registry) && new RegExp(`\\b${id}:`).test(appmap));
}
check("Print Management writes a real test page", /printDocument/.test(inbox) && /win7\.printers/.test(inbox));
check("Display Switch persists the chosen mode", /win7\.display\.mode/.test(inbox));
check("System Repair Disc writes an image file and logs Kernel-General 34", /\.iso\.txt/.test(inbox) && /Kernel-General/.test(inbox));
check("ODBC stores its DSNs", /win7\.odbc/.test(inbox));
check("Win+P opens Display Switch", /k === "p"[\s\S]{0,120}displayswitch/.test(shell));
const cp = await src("src/win7/apps/ControlPanel.tsx");
check("Mouse has five tabs including Wheel and Hardware", /\["Buttons", "Pointers", "Pointer Options", "Wheel", "Hardware"\]/.test(cp));
check("Mouse pointer speed is persisted", /pointerSpeed/.test(store) && /pointerSpeed: v/.test(cp));
check("Keyboard Hardware tab is real", /value=\{ktab\}/.test(cp));
check("Date and Time has extra clocks and Internet Time", /extraClocks/.test(store) && /ntpServer/.test(store));
check("Region renders all four tabs", /setRtab/.test(cp) && /rtab === "Location"/.test(cp));
check("Folder Options renders all three tabs", /setFtab/.test(cp) && /ftab === "Search"/.test(cp));
check("Sound Communications is a real setting", /commActivity/.test(store));
check("system tray icons can be switched off", /showSys\("volume"\)/.test(await src("src/win7/Taskbar.tsx")));
check("Quick Launch toolbar exists", /quicklaunch/.test(store) && /tb-qlaunch/.test(await src("src/win7/Taskbar.tsx")));
const paint = await src("src/win7/apps/Paint.tsx");
check("Paint View tab renders zoom, rulers, gridlines and thumbnails", /ptab === "View"/.test(paint) && /paint-thumbs/.test(paint));
check("WordPad View tab renders zoom presets", /preset === p/.test(await src("src/win7/apps/Accessories.tsx")));
check("Explorer Help dialog really changes folder options", /helpDlg/.test(await src("src/win7/apps/Explorer.tsx")));
check("cmd echo supports echo. / @echo off / %VAR%", /ECHO is on/.test(await src("src/win7/apps/SystemApps.tsx")) && /echoOff/.test(await src("src/win7/apps/SystemApps.tsx")));
check("Heart's New game button deals again", /New game<\/Btn>/.test(await src("src/win7/apps/Games.tsx")));

/* ----------------------------------- Administrative Tools is a real folder */
check("Administrative Tools folder window exists", /export function AdminTools/.test(inbox) && /\badmintools:/.test(registry) && /\badmintools:/.test(appmap));
check("the folder lists the MMC consoles and opens them", /ADMIN_TOOLS/.test(inbox) && /onDoubleClick=\{\(\) => open\(i\)\}/.test(inbox));
check("Control Panel's Administrative Tools opens the folder", /function AdminFolder/.test(cp) && /services: \(\) => <AdminFolder \/>/.test(cp));
check("Start menu has the folder entry", /app\("admintools", "Administrative Tools"\)/.test(menu));
check("iSCSI Initiator is implemented", /export function IscsiInitiator/.test(inbox) && /iscsicpl/.test(store));
check("Authorization Manager is implemented", /export function AuthorizationManager/.test(inbox) && /azman/.test(store));

/* ------------------------------------- Blue Screen of Death Simulator (bsod) */
const bsim = await src("src/win7/apps/BSODSim.tsx");
const css2 = await src("src/app/win7-apps.css");
const kernelSrc = await src("src/win7/kernel.ts");
const sys = await src("src/win7/system.tsx");
const savers = await src("src/win7/Screensavers.tsx");
check("the BSOD simulator is a registered app", /\bbsod: \{ title: "Blue Screen of Death Simulator"/.test(registry) && /bsod: BSODSimulator/.test(appmap));
check("Run accepts bsod / crashsim", /lc === "crashsim"/.test(store) && /bsod: "bsod"/.test(store));
// every stop code lives in the kernel's table, so the simulator, the diagnostic
// page, the real stop screen and the screen saver cannot disagree about a code
check("the kernel knows the crash-only stop codes too", /MANUALLY_INITIATED_CRASH/.test(kernelSrc) && /DRIVER_POWER_STATE_FAILURE/.test(kernelSrc));
check("unknown stop codes still resolve to a title", /export function stopInfo/.test(kernelSrc) && /UNKNOWN_STOP_CODE/.test(kernelSrc));
check("the simulator models the i8042prt CrashOnCtrlScroll trick", /CrashOnCtrlScroll/.test(bsim) && /i8042prt/.test(bsim));
check("the simulator can write MEMORY.DMP and log BugCheck 1001", /MEMORY\.DMP/.test(bsim) && /BugCheck", 1001/.test(bsim));
check("the simulator can crash the session for real", /bugCheck\(stop, driver\)/.test(bsim));
check("the simulator previews the exact stop screen", /bsim-prev-screen/.test(bsim) && /Collecting data for crash dump/.test(bsim));
check("the simulator feeds the BlueScreen screen saver", /screensaver: "bluescreen"/.test(bsim));
/* the real Windows 7 stop screen: full paragraph block, four parameters */
const bsodSrc = await src("src/win7/bsod.tsx");
check("the stop screen prints the full Win 7 paragraph block", /Disable BIOS memory options such as caching or shadowing/.test(bsodSrc) && /press F8 to select Advanced Startup Options/.test(bsodSrc) && /A problem has been detected and Windows has been shut down/.test(bsodSrc));
check("the STOP line prints four hex parameters", /crashParams/.test(store) && /params\.join\(", "\)/.test(bsodSrc));
check("the stop screen dumps physical memory and restarts", /Dumping physical memory to disk/.test(bsodSrc) && /Physical memory dump complete/.test(bsodSrc));
// one component prints the screen for the bug check, the saver and the preview
check("the real screen, the saver and the preview share one stop-screen component", /export function StopScreen/.test(bsodSrc) && /<StopScreen /.test(sys) && /<StopScreen /.test(savers) && /<StopScreen /.test(bsim));
check("the BSOD names the failing module with its base address", /base at FFFFF8/.test(bsodSrc));
check("the stop screen uses Lucida Console on the 640 px canvas", /Lucida Console/.test(css) && /max-width: 640px/.test(css));
// the crash sound: the audio device loops its last buffer, or the PC speaker beeps
const snd = await src("src/win7/sound.ts");
// The stutter is the captured DMA ring of whatever was audible — including
// media the shell does not own — looped as one element and nothing else. The
// recorded crash bed that used to run underneath it is gone: two unrelated
// sounds at once is what made a bug check sound like an effect.
check(
  "the crash sound is a captured DMA ring, not a stock effect",
  /export function startBlueScreenStutter/.test(snd) &&
    /export async function captureBuffer/.test(snd) &&
    /querySelectorAll\("audio,video"\)/.test(snd) &&
    /* no stock crash clip: the only thing the stop screen can play is the
       buffer it captured, so one voice and nothing recorded */
    !/ir_crash_loop\.mp3/.test(snd) &&
    !/BUZZ_HZ|STUCK_MS/.test(snd) &&
    /* no generator: a Web Audio gain stage is fine, an oscillator is not */
    !/createOscillator/.test(snd)
);
check("thunder is two real clips", /export function playThunder/.test(snd) && /ir_inter\.mp3/.test(snd) && /tada\.mp3/.test(snd));
check("Control Panel and the Start menu list the simulator", /bsod: \{ title: "Blue Screen of Death Simulator"/.test(cp) && /app\("bsod", "Blue Screen of Death Simulator"\)/.test(menu));

/* ----------------------------------------------------- hibernate (Win 7) */
check("hibernate is a power state with its own screen", /"hibernating"/.test(sys) && /Hibernating…/.test(sys) && /case "hibernating"/.test(sys));
check("resuming shows \"Resuming Windows\" instead of \"Starting Windows\"", /Resuming Windows/.test(sys) && /case "resuming": return <BootScreen \/>/.test(sys));
check("hibernate() saves the session and powers off", /export function hibernate\(\)/.test(store) && /hibernated: true/.test(store));
check("powercfg /hibernate on|off is implemented", /powercfg/.test(store) && /hibernate\|h\)\\s\+\(on\|off\)/.test(store));
check("cmd.exe shutdown /h hibernates", /Hibernating\.\.\./.test(await src("src/win7/apps/SystemApps.tsx")));
check("Power Options can enable hibernation, hybrid sleep and the idle timeout", /Enable hibernation \(creates hiberfil.sys\)/.test(cp) && /Allow hybrid sleep/.test(cp) && /Hibernate after:/.test(cp));
check("the idle watcher hibernates after the hibernate timeout", /p\.hibernateAfter/.test(await src("src/win7/Shell.tsx")));

/* --------------------------------------------- screen savers reworked */
check("Bubbles, Ribbons, Photos and BlueScreen are real savers", /export function Bubbles/.test(savers) && /export function Ribbons/.test(savers) && /export function Photos/.test(savers) && /export function BlueScreenSaver/.test(savers));
check("the BlueScreen saver cycles to a simulated boot and CHKDSK", /Starting Windows/.test(savers) && /CHKDSK is verifying files/.test(savers));
check("the saver list includes BlueScreen and Blank", /"bluescreen", "mystify2"\] as const/.test(store));
check("Screen Saver Settings exposes per-saver options", /Bubbles Settings/.test(cp) && /Ribbons Settings/.test(cp) && /BlueScreen Settings/.test(cp) && /3D Text Settings/.test(cp));
check("Screen Saver Settings can preview the chosen saver", /setState\(\{ screensaverOn: true \}\)/.test(cp));
check("\"On resume, display logon screen\" locks the session", /ssPassword && st\.power === "desktop"\) lock\(\)/.test(sys));

/* ------------------------------------------------------- Aero + motion */
const aero = await src("src/win7/aero.tsx");
check("Flip 3D draws an angled stack of cards", /rotateY\(32deg\)/.test(aero) && /flip3d-card/.test(aero));
check("Flip 3D draws a reflection of the nearest cards", /flip3d-refl/.test(aero) && /flip3d-refl/.test(css2));
check("Flip 3D names the window that will open", /flip3d-caption/.test(aero));
check("the active Aero frame has a coloured glow and a bright rim", /\.win\.active \{[\s\S]{0,400}inset 0 0 0 1px rgba\(255,255,255,\.9\)[\s\S]{0,200}0 0 22px rgba\(var\(--gc\)/.test(css));
check("the inactive Aero frame drops to a faint tint", /\.win\.inactive \{ background: rgba\(var\(--gc\), calc\(var\(--ga\) \* \.34\)\)/.test(css));
check("the Aero caption text keeps its glow", /\.win\.active \.w-title-text \{[\s\S]{0,220}0 0 17px rgba\(255,255,255,\.6\)/.test(css));
check("jump lists use the Aero glass panel and section rules", /\.jl-sec \{[\s\S]{0,200}border-top: 1px solid #dfe7f1/.test(css2) && /\.jl-item:hover \{[\s\S]{0,160}box-shadow: inset 0 0 0 1px rgba\(255,255,255,\.85\)/.test(css2));
check("windows open over 250 ms and close over 166 ms (DWM projections)", /const OPEN_MS = 250;/.test(await src("src/win7/Window.tsx")) && /const CLOSE_MS = 166;/.test(await src("src/win7/Window.tsx")));
// DWM's secure-desktop fade is not linear and it does not cross-fade: it
// decelerates into a held black frame and accelerates back out of it.
check(
  "the secure-desktop fade decelerates into black and holds it, then accelerates out",
  /\.fade-black\.out \{ animation: fadeto \.30s cubic-bezier\(\.2, \.0, \.58, 1\) forwards; \}/.test(css) &&
    /\.fade-black\.in \{ animation: fadefrom \.34s cubic-bezier\(\.42, \.0, \.8, \.6\) forwards; \}/.test(css) &&
    /export function fadeThrough\(mid: \(\) => void, ms = 220, hold = 90\)/.test(store) &&
    /window\.setTimeout\(\(\) => \{[\s\S]{0,180}hold\)/.test(store)
);
check(
  "sleep, wake and hibernate resume all pass through black",
  /export function wake\(\) \{[\s\S]{0,160}fadeThrough/.test(store) &&
    /export function resumeFromHibernate\(\) \{[\s\S]{0,220}fadeThrough/.test(store)
);
check("the caption lights up just after the frame", /\.win \.w-title, \.win \.w-btns \{ animation: captionin \.26s linear \.04s both/.test(css));

/* the simulator's own chrome follows the shell's */
check("the simulator has a working menu bar", /className="bsim-menubar"/.test(bsim) && /showMenu\(at, \[/.test(bsim));
check("the simulator has the shell's multi-pane status bar", /bsim-pane/.test(bsim) && /bsim-pane-r/.test(css2));
check("the preview is a 4:3 monitor on the real blue", /bsim-monitor/.test(bsim) && /aspect-ratio: 4 \/ 3/.test(css2));


/* ------------------------------------------------- Lightning Tap Tap (storm) */
const bolt = await src("src/win7/apps/Lightning.tsx");
const css3 = await src("src/app/win7-apps.css");
check("Lightning Tap Tap is a registered program with its own icon", /lightning: \{ title: "Lightning Tap Tap"/.test(registry) && /lightning: LightningTapTap/.test(appmap) && /lightning:/.test(await src("src/win7/icons.tsx")));
check("Run accepts lightning / tap / lightningtaptap", /lc === "tap"/.test(store) && /lightning: "lightning"/.test(store));
check("launching the storm never opens a window", /if \(app === "lightning"\) \{ startLightning\(\); return ""; \}/.test(store) && /export function startLightning/.test(store));
check("the event overlays the desktop and only the bubble can end it", /export function EventLayer/.test(await src("src/win7/system.tsx")) && /<EventLayer \/>/.test(await src("src/win7/Shell.tsx")) && /event: "lightning" \| null/.test(store) && /export function endEvent/.test(store));
check("the storm draws generated channels, not photographs", /function buildChannel/.test(bolt) && /function grow\(/.test(bolt) && /function toPath\(/.test(bolt) && !/strike-1\.jpg/.test(bolt) && !/url\(\s*["']?[^)]*\.(jpg|png)/.test(bolt) && /\.lt-channel\b/.test(css3));
check("the channel is reseeded every 10 ms from the frame clock", /const RESEED_MS = 10/.test(bolt) && /now - lastPaint >= RESEED_MS/.test(bolt) && /requestAnimationFrame\(reseed\)/.test(bolt));
/* The halo must be a *stroke* with a Gaussian on its own geometry, never a
   full-layer CSS blur, a drop-shadow or a photographic bloom: that was the
   expensive effect the brief bans. */
check(
  "the channel glows from its own stroke geometry, never a layer blur",
  /\.lt-halo \{[\s\S]{0,300}?filter: url\(#lt-glow\)/.test(css3) &&
    /<filter id="lt-glow"/.test(bolt) &&
    !/drop-shadow/.test(css3.slice(css3.indexOf(".lt-halo"), css3.indexOf(".lt-vignette"))) &&
    !/\.lt-world \{[\s\S]{0,400}?filter:/.test(css3) &&
    !/style\.filter = `blur\(/.test(bolt)
);
/* The channel is grown *upward from the tap*: the terminal vertex is the tap by
   construction, so the strike always lands where the user touched instead of
   being bent into place afterwards. */
check(
  "the channel grows from the tap up into the cloud",
  /const UP = -Math\.PI \/ 2/.test(bolt) &&
    /grow\(rand, \{ x: sx, y: sy \}, UP \+/.test(bolt) &&
    /while \(travelled < length && cur\.y > top\)/.test(bolt) &&
    /const top = -window\.innerHeight \* 0\.08/.test(bolt)
);
check("the strike costs one compositor transform and no redraw", /translate3d\(\$\{dx/.test(bolt) && /requestAnimationFrame\(loop\)/.test(bolt) && /ampRef\.current \*= Math\.pow\(SHAKE_DECAY_PER_S/.test(bolt));
check("the shake re-randomises its axis on every frame", /Math\.random\(\) \* TAU/.test(bolt) && /Math\.random\(\) \* 0\.45/.test(bolt) && /const TAU = Math\.PI \* 2/.test(bolt));
check(
  "motion blur is a velocity smear, not a filter over the whole layer",
  /Realistic motion blur/.test(bolt) &&
    /function streak\(/.test(bolt) &&
    /Math\.atan2\(dy, dx\)/.test(bolt) &&
    /className="lt-streaks"/.test(bolt) &&
    !/style\.filter = `blur\(/.test(bolt) &&
    !/mix-blend-mode/.test(css3.slice(css3.indexOf(".lt-flash")))
);
check("the bubbles are draggable glass outside the shaking layer", /\.lt-world \{[^}]*inset: -12%/.test(css3) && /className=\{"lt-bubble "/.test(bolt) && /\.lt-bubble \{[\s\S]{0,1400}?backdrop-filter: blur\(12px\)/.test(css3) && !/<div className="lt-world"[\s\S]{0,4000}<Bubble/.test(bolt.replace(/\/\*[\s\S]*?\*\//g, "")));
/* A channel is not one line at one weight: a bright trunk with a white core, a
   thinner body, and hairline branch tips, each its own stroke. The taper is
   what stops it reading as wire. */
check(
  "the channel is a tapering trunk plus hairline branches",
  /\.lt-channel \{[\s\S]{0,200}stroke-width: 4;/.test(css3) &&
    /\.lt-thin \{[\s\S]{0,200}stroke-width: 2\.2/.test(css3) &&
    /\.lt-tips \{[\s\S]{0,240}stroke-width: 1\.3/.test(css3) &&
    /\.lt-core \{[\s\S]{0,200}stroke-width: 1\.9/.test(css3) &&
    /const bands = weight > 0\.9 \? 4 : 3/.test(bolt) &&
    !/ltstrike/.test(css3)
);
check(
  "the capture is drawn 1:1 and at device resolution, not upscaled and dimmed",
  /const dpr = Math\.min\(3, Math\.max\(1, window\.devicePixelRatio/.test(bolt) &&
    /cv\.width = Math\.round\(W \* dpr\)/.test(bolt) &&
    /width: calc\(100% \/ 1\.24\); height: calc\(100% \/ 1\.24\)/.test(css3) &&
    !/filter: brightness\(\.88\)/.test(css3.replace(/\/\*[\s\S]*?\*\//g, ""))
);
check("the storm sits on the whole last screen, fully opaque", /async function captureBackdrop/.test(bolt) && /querySelector<HTMLElement>\("\.w7"\)/.test(bolt) && /getContext\("2d", \{ alpha: false \}\)/.test(bolt) && /toDataURL\("image\/jpeg"/.test(bolt));
check(
  "the capture excludes the storm overlay, not its own black layer",
  /querySelectorAll<HTMLElement>\("\.event-layer"\)/.test(bolt) &&
    /el\.style\.display = "none"/.test(bolt) &&
    /el\.closest\("\.event-layer"\)/.test(bolt)
);
check(
  "the capture inlines icons, which an SVG-as-image cannot fetch",
  /async function inlineImages/.test(bolt) &&
    /await inlineImages\(shellEl\)/.test(bolt) &&
    /restoreIcons\(\)/.test(bolt) &&
    /img\.setAttribute\("src", data\)/.test(bolt)
);
/* A flash is a *train of return strokes*, not one 420 ms wash: 2–3 discrete
   re-lights of the same channel, each decaying to an ember rather than to black,
   with the whole event over in about a third of a second. */
check(
  "a strike is a train of return strokes on one channel",
  /const strokes = 2 \+ Math\.floor\(Math\.random\(\) \* 2\)/.test(bolt) &&
    /const ember = 0\.3/.test(bolt) &&
    /paint\(seed, \(Math\.random\(\) - 0\.5\) \* 0\.05\)/.test(bolt) &&
    /const life = last \+ 150 \* k/.test(bolt) &&
    /const SHAKE_MS = 1890/.test(bolt) &&
    !/STRIKE_MS/.test(bolt)
);
check(
  "the thunder arrives late, by distance",
  /const km = 0\.4 \+ Math\.random\(\) \* 3\.6/.test(bolt) &&
    /const delay = \(km \/ 0\.343\) \* 1000/.test(bolt) &&
    /setTimeout\(\(\) => playThunder\(/.test(bolt)
);
check(
  "the shake envelope is 4.5x and is driven by its own clock, not the channel's",
  /Math\.min\(72/.test(bolt) &&
    /shakeAmt\.current \* 0\.72/.test(bolt) &&
    /const SHAKE_DECAY_PER_S = Math\.pow\(0\.005, 1000 \/ SHAKE_MS\)/.test(bolt) &&
    /SHAKE_MS = 1890/.test(bolt) &&
    /\.lt-world \{ position: absolute; inset: -12%/.test(css3)
);
check("a tap strikes, and a drag does not", /const down = useRef/.test(bolt) && /if \(moved > 12\) return;/.test(bolt) && /onPointerUp=\{onUp\}/.test(bolt) && /Tap anywhere to strike lightning/.test(bolt));
check("the aiming reticle shows where the channel will land", /className="lt-aim"/.test(bolt) && /\.lt-aim \{/.test(css3));
check(
  "the channel walks in short runs with kinks, pulled onto its own column",
  /a \+= \(rand\(\) < 0\.5 \? -1 : 1\) \* \(hard \?/.test(bolt) &&
    /const hard = rand\(\) < 0\.3/.test(bolt) &&
    /a \+= \(axisX - cur\.x\)/.test(bolt) &&
    /a \+= \(heading - a\) \*/.test(bolt)
);
check(
  "the exposure is driven by the strokes, not a fixed CSS blink",
  /\.lt-flash \{[\s\S]{0,260}?transition: opacity 34ms linear/.test(css3) &&
    /\.lt-flash\.on \{ animation: none; \}/.test(css3) &&
    /style=\{\{ opacity: flash \* 0\.18 \}\}/.test(bolt) &&
    /\--lt-lit": flash/.test(bolt) &&
    !/@keyframes ltskyflash/.test(css3)
);
check("the event layer sits above the taskbar but below the saver", /\.event-layer \{ position: absolute; inset: 0; z-index: 40000/.test(css3) && /\.screensaver \{ position: absolute; inset: 0; z-index: 90000/.test(css));


/* ---------------------------------------- animation + balloon + wallpaper rework */
const win = await src("src/win7/Window.tsx");
const tb = await src("src/win7/Taskbar.tsx");
check("maximize/restore anchors the Aero edge instead of the centre", /prevG\.max && !geom\.max \? "top right"/.test(win) && /transformOrigin: origin/.test(win));
check("the close peels up from the frame's bottom edge (DWM's pivotY 1)", /const pivotY = open \? 0\.5 : 1;/.test(await src("src/win7/Window.tsx")) && /const pivotPx = \(pivotY - 0\.5\) \* h;/.test(await src("src/win7/Window.tsx")));
check("the taskbar has no animations except the balloon", /\.taskbar \{[^}]*transition: none/.test(css) && /\.tb-btn \{[^}]*transition: none/.test(css) && /\.flyout \{[^}]*animation: none/.test(css) && /\.jumplist \{ animation: none/.test(css.replace(/\n/g, " ")) && /\.thumbs \{[^}]*animation: none/.test(css.replace(/\n/g, " ")) && /\.balloon \{[^}]*animation: balloonin/.test(css));
check("the balloon is a Win 7 speech bubble, not a yellow box", /\.balloon \{[\s\S]{0,400}border: 1px solid #8b8b8b/.test(css) && /\.balloon-tail/.test(css) && /className=\{`balloon ball-\$\{pos\}/.test(tb));
check("the balloon fades in over 250 ms and out over 300 ms, with no slide", /@keyframes balloonin \{ from \{ opacity: 0; \} to \{ opacity: 1; \}/.test(css) && /@keyframes balloonout \{ from \{ opacity: 1; \} to \{ opacity: 0; \}/.test(css) && /dismiss, 9000\)/.test(tb) && /animation: balloonout \.3s linear/.test(css) &&
    !/@keyframes balloon(in|out) \{[^}]*translate/.test(css));
check("the balloon still animates with the taskbar's animations off", !/\.nomotion-panels \.balloon \{ animation: none/.test(css) && /\.nomotion-panels \.balloon \{ animation-duration: \.25s/.test(css));
check("a new balloon never inherits the last one's exit state", /if \(shownId !== id\) \{ setShownId\(id\); setClosing\(false\); setGone\(false\); \}/.test(tb));
const sndsrc = await src("src/win7/sound.ts");
check("only the imported Vista sets are levelled, by element volume", /const TRIM: Record<string, number> = \{ VistaDefault: 5\.3/.test(sndsrc) && /const trimOf = \(scheme: string\) => TRIM\[folder\(scheme\)\]/.test(sndsrc) && /snd\.vol \* trimOf\(scheme\)/.test(sndsrc));
const fv = await src("src/win7/apps/FrameViewer.tsx");
check("Web Frame wears the Windows 7 command bar and address band", /fv-cmd/.test(fv) && /fv-crumb/.test(fv) && /\.fv-crumb \{/.test(css3) && /Back/.test(fv) && /Forward/.test(fv));
check("the address band has real history behind Back and Forward", /const \[hist, setHist\]/.test(fv) && /const \[fwd, setFwd\]/.test(fv) && /setHist\(\[\.\.\.hist, loaded\]/.test(fv));
check("the desktop wallpaper pack is the real Windows 7 photography", /win7\.jpg/.test(await src("src/win7/data.ts")) && (await exists("public/wallpapers/win7.jpg")));

/* ---------------------------------------------- cache worker / PWA freshness */
// "my site isn't updating": every part of the update path is checked here, so a
// refactor cannot quietly reintroduce a worker that pins the first deploy.
const pwa = await src("src/win7/pwa.ts");
const swSrc = await src("public/sw.js");
const cfg = await src("next.config.ts");
const pub = await src("scripts/publish-pages.mjs");
check(
  "the build stamps a fresh id into the bundle",
  /NEXT_PUBLIC_BUILD_ID: buildId/.test(cfg) && /const buildId =/.test(cfg) && /new Date\(\)\.toISOString/.test(cfg)
);
check(
  "the worker is registered under the stamp with caching disabled",
  /sw\.js\?base=\$\{encodeURIComponent\(BASE\)\}&v=\$\{encodeURIComponent\(v\)\}/.test(pwa) &&
    /updateViaCache: "none"/.test(pwa) &&
    /reg\.update\(\)/.test(pwa)
);
check(
  "an updated worker takes over and reloads the page exactly once",
  /addEventListener\("controllerchange"/.test(pwa) && /sessionStorage\.getItem\(RELOAD_KEY\)/.test(pwa) && /window\.location\.reload\(\)/.test(pwa) && /reg\.waiting\?\.postMessage\("skip-waiting"\)/.test(pwa)
);
check(
  "the published worker's bytes change on every publish",
  /__W7_BUILD__/.test(swSrc) && /const BUILD = "__W7_BUILD__"/.test(swSrc) && /w7-shell-\$\{VERSION\}-\$\{BUILD\}/.test(swSrc) && /__W7_BUILD__\/g, BUILD_ID/.test(pub)
);
check(
  "stable asset URLs are network-first instead of cache-first",
  /async function freshFirst/.test(swSrc) && /fetch\(req, \{ cache: "no-cache" \}\)/.test(swSrc) && /freshFirst\(req, RUNTIME\)/.test(swSrc) && !/isAsset\(url\)\) \{[\s\S]{0,400}?cache\.match\(req\)[\s\S]{0,200}?return hit/.test(swSrc)
);
check(
  "the document tells the browser not to cache it",
  /httpEquiv="Cache-Control" content="no-cache, no-store, must-revalidate"/.test(await src("src/app/layout.tsx"))
);

/* ------------------------------------------- start menu, flights, task manager */
const winSrc = await src("src/win7/Window.tsx");
check(
  "the Start menu opens with no animation at all",
  /\.start-menu \{[^}]*transition: none/.test(css) &&
    !/\.start-menu \{[^}]*translateY\(22px\)/.test(css) &&
    /\.sm-results, \.sm-none \{ animation: none/.test(css)
);
check(
  "a window flight freezes the frame instead of scaling a live window",
  /classList\.add\("win-frozen"\)/.test(winSrc) &&
    /classList\.remove\("win-frozen"\)/.test(winSrc) &&
    /\.win\.win-frozen \.w-client \{ content-visibility: hidden/.test(css) &&
    /\.win\.win-frozen\.active[\s,][\s\S]{0,200}box-shadow: 0 0 0 1px/.test(css)
);
check(
  "the caption bar still paints while frozen",
  /\.win\.win-frozen \.w-btns \.cmin \{[\s\S]{0,300}visibility: visible/.test(css) &&
    /\.win\.win-frozen \.w-btns::after \{/.test(css)
);
check(
  "a frozen frame does not also carry a transform transition",
  /\.win\.changing \{ transition-property: opacity, visibility/.test(css)
);
const tmsrc = await src("src/win7/apps/SystemApps.tsx");
check(
  "Task Manager can end a critical process",
  !/Unable to Terminate Process/.test(tmsrc) &&
    /stop: "0x000000F4"/.test(tmsrc) &&
    /bugCheck\(sys\.stop, "ntoskrnl\.exe"\)/.test(tmsrc)
);
check(
  "each critical process maps to the code Windows really raises",
  /name: "csrss\.exe", user: "SYSTEM", mem: 2900, stop: "0x000000F4"/.test(tmsrc) &&
    /name: "smss\.exe"[^}]*stop: "0x000000F4"/.test(tmsrc) &&
    /name: "lsass\.exe"[^}]*stop: "0x000000F4"/.test(tmsrc) &&
    /name: "winlogon\.exe"[^}]*stop: "0x000000F4"/.test(tmsrc) &&
    /name: "dwm\.exe"[^}]*stop: "0x0000000A"/.test(tmsrc)
);
check(
  "a survivable service host is not a bug check",
  /name: "svchost\.exe", user: "SYSTEM", mem: 9300, why: "a service host" \}/.test(tmsrc) &&
    /name: "explorer\.exe"[^}]*why: "the shell"/.test(tmsrc)
);

/* ------------------------------------- DWM's real open/close, and no invented waits */
const storeSrc = await src("src/win7/store.ts");
const systemSrc = await src("src/win7/system.tsx");
const winShell = await src("src/win7/Shell.tsx");
/** Ctrl+Alt+Del is handled inside the ctrl+alt chord branch, not beside it. */
const e_ctrlDel = /e\.ctrlKey && e\.altKey && \(k === "delete" \|\| k === "backspace"\)/;
const tbSrc = await src("src/win7/Taskbar.tsx");
check(
  "the open is a DWM projection, not a scale-from-85% fade",
  /const aeroStep = \(t: number, open: boolean, h: number\)/.test(winSrc) &&
    /const ease = open \? Math\.sqrt\(p\) : 1 - Math\.sqrt\(1 - p\)/.test(winSrc) &&
    /perspective\(\$\{depth\.toFixed\(1\)\}px\)/.test(winSrc) &&
    /rotateX\(\$\{pitch\.toFixed\(3\)\}deg\)/.test(winSrc) &&
    !/animation: winopen/.test(css) && !/@keyframes winopen/.test(css)
);
check(
  "open starts pitched and a tenth of a height back, and settles flat",
  /const HZ = -1;/.test(winSrc) &&
    /const pitch = HZ \* \(open \? inv \* 5 : ease \* -5\);/.test(winSrc) &&
    /const z = HZ \* \(open \? inv \* 0\.1 : 0\);/.test(winSrc) &&
    /const dy = open \? inv \* -0\.017 : 0;/.test(winSrc) &&
    /opacity: open \? ease : 1 - p/.test(winSrc)
);
// The regression this fixed: CSS +z is *toward* the viewer, DWM's is away, so
// carrying zTrans over unflipped started the open 15 % too large (738 -> 640 px)
// and made it shrink into place.
check(
  "the open grows into place instead of shrinking into it",
  /CSS, \+z is \*toward the viewer\*/.test(winSrc) && /const HZ = -1;/.test(winSrc) &&
    !/const z = open \? inv \* 0\.1 : 0;/.test(winSrc)
);
check(
  "close is shorter than open, tilts the other way and fades linearly",
  /const OPEN_MS = 250;/.test(winSrc) && /const CLOSE_MS = 166;/.test(winSrc) &&
    /const yaw = HZ \* \(open \? 0 : ease \* -2\);/.test(winSrc) &&
    /duration: CLOSE_MS, easing: "linear", fill: "forwards"/.test(winSrc)
);
check(
  "the hinge is baked into the matrix, not handed to transform-origin",
  // DWM composes T(-w/2,-h/2)·Perspective·T(w/2,h/2): the camera is always on
  // the frame's centre. Putting the close's origin on the bottom edge would
  // move CSS's vanishing point down there too, which the compositor never does.
  /const pivotY = open \? 0\.5 : 1;/.test(winSrc) &&
    /const pivotPx = \(pivotY - 0\.5\) \* h;/.test(winSrc) &&
    /translateY\(\$\{pivotPx\.toFixed\(2\)\}px\)/.test(winSrc) &&
    !/transformOrigin: "50% 100%"[\s\S]{0,80}aeroStep/.test(winSrc)
);
check(
  "minimize and restore use DWM's asymmetric opacity",
  /const op = restoring \? 1 - k : \(1 - k\) \* 0\.85;/.test(winSrc) &&
    /const persp = \(1\.01 \* fh\)\.toFixed\(1\);/.test(winSrc)
);
check(
  "closing is exactly one animation — no CSS transition racing the Web Animation",
  !/\.win\.closing \{[^}]*transition: opacity \.155s/.test(css) &&
    !/\.win\.closing \{[^}]*transform: scale\(\.92\)/.test(css) &&
    /\.win\.closing \{ pointer-events: none; will-change: transform, opacity/.test(css)
);
check(
  "the close tears the window down on the 166 ms animation, not a padded 300",
  /export const CLOSE_MS = 166;/.test(storeSrc) && /\}, CLOSE_MS\);/.test(storeSrc) &&
    !/\}, 300\);/.test(storeSrc)
);
check(
  "open and close project a painted window instead of freezing a blank one",
  /duration: OPEN_MS, easing: "linear", fill: "backwards"/.test(winSrc) &&
    /duration: CLOSE_MS, easing: "linear", fill: "forwards"/.test(winSrc) &&
    !/classList\.add\("win-frozen"\)[\s\S]{0,120}aeroStep/.test(winSrc) &&
    /the open's projection is/.test(winSrc)
);
check(
  "minimize folds into the taskbar button the way DWM does it",
  /const finalW = bw \* 0\.6;/.test(winSrc) &&
    /const top = br \? br\.top - finalH/.test(winSrc) &&
    /rotateX\(\$\{\(-k \* -5\)/.test(winSrc) &&
    /rotateY\(\$\{\(-k \* -8\)/.test(winSrc) &&
    /rotateZ\(\$\{\(-k \* -1\)/.test(winSrc) &&
    /const op = restoring \? 1 - k : \(1 - k\) \* 0\.85;/.test(winSrc) &&
    /const piv = fh \/ 2;/.test(winSrc)
);
check(
  "minimize and restore are generated from DWM's curve, not two endpoints",
  /const travelled = restoring \? 1 - Math\.sqrt\(1 - p2\) : p2;/.test(winSrc) &&
    /const k = restoring \? 1 - travelled : travelled;/.test(winSrc) &&
    // geometry must ride on the *progress towards the button*, or the minimize
    // plays the restore curve (which is exactly the inversion that shipped)
    /const x = tx \* k;/.test(winSrc) &&
    /const sxc = 1 \+ \(sx - 1\) \* k;/.test(winSrc) &&
    /keyframes\.push\(\{ \.\.\.minStep\(i \/ STEPS, !win\.min\), offset: i \/ STEPS \}\)/.test(winSrc) &&
    /if \(win\.min\) keyframes\[keyframes\.length - 1\]\.visibility = "hidden";/.test(winSrc)
);
check(
  "the maximize FLIP anchors the caption corner it declares, not the top-left",
  /const anchorX = right[\s\S]{0,200}prevG\.left \+ prevG\.width\) - \(geom\.left \+ geom\.width\)/.test(winSrc) &&
    !/translate\(\$\{dx\}px, \$\{dy\}px\) scale/.test(winSrc)
);
/* ---------------------------------------------- the Windows 7 shortcut set */
// Win+Shift+Up / Down is *vertical* maximize: full work-area height, the frame's
// own width and horizontal position kept, and reversible. Windows 7 keeps it
// as a separate command from Win+Up / Down.
check(
  "Win+Shift+Up / Down maximizes vertically and restores exactly",
  /export function vmaxWin\(id: string\)/.test(storeSrc) &&
    /snap: "v"/.test(storeSrc) &&
    /x: w\.x,[\s\S]{0,80}y: wa\.y,[\s\S]{0,80}w: w\.w,[\s\S]{0,40}h: wa\.h/.test(storeSrc) &&
    /k === "arrowup" && e\.shiftKey && fw\) vmaxWin\(fw\.id\)/.test(winShell)
);

/* Ctrl+Alt+Del is a secure-desktop swap, not a dialog. */
check(
  "Ctrl+Alt+Del opens the Windows Security secure desktop",
  /export function secureAttention\(\)/.test(storeSrc) &&
    /export function cancelSecureAttention\(\)/.test(storeSrc) &&
    /power: "lockedsecure"/.test(storeSrc) &&
    /case "lockedsecure": return <SecurityScreen \/>;/.test(systemSrc) &&
    e_ctrlDel.test(winShell)
);
check(
  "the Security screen offers Windows 7's six commands",
  ["Lock this computer", "Switch user", "Log off", "Change a password", "Start Task Manager", "Cancel"]
    .every((label) => systemSrc.includes(label)) &&
    /const onSession = from === "desktop";/.test(systemSrc) &&
    /disabled: !onSession/.test(systemSrc)
);
check(
  "the secure desktop cannot be dismissed by clicking the field behind the panel",
  /\.winsec-field \{/.test(css) &&
    /\.winsec-item:disabled \{ opacity: \.45/.test(css) &&
    /onMouseDown=\{\(e\) => \{ if \(e\.target === e\.currentTarget\) cancelSecureAttention\(\); \}\}/.test(systemSrc)
);

check(
  "a taskbar thumbnail appears on hover with no hover-intent timer",
  !/hover \? 0 : 380/.test(tbSrc) && !/showT\.current/.test(tbSrc) &&
    /if \(g\.wins\.length\) setHover\(\{ key: g\.key, rect: el\.getBoundingClientRect\(\) \}\);/.test(tbSrc)
);
check(
  "peeking a specific thumbnail is immediate, the whole desktop still dwells",
  /if \(tb\.peek\) setState\(\{ peek: w\.id \}\)/.test(tbSrc) &&
    /const PEEK_DELAY_MS = 400;/.test(tbSrc) &&
    !/setState\(\{ peek: w\.id \}\), 350\)/.test(tbSrc)
);
check(
  "a ?app= deep link opens its program immediately",
  /\n    openApp\(app\);/.test(await src("src/win7/Shell.tsx")) &&
    !/openApp\(app\), 260\)/.test(await src("src/win7/Shell.tsx"))
);
check(
  "the Display Settings countdown does not start after a made-up pause",
  !/setSettings\(\{ resolution: res, dpi \}\);[\s\S]{0,200}setTimeout\(/.test(await src("src/win7/apps/ControlPanel.tsx"))
);
check(
  "changing the sound scheme plays the new sting at once",
  /playSys\("default"\);\n    preload\(\);/.test(storeSrc) &&
    !/setTimeout\(\(\) => playSys\("default"\), 120\)/.test(storeSrc)
);
check(
  "Run launches without waiting for its own dialog to close",
  !/closeWin\(win\.id, true\);\n    setTimeout\(\(\) => runCommand/.test(await src("src/win7/dialogs.tsx"))
);

/* ------------------------------------------ reload, animation and latency */
/* A reload is not a reboot: the desktop comes back instead of the boot screen. */
check(
  "a saved session is restored instead of replaying the boot screen",
  /const saved = lsGet<unknown>\("win7\.session", null\)/.test(storeSrc) &&
    /power: back \? "desktop" : "boot"/.test(storeSrc) &&
    /function restoreSession/.test(storeSrc) &&
    /windows: back\?\.windows \?\? \[\]/.test(storeSrc)
);
check(
  "the session is written when the windows change and when the page hides",
  /export function saveSession/.test(storeSrc) &&
    /function useSessionSnapshot/.test(await src("src/win7/Shell.tsx")) &&
    /addEventListener\("pagehide", onHide\)/.test(await src("src/win7/Shell.tsx")) &&
    /if \(sig === last\.current\) return;/.test(await src("src/win7/Shell.tsx"))
);
check(
  "a real shutdown, restart, logoff or bug check forgets the session",
  /clearSession\(\);\n  fadeThrough\(\(\) => setState\(\{ power: "shuttingdown" \}\)/.test(storeSrc) &&
    /clearSession\(\);\n  fadeThrough\(\(\) => setState\(\{ power: "restarting" \}\)/.test(storeSrc) &&
    /clearSession\(\);\n  fadeThrough\(\(\) => setState\(\{ power: "logoff"/.test(storeSrc) &&
    /startBlueScreenStutter\(\);\n  \/\* a bug check ends the session/.test(storeSrc)
);
check(
  "the logon sound starts on the click, not on a timer",
  /playSys\(wantsStartup \? "startup" : "logon"\);/.test(storeSrc) &&
    !/setTimeout\(\(\) => playSys\(wantsStartup/.test(storeSrc)
);
/* Alt+Tab must not start a second copy of every program to draw a thumbnail. */
check(
  "Alt+Tab thumbnails are clones of the live window, not a second app instance",
  /export function WindowThumb/.test(await src("src/win7/ui.tsx")) &&
    /<WindowThumb id=\{win\.id\}/.test(await src("src/win7/system.tsx")) &&
    !/<Comp win=\{win\} \/>/.test(await src("src/win7/system.tsx")) &&
    /const clone = src\.cloneNode\(true\)/.test(await src("src/win7/ui.tsx")) &&
    /\.thumb-clone, \.thumb-clone \* \{[\s\S]{0,200}backdrop-filter: none !important/.test(css)
);
/* The full-screen dim must not repaint the viewport every frame. */
check(
  "the Alt+Tab dim fades on opacity, not on background-color",
  /@keyframes altab-dim \{ to \{ opacity: 1; \} \}/.test(css) &&
    !/@keyframes altab-dim \{ to \{ background/.test(css)
);
/* And the snap overlay must not transition its own box. */
check(
  "the snap overlay moves with the pointer instead of transitioning its box",
  /\.snap-prev \{ opacity: 0; transition: opacity \.2s ease-out/.test(css) &&
    !/transition: opacity \.2s ease-out, left/.test(css)
);
/* Clips are decoded into their elements before an event needs them. */
check(
  "warmed clips are primed into their elements, so play() starts on the tick",
  /function primeVoices/.test(await src("src/win7/sound.ts")) &&
    /if \(!isReady\(el\)\) el\.load\(\);/.test(await src("src/win7/sound.ts")) &&
    /warmCrashBuffer\(\);\n  \/\* \.\.\.and the elements are primed/.test(await src("src/win7/sound.ts"))
);

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
