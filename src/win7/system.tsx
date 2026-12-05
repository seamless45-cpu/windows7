"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStore, setState, getState, login, restart, shutdown, sleep, wake, lock, children, bugCheck, reboot, lsGet, focusWin, resumeFromHibernate, hibernate, cancelSecureAttention, secureAttention, logoff, openApp, openCP, workArea, type Win } from "./store";
import { WindowThumb } from "./ui";
import { Icon, appIcon } from "./icons";
import { BootAnimation } from "./BootAnimation";
import { COMPONENTS } from "./appmap";
import { bootKernel, BOOT_STAGES, BUGCHECKS, logEvent } from "./kernel";
import { StopScreen } from "./bsod";
import { userPic } from "./data";
import { WALLPAPERS } from "./data";
import { playSys, startBlueScreenStutter, stopBlueScreenStutter, isCrashing } from "./sound";
import { Mystify, Text3D, Bubbles, Ribbons, Photos, BlueScreenSaver } from "./Screensavers";
import { LightningTapTap } from "./apps/Lightning";
import { useAutoFocus } from "./softKeyboard";

/* Windows 7's logon screen does not use the desktop wallpaper: it uses the
   minimal streak-and-grass backdrop Anderson and Attkisson drew alongside
   Harmony, with the flag removed. */
const LOGIN_BG = (WALLPAPERS.find((w) => w.key === "logon") || WALLPAPERS[0]).css;

/**
 * Windows 7's indeterminate progress ring: eight small beads light up in
 * sequence and rotate as a group, then the whole ring sweeps around every
 * ~1.3 s. It is the same indicator on "Welcome", "Shutting down", the logon
 * screen and every dialog that has no determinate progress.
 */
function Spinner({ size = 32, label }: { size?: number; label?: string }) {
  const r = size / 2;
  return (
    <div className="w7-spinner" style={{ width: size, height: size }} role="status" aria-label={label || "Working"}>
      <svg viewBox="0 0 32 32" width={size} height={size}>
        <g className="w7-spinner-ring">
          {Array.from({ length: 8 }, (_, i) => (
            <circle
              key={i}
              cx="16"
              cy="16"
              r={2.05}
              fill="#fff"
              className="w7-spinner-bead"
              style={{ animationDelay: `${i * 0.09}s`, transform: `rotate(${i * 45}deg) translateY(-10.5px)`, transformOrigin: "16px 16px" }}
            />
          ))}
        </g>
      </svg>
      {label && <span className="w7-spinner-label">{label}</span>}
      {void r}
    </div>
  );
}

/**
 * Windows 7's boot screen. The black screen with "Starting Windows" and the
 * four balls of light is what the OS shows; underneath it the kernel is really
 * initialising, so the boot reports the stage it is in (winload, ntoskrnl,
 * smss, wininit, services, winlogon) in the corner and can genuinely fail — a
 * driver that does not load produces a bug check instead of the logon screen.
 * "Resuming Windows" is shown when waking from hibernate.
 */
export function BootScreen({ text, copy = "© Microsoft Corporation" }: { text?: string; copy?: string }) {
  const broken = useStore((s) => s.brokenDriver);
  const safeMode = useStore((s) => s.safeMode);
  const resuming = useStore((s) => s.power === "resuming");
  /* Windows 7 shows "Resuming Windows" when winresume restored hiberfil.sys and
     "Starting Windows" on a cold boot. */
  const label = text ?? (resuming ? "Resuming Windows" : "Starting Windows");

  const result = useMemo(() => bootKernel({ safeMode, brokenDriver: broken || undefined }), [safeMode, broken]);

  useEffect(() => {
    if (result.ok) return;
    // the machine bug-checks partway through the boot
    const stop = result.stop!;
    const t = setTimeout(() => bugCheck(stop, result.failed?.file), 2400);
    return () => clearTimeout(t);
  }, [result]);

  /*
   * What the screen actually is.
   *
   * It used to also print a live kernel readout in the corner — the winload /
   * ntoskrnl / smss stage and its last log line — on the theory that the boot
   * should show the kernel "really" starting. Retail Windows 7 does not do
   * that: the screen is the flag, "Starting Windows", and the copyright line,
   * and nothing else. The readout made the simulator look like a debug build,
   * which is not the thing being simulated. The kernel still runs — the stage
   * list still decides whether the boot succeeds and which driver fails — it
   * just is not drawn over the logo.
   *
   * Clicking the screen used to jump straight to the logon screen, which made
   * the boot skippable in a way the real one is not. The boot now lasts as long
   * as the boot lasts; `PowerScreens` owns the timer that ends it.
   */
  return (
    <div className="boot" aria-busy={result.ok}>
      <BootAnimation />
      <div className="boot-text">{label}</div>
      {resuming && <div className="boot-resume">Resuming from hibernation</div>}
      {safeMode && <div className="boot-safe">Safe Mode</div>}
      <div className="boot-copy">{copy}</div>
    </div>
  );
}

export function LoginScreen({ locked }: { locked?: boolean }) {
  const settings = useStore((s) => s.settings);
  const [sel, setSel] = useState<string | null>(locked ? settings.currentUser : null);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(false);
  const [menu, setMenu] = useState(false);
  const pwRef = useAutoFocus<HTMLInputElement>();
  const users = locked ? settings.users.filter((u) => u.name === settings.currentUser) : settings.users;
  const attempt = (name: string) => {
    const u = settings.users.find((x) => x.name === name);
    if (!u) return;
    if (u.pass && u.pass !== pw) {
      setErr(true);
      return;
    }
    setPw("");
    setErr(false);
    if (locked) setState({ power: "desktop" });
    else login(name);
  };
  const pick = (name: string) => {
    const u = settings.users.find((x) => x.name === name)!;
    if (u.pass) setSel(name);
    else attempt(name);
  };
  return (
    <div className="login" style={{ background: LOGIN_BG, backgroundSize: "cover" }} onClick={() => setMenu(false)}>
      <div className="login-shade" />
      <div className="login-center">
        {sel ? (
          <div className="login-user big">
            <img src={userPic(settings.users.find((u) => u.name === sel)?.pic || "flower")} alt="" />
            <div className="login-name">{sel}</div>
            <div className="login-pw">
              <input type="password" ref={pwRef} placeholder="Password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(false); }} onKeyDown={(e) => e.key === "Enter" && attempt(sel)} />
              <button onClick={() => attempt(sel)}>➜</button>
            </div>
            {err && <div className="login-err">The user name or password is incorrect.</div>}
            <a onClick={() => { setSel(null); setPw(""); setErr(false); if (locked) setState({ power: "login" }); }}>Switch user</a>
          </div>
        ) : (
          <div className="login-users">
            {users.map((u) => (
              <div key={u.name} className="login-user" onClick={() => pick(u.name)}>
                <img src={userPic(u.pic)} alt="" />
                <div className="login-name">{u.name}</div>
                <div className="login-sub">{u.pass ? "Password protected" : u.admin ? "Administrator" : "Guest"}{locked ? " — Locked" : ""}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="login-brand"><Icon name="flag" size={40} /><span>Windows<sup>7</sup> <em>Ultimate</em></span></div>
      <div className="login-power" onClick={(e) => e.stopPropagation()}>
        <button className="sm-shut" onClick={() => shutdown()}>Shut down</button>
        <button className="sm-arrow" onClick={() => setMenu(!menu)}>▶</button>
        {menu && (
          <div className="ctx login-menu">
            <div className="ctx-item" onClick={() => restart()}><span className="ctx-check" /><span className="ctx-label">Restart</span></div>
            <div className="ctx-item" onClick={() => sleep()}><span className="ctx-check" /><span className="ctx-label">Sleep</span></div>
            {/* the logon screen's power menu lists Hibernate only while the
                hiberfile exists, exactly like the Start menu's */}
            {settings.power.hibernate && (
              <div className="ctx-item" onClick={() => hibernate()}><span className="ctx-check" /><span className="ctx-label">Hibernate</span></div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The Windows 7 bug check screen. It prints the stop code and the driver that
 * failed, waits for a click, then reboot the machine — which is exactly what
 * the real screen does after the dump completes.
 */
export function BlueScreenOfDeath() {
  const crash = useStore((s) => s.crash);
  // these two options live in Control Panel and in the BSOD simulator
  const showCount = typeof window === "undefined" ? true : lsGet("win7.bsod.countdown", true);
  const writeDump = typeof window === "undefined" ? true : lsGet("win7.bsod.dump", true);
  const mem = typeof navigator === "undefined" ? 8192 : ((navigator as unknown as { deviceMemory?: number }).deviceMemory || 8) * 1024;
  /* The real Windows 7 bug check prints the paragraph block, a blank line, the
     stop-code title, more paragraphs, "Technical information:", the STOP line
     with four parameters, the failing module with its base address and date
     stamp, and then the dump progress. Nothing is truncated — the screen is
     exactly as tall as the text it prints. */
  const [phase, setPhase] = useState<"collect" | "dump">("collect");
  const [pct, setPct] = useState(0);
  useEffect(() => {
    // The crash already froze the buffer in `bugCheck()` — before the store
    // changed hands, so the fragment is from the sound that was playing at the
    // instant of the stop rather than from whatever the stop screen happened to
    // start. This only re-arms the loop if the screen was entered another way
    // (a restored session, a replayed crash), and owns the teardown.
    if (!isCrashing()) startBlueScreenStutter();
    return () => stopBlueScreenStutter();
  }, []);
  /*
   * The real sequence, at the real speed. Windows 7 desktop builds show a
   * progress counter that climbs to 100 over several tens of seconds; the
   * simulator used to jump 4% every 55 ms, so the whole dump finished in under
   * a second and a half and read as a fake progress bar rather than as a machine
   * dying. This is a stopping screen, not an animation: the counter is slow, and
   * the dump lines appear one at a time behind it.
   *
   * It is one interval and one timeout — no `requestAnimationFrame`, no layout
   * thrash, nothing that costs frames while the machine is "frozen".
   */
  useEffect(() => {
    if (!writeDump) return;
    const a = setTimeout(() => setPhase("dump"), 1200);
    /* ~1% every 160 ms: about sixteen seconds to 100, which is the order of
       magnitude of a real memory dump on a desktop */
    const iv = setInterval(() => setPct((n) => (n >= 100 ? 100 : n + 1)), 160);
    return () => { clearTimeout(a); clearInterval(iv); };
  }, [writeDump]);
  if (!crash) return null;
  /* A crash may carry a stop code this build has no description for (a code
     from the simulator, or a crash replayed from an older save): StopScreen
     resolves it through kernel.stopInfo, which never returns undefined. */
  const dumpMb = Math.round(mem * 0.91);
  return (
    <div className="bsod" onClick={() => reboot()} title="Click to restart">
      {/* the same block the screen saver and the simulator print */}
      <div className="bsod-inner-frame">
        <StopScreen stop={crash.stop} driver={crash.driver} params={crash.params} pct={pct} showDump={writeDump && phase === "dump"} />
        {showCount && writeDump && pct >= 100 && (
          <p className="bsod-count">Your machine will restart in <Countdown /> seconds. Dump size: {dumpMb} MB of {mem} MB.</p>
        )}
        {showCount && !writeDump && (
          <p className="bsod-count">Your machine will restart in <Countdown /> seconds.</p>
        )}
      </div>
    </div>
  );
}

function Countdown() {
  const [n, setN] = useState(5);
  useEffect(() => {
    if (n <= 0) {
      reboot();
      return;
    }
    const t = setTimeout(() => setN((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [n]);
  return <b>{n}</b>;
}
export function BlueScreen({ text }: { text: string }) {
  return (
    <div className="login blue" style={{ background: LOGIN_BG, backgroundSize: "cover" }}>
      <div className="login-shade" />
      <div className="blue-msg">
        <Spinner />
        <div>{text}</div>
      </div>
    </div>
  );
}

/**
 * Ctrl+Alt+Del — the Windows Security screen.
 *
 * A secure desktop, not a dialog: Windows replaces the entire session with a
 * monochrome field and a column of six commands. The window list, the taskbar
 * and every menu are unreachable while it is up, and Cancel puts you back
 * exactly where you pressed it from.
 *
 * `Switch user` and `Change a password` are the two that Windows shows even on
 * the logon screen; on the logon screen the session commands (Lock, Log off,
 * Task Manager) are not offered, because there is no session yet.
 */
function SecurityScreen() {
  const from = useStore((s) => s.secureFrom);
  const onSession = from === "desktop";
  const user = useStore((s) => s.settings.currentUser);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); cancelSecureAttention(); } };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const items: { label: string; icon: string; run?: () => void; disabled?: boolean }[] = [
    /* Task Manager is the one command that is *not* disabled on a locked
       machine in Windows 7 — it is how you find out what is wedged. */
    { label: "Lock this computer", icon: "lock", run: onSession ? () => { cancelSecureAttention(); lock(); } : undefined, disabled: !onSession },
    { label: "Switch user", icon: "user", run: () => { cancelSecureAttention(); setState({ power: "login" }); } },
    { label: "Log off", icon: "logoff", run: onSession ? () => { cancelSecureAttention(); logoff(); } : undefined, disabled: !onSession },
    { label: "Change a password…", icon: "key", run: () => { cancelSecureAttention(); openCP("users"); } },
    { label: "Start Task Manager", icon: "taskmgr", run: onSession ? () => { cancelSecureAttention(); openApp("taskmgr"); } : undefined, disabled: !onSession },
    { label: "Cancel", icon: "cancel", run: cancelSecureAttention },
  ];
  return (
    <div className="winsec" onMouseDown={(e) => { if (e.target === e.currentTarget) cancelSecureAttention(); }}>
      <div className="winsec-field" aria-hidden="true">
        <span className="winsec-vista" />
      </div>
      <div className="winsec-panel" role="dialog" aria-modal="true" aria-label="Windows Security">
        <div className="winsec-flag" aria-hidden="true"><Icon name="flag" size={40} /></div>
        <div className="winsec-body">
          <div className="winsec-user">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={userPic(user)} alt="" />
            <div>
              <b>{user}</b>
              <span>{onSession ? "This computer" : "Windows 7"}</span>
            </div>
          </div>
          <div className="winsec-list">
            {items.map((it) => (
              <button key={it.label} className="winsec-item" disabled={it.disabled} onClick={it.run}>
                <span className="winsec-ico"><Icon name={it.icon} size={18} /></span>
                <span>{it.label}</span>
              </button>
            ))}
          </div>
          <p className="winsec-note">Press Ctrl+Alt+Delete again, or Escape, to return.</p>
        </div>
      </div>
    </div>
  );
}

export function PowerScreens() {
  const power = useStore((s) => s.power);
  const user = useStore((s) => s.settings.currentUser);
  useEffect(() => {
    if (power !== "boot" && power !== "resuming") return;
    // The boot screen runs the real kernel log; the secure logon appears when
    // the kernel and the session manager have finished, ~5 s in. A driver
    // failure shows a bug check instead and never reaches this timer.
    const { brokenDriver, safeMode } = getState();
    const res = bootKernel({ safeMode, brokenDriver: brokenDriver || undefined });
    if (!res.ok) return;
    // A resume replays winresume and the driver image from hiberfil.sys, so it
    // is quicker than a cold boot and drops straight to the logon screen.
    const resume = power === "resuming";
    const t = setTimeout(() => {
      logEvent("Information", "Microsoft-Windows-Kernel-General", 12, "The operating system started at system time " + new Date().toLocaleString() + ".", "System");
      if (resume) logEvent("Information", "Microsoft-Windows-Kernel-Power", 107, "The system has resumed from hibernation.", "System");
      if (res.failed) logEvent("Error", "Service Control Manager", 7000, `The ${res.failed.display} service failed to start due to the following error: The system cannot find the file specified.`, "System");
      setState({ power: "login", hibernated: false });
    }, resume ? 3000 : 5200);
    return () => clearTimeout(t);
  }, [power]);
  useEffect(() => {
    if (power !== "sleep") return;
    const w = () => wake();
    const t = setTimeout(() => {
      window.addEventListener("keydown", w, { once: true });
      window.addEventListener("pointerdown", w, { once: true });
    }, 600);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", w);
      window.removeEventListener("pointerdown", w);
    };
  }, [power]);
  switch (power) {
    case "boot": return <BootScreen />;
    case "resuming": return <BootScreen />;
    case "bsod": return <BlueScreenOfDeath />;
    case "login": return <LoginScreen />;
    case "locked": return <LoginScreen locked />;
    case "welcome": return <BlueScreen text="Welcome" />;
    case "shuttingdown": return <BlueScreen text="Shutting down" />;
    case "restarting": return <BlueScreen text="Restarting" />;
    case "logoff": return <BlueScreen text="Logging off" />;
    case "lockedsecure": return <SecurityScreen />;
    case "sleep":
      return <div className="blackout sleep"><span>Sleeping… move the mouse or press a key to wake the computer.</span></div>;
    case "hibernating":
      return (
        <div className="blackout hibernate" onClick={() => resumeFromHibernate()} title="Press the power button to resume">
          <div className="hib-moon" aria-hidden="true" />
          <span>Hibernating… the session is being saved to hiberfil.sys and the computer is powering off.</span>
          <button className="power-btn" title="Power on and resume"><svg width="40" height="40" viewBox="0 0 48 48"><path d="M24 8v16M14 14a15 15 0 1 0 20 0" stroke="#5a6" strokeWidth="4" fill="none" strokeLinecap="round" /></svg></button>
        </div>
      );
    case "off":
      return (
        <div className="blackout off" onClick={() => (getState().hibernated ? resumeFromHibernate() : setState({ power: "boot" }))}>
          <button className="power-btn" title="Power on"><svg width="40" height="40" viewBox="0 0 48 48"><path d="M24 8v16M14 14a15 15 0 1 0 20 0" stroke="#5a6" strokeWidth="4" fill="none" strokeLinecap="round" /></svg></button>
          <span>The computer is off. Click the power button to start again{getState().hibernated ? " and resume the saved session" : ""}.</span>
        </div>
      );
    default:
      void user;
      return null;
  }
}

export { lock };

/* ------------------------------------------------------------- Alt+Tab */

/**
 * A thumbnail preview of a window's content for the Alt+Tab switcher.
 *
 * The picture is a clone of the live window's DOM (see `WindowThumb`), not a
 * second copy of the application. Mounting the app component here — which is
 * what this used to do — meant every Alt+Tab started a fresh instance of every
 * open program in the frame the switcher appeared: a new Media Player, a new
 * Explorer, their effects, their timers. That is the Alt+Tab hitch, and it also
 * made the thumbnails show freshly-opened apps rather than the state the
 * windows were actually in.
 */
function WinThumb({ win, selected, onSelect, onPeekStart, onPeekEnd }: { win: Win; selected: boolean; onSelect: () => void; onPeekStart: () => void; onPeekEnd: () => void }) {
  const [peek, setPeek] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wa = workArea(getState());
  const w = win.max ? wa.w : win.w;
  const h = win.max ? wa.h : win.h;

  const startPeek = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setPeek(true);
      onPeekStart();
    }, 1000); // Windows 7 default Aero Peek delay on Alt+Tab thumbnail
  };

  const stopPeek = () => {
    if (timer.current) clearTimeout(timer.current);
    if (peek) { setPeek(false); onPeekEnd(); }
  };

  return (
    <div
      className={"alttab-item" + (selected ? " sel" : "") + (peek ? " peek" : "")}
      onPointerEnter={startPeek}
      onPointerLeave={stopPeek}
      onClick={onSelect}
    >
      <div className="alttab-thumb">
        <div className="alttab-thumb-frame">
          <div className="alttab-thumb-client">
            <WindowThumb id={win.id} w={w} h={h} maxW={150} maxH={112} className="thumb-host alttab-shot" />
          </div>
        </div>
      </div>
      <div className="alttab-title">{win.title}</div>
    </div>
  );
}

export function AltTab() {
  const a = useStore((s) => s.altTab);
  const windows = useStore((s) => s.windows);
  /* Hooks come before the early return: AltTab renders on every alt-tab, and a
     hook that is skipped on the null pass changes the hook order between
     renders, which React rejects as soon as the switcher opens twice. */
  const [peekWinId, setPeekWinId] = useState<string | null>(null);
  if (!a) return null;
  const list = a.ids.map((id) => windows.find((w) => w.id === id)).filter(Boolean);
  const cur = list[a.idx % Math.max(1, list.length)];

  const select = (id: string) => {
    setState({ altTab: null, peek: null });
    focusWin(id);
  };

  const startPeek = (id: string) => {
    setPeekWinId(id);
    setState({ peek: id });
  };

  const endPeek = () => {
    setPeekWinId(null);
    setState({ peek: null });
  };

  const isPeeking = peekWinId !== null;

  return (
    <div className={`alttab${isPeeking ? " peek-active" : ""}`}>
      <div className="alttab-box">
        <div className="alttab-row">
          {list.map((w, i) => {
            const id = w!.id;
            const selected = i === a.idx % list.length;
            return (
              <WinThumb
                key={id}
                win={w!}
                selected={selected}
                onSelect={() => select(id)}
                onPeekStart={() => startPeek(id)}
                onPeekEnd={endPeek}
              />
            );
          })}
        </div>
        <div className="alttab-title">{cur?.title}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- events */
/**
 * Full-screen events a program can start and only its own bubble can end.
 * They sit above the desktop and the taskbar (so nothing is clickable behind
 * them) but below the screen saver and the power screens.
 */
export function EventLayer() {
  const ev = useStore((s) => s.event);
  if (!ev) return null;
  return (
    <div className="event-layer" aria-label="Lightning Tap Tap">
      <LightningTapTap win={{ id: "event", app: "lightning", title: "Lightning Tap Tap", x: 0, y: 0, w: 0, h: 0, min: false, max: false, z: 0, props: {} }} />
    </div>
  );
}

/* --------------------------------------------------------- Screensaver */
export function Screensaver() {
  const on = useStore((s) => s.screensaverOn);
  const kind = useStore((s) => s.settings.screensaver);
  const settings = useStore((s) => s.settings);
  /* Windows' .scr contract: the saver runs full-screen, any mouse move, click,
     key or wheel dismisses it, and with "On resume, display logon screen" the
     session goes to the logon screen rather than straight back to the desktop. */
  useEffect(() => {
    if (!on) return;
    const off = () => {
      setState({ screensaverOn: false });
      const st = getState();
      if (st.settings.ssPassword && st.power === "desktop") lock();
    };
    const t = setTimeout(() => {
      window.addEventListener("pointerdown", off, { once: true });
      window.addEventListener("keydown", off, { once: true });
      window.addEventListener("pointermove", off, { once: true });
      window.addEventListener("wheel", off, { once: true });
    }, 500);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", off);
      window.removeEventListener("keydown", off);
      window.removeEventListener("pointermove", off);
      window.removeEventListener("wheel", off);
    };
  }, [on]);
  if (!on || kind === "none") return null;
  const frame = (child: React.ReactNode) => <div className="screensaver-frame">{child}</div>;
  switch (kind) {
    case "mystify":
    case "mystify2":
      return frame(<Mystify />);
    case "text3d":
      return frame(<Text3D />);
    case "bubbles":
      return frame(<Bubbles />);
    case "ribbons":
      return frame(<Ribbons />);
    case "photos":
      return frame(<Photos />);
    case "bluescreen":
      return frame(<BlueScreenSaver />);
    case "blank":
    default:
      return frame(<div className="ss-blank" />);
  }
  void settings;
}
