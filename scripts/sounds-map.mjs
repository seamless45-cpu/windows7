import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = "/home/user/windows7";
const dirs = readdirSync(path.join(root, "public/sounds")).filter((d) => statSync(path.join(root, "public/sounds", d)).isDirectory());
const schemes = Object.fromEntries(dirs.map((d) => [d, readdirSync(path.join(root, "public/sounds", d)).filter((f) => f.endsWith(".mp3")).map((f) => f.replace(/\.mp3$/, "")).sort()]));

// 1. loudness trim per scheme, so the audio elements (no Web Audio gain stage) are
//    level with the Windows 7 set. measured earlier: Vista sets sit ~15 dB down.
const TRIM = { VistaDefault: 5.3, VistaGlass: 5.3, VistaPearl: 5.3, VistaTinker: 5.3 };

const out = {
  root: "",
  files: schemes,
  trim: TRIM,
};
writeFileSync("/tmp/sounds-map.json", JSON.stringify(out, null, 1));
console.log(dirs.join(", "));
for (const d of dirs) console.log(d, schemes[d].length);
