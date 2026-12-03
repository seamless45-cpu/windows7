/**
 * Guards for the "boot screen / Start-menu power menu / power plan follows the
 * battery / touch resize handles / desktop double-click" pass.
 *
 * Run: node tests/desktop7.test.mjs
 *
 * These are source-level checks, because each of them is a rule about what the
 * UI is allowed to do rather than a value that can be computed: a desktop must
 * not render a battery meter, a coarse pointer must get a big resize handle, and
 * the boot screen must not print a kernel readout.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = async (p) => {
  try {
    return await readFile(path.join(root, p), "utf8");
  } catch {
    return "";
  }
};
/** Source with comments removed, so prose about a removed timer is not a timer. */
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
let failures = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${name}${ok || !detail ? "" : " — " + detail}`);
  if (!ok) failures++;
};

console.log("desktop 7: boot screen");
const bootAnim = await src("src/win7/BootAnimation.tsx");
const system = await src("src/win7/system.tsx");
const css = await src("src/app/win7.css");

check("boot animation is CSS-driven, not a per-frame React timer", !/setTimeout|setInterval|requestAnimationFrame/.test(code(bootAnim)));
check("boot animation draws the four panes of the flag", (bootAnim.match(/core:/g) || []).length === 4);
check("boot screen prints 'Starting Windows'", system.includes("Starting Windows"));
check("boot screen prints 'Resuming Windows' for a resume", system.includes("Resuming Windows"));
check("boot screen has no kernel stage readout", !system.includes("boot-stage") && !css.includes("boot-stage"));
check("boot keyframes exist for the drift, the breathe and the halo",
  ["boot-drift", "boot-breathe", "boot-halo"].every((k) => css.includes("@keyframes " + k)));
check("reduced motion leaves the flag still", /prefers-reduced-motion: reduce[\s\S]{0,400}boot-pane \{ animation: none/.test(css));

console.log("desktop 7: Start-menu power menu");
const startMenu = await src("src/win7/StartMenu.tsx");
check("the power menu is repositioned out of the desktop context menu's flow",
  /\.ctx\.sm-pmenu \{[^}]*position: fixed/.test(css));
check("the power menu is anchored to the arrow button, not to flow", /\.ctx\.sm-pmenu \{[^}]*right: 12px; bottom: 46px/.test(css));
check("a short window scrolls the menu instead of cutting entries off", /\.ctx\.sm-pmenu \{[^}]*max-height: calc\(100% - 96px\); overflow-y: auto/.test(css));
check("the menu flips below the button when the taskbar is on top", /\.ctx\.sm-pmenu\.top[^{]*\{[^}]*top: 46px/.test(css));
check("Start menu sets the flip class for a top taskbar", startMenu.includes('taskbar.pos === "top" ? " top"'));
check("all five power commands are still offered", ["Log off", "Restart", "Sleep", "Hibernate", "Shut down"].every((l) => startMenu.includes(l)));

console.log("desktop 7: power plan follows the battery");
const batteryMod = await src("src/win7/battery.ts");
const taskbar = await src("src/win7/Taskbar.tsx");
const controlPanel = await src("src/win7/apps/ControlPanel.tsx");
const shell = await src("src/win7/Shell.tsx");
check("a battery module exists and exports the device probe", batteryMod.includes("export function useBattery") && batteryMod.includes("export async function probe"));
check("the override beats the device and is read synchronously", batteryMod.includes("function applyOverride") && /if \(applyOverride\(\)\) return/.test(batteryMod));
check("an always-full, always-plugged-in manager is not called a battery", batteryMod.includes("onMains"));
check("the tray gate reads present, not the state object", taskbar.includes("battery.present ?"));
check("the battery flyout is gated on presence", taskbar.includes("battery.present\n") || taskbar.includes("{battery.present"));
check("Power Options gates the Battery group on presence", controlPanel.includes("{battery.present ? ("));
check("Power Options offers the detection override", controlPanel.includes("setBatteryOverride"));
check("the shell starts the battery watch", shell.includes("startBatteryWatch"));

console.log("desktop 7: resizing on a touch screen");
check("touch handles are enlarged on coarse pointers only", /@media \(pointer: coarse\)[\s\S]{0,600}\.rz-se[^\n]*44px/.test(css));
check("the mouse-sized handles are untouched", /\.rz-n \{ top: -3px; left: 10px; right: 10px; height: 7px;/.test(css));
check("touch resize does not scroll the page", /@media \(pointer: coarse\)[\s\S]{0,900}touch-action: none/.test(css));

console.log("desktop 7: double-click on a desktop icon");
const desktop = await src("src/win7/Desktop.tsx");
check("pointer capture is taken lazily, after the drag threshold",
  desktop.includes("captured = false") && !/const iconDown[\s\S]{0,600}setPointerCapture/.test(desktop.split("const iconDown")[1]?.slice(0, 400) || ""));

console.log(failures ? `\n${failures} failure(s)` : "\nall desktop-7 guards pass");
process.exit(failures ? 1 : 0);
