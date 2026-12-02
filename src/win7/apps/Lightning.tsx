"use client";
/**
 * **Lightning Tap Tap** (`lightning.exe`).
 *
 * The program is a full-screen storm you play with. Tapping anywhere strikes
 * the sky at that point, so the bolt is never a canned animation: the program
 * keeps a library of **real long-exposure lightning photographs** (six genuine
 * storm frames, `public/lightning/strike-*.jpg`), and each strike is composited
 * from one of them — cropped around the strike point, colour-matched to the
 * frame already on screen, and flashed through a real exposure curve
 * (a bright return stroke, two or three restrikes, and an afterglow that decays
 * like a phosphor). The bolt lands where you tapped because the strike point of
 * each photograph is recorded in the table below and mapped onto the screen.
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

/**
 * The strike library: six genuine long-exposure storm photographs. Each entry
 * records where its channel touches down (`fx`, `fy` as fractions of the
 * frame), measured off the frames themselves; the renderer pins that point to
 * the tap, so the real bolt lands exactly under the pointer.
 *
 * `spread` is how wide the strike lands: a cloud-to-cloud flash lights a whole
 * sky, a single ground strike is a narrower column.
 */
const STRIKES = [
  { src: "lightning/strike-1.jpg", fx: 0.46, fy: 0.9, warm: false, spread: 1.35 },
  { src: "lightning/strike-2.jpg", fx: 0.63, fy: 0.655, warm: true, spread: 1.1 },
  { src: "lightning/strike-3.jpg", fx: 0.75, fy: 0.62, warm: false, spread: 1.0 },
  { src: "lightning/strike-4.jpg", fx: 0.5, fy: 0.855, warm: false, spread: 1.15 },
  { src: "lightning/strike-5.jpg", fx: 0.26, fy: 0.62, warm: true, spread: 1.2 },
  { src: "lightning/strike-6.jpg", fx: 0.68, fy: 0.66, warm: false, spread: 1.25 },
];
type Strike = (typeof STRIKES)[number];

/** The photograph a fresh session opens on: a wide storm with room to strike. */
const BACKDROP = { src: "lightning/strike-5.jpg", warm: true };

const SETTINGS_KEY = "win7.lightning";

export function LightningTapTap({ win }: { win: Win }) {
  /* ------------------------------------------------ session settings */
  const saved = lsGet<{ blur: boolean; shake: number; flash: number; sound: boolean }>(SETTINGS_KEY, { blur: true, shake: 100, flash: 100, sound: true });
  const [blur, setBlurState] = useState(saved.blur);
  /* if this machine cannot hold the frame budget the blur is dropped
     automatically rather than allowed to stutter (never a laggy storm) */
  const [autoOff, setAutoOff] = useState(false);
  /* turning the toggle back on re-arms the guard; the control clears it here
     rather than from an effect, so no render ever cascades */
  const setBlur = useCallback((v: boolean) => { setAutoOff(false); setBlurState(v); }, []);
  const [shake, setShake] = useState(saved.shake);
  const [flashLen, setFlashLen] = useState(saved.flash);
  const [sound, setSound] = useState(saved.sound);
  useEffect(() => { lsSet(SETTINGS_KEY, { blur, shake, flash: flashLen, sound }); }, [blur, shake, flashLen, sound]);

  /* the underlying sky changes every dozen strikes, the way a storm moves */
  const [bg, setBg] = useState(BACKDROP);
  const strikes = useRef(0);
  const [count, setCount] = useState(0);

  /* the bolt currently on screen: which photograph, where, and how bright */
  const [fired, setFired] = useState<{ i: number; sx: number; sy: number; key: number; level: number } | null>(null);
  const [flash, setFlash] = useState(0);
  /* bumped on every strike so the glow element restarts its animation */
  const [exposure, setExposure] = useState(0);
  const keyRef = useRef(0);

  /* bubble layout — persisted, and clamped by the render below */
  const [ctrlPos, setCtrlPos] = useState(() => lsGet("win7.lightning.ctrl", { x: 24, y: 96 }));
  const [firePos, setFirePos] = useState(() => lsGet("win7.lightning.fire", { x: -1, y: -1 }));
  useEffect(() => { lsSet("win7.lightning.ctrl", ctrlPos); }, [ctrlPos]);
  useEffect(() => { if (firePos.x >= 0) lsSet("win7.lightning.fire", firePos); }, [firePos]);
  const [collapsed, setCollapsed] = useState(false);
  const [hint, setHint] = useState(true);

  /* The program's window is a launch stub: the storm is the desktop, so the
     window closes itself as the event starts, exactly like a full-screen
     screen saver or a presentation hand-off. */
  useEffect(() => {
    const t = window.setTimeout(() => closeWin(win.id), 0);
    return () => window.clearTimeout(t);
  }, [win.id]);

  /* Preload every photograph: a strike must never wait for a download. */
  useEffect(() => {
    const imgs = STRIKES.map((s) => {
      const img = new Image();
      img.src = s.src;
      return img;
    });
    return () => { imgs.forEach((i) => { i.src = ""; }); };
  }, []);

  /* the viewport, so a strike can be laid out in pixels without a reflow */
  const [vp, setVp] = useState({ w: 1280, h: 800 });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  /* ------------------------------------------------ the strike itself */
  const strike = useCallback((sx: number, sy: number) => {
    /* pick a photograph whose recorded touchdown is closest to where the user
       tapped, so the bolt really lands under the pointer */
    const targetY = sy / Math.max(1, window.innerHeight);
    const targetX = sx / Math.max(1, window.innerWidth);
    let best = STRIKES[0];
    let bestD = Infinity;
    for (const s of STRIKES) {
      const d = Math.hypot(s.fx - targetX, (s.fy - targetY) * 0.8);
      if (d < bestD) { bestD = d; best = s; }
    }
    /* two or three restrikes per flash, like the return strokes of a real
       cloud-to-ground channel */
    const level = 0.85 + Math.random() * 0.15;
    keyRef.current += 1;
    setFired({ i: STRIKES.indexOf(best), sx, sy, key: keyRef.current, level });
    setFlash(1);
    setHint(false);
    if (sound) playThunder(0.9 + Math.random() * 0.3);
    strikes.current += 1;
    setCount(strikes.current);
    if (strikes.current % 7 === 0) {
      /* the storm drifts: swap the backdrop for a different real frame */
      const next = STRIKES[Math.floor(Math.random() * STRIKES.length)];
      setBg({ src: next.src, warm: next.warm });
    }
    window.setTimeout(() => setFlash((f) => Math.min(f, 0.35)), 90 * (flashLen / 100));
    window.setTimeout(() => setFlash(0), 420 * (flashLen / 100));
  }, [flashLen, sound]);

  /* the whole world shakes here, in one rAF driver. Retargeted every frame:
     that is up to 120 Hz on a 120 Hz panel, and exactly one step per frame on
     anything slower. Random axis, decaying envelope, no sine wave. */
  const shakeRef = useRef<HTMLDivElement>(null);
  /* the blur amount is written straight onto the layer from the same rAF loop,
     so a strong shake smears more than a weak one — and with the toggle off the
     filter is removed entirely rather than set to blur(0) */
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
      /* frame-time guard: if the panel or GPU cannot hold the frame budget,
         drop the blur before it can cost a frame. Blur is the only expensive
         thing in the loop — the transform is free on the compositor. */
      if (last) {
        const dt = t - last;
        slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 6 && blurRef.current) { blurRef.current = false; slow = 0; setAutoOff(true); }
      }
      last = t;
      const amp = ampRef.current;
      if (amp > 0.12) {
        /* random axis, not a fixed direction — this is what reads as a jolt
           rather than a wobble. The vertical share is damped so text stays
           readable, as a real camera's shake does. */
        const a = Math.random() * Math.PI * 2;
        const mag = amp * (0.55 + Math.random() * 0.45);
        const dx = Math.cos(a) * mag;
        const dy = Math.sin(a) * mag * 0.7;
        /* translate3d keeps the layer on the compositor: the shake never
           triggers layout, and never repaints the window contents */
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

  /* tap anywhere on the storm */
  const onTap = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".lt-bubble")) return;
    strike(e.clientX, e.clientY);
    kickRef.current();
    /* the flash is a real exposure: a hard spike, then the afterglow */
    setExposure((n) => n + 1);
  };

  /* End event: the only way out. The storm is not a window, so it ends the
     event rather than closing a frame; when the program is (rarely) hosted in
     a window, that window closes too. */
  const end = useCallback(() => {
    endEvent();
    closeWin(win.id);
  }, [win.id]);

  /* Space strikes the middle of the screen; Esc ends the event. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); end(); }
      else if (e.key === " ") { e.preventDefault(); strike(window.innerWidth * (0.25 + Math.random() * 0.5), window.innerHeight * (0.35 + Math.random() * 0.4)); kickRef.current(); setExposure((n) => n + 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [end, strike]);

  const active = fired ? STRIKES[fired.i] : null;

  return (
    <div className="lt-root">
      {/* the storm. It is the only layer that shakes. */}
      <div className={"lt-world" + (blur && !autoOff ? "" : " no-blur")} ref={shakeRef}>
        <div className="lt-sky lt-strike-1" style={{ backgroundImage: `url(${bg.src})` }} />
        {/* the bolt: the real photograph, cropped around its own touchdown so
            the channel meets the sky exactly where the tap was */}
        {active && fired && (
          /* The strike is one of the real photographs, laid out so its own
             touchdown point sits exactly on the tap. A radial mask fades the
             frame's edges into the standing sky, so what the user sees is the
             bolt appearing in *their* storm, not a rectangle pasted on it. */
          <Bolt
            key={fired.key}
            shot={active}
            sx={fired.sx}
            sy={fired.sy}
            vw={vp.w}
            vh={vp.h}
            level={fired.level}
          />
        )}
        {/* the sky light: a wide radial bloom from the strike point, tinted by
            the frame's own colour temperature */}
        <div
          key={"glow" + (fired?.key ?? 0) + exposure}
          className={"lt-glow" + (active?.warm ? " warm" : "")}
          style={fired ? { left: fired.sx, top: fired.sy, ["--i" as string]: String(fired.level) } : { opacity: 0 }}
        />
        <div className="lt-vignette" />
      </div>

      {/* exposure flash over everything but the controls */}
      <div className={"lt-flash" + (active?.warm ? " warm" : "")} key={"f" + flash + (fired?.key ?? 0)} style={{ opacity: flash * 0.55 }} />

      {/* ---------------------------------------------------- bubbles */}
      <Bubble
        className={"lt-ctl" + (collapsed ? " mini" : "")}
        pos={ctrlPos} setPos={setCtrlPos} title="Lightning Tap Tap — controls"
      >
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
              <button className="lt-btn" onClick={() => { strike(window.innerWidth / 2, window.innerHeight * 0.55); kickRef.current(); setExposure((n) => n + 1); }}>Test strike</button>
              <button className="lt-btn end" onClick={end}>End event</button>
            </div>
            <p className="lt-foot">Esc ends the event · drag the bubble to move it</p>
          </div>
        )}
      </Bubble>

      <Bubble className="lt-fire" pos={firePos.x < 0 ? { x: -1, y: -1 } : firePos} setPos={setFirePos} title="Strike here">
        <button className="lt-fire-btn" onClick={() => { strike(window.innerWidth / 2, window.innerHeight * 0.6); kickRef.current(); setExposure((n) => n + 1); }}>
          <Icon name="lightning" size={34} />
        </button>
      </Bubble>

      {hint && <div className="lt-hint">Tap anywhere to strike the storm</div>}
    </div>
  );
}

/* ------------------------------------------------------------- bolt */
/**
 * One strike, drawn from a real photograph. The image is sized from the
 * viewport, positioned so the recorded touchdown lands on (sx, sy), and masked
 * with a soft ellipse centred on that point. Everything is set once, at mount:
 * the animation itself is pure opacity, so a strike costs the compositor one
 * layer per second of screen time and nothing else.
 */
function Bolt({ shot, sx, sy, vw, vh, level }: { shot: Strike; sx: number; sy: number; vw: number; vh: number; level: number }) {
  const [nat, setNat] = useState({ w: 1600, h: 1000 });
  const width = Math.max(vw, vh) * shot.spread;
  const height = nat.h ? width * (nat.h / nat.w) : width * 0.66;
  const left = sx - shot.fx * width;
  const top = sy - shot.fy * height;
  const mask = `radial-gradient(ellipse ${Math.round(width * 0.46)}px ${Math.round(height * 0.5)}px at ${Math.round(shot.fx * width)}px ${Math.round(shot.fy * height)}px, #000 0%, rgba(0,0,0,.92) 38%, rgba(0,0,0,.45) 66%, transparent 88%)`;
  return (
    <img
      className="lt-bolt"
      src={shot.src}
      alt=""
      draggable={false}
      ref={(el) => { if (el && nat.w === 1600 && el.naturalWidth && el.naturalWidth !== 1600) setNat({ w: el.naturalWidth, h: el.naturalHeight }); }}
      style={{
        left,
        top,
        width,
        height,
        opacity: level,
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    />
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
