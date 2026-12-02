"use client";
/**
 * **Lightning Tap Tap** (`lightning.exe`).
 *
 * The program is a full-screen storm you play with. Tapping anywhere strikes
 * the sky at that point. The bolt is not a photograph and not a canned clip:
 * it is a **generated channel** with the geometry of a real return stroke,
 * propagated as a field-guided random walk (see `buildChannel` below), with its
 * downstream end pinned to the tap and its upstream end in the cloud base.
 * There are no glow layers: the channel is a hairline stroke, and the only
 * light around it is the short exposure flash. Every 10 ms the channel is
 * **reseeded** — re-walked from the cloud with fresh random numbers along the
 * same topology — so the channel flickers between neighbouring paths the way a
 * real ionised channel re-forms on each return stroke.
 *
 * Starting it hides the window and takes over the desktop, because a storm is
 * not a dialog. What is left on screen is a pair of **draggable bubbles**:
 *
 *   • the small one is the control — motion blur on/off, the shake strength,
 *     the flash length, a test strike and **End event**, which closes it;
 *   • the big one is the strike button, so you can tap the storm on a touch
 *     screen without aiming.
 *
 * The bubbles are deliberately *not* children of the shaking layer: the world
 * shakes, the controls do not, which is the only way they stay usable.
 *
 * **The shake.** "120 Hz" here means the shake is retargeted on every display
 * frame (up to 120 Hz on a 120 Hz panel; a slower panel gets its own refresh
 * rate rather than a forced 120), with a *random axis*: each step re-randomises
 * the direction, so the motion is jitter rather than a sine wave. Motion blur is
 * CSS `filter: blur()` on that same layer — turning it off restores
 * `filter: none`, so the toggle costs nothing while it is off.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Win, closeWin, endEvent, lsGet, lsSet } from "../store";
import { playThunder } from "../sound";
import { Icon } from "../icons";
import { Slider } from "../ui";


/* ==================================================================== */
/*                       the channel generator                          */
/* ==================================================================== */

/**
 * The storm is drawn, not photographed: every bolt is a **generated channel**
 * with the geometry of a real return stroke, propagated downward in the
 * manner of the dielectric-breakdown model (each step takes a random walk that
 * follows the local field, so the trunk wanders and leans while its branches
 * spread from every fork). There is **no glow layer anywhere** — the picture is
 * the channel itself, one hairline stroke, and the light it throws is only the
 * brief exposure flash.
 *
 * Every 10 ms the channel is **reseeded**: the trunk and its branches are
 * re-walked from the cloud with fresh random numbers, with the same topology
 * but a displaced path. That is the visual signature of a real channel — the
 * stroke does not shimmer on one path, it flickers between neighbouring paths
 * a few pixels apart, because the ionised channel is being re-formed each
 * return stroke. A strike lives for ~400 ms, i.e. ~40 reseeds.
 *
 * One strike renders up to three channels at once (the main trunk, a smaller
 * sibling stroke ~100 m away, and an occasional third in the far field), which
 * is what a photographed storm looks like.
 */

const TAU = Math.PI * 2;

/** A mulberry32 PRNG: deterministic per seed, so a reseed is reproducible. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = { x: number; y: number };
type Path = { pts: Pt[]; w: number };

/** A drawn run: its vertices and the weight band it is drawn at. */
type Seg = { pts: Pt[]; w: number };

/**
 * A channel, grown as a persistent-direction walk.
 *
 * Midpoint displacement gives a uniformly wobbly line; a real return stroke is
 * the opposite — **long straight runs joined by sharp kinks**, because the
 * leader advances in discrete steps through whichever path the field offers and
 * then runs straight along it. So each step keeps the previous heading with a
 * strong bias and only occasionally snaps to a new one. Drawn upward from the
 * touchdown, so the ground end is exact and the far end lands wherever the cloud
 * happens to be.
 */
function channel(
  rand: () => number,
  from: Pt,
  heading: number,
  length: number,
  step: number,
  kink: number,
  out: Seg[],
  w: number,
) {
  const pts: Pt[] = [{ ...from }];
  let a = heading;
  let cur = { ...from };
  let travelled = 0;
  const axis = heading;
  while (travelled < length) {
    /* One step of the walk. The heading takes a small random nudge, gets a
       strong pull back toward the channel's axis (a real bolt is broadly
       vertical: the cloud base is above the strike, not off to one side), and
       is hard-clamped so it can never wander more than ~70° off it. A "kink"
       step overrides that pull for one step, which is what produces the sharp
       corners; the pull then drags it back, which is what produces the straight
       runs between corners. */
    if (rand() < kink) a += (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 1.1);
    else a += (rand() - 0.5) * 0.9;
    a += (axis - a) * 0.3;
    const off = a - axis;
    if (off > 1.2) a = axis + 1.2;
    if (off < -1.2) a = axis - 1.2;
    const l = step * (0.6 + rand() * 0.9);
    cur = { x: cur.x + Math.cos(a) * l, y: cur.y + Math.sin(a) * l };
    pts.push(cur);
    travelled += l;
    /* a branch leaves a kink more readily than a straight run — that is where
       the field broke down. Branches stay shorter and thinner than the trunk. */
    if (out.length < 44 && rand() < 0.055) {
      const side = rand() < 0.5 ? -1 : 1;
      const ang = a + side * (0.45 + rand() * 0.85);
      const branch: Seg[] = [];
      channel(rand, cur, ang, length * (0.16 + rand() * 0.3), step * 0.85, 0.16, branch, Math.max(0.28, w * 0.55));
      out.push(...branch);
    }
  }
  out.unshift({ pts, w });
}

/**
 * A whole strike. Lightning goes **down**: the leader is initiated at the cloud
 * base and propagates toward the ground, so every channel here is drawn from a
 * point above the horizon downward, and the point it lands on is the tap. The
 * trunk starts at the cloud and ends at the ground; the taper runs the same way
 * — widest at the cloud, a hair at the touchdown.
 *
 * (It used to be grown upward *from* the tap, which drew exactly the same
 * geometry backwards. The tell was the tip: a real strike has its fine,
 * branching end in the cloud and its sharp terminal at the ground, and an
 * upward walk puts them the wrong way round.)
 */
function buildChannel(seed: number, w: number, h: number, sx: number, sy: number): Seg[] {
  const rand = rng(seed);
  const out: Seg[] = [];
  /* the cloud end sits above the landing point, never below it; `reach` is the
     full length of the channel from cloud base to ground */
  const reach = Math.max(h * 0.5, Math.min(h * 1.05, sy + h * 0.2));
  const step = Math.max(14, h * 0.028);
  /* looking down: +90° is straight down the screen */
  const DOWN = Math.PI / 2;

  /* the trunk: from the cloud base down to the tap */
  const lean = (rand() - 0.5) * 0.5;
  const head = { x: sx - Math.sin(lean) * reach, y: sy - Math.cos(lean) * reach };
  channel(rand, head, DOWN + lean, reach, step, 0.14, out, 1.3);

  /* a sibling leader in the same flash, a little to one side, its own cloud
     end and its own ground contact */
  if (rand() < 0.7) {
    const side = rand() < 0.5 ? -1 : 1;
    const off = w * (0.05 + rand() * 0.13);
    const len = reach * 0.7;
    const lean2 = (rand() - 0.5) * 0.7;
    const groundX = sx + side * off;
    const groundY = sy + rand() * h * 0.06;
    const head2 = { x: groundX - Math.sin(lean2) * len, y: groundY - Math.cos(lean2) * len };
    channel(rand, head2, DOWN + lean2, len, step, 0.15, out, 0.62);
  }
  /* a far-field leader, further away and higher up — it never reaches ground */
  if (rand() < 0.38) {
    const side = rand() < 0.5 ? -1 : 1;
    const off = w * (0.22 + rand() * 0.3);
    const len = reach * 0.5;
    const lean3 = (rand() - 0.5) * 0.9;
    /* keep the whole run inside the screen: the cloud end must not start off
       the top or the side, or the channel reads as a cut line */
    const spanX = Math.abs(Math.sin(lean3)) * len;
    const groundX = Math.min(w * 0.94 - spanX - (side < 0 ? 0 : 0), Math.max(w * 0.06 + spanX, sx + side * off));
    const groundY = Math.min(h * 0.92, Math.max(len * 1.04, sy - h * (0.1 + rand() * 0.3)));
    const head3 = { x: groundX - Math.sin(lean3) * len, y: groundY - Math.cos(lean3) * len };
    channel(rand, head3, DOWN + lean3, len, step * 1.1, 0.17, out, 0.42);
  }
  return out;
}

/**
 * Flatten the strike into path data.
 *
 * A real channel is thickest near the cloud and tapers to a hair at the ground,
 * so the trunk is emitted as one path per width band rather than all at one
 * weight. `bands` is [d for the main body, d for the core, d for the thin tips].
 */
function toPath(paths: Seg[]): { body: string; core: string; tips: string } {
  const body: string[] = [];
  const tips: string[] = [];
  for (const p of paths) {
    const target = p.w >= 0.95 ? body : tips;
    let d = "";
    for (let i = 0; i < p.pts.length; i++) {
      const q = p.pts[i];
      if (i === 0) d += "M" + q.x.toFixed(1) + " " + q.y.toFixed(1);
      else d += "L" + q.x.toFixed(1) + " " + q.y.toFixed(1);
    }
    target.push(d);
  }
  const bodyD = body.join("");
  return { body: bodyD, core: bodyD, tips: tips.join("") };
}

/**
 * Reseed period. Ten milliseconds is the target: on a 120 Hz panel the channel
 * is re-walked every 10 ms, and on a 60 Hz panel it is re-walked once per frame
 * (16.7 ms), because reseeding faster than the display can show would be work
 * thrown away. Driven from a rAF loop rather than a timer, so it can never
 * queue up behind a stalled frame.
 */
const RESEED_MS = 10;

/**
 * How long the *channel* itself is on screen.
 *
 * 420 ms is what a real lightning channel lasts — return strokes re-ionise the
 * same trunk for a fraction of a second, and then the leader is gone. That is
 * the clock the bolt's own life runs on: the reseeding loop, the fade-out and
 * the teardown in `strike()` all use it.
 */
const CHANNEL_MS = 420;

/**
 * How long the *shake* lasts: 4.5× the channel's life.
 *
 * The extended duration belongs to the shake envelope only. The bolt still
 * lives for its physical 420 ms; the desktop under it keeps shuddering for
 * 1890 ms afterwards, which is how a close strike feels — the flash is over and
 * the room is still moving. Deliberately a separate clock from `CHANNEL_MS`.
 */
const SHAKE_MS = 1890;

/**
 * Amplitude multiplier per *second*, derived from `SHAKE_MS`.
 *
 * The envelope released by one kick decays from the 72 px ceiling to 0.5 % of it
 * — at which point the loop stops writing a transform at all — in exactly
 * `SHAKE_MS`. It is expressed per second and raised to `dt / 1000` in the loop,
 * so the same 1890 ms envelope plays out on a 60 Hz panel, a 120 Hz panel and in
 * a background tab that resumes mid-decay. That is the "4.5×" — the *shake*,
 * not the bolt.
 */
const SHAKE_DECAY_PER_S = Math.pow(0.005, 1000 / SHAKE_MS);

/**
 * Motion blur, as a velocity smear rather than a Gaussian.
 *
 * The old implementation was `filter: blur(Npx)` on the whole storm layer. That
 * is a real blur filter applied to a 1.2 × viewport every frame: it costs a
 * full-size offscreen raster plus a convolution whose radius changes with the
 * shake, so it re-rasterises continuously and it swallows the whole frame
 * budget. It also blurred *everything*, including the captured desktop, which
 * read as the image going soft rather than as motion.
 *
 * A camera blur is directional: it smears along the axis of travel, proportional
 * to speed, and it affects what is moving. So this draws the streak the way a
 * compositor can do it for free — the moving layer keeps translating, and a
 * small number of edge slivers (`.lt-streak`) are stretched along the direction
 * of travel and faded out. Every one is a `transform` + `opacity`, no filter and
 * no full-screen pass, and because the slivers live outside `.lt-world` they are
 * not themselves blurred or shaken.
 */
const STREAKS = 4;

/** Point the streak slivers along (dx, dy) and size them by speed. */
function streak(streaks: HTMLDivElement | null, dx: number, dy: number) {
  if (!streaks) return;
  const len = Math.hypot(dx, dy);
  if (len < 1.2) return;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  /* the faster the frame, the longer and more opaque the smear — this is the
     shutter being open for the duration of one frame */
  const stretch = Math.min(1.75, 1 + len / 46);
  const kids = streaks.children;
  for (let i = 0; i < kids.length; i++) {
    const el = kids[i] as HTMLElement;
    const k = 1 - i * 0.2;
    el.style.transform = `rotate(${ang}deg) scaleX(${(stretch * k).toFixed(2)})`;
    /* faint: a smear is a hint of travel, not a light beam across the picture */
    el.style.opacity = String(Math.min(0.2, 0.03 + len / 420) * k);
  }
}

/** Undo the smear entirely (the toggle, and the end of a shake). */
function clearBlur(world: HTMLElement) {
  world.style.filter = "none";
  const streaks = world.parentElement?.querySelector<HTMLDivElement>(".lt-streaks");
  if (streaks) for (const el of Array.from(streaks.children)) (el as HTMLElement).style.opacity = "0";
}

/** The streak container, rendered once, outside the shaking layer. */
const MOTION = Array.from({ length: STREAKS }, (_, i) => i);

const SETTINGS_KEY = "win7.lightning";
const BACKDROP_KEY = "win7.lightning.backdrop";

/**
 * Capture what is on screen as the event starts.
 *
 * The storm has to sit on *the screen the user was just using*, not on a
 * painted sky. There is no screenshot API worth using here — `getDisplayMedia`
 * needs a permission prompt and would re-capture the browser's own chrome — so
 * the desktop is rebuilt from the page itself:
 *
 * 1. the wallpaper is an element's background image, so its URL is read
 *    straight off the live `.wp-layer` and drawn into the canvas;
 * 2. the taskbar, the window frames and the icons are the page's own DOM, so
 *    they are rasterised with a DOM-to-image pass (clone, inline the computed
 *    styles, serialise to an SVG `foreignObject`, draw it).
 *
 * If either half fails — a canvas taint from a cross-origin wallpaper, or an
 * exotic style the serialiser chokes on — the backdrop is the wallpaper alone.
 * A *previous* session's capture is kept in localStorage as a last resort so
 * the storm never falls back to a flat fill.
 */
async function captureBackdrop(): Promise<string | null> {
  try {
    const W = window.innerWidth;
    const H = window.innerHeight;
    /* Capture at the *device* resolution, not the CSS resolution. On a 2× panel
       a 1280×800 capture was being stretched over 2560×1600 device pixels, so
       the desktop underneath the storm was half-resolution — visibly soft. The
       canvas is now DPR-sized and the CSS box is scaled to match (the sky is
       sized to the viewport in CSS px, so the image is 1:1 on screen). */
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    /* the canvas is opaque: `alpha: false` means every pixel written is fully
       covered, and anything the passes below miss is still a solid colour rather
       than the page showing through */
    const cv = document.createElement("canvas");
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const g = cv.getContext("2d", { alpha: false });
    if (!g) return null;
    g.scale(dpr, dpr);
    g.fillStyle = "#12243f";
    g.fillRect(0, 0, W, H);

    /* 1. the wallpaper, at the same cover geometry the desktop uses */
    const layer = document.querySelector<HTMLElement>(".wp-layer");
    const bg = layer ? getComputedStyle(layer).backgroundImage : "";
    const m = /url\("?([^")]+)"?\)/.exec(bg);
    if (m) {
      await new Promise<void>((res) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const s = Math.max(W / img.width, H / img.height);
            const dw = img.width * s;
            const dh = img.height * s;
            g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
          } catch { /* tainted: leave the flat fill underneath */ }
          res();
        };
        img.onerror = () => res();
        img.src = m[1];
      });
    }

    /* 2. the shell's own furniture — **the whole shell element**, so the capture
       covers the entire screen (toolbars, menus, flyouts, the taskbar) instead of
       three sampled regions with the page's alpha showing between them, then the
       wallpaper drawn underneath as the last resort for anything it misses */
    const shellEl = document.querySelector<HTMLElement>(".w7");
    if (shellEl) {
      try {
        /* `captureBackdrop` runs after the storm has mounted, so the `.w7` tree
           already contains the (black) event layer. Rasterising it as-is was
           painting the storm's own backdrop over the desktop — the capture came
           out as a black rectangle. Strip the overlay for the duration of the
           pass; it is hidden for one synchronous clone, not unmounted. */
        const overlay = Array.from(shellEl.querySelectorAll<HTMLElement>(".event-layer"));
        const prevDisplay = overlay.map((el) => el.style.display);
        overlay.forEach((el) => { el.style.display = "none"; });
        const restoreIcons = await inlineImages(shellEl);
        try {
          const shot = await rasterise(shellEl, dpr);
          if (shot) g.drawImage(shot, 0, 0, W, H);
        } finally {
          restoreIcons();
          overlay.forEach((el, i) => { el.style.display = prevDisplay[i]; });
        }
      } catch { /* keep the wallpaper underneath */ }
    }
    for (const sel of [".w7 .start-menu", ".taskbar", ".flyout", ".ctx-host"]) {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) continue;
      if (el.closest(".event-layer")) continue;
      try {
        const shot = await rasterise(el, dpr);
        if (shot) {
          const r = el.getBoundingClientRect();
          g.drawImage(shot, r.left, r.top, r.width, r.height);
        }
      } catch { /* keep the wallpaper underneath */ }
    }

    /* JPEG has no alpha channel at all, so the result is always fully opaque */
    return cv.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

/**
 * Inline every `<img>` under `el` as a data URL, and return a function that puts
 * the originals back.
 *
 * A serialised `foreignObject` is loaded through an `<img>`, and an image
 * document is not allowed to fetch external resources: every icon reference came
 * out as an empty box in the capture. Same-origin icons can be read with
 * `fetch` and swapped for their own bytes, which the SVG can then draw.
 */
const ICON_CACHE = new Map<string, string>();

async function inlineImages(el: HTMLElement): Promise<() => void> {
  const restore: Array<{ img: HTMLImageElement; src: string }> = [];
  const imgs = Array.from(el.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute("src") || "";
      if (!src || src.startsWith("data:")) return;
      try {
        let data = ICON_CACHE.get(src);
        if (!data) {
          const res = await fetch(src, { cache: "force-cache" });
          if (!res.ok) return;
          const buf = await res.arrayBuffer();
          const type = res.headers.get("content-type") || "image/png";
          let bin = "";
          const bytes = new Uint8Array(buf);
          for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
          data = `data:${type};base64,${btoa(bin)}`;
          ICON_CACHE.set(src, data);
        }
        restore.push({ img, src });
        img.setAttribute("src", data);
      } catch {
        /* leave the original: a missing icon beats a broken capture */
      }
    })
  );
  return () => restore.forEach(({ img, src }) => img.setAttribute("src", src));
}

/**
 * Rasterise one element by serialising it into an SVG foreignObject.
 *
 * `dpr` renders the SVG at device resolution: the bitmap is then drawn into a
 * DPR-scaled canvas 1:1, so text and icons in the capture are as sharp as they
 * are on screen instead of being a CSS-pixel bitmap stretched over two device
 * pixels.
 */
async function rasterise(el: HTMLElement, dpr = 1): Promise<HTMLImageElement | null> {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  const clone = el.cloneNode(true) as HTMLElement;
  inlineStyles(el, clone);
  const html = new XMLSerializer().serializeToString(clone);
  /* The SVG's intrinsic size is the device-pixel size, with a viewBox in CSS
     pixels: the serialised DOM lays out in CSS px and the bitmap comes out at
     DPR resolution. */
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(r.width * dpr)}" height="${Math.round(r.height * dpr)}" viewBox="0 0 ${r.width} ${r.height}">` +
    `<foreignObject width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${r.width}px;height:${r.height}px">${html}</div>` +
    `</foreignObject></svg>`;
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}

/** Copy the computed styles of the live tree onto the clone. */
function inlineStyles(from: Element, to: Element) {
  const cs = getComputedStyle(from);
  let css = "";
  for (let i = 0; i < cs.length; i++) {
    const k = cs[i];
    css += `${k}:${cs.getPropertyValue(k)};`;
  }
  to.setAttribute("style", css);
  const a = from.children;
  const b = to.children;
  for (let i = 0; i < a.length && i < b.length; i++) {
    if (a[i].tagName === "CANVAS" || a[i].tagName === "VIDEO" || a[i].tagName === "IFRAME") {
      b[i].remove();
      continue;
    }
    inlineStyles(a[i], b[i]);
  }
}

export function LightningTapTap({ win }: { win: Win }) {
  /* ------------------------------------------------ session settings */
  const saved = lsGet<{ blur: boolean; shake: number; flash: number; sound: boolean }>(SETTINGS_KEY, { blur: true, shake: 100, flash: 100, sound: true });
  const [blur, setBlurState] = useState(saved.blur);
  /* if this machine cannot hold the frame budget the blur is dropped
     automatically rather than allowed to stutter (never a laggy storm) */
  const [autoOff, setAutoOff] = useState(false);
  const setBlur = useCallback((v: boolean) => { setAutoOff(false); setBlurState(v); }, []);
  const [shake, setShake] = useState(saved.shake);
  const [flashLen, setFlashLen] = useState(saved.flash);
  const [sound, setSound] = useState(saved.sound);
  useEffect(() => { lsSet(SETTINGS_KEY, { blur, shake, flash: flashLen, sound }); }, [blur, shake, flashLen, sound]);

  const [count, setCount] = useState(0);
  const strikes = useRef(0);
  const [flash, setFlash] = useState(0);
  const [hint, setHint] = useState(true);
  /* where the pointer is, for the aiming reticle */
  const [aim, setAim] = useState<{ x: number; y: number } | null>(null);

  /* bubble layout — persisted, and clamped by the render below */
  const [ctrlPos, setCtrlPos] = useState(() => lsGet("win7.lightning.ctrl", { x: 24, y: 96 }));
  const [firePos, setFirePos] = useState(() => lsGet("win7.lightning.fire", { x: -1, y: -1 }));
  useEffect(() => { lsSet("win7.lightning.ctrl", ctrlPos); }, [ctrlPos]);
  useEffect(() => { if (firePos.x >= 0) lsSet("win7.lightning.fire", firePos); }, [firePos]);
  const [collapsed, setCollapsed] = useState(false);

  /* the storm is not a window: it ends by itself */
  useEffect(() => {
    const t = window.setTimeout(() => closeWin(win.id), 0);
    return () => window.clearTimeout(t);
  }, [win.id]);

  /* the last screen, captured as the event opens */
  const [backdrop, setBackdrop] = useState<string | null>(() => {
    try { return localStorage.getItem(BACKDROP_KEY); } catch { return null; }
  });
  useEffect(() => {
    let live = true;
    captureBackdrop().then((shot) => {
      if (!live || !shot) return;
      setBackdrop(shot);
      try { localStorage.setItem(BACKDROP_KEY, shot); } catch { /* over quota; the live one is enough */ }
    });
    return () => { live = false; };
  }, []);

  const [vp, setVp] = useState({ w: 1280, h: 800 });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  /* --------------------------------------------------- the live strike */
  /**
   * A strike is a *device* state, not a React one: the reseed writes a new `d`
   * straight onto the path elements every 10 ms. At 40 s⁻¹ that would be 40
   * renders and reconciliations a second for no reason — the browser can move
   * an attribute far more cheaply than React can re-render a tree.
   */
  const boltRef = useRef<SVGPathElement>(null);
  const coreRef = useRef<SVGPathElement>(null);
  const tipsRef = useRef<SVGPathElement>(null);
  const seedRef = useRef(0);
  const rafRef = useRef(0);
  const [active, setActive] = useState(false);
  const [fading, setFading] = useState(false);

  const strike = useCallback((sx: number, sy: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const seed = (Math.random() * 0x7fffffff) | 0;
    seedRef.current = seed;
    setActive(true);
    setFlash(1);
    setHint(false);
    if (sound) playThunder(0.9 + Math.random() * 0.3);

    /* paint the first frame immediately, then reseed on the frame clock */
    const paint = (s: number) => {
      const p = toPath(buildChannel(s, w, h, sx, sy));
      if (boltRef.current) boltRef.current.setAttribute("d", p.body);
      if (coreRef.current) coreRef.current.setAttribute("d", p.core);
      if (tipsRef.current) tipsRef.current.setAttribute("d", p.tips);
    };
    paint(seed);
    cancelAnimationFrame(rafRef.current);
    const started = performance.now();
    let last = started;
    const reseed = (now: number) => {
      if (now - last >= RESEED_MS) {
        last = now;
        /* a fresh walk of the same strike: the trunk moves a few pixels and the
           branches re-form, which is the flicker of a real channel being
           re-ionised on each return stroke */
        paint(seed + ((Math.random() * 1e6) | 0));
      }
      if (now - started < CHANNEL_MS) rafRef.current = requestAnimationFrame(reseed);
    };
    rafRef.current = requestAnimationFrame(reseed);

    window.setTimeout(() => setFlash((f) => Math.min(f, 0.35)), 90 * (flashLen / 100));
    window.setTimeout(() => setFlash(0), CHANNEL_MS * (flashLen / 100));
    /* the exposure curve: the flash is a spike, the channel keeps flickering,
       then it dims out over the last third of its life instead of vanishing.
       The channel is gone after CHANNEL_MS — the shake outlives it on its own
       clock (SHAKE_MS) and is driven by the kick below, not by this teardown. */
    window.setTimeout(() => setFading(true), CHANNEL_MS - 140);
    window.setTimeout(() => { setActive(false); setFading(false); }, CHANNEL_MS);

    strikes.current += 1;
    setCount(strikes.current);
  }, [flashLen, sound]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  /* the shake: one rAF driver, random axis, written straight to the layer */
  const shakeRef = useRef<HTMLDivElement>(null);
  const blurRef = useRef(blur && !autoOff);
  useEffect(() => {
    blurRef.current = blur && !autoOff;
    const el = shakeRef.current;
    if (el && !blurRef.current) clearBlur(el);
  }, [blur, autoOff]);
  const motionRef = useRef<HTMLDivElement>(null);
  const ampRef = useRef(0);
  const kickRef = useRef<() => void>(() => {});
  const shakeAmt = useRef(shake);
  useEffect(() => { shakeAmt.current = shake; }, [shake]);
  useEffect(() => {
    const el = shakeRef.current;
    if (!el) return;
    /* The shake amplitude: the slider is a percentage of a 16 px base, so 100 %
       is a 16 px tremor and the storm kicks it to 72 px — a genuine jolt. The
       decay below is what makes that jolt *last*: it is released at 72 px and
       runs out exactly `SHAKE_MS` later, independent of how long the bolt
       itself lives. */
    kickRef.current = () => { ampRef.current = Math.min(72, Math.max(ampRef.current, shakeAmt.current * 0.72)); };
    let raf = 0;
    let last = 0;
    let slow = 0;
    const loop = (t: number) => {
      /* frame-time guard: drop the blur before it can cost a frame */
      let dt = 0;
      if (last) {
        dt = t - last;
        slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
        /* `filter: blur()` on this layer was the single most expensive thing in
           the storm: it forces the whole 1.2 × viewport (the captured desktop
           underneath included) through a second blur pass every frame, and a
           changing blur radius re-rasterises it each time. It is also the
           reason the shake felt laggy rather than violent. The blur is now the
           motion streak below — a handful of compositor transforms — so this
           guard no longer needs to be able to switch it off. */
        if (slow > 6 && blurRef.current) { blurRef.current = false; slow = 0; setAutoOff(true); }
      }
      last = t;
      const amp = ampRef.current;
      if (amp > 0.5) {
        const a = Math.random() * TAU;
        const mag = amp * (0.55 + Math.random() * 0.45);
        const dx = Math.cos(a) * mag;
        const dy = Math.sin(a) * mag * 0.7;
        el.style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0)`;
        if (blurRef.current) streak(motionRef.current, dx, dy);
        /* time-based, not frame-based: the same envelope over SHAKE_MS whatever
           the refresh rate. dt is clamped at 64 ms so a resumed tab cannot
           collapse the whole envelope into a single frame. */
        ampRef.current *= Math.pow(SHAKE_DECAY_PER_S, Math.min(dt, 64) / 1000);
      } else if (ampRef.current !== 0) {
        el.style.transform = "translate3d(0,0,0)";
        clearBlur(el);
        ampRef.current = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /**
   * Tap to strike. Deliberately a *click* gesture (pointerup after a short
   * press that did not turn into a drag) rather than a mousedown: a storm that
   * fires the instant a finger lands makes it impossible to reach a bubble that
   * sits over the sky, and on touch it fires on scroll-starts. A 12 px slack
   * lets the finger wobble slightly and still count as a tap.
   */
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".lt-bubble")) return;
    down.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    setAim({ x: e.clientX, y: e.clientY });
  };
  const onUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    if ((e.target as HTMLElement).closest(".lt-bubble")) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved > 12) return;
    strike(e.clientX, e.clientY);
    kickRef.current();
  };

  const end = useCallback(() => { endEvent(); closeWin(win.id); }, [win.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); end(); }
      else if (e.key === " ") {
        e.preventDefault();
        strike(window.innerWidth * (0.25 + Math.random() * 0.5), window.innerHeight * (0.35 + Math.random() * 0.4));
        kickRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [end, strike]);

  return (
    <div className="lt-root" onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={() => { down.current = null; setAim(null); }} onPointerMove={(e) => { if (!(e.target as HTMLElement).closest(".lt-bubble")) setAim({ x: e.clientX, y: e.clientY }); }}>
      {/* the storm. It is the only layer that shakes. There is no painted sky:
          the storm sits on whatever was on screen when it started (see
          captureBackdrop), dimmed just enough for the channel to read. */}
      <div className={"lt-world" + (blur && !autoOff ? "" : " no-blur") + (fading ? " fading" : "")} ref={shakeRef}>
        <div className="lt-sky" style={backdrop ? { backgroundImage: `url(${backdrop})` } : undefined} />
        <svg className="lt-channel-wrap" width="100%" height="100%" viewBox={`0 0 ${vp.w} ${vp.h}`} preserveAspectRatio="none" aria-hidden>
          {active && (
            <>
              {/* the channel itself: one hairline, no bloom, no blur filter on
                  the stroke — a real channel photographed is a line, and the
                  light around it is the exposure, not a halo */}
              <path ref={boltRef} className="lt-channel" d="" />
              <path ref={coreRef} className="lt-core" d="" />
              <path ref={tipsRef} className="lt-tips" d="" />
            </>
          )}
        </svg>
        <div className="lt-vignette" />
      </div>

      {/* the motion smear: directional streaks outside the shaking layer, so
          they are not shaken or blurred themselves (see `streak`) */}
      <div className="lt-streaks" ref={motionRef} aria-hidden>
        {MOTION.map((i) => <i key={i} />)}
      </div>

      <div className={"lt-flash" + (active ? " on" : "")} key={"f" + flash + count} style={{ opacity: flash * 0.5 }} />

      {/* ---------------------------------------------------- bubbles */}
      <Bubble className={"lt-ctl" + (collapsed ? " mini" : "")} pos={ctrlPos} setPos={setCtrlPos} title="Lightning Tap Tap — controls">
        {collapsed ? (
          <div className="lt-mini" onDoubleClick={() => setCollapsed(false)}>
            <Icon name="lightning" size={22} />
            <span>{count}</span>
          </div>
        ) : (
          <div className="lt-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="lt-head">
              <Icon name="lightning" size={20} />
              <b>Lightning Tap Tap</b>
              <button className="lt-x" title="Collapse to a bubble" onClick={() => setCollapsed(true)}><i /></button>
            </div>
            <p className="lt-sub">Tap the screen to strike. {count} strike{count === 1 ? "" : "s"} so far.</p>
            <label className="lt-row">
              <input type="checkbox" checked={blur} onChange={(e) => setBlur(e.target.checked)} />
              <span>Realistic motion blur{autoOff ? " (off: slow GPU)" : ""}</span>
            </label>
            <div className="lt-row"><span>Shake</span><Slider value={shake} min={0} max={200} onChange={setShake} /><em>{shake}%</em></div>
            <div className="lt-row"><span>Flash</span><Slider value={flashLen} min={25} max={250} onChange={setFlashLen} /><em>{flashLen}%</em></div>
            <label className="lt-row">
              <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
              <span>Thunder</span>
            </label>
            <div className="lt-btns">
              <button className="lt-btn" onClick={() => { strike(window.innerWidth / 2, window.innerHeight * 0.55); kickRef.current(); }}>Test strike</button>
              <button className="lt-btn end" onClick={end}>End event</button>
            </div>
            <p className="lt-foot">Esc ends the event · drag the bubble to move it</p>
          </div>
        )}
      </Bubble>

      <Bubble className="lt-fire" pos={firePos.x < 0 ? { x: -1, y: -1 } : firePos} setPos={setFirePos} title="Strike here">
        <button className="lt-fire-btn" onClick={() => { strike(window.innerWidth / 2, window.innerHeight * 0.6); kickRef.current(); }}>
          <Icon name="lightning" size={34} />
        </button>
      </Bubble>

      {/* the aiming reticle: the storm tells you where the channel will land */}
      {aim && !active && <div className="lt-aim" style={{ left: aim.x, top: aim.y }} aria-hidden />}
      {hint && <div className="lt-hint">Tap anywhere to strike lightning</div>}
    </div>
  );
}

/* ------------------------------------------------------------ bubble */
/**
 * A draggable Aero bubble. It lives *outside* the shaking layer, so the storm
 * can jolt around it and the glass stays still and readable.
 */
function Bubble({ children, className, pos, setPos, title }: {
  children: React.ReactNode; className?: string;
  pos: { x: number; y: number }; setPos: (p: { x: number; y: number }) => void; title: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const hidden = pos.x < 0;

  /* keep the bubble on screen when the window resizes */
  useEffect(() => {
    if (hidden) return;
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const nx = Math.max(4, Math.min(pos.x, window.innerWidth - r.width - 4));
      const ny = Math.max(4, Math.min(pos.y, window.innerHeight - r.height - 4));
      if (nx !== pos.x || ny !== pos.y) setPos({ x: nx, y: ny });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [hidden, pos, setPos]);

  if (hidden) return null;
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,input,.w7slide")) return;
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const el = ref.current;
    const w = el?.offsetWidth ?? 0;
    const h = el?.offsetHeight ?? 0;
    setPos({
      x: Math.max(4, Math.min(e.clientX - drag.current.dx, window.innerWidth - w - 4)),
      y: Math.max(4, Math.min(e.clientY - drag.current.dy, window.innerHeight - h - 4)),
    });
  };
  const onUp = () => { drag.current = null; };
  return (
    <div
      ref={ref}
      className={"lt-bubble " + (className || "")}
      style={{ left: pos.x, top: pos.y }}
      title={title}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {children}
    </div>
  );
}

export default LightningTapTap;
