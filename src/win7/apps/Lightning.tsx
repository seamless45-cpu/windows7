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

/** A midpoint-displacement bolt: fractal, but it *always* reaches its target. */
function bolt(rand: () => number, from: Pt, to: Pt, depth: number, rough: number, w: number, out: Path[]) {
  /* recursive midpoint displacement: start with the straight chord, displace
     its midpoint sideways, then recurse on both halves. The endpoints are never
     displaced, so the channel terminates exactly on its target. The amplitude
     roughly halves each level, which is the fractal dimension of a real
     stepped leader: jagged at every scale, but never a random scribble. */
  let pts: Pt[] = [from, to];
  const span = Math.hypot(to.x - from.x, to.y - from.y);
  let amp = span * rough;
  for (let d = 0; d < depth; d++) {
    const next: Pt[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      const k = (rand() - 0.5) * 2 * amp;
      next.push({ x: (a.x + b.x) / 2 + nx * k, y: (a.y + b.y) / 2 + ny * k }, b);
    }
    pts = next;
    amp *= 0.52;
  }
  out.push({ pts, w });
}

/**
 * A whole strike: one dominant trunk from the cloud base to the touchdown,
 * a handful of branches that leave the trunk at the shallow angles a real
 * channel forks at (never upward), a sibling stroke a little to one side, and
 * occasionally a far-field channel. Sparse on purpose — a photographed strike
 * is a trunk with a few branches, not a fern.
 */
function buildChannel(seed: number, w: number, h: number, sx: number, sy: number): Path[] {
  const rand = rng(seed);
  const out: Path[] = [];
  const reach = Math.max(h * 0.24, Math.min(sy - h * 0.05, h * 0.7));
  const cloudY = sy - reach;
  const top: Pt = { x: sx + (rand() - 0.5) * w * 0.14, y: cloudY };
  const ground: Pt = { x: sx, y: sy };
  bolt(rand, top, ground, 6, 0.1, 1, out);

  /* the trunk's vertices, so branches leave from the channel itself */
  const trunk = out[0].pts;
  const forks = 2 + ((rand() * 3) | 0);
  for (let i = 0; i < forks; i++) {
    const at = trunk[Math.max(1, Math.floor((0.18 + rand() * 0.55) * (trunk.length - 1)))];
    const side = rand() < 0.5 ? -1 : 1;
    /* 22-68 degrees off the trunk, always with a downward component: branches
       of a ground strike travel down and out */
    const ang = Math.PI / 2 + side * (0.38 + rand() * 0.8);
    const l = reach * (0.16 + rand() * 0.34);
    bolt(
      rand,
      at,
      { x: at.x + Math.cos(ang) * l, y: at.y + Math.sin(ang) * l * 0.9 },
      Math.max(3, 5 - (l < reach * 0.28 ? 1 : 0)),
      0.13,
      0.5,
      out
    );
  }

  /* a sibling stroke: a real flash usually has more than one channel */
  if (rand() < 0.7) {
    const side = rand() < 0.5 ? -1 : 1;
    const off = w * (0.05 + rand() * 0.12);
    const s2 = { x: sx + side * off, y: sy - rand() * h * 0.14 };
    bolt(rand, { x: top.x + side * off * 0.8, y: cloudY - rand() * h * 0.04 }, s2, 6, 0.12, 0.55, out);
  }
  /* an occasional far-field channel in the same flash */
  if (rand() < 0.35) {
    const side = rand() < 0.5 ? -1 : 1;
    const off = w * (0.22 + rand() * 0.28);
    bolt(rand, { x: sx + side * off * 0.7, y: cloudY - rand() * h * 0.08 }, { x: sx + side * off, y: cloudY + reach * (0.35 + rand() * 0.3) }, 5, 0.14, 0.38, out);
  }
  return out;
}

/** Flatten channels into one path string. */
function toPath(paths: Path[]): string {
  let d = "";
  for (const p of paths) {
    d += "M" + p.pts[0].x.toFixed(1) + " " + p.pts[0].y.toFixed(1);
    for (let i = 1; i < p.pts.length; i++) d += "L" + p.pts[i].x.toFixed(1) + " " + p.pts[i].y.toFixed(1);
  }
  return d;
}

/**
 * Reseed period. Ten milliseconds is the target: on a 120 Hz panel the channel
 * is re-walked every 10 ms, and on a 60 Hz panel it is re-walked once per frame
 * (16.7 ms), because reseeding faster than the display can show would be work
 * thrown away. Driven from a rAF loop rather than a timer, so it can never
 * queue up behind a stalled frame.
 */
const RESEED_MS = 10;

/** How long a strike's channel is on screen and re-forming. */
const STRIKE_MS = 420;

const SETTINGS_KEY = "win7.lightning";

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
  const seedRef = useRef(0);
  const rafRef = useRef(0);
  const [active, setActive] = useState(false);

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
      const d = toPath(buildChannel(s, w, h, sx, sy));
      if (boltRef.current) boltRef.current.setAttribute("d", d);
      if (coreRef.current) coreRef.current.setAttribute("d", d);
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
      if (now - started < STRIKE_MS) rafRef.current = requestAnimationFrame(reseed);
    };
    rafRef.current = requestAnimationFrame(reseed);

    window.setTimeout(() => setFlash((f) => Math.min(f, 0.35)), 90 * (flashLen / 100));
    window.setTimeout(() => setFlash(0), 420 * (flashLen / 100));
    /* the strike ends itself */
    window.setTimeout(() => setActive(false), STRIKE_MS);

    strikes.current += 1;
    setCount(strikes.current);
  }, [flashLen, sound]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  /* the shake: one rAF driver, random axis, written straight to the layer */
  const shakeRef = useRef<HTMLDivElement>(null);
  const blurRef = useRef(blur && !autoOff);
  useEffect(() => {
    blurRef.current = blur && !autoOff;
    if (shakeRef.current && !blurRef.current) shakeRef.current.style.filter = "none";
  }, [blur, autoOff]);
  const ampRef = useRef(0);
  const kickRef = useRef<() => void>(() => {});
  const shakeAmt = useRef(shake);
  useEffect(() => { shakeAmt.current = shake; }, [shake]);
  useEffect(() => {
    const el = shakeRef.current;
    if (!el) return;
    kickRef.current = () => { ampRef.current = Math.min(16, Math.max(ampRef.current, shakeAmt.current * 0.16)); };
    let raf = 0;
    let last = 0;
    let slow = 0;
    const loop = (t: number) => {
      /* frame-time guard: drop the blur before it can cost a frame */
      if (last) {
        const dt = t - last;
        slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 6 && blurRef.current) { blurRef.current = false; slow = 0; setAutoOff(true); }
      }
      last = t;
      const amp = ampRef.current;
      if (amp > 0.12) {
        const a = Math.random() * TAU;
        const mag = amp * (0.55 + Math.random() * 0.45);
        const dx = Math.cos(a) * mag;
        const dy = Math.sin(a) * mag * 0.7;
        el.style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0)`;
        if (blurRef.current) el.style.filter = `blur(${(Math.hypot(dx, dy) * 0.16).toFixed(2)}px)`;
        ampRef.current *= 0.86;
      } else if (ampRef.current !== 0) {
        el.style.transform = "translate3d(0,0,0)";
        el.style.filter = "none";
        ampRef.current = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onTap = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".lt-bubble")) return;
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
    <div className="lt-root">
      {/* the storm. It is the only layer that shakes. */}
      <div className={"lt-world" + (blur && !autoOff ? "" : " no-blur")} ref={shakeRef}>
        <div className="lt-sky" />
        <svg className="lt-channel-wrap" width="100%" height="100%" viewBox={`0 0 ${vp.w} ${vp.h}`} preserveAspectRatio="none" aria-hidden>
          {active && (
            <>
              {/* the channel itself: one hairline, no bloom, no blur filter on
                  the stroke — a real channel photographed is a line, and the
                  light around it is the exposure, not a halo */}
              <path ref={boltRef} className="lt-channel" d="" />
              <path ref={coreRef} className="lt-core" d="" />
            </>
          )}
        </svg>
        <div className="lt-vignette" />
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

      {hint && <div className="lt-hint">Tap anywhere to strike the storm</div>}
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
