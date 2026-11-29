"use client";
/**
 * The Windows 7 screen savers: **Mystify** (the polyline ribbons that fold
 * over themselves and drag bright streaks behind them) and **3D Text** (a
 * floating, spinning extruded word over a starfield).
 *
 * Both are drawn on a canvas at device resolution. Mystify reproduces the
 * original's four bouncing vertices per line and the additive trail buffer
 * that makes the ribbons look like arcs of light. 3D Text extrudes the glyphs
 * one pixel at a time into an off-screen buffer, shades the front face with a
 * vertical gradient and lays a mirrored reflection under it.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStore, children } from "./store";
import { BUGCHECKS, getEvents } from "./kernel";


/* ============================================================ Mystify */
interface Line {
  x: number[]; y: number[]; vx: number[]; vy: number[];
  hue: number; width: number;
}

export function Mystify() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = () => window.innerWidth;
    const h = () => window.innerHeight;
    const size = () => { cv.width = Math.round(w() * dpr); cv.height = Math.round(h() * dpr); };
    size();
    const g = cv.getContext("2d")!;
    g.scale(dpr, dpr);
    const W = () => w(), H = () => h();

    // Windows' Mystify draws two lines with four vertices each, all moving at
    // different speeds; the trail is the previous frame faded, not cleared.
    const mk = (hue: number, width: number): Line => ({
      x: [Math.random() * W(), Math.random() * W()],
      y: [Math.random() * H(), Math.random() * H()],
      vx: [0, 0], vy: [0, 0], hue, width,
    });
    const lines: Line[] = [mk(190, 2.0), mk(320, 1.6)];
    lines.forEach((l) => {
      l.x = [1, 2, 3, 4].map(() => W() * (0.15 + Math.random() * 0.7));
      l.y = [1, 2, 3, 4].map(() => H() * (0.15 + Math.random() * 0.7));
      l.vx = [1, 2, 3, 4].map(() => (Math.random() - 0.5) * 3.4);
      l.vy = [1, 2, 3, 4].map(() => (Math.random() - 0.5) * 3.4);
    });

    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(2.4, (now - last) / 16.7);
      last = now;
      // Fade the previous frame: this is what makes the ribbons look like
      // electric trails instead of a flickering polygon.
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(0,0,0,.22)";
      g.fillRect(0, 0, W(), H());
      g.globalCompositeOperation = "lighter";

      for (const l of lines) {
        for (let i = 0; i < 4; i++) {
          l.x[i] += l.vx[i] * dt;
          l.y[i] += l.vy[i] * dt;
          if (l.x[i] < 0) { l.x[i] = 0; l.vx[i] *= -1; }
          if (l.x[i] > W()) { l.x[i] = W(); l.vx[i] *= -1; }
          if (l.y[i] < 0) { l.y[i] = 0; l.vy[i] *= -1; }
          if (l.y[i] > H()) { l.y[i] = H(); l.vy[i] *= -1; }
        }
        l.hue = (l.hue + 0.35 * dt) % 360;
        // a soft outer glow plus a bright core: the "lightning" look
        for (const [width, alpha, light] of [[l.width * 2.0, 0.10, 45], [l.width * 1.15, 0.20, 62], [l.width * 0.62, 0.85, 82]] as const) {
          g.strokeStyle = `hsla(${l.hue}, 100%, ${light}%, ${alpha})`;
          g.lineWidth = width;
          g.lineJoin = "round";
          g.beginPath();
          g.moveTo(l.x[0], l.y[0]);
          for (let i = 1; i < 4; i++) g.lineTo(l.x[i], l.y[i]);
          g.closePath();
          g.stroke();
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const onResize = () => { g.setTransform(1, 0, 0, 1, 0, 0); size(); g.scale(dpr, dpr); g.fillStyle = "#000"; g.fillRect(0, 0, W(), H()); };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return <div className="screensaver"><canvas ref={ref} /></div>;
}


/* ============================================================ 3D Text */
const STARFIELD = 140;

export function Text3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  const cfg = useStore((s) => s.settings.ssText3D);
  const text = cfg.text || "Windows 7";
  const size = Math.max(14, Math.min(240, cfg.size || 72));
  const spin = Math.max(0, Math.min(100, cfg.spin ?? 40)) / 100;
  const surface = cfg.surface;
  const font = cfg.font || "Segoe UI Light";

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = () => cv.width / dpr;
    const H = () => cv.height / dpr;
    const resize = () => { cv.width = Math.round(window.innerWidth * dpr); cv.height = Math.round(window.innerHeight * dpr); };
    resize();
    const g = cv.getContext("2d")!;
    g.scale(dpr, dpr);

    const stars = Array.from({ length: STARFIELD }, () => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: Math.random(),
      s: Math.random(),
    }));

    // Pre-render the word (and its extrusion) once per size/font change.
    const face = document.createElement("canvas");
    const pad = 24;
    const fctx = face.getContext("2d")!;
    const faceFont = `300 ${size}px "${font}", "Segoe UI", Tahoma, sans-serif`;
    fctx.font = faceFont;
    const metrics = fctx.measureText(text);
    const tw = Math.ceil(metrics.width) + pad * 2;
    const th = Math.ceil(size * 1.7) + pad * 2;
    face.width = tw;
    face.height = th;
    fctx.font = faceFont;
    fctx.textBaseline = "middle";
    fctx.textAlign = "center";
    fctx.fillStyle = "#fff";
    fctx.fillText(text, tw / 2, th / 2);

    // extrusion: repeated offset copies, darker the deeper they go
    const depth = Math.round(size * 0.22);
    const extruded = document.createElement("canvas");
    extruded.width = tw;
    extruded.height = th;
    const ectx = extruded.getContext("2d")!;
    for (let i = depth; i > 0; i--) {
      ectx.globalAlpha = 1;
      ectx.drawImage(face, i * 0.55, i);
    }
    ectx.globalCompositeOperation = "source-in";
    const grad = ectx.createLinearGradient(0, 0, 0, th);
    if (surface === "texture") {
      grad.addColorStop(0, "#d6b06a");
      grad.addColorStop(0.45, "#8d6a34");
      grad.addColorStop(0.55, "#b8955a");
      grad.addColorStop(1, "#5b4220");
    } else if (surface === "solid") {
      grad.addColorStop(0, "#5a7590");
      grad.addColorStop(1, "#16223a");
    } else {
      grad.addColorStop(0, "#bcd6ee");
      grad.addColorStop(0.45, "#3f6c9e");
      grad.addColorStop(0.55, "#8fb6db");
      grad.addColorStop(1, "#1d3455");
    }
    ectx.fillStyle = grad;
    ectx.fillRect(0, 0, tw, th);

    // front face: the same colour ramp, lighter, with a specular highlight
    const front = document.createElement("canvas");
    front.width = tw;
    front.height = th;
    const nctx = front.getContext("2d")!;
    nctx.drawImage(face, 0, 0);
    nctx.globalCompositeOperation = "source-in";
    const fg = nctx.createLinearGradient(0, th * 0.25, 0, th * 0.75);
    if (surface === "texture") {
      fg.addColorStop(0, "#f6e3b8");
      fg.addColorStop(0.5, "#c9a35f");
      fg.addColorStop(1, "#7a5a28");
    } else if (surface === "solid") {
      fg.addColorStop(0, "#eef4fb");
      fg.addColorStop(0.5, "#9fb2c6");
      fg.addColorStop(1, "#4a5d73");
    } else {
      fg.addColorStop(0, "#ffffff");
      fg.addColorStop(0.35, "#cfe6fb");
      fg.addColorStop(0.55, "#7fb3e0");
      fg.addColorStop(1, "#27507d");
    }
    nctx.fillStyle = fg;
    nctx.fillRect(0, 0, tw, th);

    let angle = 0;
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = "#000";
      g.fillRect(0, 0, W(), H());

      // the starfield drifts towards the viewer
      for (const st of stars) {
        st.z -= 0.0022 * dt;
        if (st.z <= 0.02) { st.z = 1; st.x = Math.random() * 2 - 1; st.y = Math.random() * 2 - 1; }
        const px = W() / 2 + (st.x / st.z) * W() * 0.16;
        const py = H() / 2 + (st.y / st.z) * H() * 0.16;
        if (px < -20 || px > W() + 20 || py < -20 || py > H() + 20) continue;
        const a = Math.min(1, (1 - st.z) * 1.5) * 0.85;
        g.fillStyle = `rgba(${210 + st.s * 40}, ${225 + st.s * 25}, 255, ${a})`;
        g.fillRect(px, py, 1.4, 1.4);
      }

      angle += 0.006 * dt * (0.3 + spin * 1.7);
      // the word floats in place with a very slow drift (~6 s period)
      const bob = Math.sin(now / 3000) * 6;
      const persp = 0.35;
      const cos = Math.cos(angle);
      // A simple 3D box rotation: the word turns about its vertical axis and the
      // near side is drawn a little larger, which reads as real depth.
      g.save();
      g.translate(W() / 2, H() / 2 + bob);
      const sk = Math.sin(angle) * persp;
      g.transform(cos * 1, 0, sk, 1, 0, 0);
      const scale = 1 + Math.abs(Math.sin(angle)) * 0.04;

      // reflection under the word
      if (surface === "reflective") {
        g.save();
        g.globalAlpha = 0.22;
        g.translate(0, th * 0.34);
        g.scale(scale, -0.55 * scale);
        const rx = -tw / 2;
        const ry = -(depth + 6);
        g.drawImage(extruded, rx, ry);
        g.drawImage(front, rx - depth * 0.55, ry - depth);
        g.restore();
      }

      g.globalAlpha = 1;
      g.drawImage(extruded, -tw / 2 - depth * 0.55, -th / 2 - depth);
      g.drawImage(front, -tw / 2, -th / 2);
      g.restore();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onResize = () => { resize(); };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [text, size, spin, surface, font]);
  return <div className="screensaver"><canvas ref={ref} /></div>;
}




/* ============================================================ Bubbles
 * Windows 7's Bubbles draws translucent spheres that rise, wobble and have a
 * highlight plus a darker rim, over a black field. The Screen Saver Settings
 * dialog exposes Count, Size and Shadow (and, before Vista, the colours); the
 * art here reads those settings so the preview matches what the user set.
 */
export function Bubbles() {
  const cfg = useStore((s) => s.settings.ssBubbles);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { cv.width = Math.round(window.innerWidth * dpr); cv.height = Math.round(window.innerHeight * dpr); };
    resize();
    const g = cv.getContext("2d")!;
    const W = () => cv.width;
    const H = () => cv.height;
    type B = { x: number; y: number; r: number; v: number; ph: number; c: string };
    const spawn = (): B => ({
      x: Math.random() * W(),
      y: H() + Math.random() * H() * 0.5,
      r: (cfg.size || 60) * dpr * (0.45 + Math.random() * 0.8),
      v: (0.4 + Math.random() * 1.1) * dpr,
      ph: Math.random() * Math.PI * 2,
      c: cfg.colors[Math.floor(Math.random() * cfg.colors.length)] || "#8fd0ff",
    });
    const bubbles: B[] = Array.from({ length: Math.max(3, cfg.count) }, spawn);
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.7);
      last = now;
      g.fillStyle = "#000";
      g.fillRect(0, 0, W(), H());
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        b.y -= b.v * dt;
        b.ph += 0.03 * dt;
        const x = b.x + Math.sin(b.ph) * b.r * 0.25;
        if (b.y + b.r < 0) { bubbles[i] = spawn(); continue; }
        // faint rim, translucent body, specular highlight — three arcs
        if (cfg.shadow) {
          const sh = g.createRadialGradient(x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.1, x, b.y, b.r);
          sh.addColorStop(0, hexA(b.c, 0.55));
          sh.addColorStop(0.62, hexA(b.c, 0.12));
          sh.addColorStop(1, hexA(b.c, 0.02));
          g.fillStyle = sh;
          g.beginPath(); g.arc(x, b.y, b.r, 0, 7); g.fill();
        }
        g.strokeStyle = hexA(b.c, 0.5);
        g.lineWidth = Math.max(1, b.r * 0.05);
        g.beginPath(); g.arc(x, b.y, b.r * 0.96, 0, 7); g.stroke();
        g.fillStyle = "rgba(255,255,255,.85)";
        g.beginPath(); g.ellipse(x - b.r * 0.34, b.y - b.r * 0.36, b.r * 0.20, b.r * 0.13, -0.6, 0, 7); g.fill();
        g.fillStyle = "rgba(255,255,255,.35)";
        g.beginPath(); g.arc(x + b.r * 0.3, b.y + b.r * 0.34, b.r * 0.09, 0, 7); g.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onR = () => resize();
    window.addEventListener("resize", onR);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onR); };
  }, [cfg.count, cfg.size, cfg.shadow, cfg.colors]);
  return <div className="screensaver"><canvas ref={ref} /></div>;
}

/** "#rrggbb" + alpha → rgba() */
function hexA(hex: string, a: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ============================================================ Ribbons
 * The "Ribbons" saver: coloured streamers that curl across the screen with a
 * persistent trailing fade. Settings are the number of ribbons and how quickly
 * the trail decays (Windows calls it "trail length").
 */
export function Ribbons() {
  const cfg = useStore((s) => s.settings.ssRibbons);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { cv.width = Math.round(window.innerWidth * dpr); cv.height = Math.round(window.innerHeight * dpr); };
    resize();
    const g = cv.getContext("2d")!;
    let t = 0;
    const pal = ["#ff5ea8", "#ffd23f", "#4fd1ff", "#8affa1", "#c58bff", "#ff8a5c", "#5ce0d0", "#ff6b6b"];
    let raf = 0;
    const draw = () => {
      t += 0.006;
      g.fillStyle = `rgba(0,0,0,${cfg.trail})`;
      g.fillRect(0, 0, cv.width, cv.height);
      g.lineCap = "round";
      for (let k = 0; k < cfg.count; k++) {
        const hue = (t * 90 + k * (360 / cfg.count)) % 360;
        g.strokeStyle = `hsla(${hue},95%,62%,.85)`;
        g.lineWidth = (2.5 + (k % 3) * 1.7) * dpr;
        g.beginPath();
        const amp = cv.height * (0.18 + 0.05 * ((k * 7) % 4));
        const speed = 1.4 + (k % 4) * 0.35;
        for (let x = -20; x <= cv.width + 20; x += 14) {
          const y = cv.height / 2
            + Math.sin(x / 150 + t * speed * 2 + k) * amp
            + Math.sin(x / 61 - t * 3.1 + k * 2) * amp * 0.24;
          if (x === -20) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    const onR = () => resize();
    window.addEventListener("resize", onR);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onR); };
  }, [cfg.count, cfg.trail]);
  return <div className="screensaver"><canvas ref={ref} /></div>;
}

/* ============================================================ Photos
 * Windows' "Photos" saver shows the Pictures library one picture at a time,
 * centred on black, with an optional shuffle and a slide interval from the
 * Settings dialog. Windows 7 accepts PNG/JPG/GIF/BMP here.
 */
export function Photos() {
  const every = useStore((s) => s.settings.ssPhotos.every);
  const shuffle = useStore((s) => s.settings.ssPhotos.shuffle);
  const fs = useStore((s) => s.fs);
  const pics = useMemo(
    () => children("pics", fs).filter((n) => !n.trash && n.content?.startsWith("data:image")).map((n) => ({ id: n.id, name: n.name, src: n.content! })),
    [fs]
  );
  const [i, setI] = useState(0);
  useEffect(() => {
    if (pics.length < 2) return;
    const iv = setInterval(() => setI((x) => (shuffle ? Math.floor(Math.random() * pics.length) : (x + 1) % pics.length)), Math.max(1, every) * 1000);
    return () => clearInterval(iv);
  }, [pics.length, every, shuffle]);
  const p = pics[i % Math.max(1, pics.length)];
  return (
    <div className="screensaver ss-photos">
      {p ? (
        <>
          <div className="ss-photo" style={{ backgroundImage: `url("${p.src}")` }} />
          <div className="ss-photo-cap">{p.name}</div>
        </>
      ) : (
        <div className="ss-photo-empty">The Pictures library has no pictures to show. Open Pictures and add a photo, or pick another screen saver.</div>
      )}
    </div>
  );
}

/* ================================================== BlueScreen (.scr)
 * The Sysinternals BlueScreen screen saver, which Microsoft still publishes:
 * it "authentically mimics a BSOD" and "simulates startup screens seen during
 * a system boot", cycling between them every 15 seconds, and takes /s /c /p
 * (and, in the real .scr, reflects the machine's own build, drivers and RAM).
 *
 * This is the same idea in the simulator: a genuine Windows 7 stop screen
 * built from the selected stop code, the loaded drivers (from the kernel's own
 * DRIVER table) and the machine's memory, followed by an optional simulated
 * cold boot with the Windows 7 "Starting Windows" splash and a CHKDSK pass, so
 * the prank is indistinguishable from a real crash until the mouse moves.
 */
export function BlueScreenSaver() {
  const cfg = useStore((s) => s.settings.ssBsod);
  const [phase, setPhase] = useState<"bsod" | "boot" | "chkdsk">("bsod");
  const [code, setCode] = useState<string>(() => pickStop(cfg.stop));
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;
  const events = useMemo(() => getEvents().slice(0, 3), []);
  const drivers = useMemo(() => ["ntoskrnl.exe", "hal.dll", "ntfs.sys", "nvstor.sys", "dxgkrnl.sys", "ndis.sys", "tcpip.sys", "audiosrv.sys"], []);
  /* the cycle: blue screen (with a live dump counter) → optional boot/chkdsk.
     The counter is keyed to the current screen, so a fresh stop code starts
     again at 0 without a synchronous setState in the effect. */
  const cycleKey = code + phase;
  const [dc, setDc] = useState({ k: "", v: 0 });
  useEffect(() => {
    const iv = setInterval(() => setDc((d) => (d.k === cycleKey ? { k: cycleKey, v: Math.min(100, d.v + Math.ceil(Math.random() * 7)) } : { k: cycleKey, v: 1 })), 260);
    return () => clearInterval(iv);
  }, [cycleKey]);
  const dump = dc.k === cycleKey ? dc.v : 0;

  useEffect(() => {
    const ms = cfg.cycle * 1000;
    const t = setTimeout(() => {
      if (phase === "bsod") {
        if (cfg.simulateBoot) setPhase("boot");
        else setCode(pickStop(cfg.stop));
      } else if (phase === "boot") setPhase("chkdsk");
      else { setPhase("bsod"); setCode(pickStop(cfg.stop)); }
    }, phase === "bsod" ? ms : phase === "boot" ? 3200 : Math.max(2500, ms * 0.4));
    return () => clearTimeout(t);
  }, [phase, cfg.cycle, cfg.simulateBoot, cfg.stop]);

  const info = BUGCHECKS[code as keyof typeof BUGCHECKS];
  const params = useMemo(() => {
    // deterministic-looking "arguments" derived from the stop code, the way the
    // real screen prints four of the crash's parameters
    let h = 0;
    for (const ch of code) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    return [0, 1, 2, 3].map((i) => "0x" + (((h >>> (i * 3)) ^ (h * (i + 3))) >>> 0).toString(16).toUpperCase().padStart(8, "0"));
  }, [code]);

  if (phase !== "bsod") {
    return (
      <div className="screensaver ss-bs-boot">
        {phase === "boot" ? (
          <>
            <div className="ss-bs-flag">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</div>
            <div className="ss-bs-starting">Starting Windows</div>
            <div className="ss-bs-copy">© Microsoft Corporation</div>
          </>
        ) : (
          <pre className="ss-bs-chkdsk">{`Checking file system on C:
The type of the file system is NTFS.
Volume label is OS.

One of your disks needs to be checked for consistency. You
may cancel the disk check, but it is strongly recommended
that you continue.

Windows will now check the disk.                         `}

  {`${Math.min(100, dump)} percent complete.`}

{`CHKDSK is verifying files (stage 1 of 3)...
  ${Math.round(dump * 1.7)} file records processed.
CHKDSK is verifying indexes (stage 2 of 3)...
  ${Math.round(dump * 2.1)} index entries processed.
CHKDSK is verifying security descriptors (stage 3 of 3)...
  ${Math.round(dump * 1.4)} file SDs/SIDs processed.
Windows is verifying free space...
  ${Math.round(dump * 3)} free clusters processed.`}</pre>
        )}
      </div>
    );
  }
  return (
    <div className="screensaver ss-bsod" aria-label="Simulated bug check">
      <div className="bsod-inner bsod-win7 ss-bs-inner">
        <p>A problem has been detected and Windows has been shut down to prevent damage to your computer.</p>
        <p className="ss-bs-title">{info?.title || "UNKNOWN_STOP"}</p>
        <p>If this is the first time you&apos;ve seen this Stop error screen, restart your computer. If this screen appears again, follow these steps:</p>
        <p>Check to make sure any new hardware or software is properly installed. If this is a new installation, ask your hardware or software manufacturer for any Windows updates you might need.</p>
        <p>If problems continue, disable or remove any newly installed hardware or software. Disable BIOS memory options such as caching or shadowing. If you need to use Safe Mode to remove or disable components, restart your computer, press F8 to select Advanced Startup Options, and then select Safe Mode.</p>
        <p>Technical information:</p>
        <p className="ss-bs-stop">*** STOP: {code} ({params.join(", ")})</p>
        <p className="ss-bs-stop">*** {drivers[0]} - Address {params[0]} base at {params[1]}, DateStamp 4a5bc14f</p>
        <p>Collecting data for crash dump ...</p>
        <p>Initializing disk for crash dump ...</p>
        <p>Beginning dump of physical memory.</p>
        <p>Dumping physical memory to disk: {Math.min(100, dump)}</p>
        {dump >= 100 && <p>Physical memory dump complete. Contact your system admin or technical support group for further assistance.</p>}
        <p className="ss-bs-meta">
          {mem * 1024} MB of RAM · {drivers.length} drivers listed · {events.length} recent system event(s) on this PC
        </p>
      </div>
      {cfg.restart && <div className="ss-bs-hint">Simulated restart in {cfg.cycle}s — the mouse or any key ends the screen saver</div>}
    </div>
  );
}

/** pick a stop code for the saver: the configured one, or a rotating random one */
let lastStop = "";
function pickStop(pref: string) {
  const codes = Object.keys(BUGCHECKS);
  if (pref && pref !== "random" && BUGCHECKS[pref as keyof typeof BUGCHECKS]) return pref;
  const pool = codes.filter((c) => c !== lastStop);
  lastStop = pool[Math.floor(Math.random() * pool.length)];
  return lastStop;
}
