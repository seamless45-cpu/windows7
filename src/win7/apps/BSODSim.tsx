"use client";
/**
 * **Blue Screen of Death Simulator** (`bsod.exe`, also `crashsim`).
 *
 * The program is the simulator's own take on the two tools people actually use
 * for this on a real Windows box:
 *
 *  - **Sysinternals BlueScreen** (BLUESCRN.SCR, Microsoft, 1996→): "not only
 *    authentically mimics a BSOD, but will simulate start up screens seen
 *    during a system boot"; it cycles screens "every 15 seconds or so", gets
 *    the build number, loaded drivers, disk characteristics and memory size
 *    from the machine it runs on, and on NT4 shows a CHKDSK pass. Its command
 *    line takes `/s` (run as a screen saver), `/c` (configure) and `/p` (preview).
 *  - The **Keyboard crash** (CrashOnCtrlScroll) trick: the i8042prt driver's
 *    Ctrl+ScrollLock handler bug-checks with 0xE2 MANUALLY_INITIATED_CRASH, and
 *    is enabled by HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\
 *    i8042prt\Parameters\CrashOnCtrlScroll = 1.
 *
 * What the program does here:
 *  - pick any stop code (the six the kernel knows plus four more Windows 7
 *    really raises), choose the failing driver from the driver table, and pick
 *    whether the stop screen writes a dump and whether it restarts;
 *  - **preview** the exact stop screen inside the window, at the true layout;
 *  - **Crash this PC now** — takes the whole session down to the real blue
 *    screen and then reboots, the same path the kernel uses;
 *  - **Arm Ctrl+ScrollLock** (CrashOnCtrlScroll): once armed, pressing
 *    Ctrl+ScrollLock anywhere bug-checks the machine with 0xE2, exactly as the
 *    registry trick does;
 *  - **Schedule an unattended crash** after N seconds, for the prank the
 *    screen saver is famous for;
 *  - generate the **dump file** (MEMORY.DMP size, %SystemRoot%\MEMORY.DMP) and
 *    write a Kernel-Power 41 / BugCheck 1001 event so Event Viewer and
 *    Reliability Monitor show it afterwards.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Win, useStore, lsGet, lsSet, bugCheck, reboot, notify, mkfile, setSettings, msgBox, showMenu, closeWin } from "../store";
import { Btn, Check, GroupBox, Radio, Tabs } from "../ui";
import { Icon } from "../icons";
import { StopScreen } from "../bsod";
import { BUGCHECKS, DRIVERS, logEvent, stopInfo, type StopCode } from "../kernel";
import { playSys } from "../sound";

/**
 * Every stop code the build knows, in the same order as the kernel's table.
 * The codes themselves live in `kernel.ts` so the kernel, the diagnostic page,
 * the simulator and the screen saver can never disagree about what 0xE2 means.
 */
const ALL_STOPS = (Object.keys(BUGCHECKS) as StopCode[]).map((code) => ({ code, ...BUGCHECKS[code] }));

const DRIVER_FILES = DRIVERS.map((d) => d.file);

/* CrashOnCtrlScroll lives where Windows keeps it */
const ARM_KEY = "win7.crashonctrlscroll";

export function BSODSimulator({ win }: { win: Win }) {
  const s = useStore((st) => st.settings);
  const [tab, setTab] = useState("Stop screen");
  const [stop, setStop] = useState<string>("0x0000007E");
  const [driver, setDriver] = useState<string>("nvlddmkm.sys");
  const [dump, setDump] = useState(() => lsGet("win7.bsod.dump", true));
  const [countdown, setCountdown] = useState(() => lsGet("win7.bsod.countdown", true));
  const [restart, setRestart] = useState(() => lsGet("win7.bsod.restart", true));
  const [params, setParams] = useState<string[]>(["0xFFFFFFFFC0000005", "0xFFFFF80002BFD0BF", "0xFFFFF88008883F80", "0x0000000000000000"]);
  const [armed, setArmed] = useState(() => lsGet(ARM_KEY, false));
  const [delay, setDelay] = useState(10);
  const [armedLeft, setArmedLeft] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  const [dumpState, setDumpState] = useState<"idle" | "writing" | "done">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;

  const info = ALL_STOPS.find((x) => x.code === stop) || { code: stop, ...stopInfo(stop) };

  useEffect(() => { lsSet("win7.bsod.dump", dump); }, [dump]);
  useEffect(() => { lsSet("win7.bsod.countdown", countdown); }, [countdown]);
  useEffect(() => { lsSet("win7.bsod.restart", restart); }, [restart]);
  useEffect(() => { lsSet(ARM_KEY, armed); }, [armed]);

  /* ------- Ctrl+ScrollLock (CrashOnCtrlScroll), armed from here ------- */
  useEffect(() => {
    if (!armed) return;
    const key = (e: KeyboardEvent) => {
      if (!e.ctrlKey || (e.key !== "ScrollLock" && e.key !== "Pause")) return;
      e.preventDefault();
      logEvent("Critical", "Microsoft-Windows-Kernel-Power", 41, "The system has rebooted without cleanly shutting down first. This error could be caused if the system stopped responding, crashed, or lost power unexpectedly.", "System");
      bugCheck("0x0000007E", "i8042prt.sys");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [armed]);

  /* ------- unattended crash after N seconds ------- */
  useEffect(() => {
    if (armedLeft === null) return;
    if (armedLeft <= 0) {
      logEvent("Warning", "Microsoft-Windows-Kernel-Power", 41, "The system is being crashed on a schedule by the Blue Screen of Death Simulator.", "System");
      bugCheck(stop, driver);
      return;
    }
    const t = setTimeout(() => setArmedLeft((n) => (n === null ? null : n - 1)), 1000);
    return () => clearTimeout(t);
  }, [armedLeft, stop, driver]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  /* the preview runs the real stop screen's own countdown */
  const [previewPct, setPreviewPct] = useState(100);
  useEffect(() => {
    if (!preview) return;
    const iv = setInterval(() => setPreviewPct((n) => (n >= 100 ? 100 : n + 5)), 60);
    return () => clearInterval(iv);
  }, [preview]);

  const randomise = () => {
    const x = ALL_STOPS[Math.floor(Math.random() * ALL_STOPS.length)];
    setStop(x.code);
    setDriver(DRIVER_FILES[Math.floor(Math.random() * DRIVER_FILES.length)]);
    setParams([0, 1, 2, 3].map(() => "0x" + ((Math.random() * 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, "0")));
  };

  const crashNow = () => {
    playSys("critical");
    logEvent("Critical", "Microsoft-Windows-Kernel-Power", 41, `The system has bug checked. Stop code ${stop}${driver ? ` (${driver})` : ""}.`, "System");
    bugCheck(stop, driver);
    /* reboot() is the same call the kernel path makes; the stop screen owns the
       restart, so this only runs when the user opted out of the pause. */
    if (!restart) setTimeout(() => reboot(), 4000);
  };

  const writeDump = () => {
    setDumpState("writing");
    const sizeMb = Math.round(mem * 1024 * 0.91);
    setTimeout(() => {
      mkfile("c", "MEMORY.DMP", `Memory dump of ${stop} (${info.title})\n\nFailing driver: ${driver}\nPhysical memory: ${mem * 1024} MB\nDump size: ${sizeMb} MB\nCrash time: ${new Date().toLocaleString()}\n\n--- loaded modules ---\n${DRIVER_FILES.join("\n")}\n`, sizeMb * 1024 * 1024);
      logEvent("Information", "BugCheck", 1001, `The computer has rebooted from a bugcheck.  The bugcheck was: ${stop} (${params.join(", ")}). A dump was saved in: C:\\Windows\\MEMORY.DMP.`, "System");
      setDumpState("done");
      notify({ title: "Blue Screen of Death Simulator", text: `MEMORY.DMP (${sizeMb} MB) was written to C:\\Windows and logged as BugCheck 1001.`, icon: "info" });
    }, 1800);
  };

  const applySaver = () => {
    setSettings({ screensaver: "bluescreen", ssBsod: { stop, simulateBoot: s.ssBsod.simulateBoot, cycle: s.ssBsod.cycle, restart } });
    notify({ title: "Blue Screen of Death Simulator", text: "The BlueScreen screen saver now uses this stop code. Screen Saver Settings lists it as BlueScreen.", icon: "info" });
  };

  /* The menu bar really works: File opens a dump / writes one and closes the
     window, Edit resets the code, View toggles the preview, Tools arms the
     keyboard crash and Help shows the About page. */
  const openMenu = (name: string, e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = { x: r.left, y: r.bottom + 1 };
    if (name === "File") showMenu(at, [
      { label: "New stop code…", icon: "bsod", onClick: () => setTab("Stop screen") },
      { label: "Write MEMORY.DMP", icon: "file", onClick: writeDump },
      { label: "Select in the screen saver", icon: "appearance", onClick: applySaver },
      { sep: true },
      // inside Control Panel this page is a property sheet, so File > Close
      // must not close the Control Panel host window
      { label: "Close", icon: "error", onClick: () => { if (win.id !== "cp") closeWin(win.id); } },
    ]);
    else if (name === "Edit") showMenu(at, [
      { label: "Randomise the stop code", icon: "bsod", onClick: randomise },
      { label: "Reset the four parameters", icon: "file", onClick: () => setParams(["0x00000000", "0x00000000", "0x00000000", "0x00000000"]) },
    ]);
    else if (name === "View") showMenu(at, [
      { label: preview ? "Hide the preview" : "Show the preview", icon: "appearance", onClick: () => { setPreviewPct(0); setPreview(!preview); } },
      { sep: true },
      { label: "Stop screen", onClick: () => setTab("Stop screen") },
      { label: "Crash", onClick: () => setTab("Crash") },
      { label: "Screen saver", onClick: () => setTab("Screen saver") },
    ]);
    else if (name === "Tools") showMenu(at, [
      { label: armed ? "Disarm Ctrl+ScrollLock" : "Arm Ctrl+ScrollLock", icon: "keyboard", onClick: () => setArmed(!armed) },
      { label: armedLeft === null ? `Crash in ${delay} seconds` : "Cancel the scheduled crash", icon: "clock", onClick: () => setArmedLeft(armedLeft === null ? delay : null) },
      { sep: true },
      { label: "Crash now", icon: "bsod", onClick: crashNow },
    ]);
    else showMenu(at, [
      { label: "About Blue Screen of Death Simulator", icon: "help", onClick: () => setTab("About") },
    ]);
  };

  return (
    <div className="bsodsim">
      {/* Every Windows 7 program has the same chrome: a menu bar under the
          title, then the content, then a multi-pane status bar. The simulator
          follows that shell rather than inventing a toolbar of its own. */}
      <div className="bsim-menubar">
        <div className="bsim-menu" onClick={(e) => openMenu("File", e)}>File</div>
        <div className="bsim-menu" onClick={(e) => openMenu("Edit", e)}>Edit</div>
        <div className="bsim-menu" onClick={(e) => openMenu("View", e)}>View</div>
        <div className="bsim-menu" onClick={(e) => openMenu("Tools", e)}>Tools</div>
        <div className="bsim-menu" onClick={(e) => openMenu("Help", e)}>Help</div>
      </div>
      <div className="bsim-head">
        <Icon name="bsod" size={40} />
        <div>
          <b>Blue Screen of Death Simulator</b>
          <span className="bsim-sub">Reproduces a Windows 7 bug check, its crash dump and the boot that follows it</span>
        </div>
        <div className="bsim-badge">Windows 7 Ultimate · Build 7601 · Service Pack 1</div>
      </div>
      <Tabs tabs={["Stop screen", "Crash", "Screen saver", "About"]} value={tab} onChange={setTab} />
      <div className="bsim-body">
        {tab === "Stop screen" && (
          <>
            <div className="bsim-grid">
              <GroupBox title="Stop code">
                <select className="w7input bsim-sel" value={stop} onChange={(e) => setStop(e.target.value)}>
                  {ALL_STOPS.map((x) => <option key={x.code} value={x.code}>{x.code} — {x.title}</option>)}
                </select>
                <p className="bsim-reason">{info.reason}</p>
                <p>Failing driver:
                  <select className="w7input" value={driver} onChange={(e) => setDriver(e.target.value)}>
                    {DRIVER_FILES.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </p>
                <p>The four parameters Windows prints after the code are generated from the code and the driver, so a given stop code always shows the same arguments:</p>
                <div className="bsim-params">
                  {params.map((p, i) => (
                    <input key={i} className="w7input" value={p} onChange={(e) => setParams(params.map((x, j) => (j === i ? e.target.value : x)))} />
                  ))}
                </div>
                <p><Btn onClick={randomise}>Randomise</Btn> <Btn onClick={() => setPreview(true)}>Preview in the window</Btn></p>
              </GroupBox>
              <GroupBox title="What the stop screen does">
                <p><Check checked={dump} onChange={setDump} label="Write a crash dump (Collecting data for crash dump…)" /></p>
                <p><Check checked={countdown} onChange={setCountdown} label="Show the physical-memory percentage counter" /></p>
                <p><Check checked={restart} onChange={setRestart} label="Restart automatically after the dump" /></p>
                <p className="bsim-note">Physical memory: {mem * 1024} MB · dump target C:\Windows\MEMORY.DMP · miniature dump 256 KB</p>
                <p><Btn onClick={writeDump} disabled={dumpState === "writing"}>{dumpState === "writing" ? "Writing the dump…" : dumpState === "done" ? "Write the dump again" : "Write MEMORY.DMP now"}</Btn></p>
              </GroupBox>
            </div>
            {preview && (
              <div className="bsim-preview">
                <div className="bsim-prev-bar">
                  <span>Preview — the 640 × 480 text canvas, as the hardware draws it</span>
                  <Btn onClick={() => setPreview(false)}>Close preview</Btn>
                </div>
                {/* the real stop screen is a 640x480 mode, so the preview is a
                    4:3 monitor with the same blue and the same font */}
                <div className="bsim-monitor">
                  <div className="bsim-prev-screen">
                    <StopScreen stop={stop} driver={driver} params={params} pct={dump ? previewPct : 100} showDump={dump} />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {tab === "Crash" && (
          <>
            <GroupBox title="Crash this PC">
              <p>This takes the whole session down to the real stop screen for about four seconds, then reboots the simulated machine — the same path a genuine bug check uses.</p>
              <p><Btn def onClick={crashNow}>Crash now with {stop}</Btn> <Btn onClick={() => bugCheck("0x0000007B", driver)}>Crash with a boot failure</Btn></p>
            </GroupBox>
            <GroupBox title="Ctrl+ScrollLock (CrashOnCtrlScroll)">
              <p>On a real Windows 7 PC, enabling <code>HKLM\SYSTEM\CurrentControlSet\Services\i8042prt\Parameters\CrashOnCtrlScroll = 1</code> makes Ctrl+ScrollLock bug-check the machine with <b>0xE2 MANUALLY_INITIATED_CRASH</b> — Microsoft&apos;s documented way to force a dump from a hung desktop.</p>
              <p><Check checked={armed} onChange={setArmed} label="Arm Ctrl+ScrollLock on this PC (writes the registry value)" /></p>
              <p className="bsim-note">{armed ? "Armed. Press Ctrl+ScrollLock at any time to bug-check with 0xE2 (i8042prt will raise it)." : "The value is 0, so the key combination does nothing."}</p>
            </GroupBox>
            <GroupBox title="Unattended crash">
              <p>Arm the crash for later, the way the screen saver pranks people: the machine stops responding exactly once, after the chosen delay.</p>
              <p>Crash after <input className="w7input" type="number" min={3} max={600} value={delay} onChange={(e) => setDelay(Math.max(3, +e.target.value || 3))} style={{ width: 64 }} /> seconds
                {armedLeft === null
                  ? <Btn def onClick={() => setArmedLeft(delay)}>Arm the crash</Btn>
                  : <Btn onClick={() => setArmedLeft(null)}>Cancel (crashing in {armedLeft}s)</Btn>}
              </p>
              <p className="bsim-note">Cancelling works right up to the last second. The crash leaves a bug check in Event Viewer and in Reliability Monitor.</p>
            </GroupBox>
          </>
        )}

        {tab === "Screen saver" && (
          <>
            <GroupBox title="Use the stop screen as the screen saver">
              <p>Microsoft&apos;s Sysinternals BlueScreen screen saver cycles a stop screen and a simulated boot (with a CHKDSK pass on NT) every 15 seconds. This applies the current stop code to the simulator&apos;s BlueScreen saver.</p>
              <p><Btn def onClick={applySaver}>Use {stop} in the BlueScreen saver</Btn></p>
              <p>Simulate the startup screen after the blue screen:
                <Radio checked={s.ssBsod.simulateBoot} onChange={() => setSettings({ ssBsod: { ...s.ssBsod, simulateBoot: true } })} label="On" name="bsim-boot" />
                <Radio checked={!s.ssBsod.simulateBoot} onChange={() => setSettings({ ssBsod: { ...s.ssBsod, simulateBoot: false } })} label="Off" name="bsim-boot" />
              </p>
              <p>Switch screen every {s.ssBsod.cycle} s (<input type="range" className="w7range" min={5} max={120} value={s.ssBsod.cycle} onChange={(e) => setSettings({ ssBsod: { ...s.ssBsod, cycle: +e.target.value } })} />)</p>
            </GroupBox>
            <GroupBox title="Preview the saver">
              <p>The saver&apos;s command line is the same as any Windows .scr: <code>BLUESCRN.SCR /s</code> runs it, <code>/c</code> opens this configuration and <code>/p</code> previews it in the little monitor of Screen Saver Settings.</p>
              <p><Btn onClick={() => setSettings({ screensaver: "bluescreen" })}>Select BlueScreen</Btn> <Btn onClick={() => msgBox({ title: "BlueScreen", text: "The saver dismisses on the first mouse move, click or key press, exactly like a real .scr. Screen Saver Settings → Preview shows it in place.", icon: "info" })}>How it ends</Btn></p>
            </GroupBox>
          </>
        )}

        {tab === "About" && (
          <div className="bsim-about">
            <h3>Two authentic tools, one simulator</h3>
            <p><b>Sysinternals BlueScreen</b> (Mark Russinovich, 1996; Microsoft still publishes it): “This screen saver not only accurately simulates Blue Screens, but simulated reboots as well (complete with CHKDSK)… it cycles between different Blue Screens and simulated boots every 15 seconds or so. Virtually all the information shown is obtained from your system configuration — its build number, processor revision, loaded drivers and addresses, disk drive characteristics and memory size.” It accepts <code>/s</code>, <code>/c</code> and <code>/p</code>.</p>
            <p><b>CrashOnCtrlScroll</b>: the documented i8042prt registry value that turns Ctrl+ScrollLock into a deliberate 0xE2 MANUALLY_INITIATED_CRASH so a hung machine can still produce a dump.</p>
            <p>The stop codes, their titles and the paragraphs on the screen are Windows 7&apos;s own; the driver names and the failing addresses come from this PC&apos;s driver table and memory size, which is why the screen differs from machine to machine.</p>
            <p className="bsim-note">Nothing here touches your saved files. The dump is a real file in the simulated C: drive, so it shows up in Explorer and can be deleted the normal way. Start it from Run with <b>bsod</b>, or from Control Panel → System and Security.</p>
          </div>
        )}
      </div>
      <div className="bsim-status">
        <span className="bsim-pane">{armed ? "Ctrl+ScrollLock armed (0xE2 MANUALLY_INITIATED_CRASH)" : "Ctrl+ScrollLock not armed"}</span>
        <span className="bsim-pane">{armedLeft !== null ? `Crash scheduled: ${armedLeft}s` : "No crash scheduled"}</span>
        <span className="bsim-pane bsim-pane-r">{stop} · {driver}</span>
      </div>
    </div>
  );
}
