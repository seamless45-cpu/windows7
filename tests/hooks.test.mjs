/**
 * Guards for the React-correctness pass.
 *
 * Run: node tests/hooks.test.mjs
 *
 * `eslint src` is the real gate for these rules, and this suite assumes it is
 * clean. What it adds is a handful of *behavioural* claims that a future change
 * could quietly undo without the linter noticing: alt-tab keeps its hooks above
 * the early return, FreeCell's deal stays a pure function of the game number,
 * and a component is never declared inside another component.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = async (p) => {
  try {
    return await readFile(path.join(root, p), "utf8");
  } catch {
    return "";
  }
};
/** Source with comments removed, so prose about a removed call is not a call. */
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
let failures = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${name}${ok || !detail ? "" : " — " + detail}`);
  if (!ok) failures++;
};

console.log("hooks: alt-tab");
const system = await src("src/win7/system.tsx");
const altTab = system.slice(system.indexOf("export function AltTab()"), system.indexOf("export function AltTab()") + 900);
check("AltTab takes its hooks before the early return", altTab.indexOf("useState") < altTab.indexOf("if (!a) return null"),
  "a hook below `if (!a) return null` changes the hook order between renders");

console.log("hooks: FreeCell");
const games = await src("src/win7/apps/Games7.tsx");
check("the deal is a pure function of the game number", /const deal = \(no: number\)/.test(games));
check("the opening board comes from the same number Restart replays",
  /const \[opening\] = useState\(\(\) => \{\s*const no = gameNo;[\s\S]{0,120}lsSet\("win7\.fc\.game", no\);[\s\S]{0,60}return deal\(no\);/.test(games));
check("Restart re-deals the current number", /<Btn onClick=\{\(\) => restart\(gameNo\)\}>Restart/.test(games));
check("New Game deals a fresh number", /restart\(gameNo \+ 1\)/.test(games));

console.log("hooks: no components built during render");
const walk = async (dir) => {
  const out = [];
  for (const e of await readdir(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(rel)));
    else if (/\.tsx$/.test(e.name)) out.push(rel);
  }
  return out;
};
const tsx = await walk("src/win7");
let nested = [];
for (const f of tsx) {
  const body = await src(f);
  // `const Foo = (…) => <…` inside a file that also has components: the classic
  // "component declared in a component" shape the compiler rules reject.
  if (/\n  const [A-Z][A-Za-z0-9]* = \(\{?[^)]*\}?:[^=]*=> \(?\n?\s*</.test(body)) nested.push(f);
}
check("no components are declared inside components", nested.length === 0, nested.join(", "));

console.log("hooks: batteries of the shell");
const desktop = await src("src/win7/Desktop.tsx");
check("desktop selection is derived, not pruned by an effect",
  desktop.includes("const isSelected =") && !/setSel\(\(s\) => s\.filter/.test(code(desktop)));
const taskmgr = await src("src/win7/apps/SystemApps.tsx");
check("Task Manager keeps its traces in state, not refs",
  taskmgr.includes("const [cpu, setCpu] = useState") && !/cpu\.current/.test(code(taskmgr)));
check("the CPU clocks are read through state, not performance.now() during render",
  !/performance\.now\(\)/.test(code(taskmgr)));

console.log(failures ? `\n${failures} failure(s)` : "\nall hook guards pass");
process.exit(failures ? 1 : 0);
