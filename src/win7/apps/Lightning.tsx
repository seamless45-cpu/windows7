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
type Seg = { pts: Pt[]; w: number; trunk?: boolean };

/**
 * The channel model.
 *
 * A lightning channel is not a squiggle and not a fractal tree. Two things
 * matter, and the old generator had neither:
 *
 *  - **The trunk is built from few, long, near-straight runs.** A stepped
 *    leader advances in a handful of big jumps through the strongest field and
 *    then runs nearly straight along the ionised path; the visible bolt is
 *    therefore a small number of long segments meeting at sharp angles, not a
 *    line that wobbles a little at every pixel. Kinks are rare and large.
 *  - **Branches leave at upward angles from those kinks, and taper.** A branch
 *    forks from the trunk and runs *up and out* toward the cloud, one to three
 *    times shorter than the trunk and a fraction of its width, itself breaking
 *    into a couple of sub-branches. They are what make a bolt read as a bolt.
 *
 * Geometry is generated *downward* from the cloud with the terminal pinned
 * exactly to the tap, so the strike always lands where the user touched.
 */

/**
 * Grow one run of channel and record it, plus everything that forks off it.
 *
 * The walk is **axis-guided**: `grow` climbs toward `axisX` (the vertical line
 * through the point the strike started from) and keeps going until it clears
 * the top of the screen, rather than for a fixed length. A fixed length is what
 * made the old bolts stop in mid-air and wander off the side of the screen — a
 * kink costs vertical progress, so "reach = height" is always too short, and
 * nothing was pulling the run back toward the strike's own column.
 *
 * Each run is a handful of long, near-straight legs: the heading holds, then
 * turns hard at a kink, and between kinks it is gently pulled back onto the
 * axis. That is what a stepped leader looks like — not a per-pixel wobble.
 */
function grow(
  rand: () => number,
  from: Pt,
  heading: number,
  axisX: number,
  length: number,
  wobble: number,
  weight: number,
  /** how many more levels of forking this run may produce */
  depth: number,
  out: Seg[],
) {
  const pts: Pt[] = [{ ...from }];
  let a = heading;
  let cur = from;
  let travelled = 0;
  const first = out.length;
  const top = -window.innerHeight * 0.08;
  const forkable = weight > 0.9;
  /* Legs are short and the turns are mostly small with the occasional hard
     kink. Wide, regular legs are what made the old channel read as a wireframe
     polygon rather than as a discharge: real stepped leaders are a dense series
     of small deflections with a few violent ones. */
  let toKink = length * (0.07 + rand() * 0.07);
  while (travelled < length && cur.y > top) {
    const step = Math.min(toKink, length - travelled);
    /* `wobble` is the reseed: a fraction of a degree of extra drift, which moves
       the drawn path a couple of pixels along an otherwise identical geometry.
       That is the flicker of a channel being re-ionised — not a new bolt. */
    const prev = cur;
    cur = { x: cur.x + Math.cos(a + wobble) * step, y: cur.y + Math.sin(a + wobble) * step };
    /* A long leg drawn as one straight line is the single thing that most makes
       a generated bolt look *drawn*. Every leg gets a couple of intermediate
       vertices pushed a few pixels off the axis, which is the fine sawtooth a
       real channel has inside each of its big kinks. */
    const nx = -Math.sin(a), ny = Math.cos(a);
    const parts = rand() < 0.55 ? 2 : 3;
    for (let q = 1; q < parts; q++) {
      const f = q / parts;
      const j = (rand() - 0.5) * length * 0.0055;
      pts.push({ x: prev.x + (cur.x - prev.x) * f + nx * j, y: prev.y + (cur.y - prev.y) * f + ny * j });
    }
    pts.push(cur);
    travelled += step;
    toKink = length * (0.07 + rand() * 0.07);

    /* Branches are the opposite of the trunk: few, short, thin and dim, forking
       off *down-and-out* and dying within a fifth of the trunk's run. Before,
       every level forked at nearly the trunk's weight in every direction, which
       produced a spider web that hid the bolt instead of framing it. */
    if (depth > 0 && rand() < (forkable ? 0.5 : 0.15)) {
      const side = rand() < 0.5 ? -1 : 1;
      const fork = a + side * (0.45 + rand() * 0.6);
      /* a branch is short and dies quickly: 6–16 % of the trunk's run, with a
         hard zig-zag of its own so it reads as a fork rather than as a straight
         spur sticking out of the trunk */
      const bl = length * (0.1 + rand() * 0.16);
      grow(rand, cur, fork, cur.x + side * length * 0.13, bl, wobble, weight * 0.44, 0, out);
    }
    /* the heading: a small deflection most of the time, a hard kink now and then */
    const hard = rand() < 0.3;
    a += (rand() < 0.5 ? -1 : 1) * (hard ? 0.6 + rand() * 0.8 : 0.16 + rand() * 0.4);
    /* ...then a *gentle* pull back toward the direction the run started in (not
       toward "straight down": these runs climb, and pulling toward +90° turned
       every bolt around and sent it arcing off the side of the screen) and a
       weak one toward the column the run belongs to. */
    a += (heading - a) * 0.1;
    /* the column pull is what keeps the trunk climbing instead of wandering
       off to the side of the frame: a strike has to leave the top of the
       screen, not the left edge */
    a += (axisX - cur.x) * (forkable ? 0.0022 : 0.0009);
  }
  /* Taper. A real channel is widest where it enters the frame and thins toward
     the ground, and a branch narrows to nothing along its length. The run is
     therefore emitted as overlapping slices at decreasing weight, and `toPath`
     buckets them into three strokes: full trunk, mid, hairline. This is also
     what finally kills the "wire" look — a constant-width stroke was the single
     biggest tell that the bolt was drawn rather than discharged. */
  /* `pts[0]` is the terminal (the tap) and the last point is the sky, so the
     slices run ground → cloud with the weight rising the same way: a channel is
     brightest and widest where it enters the frame and narrows as it approaches
     the ground. Slices overlap by one vertex so the stroke stays continuous. */
  const bands = weight > 0.9 ? 4 : 3;
  for (let b = 0; b < bands; b++) {
    const a0 = b === 0 ? 0 : Math.floor((pts.length - 1) * (b / bands));
    const a1 = b === bands - 1 ? pts.length : Math.ceil((pts.length - 1) * ((b + 1) / bands)) + 1;
    if (a1 - a0 < 2) continue;
    const f = (b + 0.5) / bands;
    out.splice(first + b, 0, { pts: pts.slice(a0, a1), w: weight * (0.45 + 0.55 * f), trunk: weight > 0.9 });
  }
}

/**
 * A whole strike, grown *upward from the tap*.
 *
 * Growing from the ground is what makes the strike land exactly where the user
 * touched: the terminal vertex is the tap by construction, instead of being
 * bent into place afterwards (which used to leave a straight "jump" line to the
 * touchdown, since the walk had already wandered away from it).
 *
 * `sx, sy` is the touchdown. The trunk climbs past the top of the screen so the
 * bolt always reads as coming out of the sky rather than stopping in mid-air.
 */
function buildChannel(seed: number, w: number, h: number, sx: number, sy: number, wobble = 0): Seg[] {
  const rand = rng(seed);
  const out: Seg[] = [];
  const UP = -Math.PI / 2;
  const span = Math.abs(sy - -h * 0.08) * 1.6;

  /* ---- the trunk, ending exactly on the tap ---------------------------- */
  grow(rand, { x: sx, y: sy }, UP + (rand() - 0.5) * 0.16, sx, span, wobble, 1.25, 1, out);

  /* ---- a second leader in the same flash: clearly dimmer, off to one side -- */
  if (rand() < 0.6) {
    const side = rand() < 0.5 ? -1 : 1;
    const x2 = sx + side * w * (0.05 + rand() * 0.1);
    const y2 = sy + rand() * h * 0.03;
    grow(rand, { x: x2, y: y2 }, UP + (rand() - 0.5) * 0.3, x2, span * 0.8, wobble, 0.5, 0, out);
  }
  /* ---- a far-field stroke, higher up and never reaching the ground ------ */
  if (rand() < 0.4) {
    const side = rand() < 0.5 ? -1 : 1;
    const gy = Math.min(h * 0.86, sy - h * (0.06 + rand() * 0.2));
    const gx = Math.min(w * 0.9, Math.max(w * 0.1, sx + side * w * (0.18 + rand() * 0.22)));
    grow(rand, { x: gx, y: gy }, UP + (rand() - 0.5) * 0.4, gx, span * 0.7, wobble, 0.4, 0, out);
  }
  return out;
}

/**
 * Flatten the strike into path data.
 *
 * Three bands, because a real channel is not one line at one weight: the trunk
 * carries a wide dim body, a bright core inside it, and the branches are drawn
 * as hairlines. The tips are the *ends* of every run, which fade out rather
 * than stopping dead.
 */
function toPath(paths: Seg[]): { body: string; thin: string; core: string; tips: string; glow: string } {
  const body: string[] = [];
  const thin: string[] = [];
  const core: string[] = [];
  const tips: string[] = [];
  const glow: string[] = [];
  const trace = (pts: Pt[]) => {
    let d = "";
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      d += (i === 0 ? "M" : "L") + q.x.toFixed(1) + " " + q.y.toFixed(1);
    }
    return d;
  };
  for (const p of paths) {
    if (p.pts.length < 2) continue;
    const d = trace(p.pts);
    /* Only the trunk carries the halo and the white core. Everything else is a
       branch: one thin path with no filter and no blend, which is both what a
       branch looks like and what keeps the strike cheap to paint. */
    /* The trunk is the only thing that carries the halo, and it carries it all
       the way up — gating the glow on absolute width meant only the topmost
       slice, usually the part already off-screen, ever glowed. The white core is
       narrower still: a channel is white-hot where it is widest and cools as it
       approaches the ground, so the lower trunk shifts down to the thin stroke
       instead of running at full weight all the way to the tap. */
    if (p.trunk) {
      glow.push(d);
      if (p.w >= 0.85) { body.push(d); core.push(d); }
      else thin.push(d);
    } else if (p.w >= 0.45) thin.push(d);
    else tips.push(d);
  }
  return {
    body: body.join(""), thin: thin.join(""), core: core.join(""),
    tips: tips.join(""), glow: glow.join(""),
  };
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
  const glowRef = useRef<SVGPathElement>(null);
  const boltRef = useRef<SVGPathElement>(null);
  const coreRef = useRef<SVGPathElement>(null);
  const thinRef = useRef<SVGPathElement>(null);
  const tipsRef = useRef<SVGPathElement>(null);
  const seedRef = useRef(0);
  const rafRef = useRef(0);
  const [active, setActive] = useState(false);
  /* where the last channel hit the ground, for the ground burst */
  const [land, setLand] = useState<{ x: number; y: number; k: number } | null>(null);
  const [fading, setFading] = useState(false);

  const strike = useCallback((sx: number, sy: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const seed = (Math.random() * 0x7fffffff) | 0;
    seedRef.current = seed;
    setActive(true);
    setHint(false);

    /* paint the first frame immediately, then reseed on the frame clock */
    const paint = (s: number, wobble: number) => {
      const p = toPath(buildChannel(s, w, h, sx, sy, wobble));
      if (glowRef.current) glowRef.current.setAttribute("d", p.glow);
      if (boltRef.current) boltRef.current.setAttribute("d", p.body);
      if (coreRef.current) coreRef.current.setAttribute("d", p.core);
      if (thinRef.current) thinRef.current.setAttribute("d", p.thin);
      if (tipsRef.current) tipsRef.current.setAttribute("d", p.tips);
    };

    /* ---------------------------------------------------------------
       A strike is a *train of return strokes*, not one long flash.

       What you see in a real cloud-to-ground flash: a faint, fast stepped
       leader finds the channel, then 2–4 return strokes run back up it, each
       one brightening the *whole* channel again. Between strokes the channel
       is still there — dim, ionised, cooling. The old code had one channel and
       one 420 ms fade, so it read as a camera flash with a scribble in it.

       So: STROKES discrete re-lights of the same geometry, a dim glow that
       persists between them, and the whole thing over in about a third of a
       second. Each stroke re-perturbs the geometry slightly, which is the
       channel re-ionising along the same path.
       --------------------------------------------------------------- */
    const k = flashLen / 100;
    const strokes = 2 + Math.floor(Math.random() * 2); // 2–3
    let t = 0;
    const times: number[] = [];
    for (let i = 0; i < strokes; i++) {
      /* first return stroke ~50–80 ms after the tap (the leader's travel),
         then 70–120 ms between strokes — that spacing is what the eye reads as
         separate flickers rather than as one strobe */
      t += i === 0 ? 55 + Math.random() * 25 : 55 + Math.random() * 40;
      times.push(Math.round(t * k));
    }
    /* the channel outlives the last stroke a little, cooling down */
    const last = times[times.length - 1];
    const life = last + 150 * k;
    /* The exposure as a list of instants rather than a fixed CSS animation:
       each stroke is a peak, and each peak decays to an ember that is still
       visibly lit, so the channel never blinks out between strokes. */
    const ember = 0.3;
    const env: Array<[number, number]> = [];
    times.forEach((at, i) => {
      env.push([at, i === 0 ? 1 : 0.72 + Math.random() * 0.32]);
      env.push([at + 26, ember]);
    });
    env.push([life, 0]);

    paint(seed, 0);
    setLand({ x: sx, y: sy, k: seed });
    const timers: number[] = [];
    env.forEach(([at, amp]) => {
      timers.push(window.setTimeout(() => {
        setFlash(amp);
        /* every return stroke re-ionises the *same* channel: re-walk it so the
           path shifts a couple of pixels. A cooling ember does not move. */
        if (amp > ember) paint(seed, (Math.random() - 0.5) * 0.05);
      }, at));
    });

    /* the channel's own opacity tracks the strokes directly instead of a
       separate CSS ramp, so the fade and the light cannot drift apart */
    cancelAnimationFrame(rafRef.current);
    const started = performance.now();
    let lastPaint = started;
    const reseed = (now: number) => {
      /* only re-walk while a stroke is actually lit; a cooling channel does not
         need 100 path rewrites a second */
      if (now - lastPaint >= RESEED_MS) {
        lastPaint = now;
        paint(seed, (Math.random() - 0.5) * 0.05);
      }
      if (now - started < life) rafRef.current = requestAnimationFrame(reseed);
    };
    rafRef.current = requestAnimationFrame(reseed);

    timers.push(window.setTimeout(() => setFading(true), life - 60 * k));
    timers.push(window.setTimeout(() => { setActive(false); setFading(false); }, life));

    /* thunder arrives by distance, not with the flash: light needs microseconds
       to cross a few kilometres, sound needs seconds. A close strike is a
       crack, a far one is a long low rumble — so both the delay and the weight
       of the sound are derived from how far away this one was. */
    if (sound) {
      const km = 0.4 + Math.random() * 3.6;
      const delay = (km / 0.343) * 1000;
      const near = 1 - Math.min(1, km / 4);
      const boom = window.setTimeout(() => playThunder(0.55 + near * 0.45 + Math.random() * 0.12), Math.min(9000, delay));
      timers.push(boom);
    }

    strikes.current += 1;
    setCount(strikes.current);
    /* a new tap supersedes the previous train: cancel its pending strokes so two
       storms' worth of timers cannot pile up on one channel */
    clearTimers.current?.();
    clearTimers.current = () => timers.forEach((tt) => window.clearTimeout(tt));
  }, [flashLen, sound]);

  const clearTimers = useRef<(() => void) | null>(null);
  useEffect(() => () => { cancelAnimationFrame(rafRef.current); clearTimers.current?.(); }, []);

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
      <div
        className={"lt-world" + (blur && !autoOff ? "" : " no-blur") + (fading ? " fading" : "")}
        ref={shakeRef}
        style={{ "--lt-lit": flash } as React.CSSProperties}
      >
        <div className="lt-sky" style={backdrop ? { backgroundImage: `url(${backdrop})` } : undefined} />
        <svg className="lt-channel-wrap" width="100%" height="100%" viewBox={`0 0 ${vp.w} ${vp.h}`} preserveAspectRatio="none" aria-hidden>
          {/* The two blurs the channel needs, defined once. A Gaussian on the
              *stroke geometry* costs one small offscreen raster per stroke, not
              a full-screen pass, which is why the discharge can afford a real
              glow while the old full-layer `filter: blur()` could not. */}
          <defs>
            <filter id="lt-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <filter id="lt-soft" x="-12%" y="-12%" width="124%" height="124%">
              <feGaussianBlur stdDeviation="1.1" />
            </filter>
          </defs>
          {active && (
            <>
              {/* The discharge: the ionised air around the trunk is lit, and
                  that halo is what makes a photograph of lightning glow rather
                  than look like a scratch. It is a *stroke*, not a CSS blur —
                  one wide, very transparent, blurred path that scales with the
                  viewBox, so it costs one rasterisation per stroke and nothing
                  per frame. */}
              <path ref={glowRef} className="lt-halo" d="" />
              <path ref={boltRef} className="lt-channel" d="" />
              <path ref={thinRef} className="lt-thin" d="" />
              <path ref={coreRef} className="lt-core" d="" />
              <path ref={tipsRef} className="lt-tips" d="" />
            </>
          )}
        </svg>
        {/* The touchdown: a real strike does not just end in the air, it dumps
            its charge into whatever it hit. A small radial burst at the exact
            landing point sells the contact far more than extra channel does,
            and it is one composited layer. */}
        {active && land && (
          <div
            className="lt-ground"
            key={"g" + land.k}
            style={{ left: land.x, top: land.y, opacity: flash * 0.55 }}
          />
        )}
        <div className="lt-vignette" />
      </div>

      {/* the motion smear: directional streaks outside the shaking layer, so
          they are not shaken or blurred themselves (see `streak`) */}
      <div className="lt-streaks" ref={motionRef} aria-hidden>
        {MOTION.map((i) => <i key={i} />)}
      </div>

      <div className={"lt-flash" + (active ? " on" : "")} style={{ opacity: flash * 0.18 }} />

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
            <div className="lt-slide">
              <div className="lt-slide-cap"><span>Shake</span><em>{shake}%</em></div>
              <Slider value={shake} min={0} max={200} onChange={setShake} />
            </div>
            <div className="lt-slide">
              <div className="lt-slide-cap"><span>Flash</span><em>{flashLen}%</em></div>
              <Slider value={flashLen} min={25} max={250} onChange={setFlashLen} />
            </div>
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
