"use client";
import React, { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Win, useStore, focusWin, closeWin, minWin, maxWin, snapWin, setWin, setGeom, view, getState, workArea, shakeWin, showMenu } from "./store";
import { APPS } from "./registry";
import { Icon } from "./icons";
import { COMPONENTS } from "./appmap";

class Boundary extends React.Component<{ win: Win; children: React.ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { err: String(e?.message || e) };
  }
  render() {
    if (this.state.err === null) return this.props.children;
    return (
      <div className="crash" data-err={this.state.err}>
        <Icon name="error" size={40} />
        <div>
          <b>{this.props.win.title} has stopped working</b>
          <p>A problem caused the program to stop working correctly. Windows will close the program.</p>
          <button className="w7btn" onClick={() => closeWin(this.props.win.id, true)}>Close program</button>
        </div>
      </div>
    );
  }
}

const DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

/** Keyboard form of the system menu's Move and Size commands (Alt+Space). */
function keyboardAdjust(id: string, mode: "move" | "size") {
  const original = getState().windows.find((w) => w.id === id);
  if (!original) return;
  const finish = () => {
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("blur", finish);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); finish(); return; }
    if (e.key === "Escape") {
      e.preventDefault();
      setGeom(id, { x: original.x, y: original.y, w: original.w, h: original.h });
      finish();
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const w = getState().windows.find((q) => q.id === id);
    if (!w) return finish();
    const step = e.ctrlKey ? 1 : 8;
    const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
    const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
    if (mode === "move") setGeom(id, { x: w.x + dx, y: w.y + dy, w: w.w, h: w.h });
    else setGeom(id, { x: w.x, y: w.y, w: Math.max(240, w.w + dx), h: Math.max(120, w.h + dy) });
  };
  window.addEventListener("keydown", key, true);
  window.addEventListener("blur", finish);
}

export function showWindowSystemMenu(id: string, at?: { x: number; y: number }) {
  const w = getState().windows.find((q) => q.id === id);
  if (!w) return;
  const fixed = !!APPS[w.app].fixed;
  const restored = !w.max && !w.snap;
  showMenu(at || { x: w.x + 7, y: w.y + 27 }, [
    { label: "Restore", disabled: restored || fixed, onClick: () => maxWin(id) },
    { label: "Move", disabled: !restored || fixed, onClick: () => keyboardAdjust(id, "move") },
    { label: "Size", disabled: !restored || fixed, onClick: () => keyboardAdjust(id, "size") },
    { label: "Minimize", disabled: w.min || fixed, onClick: () => minWin(id) },
    { label: "Maximize", disabled: w.max || fixed, onClick: () => maxWin(id) },
    { sep: true },
    { label: "Close", shortcut: "Alt+F4", onClick: () => closeWin(id) },
  ]);
}

const WindowFrame = memo(function WindowFrame({ win, active, peek, wx, wy, ww, wh }: { win: Win; active: boolean; peek: string; wx: number; wy: number; ww: number; wh: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const meta = APPS[win.app];
  const Comp = COMPONENTS[win.app];
  const fixed = !!meta.fixed;
  const frameless = meta.chrome === "none";
  const animationsEnabled = useStore((s) => s.settings.aero.animations);
  const aeroSnap = useStore((s) => s.settings.aeroSnap);

  const geom = { left: win.max ? wx : win.x, top: win.max ? wy : win.y, width: win.max ? ww : win.w, height: win.max ? wh : win.h, max: !!win.max };

/**
 * Run `body` in the middle of a "flight" (a DWM-style scale/translate of a
 * whole window), with a frozen snapshot of the window standing in for it.
 *
 * This is the fix for the lag on minimize/maximize. Letting the browser scale a
 * live, fully interactive window — its 400-row tree, its backdrop-filter glass
 * and its 44 px shadow — means the raster of the whole thing is redone on every
 * frame of the 250 ms flight, and in Chromium that measured as 100–300 ms
 * frames. Instead:
 *
 *   1. before the layout changes, the frame is frozen: its live content keeps
 *      its size and layout but is painted with `visibility: hidden` (so it is
 *      skipped) while the frame chrome — glass tint, rim and caption bar — is
 *      repainted by CSS alone (`--freeze-chrome`), which is the part that has
 *      to read as *that window* during a 250 ms flight;
 *   2. the flight itself is then a scale/translate of a box that paints almost
 *      nothing: one compositor transform, no raster work;
 *   3. when the flight ends the class comes off and the live content is back.
 *
 * Nothing about the window's state changes — this is purely a paint strategy,
 * so a flight is the same 250 ms and the same curve, it just stops stuttering.
 */
/*
 * Why the flights freeze the frame (`win-frozen`): scaling a live window makes
 * the browser re-raster its whole contents — client tree, backdrop-filter
 * glass, 44 px shadow — on every frame of the 250 ms flight. Measured in
 * Chromium, that is a 100–300 ms frame; with the contents skipped and the
 * chrome painted by CSS, the same flight is one compositor transform.
 */
  /**
   * Aero's open / close: a real 3D projection, not a fade.
   *
   * Windows does not fade a window in — DWM projects it through a perspective
   * camera and rotates it flat. The numbers come from reverse-engineered DWM
   * (xalejandro's `dwm-3d-experiment` Windhawk mod, which recreates the Vista/7
   * visuals on 10/11 from DWM's own matrix code):
   *
   *   • perspective depth **1.01** in units of the window's own size, with a
   *     compensating `Scale(1/1.01)` — the "Windows 7 scale shrink". In CSS
   *     terms that is `perspective(1.01 × height)` and a hair of scale.
   *   • **pitch**: open starts at **+5°** and settles to 0; close goes 0 → **−5°**.
   *   • **yaw**: none on open; **−2°** on close.
   *   • **pivot**: open hinges on the frame's **vertical centre**, close curls
   *     toward its **bottom edge** (`pivotY` .5 vs 1).
   *   • **depth ramp**: open starts **0.1 window-heights behind** the screen
   *     plane and **1.7 % above** it, both unwinding as it opens; close does
   *     not move at all — it only rotates and dims.
   *   • **easing**: `sqrt(t)` on open (moves immediately, lands gently) and the
   *     mirror `1 − sqrt(1−t)` on close. This is the compositor's curve, not a
   *     bezier, and it is why a CSS ease-out never looked right.
   *   • **opacity**: open `sqrt(t)`, close `1 − t` — the close is the only
   *     linear part, which is what makes it read as a hard, quick dismissal.
   *
   * Durations are the compositor's own timeline values, which the mod sets
   * directly: `AnimationOpen`, `AnimationMinimize` and
   * `AnimationRestoreFromMinimized` are **0.25 s**; `AnimationClose` is
   * **0.166 s**. (The .msstyle storyboard constants are 225/155 — those are the
   * theme's numbers, not the compositor's.)
   */
  const OPEN_MS = 250;
  const CLOSE_MS = 166;

  /**
   * One step of the open/close projection, as a CSS transform + opacity.
   *
   * The pivot has to be baked into the transform chain rather than handed to
   * CSS as `transform-origin`: DWM composes `T(-w/2,-h/2) · Perspective(1.01) ·
   * T(w/2,h/2)` — the camera is *always* on the frame's centre — whereas CSS
   * derives the vanishing point from `transform-origin`. Setting the origin to
   * the bottom edge for the close (DWM's `pivotY 1`) would have moved the
   * vanishing point down there too, which is not what the compositor does. So
   * the origin stays at the centre and the hinge is an explicit
   * translate → rotate → translate-back, exactly as in `BuildMatrix`.
   */
  const aeroStep = (t: number, open: boolean, h: number) => {
    const p = Math.max(0, Math.min(1, t));
    const ease = open ? Math.sqrt(p) : 1 - Math.sqrt(1 - p);
    const inv = 1 - ease;
    /* ---------------------------------------------------------------------
     * HANDEDNESS. DWM's model numbers are written for its own camera, whose
     * matrix contains `Scale(1, 1, -1)` — it flips the z axis before
     * projecting. CSS has no such flip, so carrying the numbers over verbatim
     * mirrors the motion through the screen plane:
     *
     *   • `zTrans = +0.1` means "a tenth of the height *behind* the screen" in
     *     DWM. In CSS, +z is *toward the viewer*, so the same number makes the
     *     window start 15 % larger and shrink into place — an inverted open.
     *   • likewise every rotation about x/y comes out negated.
     *
     * Hence HZ = −1 applied to z and to pitch/yaw below, which is what the
     * camera's flip amounts to. (Verified with a box probe: with the flip the
     * open starts ~600 px wide and grows to 640; without it, 738 → 640.)
     * ------------------------------------------------------------------- */
    const HZ = -1;
    const pitch = HZ * (open ? inv * 5 : ease * -5);
    const yaw = HZ * (open ? 0 : ease * -2);
    const pivotY = open ? 0.5 : 1;
    /* DWM's perspective is 1.01 in window-size units; scale-shrink cancels it */
    const depth = 1.01 * h;
    const shrink = 1 / 1.01;
    const z = HZ * (open ? inv * 0.1 : 0);
    const dy = open ? inv * -0.017 : 0;
    /* hinge offset: the pivot sits at `pivotY` of the frame's height, measured
       from the centre (which is where the camera and CSS's origin both are) */
    const pivotPx = (pivotY - 0.5) * h;
    return {
      transform: `perspective(${depth.toFixed(1)}px) `
        + `translateY(${pivotPx.toFixed(2)}px) `
        + `translate3d(0, ${(dy * h).toFixed(2)}px, ${(z * h).toFixed(2)}px) `
        + `rotateX(${pitch.toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg) `
        + `translateY(${(-pivotPx).toFixed(2)}px) `
        + `scale(${shrink.toFixed(4)})`,
      opacity: open ? ease : 1 - p,
    };
  };

  /**
   * Aero's maximize / snap / restore flight, done the way DWM does it: on the
   * compositor. Transitioning left/top/width/height (the old approach) forces a
   * style recalc, a layout pass, a paint and a re-raster of every child of the
   * window on every frame — with backdrop-filter glass on top of that, it is
   * easily 20+ ms per frame, which is exactly the stutter being reported.
   *
   * Instead the frame jumps straight to its new bounds in layout, and a Web
   * Animation plays the *inverse* of the change (the FLIP technique): the frame
   * is drawn where it was and scales/translates to where it now is. Only
   * `transform` changes, so the browser can hand the whole 250 ms to the
   * compositor and the main thread stays free.
   *
   * DWM uses no easing curve for maximize/restore — the flight is linear.
   */
  const lastGeom = useRef(geom);
  const lastMin = useRef(win.min);
  const maxFlight = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const prevG = lastGeom.current;
    lastGeom.current = geom;
    const minToggled = lastMin.current !== win.min;
    lastMin.current = win.min;
    const el = ref.current;
    if (!el) return;
    // A minimize/restore from the taskbar is a separate flight (below) and owns
    // the transform for the duration; never run both at once.
    if (minToggled) { maxFlight.current?.cancel(); maxFlight.current = null; return; }
    const same = prevG.left === geom.left && prevG.top === geom.top && prevG.width === geom.width && prevG.height === geom.height;
    if (same || !win.changing || fixed || !animationsEnabled) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    maxFlight.current?.cancel();
    const sx = prevG.width / Math.max(1, geom.width);
    const sy = prevG.height / Math.max(1, geom.height);
    /*
     * A FLIP drawn with `scale()` about an origin is not
     * `translate(prev.left - next.left, …) scale(sx, sy)` unless the origin is
     * the top-left corner — those two only
     * commute for origin (0, 0). Every case below anchors a *caption* corner,
     * so the flight from "top right" was landing a whole window width off: a
     * maximize started at x = −445 instead of 250.
     *
     * Resolved exactly: scaling about O by s puts q at O + s·(q − O), and the
     * old rect's corner p0 has to arrive at the new rect's p1, so
     *   translate = p1 − O − s·(p0 − O)
     * which is `−s·dx` for O = p1 (top-left) and the mirror-image form for a
     * right anchor. Everything is in screen pixels here, hence the / sc.
     */
    const sc = view.scale || 1;
    // Aero does not grow a frame from its centre: the edge that stays put is
    // the one nearest the wall it is going to. Un-maximizing therefore peels
    // off the top-right corner (where the Restore button is), snapping to a
    // side anchors that side, and a vertical snap anchors the hem. Transform
    // origin rides inside the keyframes rather than on the element, so the
    // open animation keeps Aero's centre origin and the frame is never left
    // with a mutated origin.
    const goingMax = !prevG.max && !!geom.max;
    const origin = prevG.max && !geom.max ? "top right"
      : goingMax ? "top right"
      : prevG.top === geom.top && prevG.height === geom.height ? (geom.left < prevG.left ? "top right" : "top left")
      : "top left";
    const right = origin === "top right";
    /* The anchored corner is the caption one: the scale happens about it, so
       the translate only has to carry *that corner* from its old page position
       to its new one. Both deltas are measured in screen pixels and divided
       back out because the transform lives inside the scaled stage. */
    const anchorX = right
      ? (prevG.left + prevG.width) - (geom.left + geom.width)
      : prevG.left - geom.left;
    const anchorY = prevG.top - geom.top;
    const trX = (anchorX * sc) / sc;
    const trY = (anchorY * sc) / sc;
    /* The freeze happens before the geometry change is painted, so the first
       frame of the flight is already the cheap version. */
    const frozenUntil = 250;
    const unfreeze = () => el.classList.remove("win-frozen");
    const freezeTimer = window.setTimeout(unfreeze, frozenUntil);
    el.classList.add("win-frozen");
    const animation = el.animate(
      [
        { transform: `translate(${trX.toFixed(2)}px, ${trY.toFixed(2)}px) scale(${sx}, ${sy})`, transformOrigin: origin },
        { transform: "none", transformOrigin: origin },
      ],
      { duration: 250, easing: "linear" }
    );
    maxFlight.current = animation;
    const done = () => {
      window.clearTimeout(freezeTimer);
      /* let the compositor commit the final position first, then let the live
         content back in on the next frame: unfreezing inside the flight's last
         frame put the whole client's layout back on that frame. */
      requestAnimationFrame(unfreeze);
      if (maxFlight.current === animation) maxFlight.current = null;
    };
    animation.onfinish = done;
    animation.oncancel = done;
  }, [geom.left, geom.top, geom.width, geom.height, geom.max, win.changing, win.min, fixed, animationsEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // The snap overlay fades in and out (Windows 7 does not pop it).
  const prev = (side: "l" | "r" | "m" | null) => {
    const el = document.getElementById("snap-prev");
    if (!el) return;
    if (!side) {
      el.style.opacity = "0";
      window.setTimeout(() => {
        if (el.style.opacity === "0") el.style.display = "none";
      }, 130);
      return;
    }
    el.style.display = "block";
    requestAnimationFrame(() => (el.style.opacity = "1"));
    el.style.top = wy + "px";
    el.style.height = wh + "px";
    el.style.left = side === "r" ? wx + ww / 2 + "px" : wx + "px";
    el.style.width = (side === "m" ? ww : ww / 2) + "px";
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (!t.closest(".win-drag") || t.closest("button,input,select,textarea,.nodrag,a,.w-btns")) return;
    const el = ref.current;
    if (!el) return;
    e.preventDefault();
    focusWin(win.id);
    const sc = view.scale;
    let { x, y } = win;
    let { w, h } = win;
    const sw = getState().screen.w;
    const sh = getState().screen.h;
    if (win.max || win.snap) {
      if (fixed) return;
      const p = win.prev || { x: 60, y: 40, w: Math.min(meta.w, sw - 80), h: Math.min(meta.h, sh - 80) };
      // Windows 7 restores the frame around the pointer *proportionally*: the
      // grab point keeps the same relative position inside the restored frame,
      // so pulling a maximised window down leaves the caption under the cursor
      // instead of jumping it to the far edge.
      const cur = { x: win.max ? wx : win.x, y: win.max ? wy : win.y, w: win.max ? ww : win.w, h: win.max ? wh : win.h };
      const relX = (e.clientX / sc - cur.x) / Math.max(1, cur.w);
      const relY = (e.clientY / sc - cur.y) / Math.max(1, cur.h);
      w = p.w;
      h = p.h;
      x = e.clientX / sc - w * relX;
      y = e.clientY / sc - h * relY;
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.style.width = w + "px";
      el.style.height = h + "px";
      setWin(win.id, { max: false, snap: null, x, y, w, h, prev: null });
    }
    // Pointer capture keeps a fast drag (or a drag that leaves the window /
    // the viewport) streaming to this frame; without it the browser can steal
    // the pointer and the window stops mid-drag.
    try { el.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = x;
    const oy = y;
    let moved = false;
    let snap: "l" | "r" | "m" | null = null;
    let dir = 0;
    let reversals = 0;
    let lastX = e.clientX;
    let lastTurn = 0;
    let raf = 0;
    let pending: PointerEvent | null = null;
    const nudge = (ev: PointerEvent | null) => {
      if (ev) pending = ev;
      const p = pending;
      if (!p || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const ev2 = pending!;
        pending = null;
        const dx = (ev2.clientX - sx) / sc;
        const dy = (ev2.clientY - sy) / sc;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
        moved = true;
        el.classList.add("dragging");
        const nx = ox + dx;
        const ny = Math.min(Math.max(wy, oy + dy), sh - 30);
        el.style.left = nx + "px";
        el.style.top = ny + "px";
        x = nx;
        y = ny;
        const px = ev2.clientX / sc;
        const py = ev2.clientY / sc;
        // Aero Snap can be switched off; Aero Shake then has the gesture to itself.
        const s2 = fixed || !aeroSnap ? null : px <= 2 ? "l" : px >= sw - 3 ? "r" : py <= 1 ? "m" : null;
        if (s2 !== snap) {
          snap = s2;
          prev(s2 as "l" | "r" | "m" | null);
        }
      });
    };
    const mv = (ev: PointerEvent) => {
      const step = ev.clientX - lastX;
      lastX = ev.clientX;
      if (Math.abs(step) > 2) {
        const nd = step > 0 ? 1 : -1;
        if (dir && nd !== dir) {
          const now = Date.now();
          if (now - lastTurn < 400) reversals += 1;
          else reversals = 1;
          lastTurn = now;
          if (reversals >= 4 && !fixed) {
            reversals = 0;
            shakeWin(win.id);
          }
        }
        dir = nd;
      }
      nudge(ev);
    };
    const finish = (ev: PointerEvent, cancelled: boolean) => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      try { el.releasePointerCapture(e.pointerId); } catch { /* already gone */ }
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      el.classList.remove("dragging");
      prev(null);
      if (cancelled) {
        if (moved) setGeom(win.id, { x: ox, y: oy, w, h });
        return;
      }
      if (!moved) {
        // a plain click on the caption still lands the geometry already applied
        if (ev && (win.max || win.snap)) setGeom(win.id, { x, y, w, h });
        return;
      }
      if (snap === "m") {
        setWin(win.id, { x, y, prev: { x, y, w, h } });
        maxWin(win.id);
      } else if (snap) {
        setWin(win.id, { x, y, prev: { x, y, w, h } });
        snapWin(win.id, snap);
      } else setGeom(win.id, { x, y, w, h });
    };
    const up = (ev: PointerEvent) => finish(ev, false);
    const cancel = (ev: PointerEvent) => finish(ev, true);
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  };

  const onResize = (dir: string) => (e: React.PointerEvent) => {
    if (e.button !== 0 || win.max || fixed) return;
    e.stopPropagation();
    e.preventDefault();
    focusWin(win.id);
    const el = ref.current;
    if (!el) return;
    // The 4 px grab strips overlay the client area, so the pointer has to stay
    // captured by the frame for the whole gesture.
    try { el.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    const sc = view.scale;
    const sx = e.clientX;
    const sy = e.clientY;
    const o = { x: win.x, y: win.y, w: win.w, h: win.h };
    const cur = { ...o };
    const minW = frameless ? 140 : 240;
    const minH = frameless ? 120 : 120;
    let raf = 0;
    let pending: PointerEvent | null = null;
    let started = false;
    const paint = (ev: PointerEvent | null) => {
      if (ev) pending = ev;
      const p = pending;
      if (!p || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const ev2 = pending!;
        pending = null;
        const dx = (ev2.clientX - sx) / sc;
        const dy = (ev2.clientY - sy) / sc;
        if (!started && Math.abs(dx) + Math.abs(dy) < 2) return;
        started = true;
        let { x, y, w, h } = o;
        if (dir.includes("e")) w = Math.max(minW, o.w + dx);
        if (dir.includes("s")) h = Math.max(minH, o.h + dy);
        if (dir.includes("w")) {
          w = Math.max(minW, o.w - dx);
          x = o.x + (o.w - w);
        }
        if (dir.includes("n")) {
          h = Math.max(minH, o.h - dy);
          y = o.y + (o.h - h);
        }
        cur.x = x; cur.y = y; cur.w = w; cur.h = h;
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.width = w + "px";
        el.style.height = h + "px";
      });
    };
    const mv = (ev: PointerEvent) => {
      if (!started) el.classList.add("resizing");
      paint(ev);
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      try { el.releasePointerCapture(e.pointerId); } catch { /* already gone */ }
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      el.classList.remove("resizing");
      if (started) setGeom(win.id, cur);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * DWM's minimize/restore motion follows the taskbar button, not a generic
   * fade. Derive both endpoints from untransformed frame geometry so restore
   * starts at the same app button even though the minimized frame is scaled.
   */
  const prevMin = useRef(win.min);
  const minMotion = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (win.min === prevMin.current) {
      if (!animationsEnabled || reduced) {
        minMotion.current?.cancel();
        minMotion.current = null;
      }
      return;
    }
    prevMin.current = win.min;
    minMotion.current?.cancel();
    minMotion.current = null;
    if (fixed || !animationsEnabled || reduced) return;
    const el = ref.current;
    if (!el) return;
    /* the taskbar button this frame belongs to. Grouping can rename the key
       ("group"), and a restored window may still be the only member of its
       group, so fall back to the app name before giving up. */
    const key = APPS[win.app]?.group || win.app;
    const btn = document.querySelector<HTMLElement>(`[data-tbkey="${key}"]`) || document.querySelector<HTMLElement>(`[data-app="${win.app}"]`);
    const br = btn?.getBoundingClientRect();
    const sc = view.scale || 1;
    const frame = win.max ? { x: wx, y: wy, w: ww, h: wh } : { x: win.x, y: win.y, w: win.w, h: win.h };
    const fw = frame.w * sc;
    const fh = frame.h * sc;
    /* DWM shrinks the frame to 60 % of the *taskbar button's* width and puts
       its hem one button-height above the button, so the window visibly folds
       away *into* the button rather than onto a point. The aspect ratio is the
       frame's own, so a tall window stays tall on the way down. */
    const bw = br ? br.width : 40;
    const finalW = bw * 0.6;
    const finalH = finalW * (fh / Math.max(1, fw));
    const sx = finalW / Math.max(1, fw);
    const sy = finalH / Math.max(1, fh);
    /* where the *centre* of that shrunken frame has to end up, then converted
       to the translate that puts it there (DWM's finalX/finalY are the shrunken
       frame's top-left, and it hangs above the button) */
    const left = br ? br.left + finalW * 0.3 : frame.x * sc;
    const top = br ? br.top - finalH : frame.y * sc;
    const tx = ((left + finalW / 2) - (frame.x * sc + fw / 2)) / sc;
    const ty = ((top + finalH / 2) - (frame.y * sc + fh / 2)) / sc;
    /**
     * DWM's minimize/restore curve, per frame.
     *
     * Minimize: `v1 = t`, `cv = 1 - t` — linear, which is why Aero's minimize
     * looks mechanical rather than eased.
     * Restore:  `cv = 1 - sqrt(1 - t)`, `v1 = 1 - cv` — it *launches* out of
     * the button and settles into place, mirroring the open.
     *
     * The tilt is `v1 * (-5°, -8°, -1°)` on pitch/yaw/roll, hinged on the
     * frame's bottom edge, and the fade is `cv * .85` — the frame is nearly
     * opaque for most of the trip and only dissolves into the button at the
     * end. Generating the frames from the curve (rather than giving the
     * animation two endpoints) is what makes the fold continuous instead of
     * parking the window for 150 ms and then snapping.
     */
    /**
     * DWM's minimize / restore model, per frame.
     *
     * Minimize is linear (`v1 = t`); restore launches (`v1 = sqrt`, i.e.
     * `1 - sqrt(1 - t)` of the distance is already covered early). In both
     * directions `k` is **how far the frame has travelled towards the button**:
     * k = 0 is the window, k = 1 is the button-sized rect. Geometry and tilt
     * ride on `k`, and the fade is its complement, so a minimize visibly folds
     * *into* the button and a restore unfolds *out of* it.
     *
     * The earlier version interpolated the geometry with `cv` — the
     * complement of `k` — so minimize played the restore curve (starting at
     * button size and growing) and restore played the minimize curve. That was
     * the inversion.
     */
    const minStep = (t: number, restoring: boolean) => {
      const p2 = Math.max(0, Math.min(1, t));
      const travelled = restoring ? 1 - Math.sqrt(1 - p2) : p2;
      const k = restoring ? 1 - travelled : travelled;
      const x = tx * k;
      const y = ty * k;
      const sxc = 1 + (sx - 1) * k;
      const syc = 1 + (sy - 1) * k;
      /* `opacity = minimize ? cv * .85 : cv`, where `cv` is 1 - k: the
         minimize dims a little as it leaves, the restore comes up from 0. */
      const op = restoring ? 1 - k : (1 - k) * 0.85;
      /* pivot: DWM's model is T(0,-1,0)·R·T(0,1,0) in normalised units, i.e.
         the rotation hinges on the frame's **bottom edge**; CSS's origin has to
         stay on the centre so the perspective matches the camera, so the hinge
         is baked into the chain. The perspective is the same 1.01 of the
         frame's height the open/close uses — not an arbitrary 900 px. */
      const piv = fh / 2;
      const persp = (1.01 * fh).toFixed(1);
      return {
        /* DWM's `k * (-5°, -8°, -1°)`, through the same camera flip as the
           open/close (see HZ in `aeroStep`): the signs invert in CSS. */
        transform: `perspective(${persp}px) translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) `
          + `translateY(${piv.toFixed(2)}px) scale(${sxc.toFixed(4)}, ${syc.toFixed(4)}) `
          + `rotateX(${(-k * -5).toFixed(2)}deg) rotateY(${(-k * -8).toFixed(2)}deg) rotateZ(${(-k * -1).toFixed(2)}deg) `
          + `translateY(${(-piv).toFixed(2)}px)`,
        opacity: +op.toFixed(4),
        visibility: "visible" as const,
      };
    };
    const STEPS = 16;
    const keyframes: Keyframe[] = [];
    for (let i = 0; i <= STEPS; i++) {
      keyframes.push({ ...minStep(i / STEPS, !win.min), offset: i / STEPS });
    }
    /* the curve already ends at opacity 1 (restore) and 0 (minimize) */
    /* the endpoint of a minimize is gone, so the frame can be hidden */
    if (win.min) keyframes[keyframes.length - 1].visibility = "hidden";
    /* same treatment as the maximise flight: the frame that flies is a frozen
       stand-in, not a live window being re-rastered 15 times a second */
    el.classList.add("win-frozen");
    const unfreeze = () => el.classList.remove("win-frozen");
    const animation = el.animate(keyframes, {
      duration: 250,
      // DWM's minimize/restore flight is linear; an easing curve here reads as
      // a soft modern fade rather than the Aero "swoosh".
      easing: "linear",
      fill: "forwards",
    });
    animation.onfinish = () => {
      unfreeze();
      animation.cancel();
      if (minMotion.current === animation) minMotion.current = null;
    };
    animation.oncancel = unfreeze;
    minMotion.current = animation;
    return () => {
      animation.cancel();
      unfreeze();
      if (minMotion.current === animation) minMotion.current = null;
    };
  }, [win.min, win.max, win.snap, win.x, win.y, win.w, win.h, fixed, win.app, animationsEnabled, wx, wy, ww, wh]);

  /**
   * Close. DWM's close is not a scale-down of the whole frame: the window
   * dissolves quickly (155 ms) while collapsing very slightly toward the
   * caption button that was pressed, so the eye is led to where the click
   * happened. Running it as a Web Animation on `transform` and `opacity` keeps
   * it off the layout thread, and the backdrop-filter is already dropped by
   * `.win.closing` for the duration.
   */
  const closeAnchor = useRef<HTMLElement | null>(null);
  const closeFlight = useRef<Animation | null>(null);
  const openFlight = useRef<Animation | null>(null);
  useEffect(() => {
    if (!win.closing) { closeFlight.current?.cancel(); closeFlight.current = null; return; }
    const el = ref.current;
    if (!el || !animationsEnabled) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const anim = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, fill: "forwards" });
      closeFlight.current = anim;
      return () => anim.cancel();
    }
    const h = el.getBoundingClientRect().height || 400;
    /* close hinges on the bottom edge (DWM's pivotY 1), so the frame peels
       upward from where it sits instead of shrinking about its middle. The
       caption button that was pressed is handed down as the transform origin's
       x, so the peel also leans toward the click the way the eye expects. */
    const frames: Keyframe[] = [];
    const STEPS = 16;
    for (let i = 0; i <= STEPS; i++) {
      const { transform, opacity } = aeroStep(i / STEPS, false, h);
      frames.push({ transform, opacity, offset: i / STEPS });
    }
    /* and no freeze on the close either: it is a tilt and a linear fade at 1:1
       scale, so the compositor handles it without re-rastering anything */
    const anim = el.animate(frames, { duration: CLOSE_MS, easing: "linear", fill: "forwards" });
    closeFlight.current = anim;
    return () => { anim.cancel(); if (closeFlight.current === anim) closeFlight.current = null; };
  }, [win.closing, animationsEnabled]);
  const setCloseAnchor = (btn: HTMLElement | null) => { closeAnchor.current = btn; };

  /**
   * The open projection. DWM starts the animation when the frame is created,
   * so this runs once per window (not on every re-render) — `opened` latches.
   */
  const opened = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || opened.current) return;
    opened.current = true;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!animationsEnabled || reduced || win.min) return;
    /* Note: no `win-frozen` here. Freezing exists to stop a *scale* flight from
       re-rasterising a live client every frame; the open's projection is
       effectively 1:1 (scale 1/1.01, a 5° tilt), so there is nothing to save and
       a frozen frame would show an empty window unfolding — which is the one
       thing Aero never does. The client is already painted when it starts.
       (Keep the freeze for minimise/maximise, where the scale really does
       change by 2×.) */
    const measure = (): Keyframe[] => {
      const h = el.getBoundingClientRect().height || 400;
      const frames: Keyframe[] = [];
      const STEPS = 20;
      for (let i = 0; i <= STEPS; i++) {
        const { transform, opacity } = aeroStep(i / STEPS, true, h);
        frames.push({ transform, opacity, offset: i / STEPS });
      }
      return frames;
    };
    const frames = measure();
    const anim = el.animate(frames, { duration: OPEN_MS, easing: "linear", fill: "backwards" });
    openFlight.current = anim;
    anim.onfinish = () => { if (openFlight.current === anim) openFlight.current = null; };
    return () => { anim.cancel(); if (openFlight.current === anim) openFlight.current = null; };
  }, [animationsEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const cls = ["win", `app-${win.app}`, active ? "active" : "inactive", win.max ? "max" : "", win.min ? "min" : "", win.closing ? "closing" : "", win.changing ? "changing" : "", win.max || win.snap ? "snapped" : "", frameless ? "frameless" : "", fixed ? "fixed" : "", peek].filter(Boolean).join(" ");

  return (
    <div ref={ref} className={cls} data-win={win.id} style={{ ...geom, zIndex: win.z }} onPointerDownCapture={() => focusWin(win.id)} onPointerDown={onDown}>
      {!frameless && (
        <>
          <div className="w-title win-drag" onDoubleClick={(e) => { if (!fixed && !(e.target as HTMLElement).closest(".w-btns,.w-icon-button")) maxWin(win.id); }} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); showWindowSystemMenu(win.id, { x: e.clientX / view.scale, y: e.clientY / view.scale }); }}>
            <span className="w-icon-button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); showWindowSystemMenu(win.id); }} onDoubleClick={(e) => { e.stopPropagation(); closeWin(win.id); }}>
              <Icon name={meta.icon} size={16} className="w-ico" />
            </span>
            <span className="w-title-text">{win.title}</span>
          </div>
          <div className="w-btns" onPointerDown={(e) => e.stopPropagation()}>
            {!fixed && (
              <button className="cb cmin" title="Minimize" onClick={() => minWin(win.id)}>
                <svg width="12" height="10" viewBox="0 0 12 10"><rect className="g-o" x="1.500" y="5.500" width="8" height="3" strokeWidth="1.200" /></svg>
              </button>
            )}
            {!fixed && (
              <button className="cb cmax" title={win.max ? "Restore Down" : "Maximize"} onClick={() => maxWin(win.id)}>
                {win.max ? (
                  <svg width="12" height="10" viewBox="0 0 12 10"><rect className="g-o" x="3.500" y="1.500" width="6" height="5" fill="none" strokeWidth="2.600" /><rect className="g-f" x="3.500" y="1.500" width="6" height="5" fill="none" strokeWidth="1.200" /><rect className="g-o" x="1.500" y="3.500" width="6" height="5" fill="none" strokeWidth="2.600" /><rect className="g-f" x="1.500" y="3.500" width="6" height="5" fill="none" strokeWidth="1.200" /></svg>
                ) : (
                  <svg width="12" height="10" viewBox="0 0 12 10"><rect className="g-o" x="1.500" y="1.500" width="8.500" height="6.500" fill="none" strokeWidth="3" /><rect className="g-f" x="1.500" y="1.500" width="8.500" height="6.500" fill="none" strokeWidth="1.400" /></svg>
                )}
              </button>
            )}
            <button className="cb cclose" title="Close" onClick={(e) => { setCloseAnchor(e.currentTarget); closeWin(win.id); }}>
              <svg width="12" height="10" viewBox="0 0 12 10"><path className="g-o" d="M2.500 1.500l7 7M9.500 1.500l-7 7" strokeWidth="4" strokeLinecap="round" /><path className="g-f" d="M2.500 1.500l7 7M9.500 1.500l-7 7" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </div>
        </>
      )}
      {!frameless && <div className="w-glass" id={"gs-" + win.id} />}
      <div className="w-client">
        <Boundary win={win}>{Comp ? <Comp win={win} /> : null}</Boundary>
      </div>
      {!win.max && !fixed && DIRS.map((d) => <div key={d} className={"rz rz-" + d} onPointerDown={onResize(d)} />)}
    </div>
  );
});

export function WindowLayer() {
  const windows = useStore((s) => s.windows);
  const focus = useStore((s) => s.focus);
  const peek = useStore((s) => s.peek);
  const wa = workArea(getState());
  useStore((s) => s.settings.taskbar);
  useStore((s) => s.screen);
  const modal = windows.filter((w) => w.modal && !w.closing).sort((a, b) => b.z - a.z)[0];
  return (
    <div className={"win-layer" + (peek === "all" ? " peek-all" : "") + (peek && peek !== "all" ? " peek-one" : "")}>
      {windows.map((w) => (
        <WindowFrame key={w.id} win={w} active={focus === w.id} peek={peek && peek !== "all" ? (peek === w.id ? "peek-show" : "peek-hide") : ""} wx={wa.x} wy={wa.y} ww={wa.w} wh={wa.h} />
      ))}
      {modal && <div className="modal-dim" style={{ zIndex: modal.z - 1 }} />}
      <div id="snap-prev" className="snap-prev" />
    </div>
  );
}
