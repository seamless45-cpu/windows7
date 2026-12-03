"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  useStore, getState, setState, openApp, openCP, openPath, openNode, searchFs, isIndexed, tbThick, shutdown, restart, sleep, lock, logoff, hibernate, showMenu, view, setSettings, MenuItem,
  jumpRecent, openJumpList, notify,
} from "./store";
import { APPS } from "./registry";
import { allPrograms } from "./catalog";
import { Icon, appIcon, nodeIcon } from "./icons";
import { userPic } from "./data";
import { focusNoKeyboard } from "./softKeyboard";
import { useCanInstall, promptInstall, markInstallFlag, installBlocker, installHint, isStandalone } from "./pwa";

interface PItem { label: string; icon: string; run?: () => void; kids?: PItem[]; desc?: string }

const app = (id: string, label?: string): PItem => ({ label: label || APPS[id].title, icon: APPS[id].icon, run: () => openApp(id), desc: APPS[id].desc });

const runItem = (id: string): (() => void) => () => {
  if (id === "run") return openApp("run");
  if (id === "controlpanel") return openCP();
  if (id === "wupdate") return openCP("wupdate");
  if (id === "reliability") return openApp("reliability");
  if (id === "speech") return openApp("speech");
  if (id === "sticky2") return openApp("sticky2");
  return openApp(id);
};

const PROGRAMS: PItem[] = [
  {
    label: "Accessories",
    icon: "folder",
    kids: [
      { label: "Calculator", icon: "calc", run: () => openApp("calc") },
      app("cmd", "Command Prompt"),
      { label: "Connect to a Network Projector", icon: "network", run: () => openApp("netproj") },
      { label: "Connect to a Projector", icon: "display", run: () => openApp("displayswitch") },
      {
        label: "Ease of Access",
        icon: "folder",
        kids: [
          { label: "Ease of Access Center", icon: "ease", run: () => openCP("ease") },
          app("magnifier", "Magnifier"),
          app("narrator", "Narrator"),
          app("osk", "On-Screen Keyboard"),
          app("speech", "Windows Speech Recognition"),
        ],
      },
      app("gettingstarted", "Getting Started"),
      app("mip", "Math Input Panel"),
      app("notepad", "Notepad"),
      app("paint", "Paint"),
      app("psr", "Problem Steps Recorder"),
      app("eudc", "Private Character Editor"),
      { label: "Remote Desktop Connection", icon: "network", run: () => openApp("rdp") },
      { label: "Run", icon: "run", run: () => openApp("run") },
      { label: "Snipping Tool", icon: "snip", run: () => openApp("snip") },
      app("recorder", "Sound Recorder"),
      app("sticky2", "Sticky Notes"),
      app("sync", "Sync Center"),
      {
        label: "System Tools",
        icon: "folder",
        kids: [
          app("charmap", "Character Map"),
          app("cleanmgr", "Disk Cleanup"),
          app("defrag", "Disk Defragmenter"),
          app("activation", "Windows Activation"),
          app("helpwin", "Windows Help"),
          app("compmgmt", "Computer Management"),
          { label: "Control Panel", icon: "controlpanel", run: () => openCP() },
          app("defender", "Windows Defender"),
          app("eventvwr", "Event Viewer"),
          app("explorer", "Windows Explorer"),
          app("taskmgr", "Task Manager"),
          app("tasksched", "Task Scheduler"),
          app("mdsched", "Windows Memory Diagnostic"),
          app("perfmon", "Performance Monitor"),
          app("resmon", "Resource Monitor"),
          app("reliability", "Reliability Monitor"),
          app("secpol", "Local Security Policy"),
          app("services"),
          app("admintools", "Administrative Tools"),
          app("sysdiag", "System Information"),
          app("sysrestore", "System Restore"),
          app("recdisc", "Create a System Repair Disc"),
          app("sigverif", "File Signature Verification"),
          { label: "Windows Easy Transfer", icon: "programs", run: () => openApp("migwiz") },
          { label: "Windows Easy Transfer Reports", icon: "programs", run: () => openApp("migwiz") },
        ],
      },
      {
        label: "Tablet PC",
        icon: "folder",
        kids: [
          app("tabtip", "Tablet PC Input Panel"),
          app("journal", "Windows Journal"),
          app("touchcal", "Tablet PC Settings"),
        ],
      },
      { label: "Windows Fax and Scan", icon: "printer", kids: [
        app("wfs", "Windows Fax and Scan"),
        app("faxcover", "Fax Cover Page Editor"),
        app("printmgmt", "Print Management"),
      ] },
      app("colorcpl", "Color Management"),
      { label: "Display", icon: "display", run: () => openApp("displayswitch") },
      { label: "Connect to a Network Projector", icon: "network", run: () => openApp("netproj") },
      {
        label: "Windows PowerShell",
        icon: "powershell",
        kids: [
          app("powershell", "Windows PowerShell"),
          app("ise", "Windows PowerShell ISE"),
        ],
      },
      app("wordpad", "WordPad"),
      app("xps", "XPS Viewer"),
    ],
  },
  {
    label: "Games",
    icon: "gamecenter",
    kids: [
      app("gamecenter", "Games Explorer"),
      app("solitaire", "Solitaire"),
      app("spider", "Spider Solitaire"),
      app("hearts", "Hearts"),
      app("minesweeper", "Minesweeper"),
      app("freecell", "FreeCell"),
      app("chess", "Chess Titans"),
      app("mahjong", "Mahjong Titans"),
      app("purble", "Purble Place"),
      app("backgammon", "Internet Backgammon"),
      app("checkers", "Internet Checkers"),
      app("spades", "Internet Spades"),
      app("moregames", "More Games…"),
    ],
  },
  { label: "Administrative Tools", icon: "services", kids: [
    /* the folder itself, so the entry is not just a list of leaves */
    { label: "Administrative Tools (folder)", icon: "controlpanel", run: () => openApp("admintools") },
    { label: "Component Services", icon: "services", run: () => openApp("compsvc") },
    app("compmgmt", "Computer Management"),
    app("devmgr", "Device Manager"),
    app("diskmgmt", "Disk Management"),
    app("eventvwr", "Event Viewer"),
    app("secpol", "Local Security Policy"),
    app("perfmon", "Performance Monitor"),
    app("services"),
    app("msconfig", "System Configuration"),
    app("tasksched", "Task Scheduler"),
    app("fw", "Windows Firewall with Advanced Security"),
    app("mdsched", "Windows Memory Diagnostic"),
    app("resmon", "Resource Monitor"),
    app("printmgmt", "Print Management"),
    app("odbcad", "ODBC Data Source Administrator"),
    app("sigverif", "File Signature Verification"),
    app("compsvc", "Component Services"),
    app("recdisc", "Create a System Repair Disc"),
    { label: "iSCSI Initiator", icon: "drive", run: () => openApp("iscsi") },
    app("azman", "Authorization Manager"),
    app("bsod", "Blue Screen of Death Simulator"),
    app("lightning", "Lightning Tap Tap"),
  ] },
  { label: "Maintenance", icon: "folder", kids: [
    app("backup", "Backup and Restore"),
    { label: "Create a System Repair Disc", icon: "cd", run: () => openApp("recdisc") },
    app("help", "Help and Support"),
    app("helpwin", "Windows Help"),
    app("wusa", "Windows Update Stand-alone Installer"),
    app("ra", "Windows Remote Assistance"),
  ] },
  { label: "Startup", icon: "folder", kids: [] },
  { label: "Network", icon: "networkConn", kids: [
    app("netwiz", "Connect to a Network"),
    { label: "Network and Sharing Center", icon: "netcat", run: () => openCP("network") },
    app("syncw", "New Sync Partnership"),
  ] },
  app("ie", "Internet Explorer"),
  app("chrome", "Google Chrome"),
  app("dvdmaker", "Windows DVD Maker"),
  app("wmp", "Windows Media Player"),
  app("mce", "Windows Media Center"),
  app("contacts", "Windows Contacts"),
  app("stkmgr", "Sticky Notes"),
];

const MORE: PItem[] = [
  app("trust", "Windows Anytime Upgrade"),
  // The paste-a-link program lives with the other browsers, under its own
  // "Web" leaf, so it is findable without hunting through every folder.
  { label: "Web Frame", icon: "globe", run: () => openApp("frame"), desc: APPS.frame.desc },
];

const PINNED: PItem[] = [
  app("ie"),
  app("frame"),
  app("chrome"),
  app("wmp"),
  app("explorer"),
];

const CPL: [string, string, string][] = [
  ["Personalization", "personalization", "appearance"], ["Display", "display", "display"], ["Sound", "sound", "sound"], ["Mouse", "mouse", "mouse"], ["Keyboard", "keyboard", "keyboard"],
  ["Date and Time", "datetime", "clock"], ["Power Options", "power", "power"], ["Device Manager", "devmgr", "devmgr"], ["System", "system", "system"], ["Windows Update", "wupdate", "update"],
  ["Windows Firewall", "firewall", "firewall"], ["Fonts", "fonts", "fonts"], ["User Accounts", "users", "users"], ["Programs and Features", "programs", "programs"], ["Internet Options", "inetopts", "inetopts"],
  ["Region and Language", "region", "region"], ["Folder Options", "folderopts", "folderopts"], ["Network and Sharing Center", "network", "netcat"], ["Action Center", "actioncenter", "actioncenter"], ["Taskbar and Start Menu", "taskbar", "taskbar"],
  ["Default Programs", "defaultprogs", "defaultprogs"], ["Ease of Access Center", "ease", "ease"],
];

function flat(items: PItem[], acc: PItem[] = []): PItem[] {
  items.forEach((i) => (i.kids ? flat(i.kids, acc) : acc.push(i)));
  return acc;
}

export function StartMenu() {
  const open = useStore((s) => s.startOpen);
  const settings = useStore((s) => s.settings);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);
  const [exp, setExp] = useState<string[]>([]);
  const [pwr, setPwr] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  const canInstall = useCanInstall();
  const hasInstallFlag = () => {
    try { return localStorage.getItem("win7.pwa.installed") === "1"; } catch { return false; }
  };
  const th = tbThick(settings);
  const pos = settings.taskbar.pos;
  const user = settings.users.find((u) => u.name === settings.currentUser);
  const screen = useStore((s) => s.screen);

  /**
   * The Start menu is 424 x 540 px in Windows 7 at 100% scale, but it is not a
   * fixed rectangle: Windows shrinks it to the available work area and lets the
   * left pane scroll, and it scales the whole panel down when the work area is
   * narrower than the panel. Sizing it from `screen` (which already has the
   * DPI zoom, the resolution zoom and the sub-900 px auto-zoom divided out)
   * keeps it correct at every display scale instead of letting a 540 px box
   * hang off a 472 px work area.
   */
  const vertical = pos === "left" || pos === "right";
  const bar = settings.taskbar.autohide ? 0 : th;
  const availW = Math.max(200, screen.w - (vertical ? bar : 0));
  const availH = Math.max(200, screen.h - (vertical ? 0 : bar));
  const MENU_W = 424;
  const MENU_H = 540;
  // Short work areas get a shorter panel (the left pane scrolls) down to the
  // 300 px below which Windows starts scaling the panel instead.
  const menuH = Math.min(MENU_H, Math.max(300, availH - 8));
  const menuScale = Math.min(1, (availW - 4) / MENU_W, (availH - 8) / menuH);

  useEffect(() => {
    if (open) {
      // Focus the search box like Windows does, but never ask a phone to raise
      // its on-screen keyboard — opening the Start menu must not cover the
      // screen with a keyboard.
      setTimeout(() => focusNoKeyboard(inp.current), 30);
    } else {
      // Reset after the menu has closed, not during the effect body.
      const t = window.setTimeout(() => {
        setAll(false);
        setQ("");
        setCur(0);
        setExp([]);
        setPwr(false);
      }, 0);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const run = (fn?: () => void) => {
    setState({ startOpen: false });
    setTimeout(() => fn?.(), 10);
  };

  const recents: PItem[] = useMemo(
    () =>
      settings.recent
        .filter((a) => APPS[a] && !PINNED.some((p) => p.label === APPS[a].title))
        .slice(0, 4)
        .map((a) => app(a)),
    [settings.recent]
  );

  // programs that live outside the curated tree (new apps, control panels, etc.)
  const extra = useMemo<PItem[]>(() => {
    const known = new Set(flat([...PROGRAMS, ...MORE]).map((p) => p.label));
    return allPrograms()
      .filter((p) => !known.has(p.label) && p.app)
      .map((p) => ({ label: p.label, icon: p.icon, run: runItem(p.app!) }));
  }, []);

  // search
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return null;
    const progs = [...flat(PROGRAMS), ...flat(MORE)].filter((p) => p.label.toLowerCase().includes(t) || p.desc?.toLowerCase().includes(t));
    const uniq = progs.filter((p, i) => progs.findIndex((x) => x.label === p.label) === i);
    const cp = CPL.filter((c) => c[0].toLowerCase().includes(t));
    // only files in indexed locations, mirroring Windows Search
    const files = searchFs(null, t)
      .filter((n) => !n.id.startsWith("exe_") && (!n.parent || isIndexed(n.parent as string)))
      .slice(0, 12);
    return { progs: uniq, cp, files };
  }, [q]);

  const flatResults: { run: () => void }[] = results
    ? [
        // the same order the groups are rendered in
        ...results.progs.map((p) => ({ run: () => run(p.run) })),
        ...results.cp.map((c) => ({ run: () => run(() => openCP(c[1])) })),
        ...results.files.map((n) => ({ run: () => run(() => openNode(n.id)) })),
      ]
    : [];

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCur((c) => Math.min(flatResults.length - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCur((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter") {
      if (results) flatResults[cur]?.run();
      else if (q.trim()) {
        run(() => import("./store").then((m) => m.runCommand(q)));
      }
    } else if (e.key === "Escape") {
      if (q) {
        setQ("");
        e.stopPropagation();
      }
    }
  };

  const renderTree = (items: PItem[], depth = 0, path = ""): React.ReactNode =>
    items.map((it) => {
      const k = path + "/" + it.label;
      const isOpen = exp.includes(k);
      return (
        <React.Fragment key={k}>
          <div
            className="sm-item tree"
            style={{ paddingLeft: 8 + depth * 14 }}
            onClick={() => (it.kids ? setExp(isOpen ? exp.filter((x) => x !== k) : [...exp, k]) : run(it.run))}
          >
            <Icon name={it.icon} size={16} />
            <span>{it.label}</span>
          </div>
          {it.kids && isOpen && (it.kids.length ? renderTree(it.kids, depth + 1, k) : <div className="sm-item tree empty" style={{ paddingLeft: 22 + depth * 14 }}>(Empty)</div>)}
        </React.Fragment>
      );
    });

  const left = (it: PItem) => (
    <div key={it.label} className="sm-item big" onClick={() => run(it.run)}
      onPointerEnter={(e) => {/* reveal the jump-list arrow */ (e.currentTarget as HTMLElement).classList.add("hov"); }}
      onPointerLeave={(e) => (e.currentTarget as HTMLElement).classList.remove("hov")} onContextMenu={(e) => {
      e.preventDefault();
      e.stopPropagation();
      const a = Object.keys(APPS).find((k) => APPS[k].title === it.label || it.label === k);
      const items: MenuItem[] = [{ label: "Open", bold: true, onClick: () => run(it.run) }];
      if (a) items.push(settings.pinned.includes(a) ? { label: "Unpin from Taskbar", onClick: () => setSettings({ pinned: settings.pinned.filter((p) => p !== a) }) } : { label: "Pin to Taskbar", onClick: () => setSettings({ pinned: [...settings.pinned, a] }) });
      showMenu(e, items);
    }}>
      <Icon name={it.icon} size={32} />
      <span>{it.label}</span>
      {(() => {
        const a = Object.keys(APPS).find((k) => APPS[k].title === it.label);
        if (!a) return null;
        const rec = jumpRecent(a);
        if (!rec.length) return null;
        return (
          <button
            className="sm-jl-arrow"
            title="Recent items"
            onClick={(e) => {
              e.stopPropagation();
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              setState({ startOpen: false });
              openJumpList(a, { x: r.left / view.scale + r.width, y: r.top / view.scale });
            }}
          >▶</button>
        );
      })()}
    </div>
  );

  // Windows 7's right pane is a list of small (16 px) icons with labels, not
  // bare text: the user name gets the account picture, and every folder gets
  // its shell icon.
  const place = (label: string, icon: string, fn: () => void, sep = false) => (
    <React.Fragment key={label}>
      {sep && <div className="sm-rsep" />}
      <div className="sm-r" onClick={() => run(fn)}>
        <Icon name={icon} size={16} />
        <span>{label}</span>
      </div>
    </React.Fragment>
  );

  const style: React.CSSProperties & Record<"--sm-scale", number> = {
    ...(pos === "bottom" ? { left: 0, bottom: th } : pos === "top" ? { left: 0, top: th } : pos === "left" ? { left: th, top: 0 } : { right: th, top: 0 }),
    height: menuH,
    width: MENU_W,
    "--sm-scale": menuScale,
  };

  return (
    <div className={"start-menu" + (open ? " open" : "") + " tb-" + pos} style={style} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      <div className="sm-user-pic" onClick={() => run(() => openCP("users"))} title="Change your account picture">
        <img src={userPic(user?.pic || "flower")} alt="" draggable={false} />
      </div>
      <div className={"sm-left" + (q.trim() ? " searching" : "")}>
        <div className="sm-list">
          {results ? (
            <div className="sm-results">
              {results.progs.length > 0 && <div className="sm-rh">Programs ({results.progs.length})</div>}
              {results.progs.map((p, i) => (
                <div key={p.label} className={"sm-item tree" + (cur === i ? " cur" : "")} onClick={() => run(p.run)} onMouseEnter={() => setCur(i)}><Icon name={p.icon} size={16} /><span>{p.label}</span></div>
              ))}
              {results.files.length > 0 && <div className="sm-rh">Files ({results.files.length})</div>}
              {results.files.map((n, i) => {
                const idx = results.progs.length + results.cp.length + i;
                return <div key={n.id} className={"sm-item tree" + (cur === idx ? " cur" : "")} onClick={() => run(() => openNode(n.id))} onMouseEnter={() => setCur(idx)}><Icon name={nodeIcon(n)} size={16} /><span>{n.name}</span></div>;
              })}
              {/* Windows 7 orders the groups Programs, Control Panel, then the
                  document categories, then Files. Control Panel comes second,
                  not after the files. */}
              {results.cp.length > 0 && <div className="sm-rh">Control Panel ({results.cp.length})</div>}
              {results.cp.map((c, i) => {
                const idx = results.progs.length + i;
                return <div key={c[1]} className={"sm-item tree" + (cur === idx ? " cur" : "")} onClick={() => run(() => openCP(c[1]))} onMouseEnter={() => setCur(idx)}><Icon name={c[2]} size={16} /><span>{c[0]}</span></div>;
              })}
              {!results.progs.length && !results.files.length && !results.cp.length && <div className="sm-none">No matches found.</div>}
              {(results.progs.length > 0 || results.files.length > 0 || results.cp.length > 0) && (
                <div className="sm-rh link" onClick={() => run(() => openApp("explorer", { path: "search", query: q }))}>See more results</div>
              )}
            </div>
          ) : all ? (
            <div className="sm-all">
              {renderTree(PROGRAMS)}
              {extra.length > 0 && <div className="sm-rh">Windows</div>}
              {renderTree(extra)}
            </div>
          ) : (
            <>
              {PINNED.map(left)}
              {recents.length > 0 && <div className="sm-sep" />}
              {recents.map(left)}
            </>
          )}
        </div>
        <div className="sm-lfoot">
          {results ? (
            <div className="sm-back" onClick={() => setQ("")}><span className="tri">◀</span> Back</div>
          ) : (
            <div className="sm-back" onClick={() => setAll(!all)}><span className="tri">{all ? "◀" : "▶"}</span> {all ? "Back" : "All Programs"}</div>
          )}
          <div className="sm-search">
            <input
              ref={inp}
              placeholder="Search programs and files"
              value={q}
              /* The Start menu has no on-screen keyboard in Windows 7: the box
                 is focused for typing, but a phone keyboard must not slide up
                 over the menu. The attribute is dropped as soon as the user
                 taps the field themselves. */
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="search"
              /* readOnly until touched: focused like Windows, but silent on phones */
              onChange={(e) => { setQ(e.target.value); setCur(0); }}
              onKeyDown={key}
            />
            <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="5.500" cy="5.500" r="4" fill="none" stroke="#5a7aa8" strokeWidth="1.600" /><path d="M8.500 8.500L13 13" stroke="#5a7aa8" strokeWidth="2" /></svg>
          </div>
        </div>
      </div>
      <div className="sm-right">
        {place(settings.currentUser, "user", () => openPath("home"))}
        <div className="sm-rsep" />
        {place("Documents", "docs", () => openPath("docs"))}
        {place("Pictures", "pictures", () => openPath("pics"))}
        {place("Music", "music", () => openPath("music"))}
        {place("Games", "gamecenter", () => openApp("gamecenter"))}
        <div className="sm-rsep" />
        {place("Computer", "computer", () => openPath("computer"))}
        {place("Control Panel", "controlpanel", () => openCP())}
        {place("Devices and Printers", "devices", () => openCP("devices"))}
        {place("Default Programs", "defaultprogs", () => openCP("defaultprogs"))}
        {place("Help and Support", "help", () => openApp("help"))}
        {/* Windows has no such item; on a browser the "PC" can be installed as an
            app, so it belongs here rather than in a banner over the desktop.

            The entry used to appear only when the browser had already offered a
            prompt, which made a perfectly installable app look un-installable —
            Chrome withholds the prompt until it has seen enough engagement, and
            never offers one inside a frame. It is now always offered (except
            when already installed) and explains what the browser is waiting
            for, so "install" is always actionable instead of invisible. */}
        {!isStandalone() && place(hasInstallFlag() ? "Reinstall this PC" : "Install this PC", "setup", () => {
          void promptInstall().then((r) => {
            if (r === "accepted") { markInstallFlag(); return; }
            const why = installBlocker();
            notify({
              title: "Install this PC",
              text: why === "framed"
                ? "This page is running inside a frame, and browsers do not install an app from one. Open it in its own tab first."
                : why === "unsupported"
                  ? "This browser cannot install the app. " + installHint()
                  : why === "installed"
                    ? "The PC is already installed — launch it from your Start menu or dock."
                    : canInstall
                      ? "The install prompt was dismissed. Choose Install this PC to try again."
                      : "The browser has not offered its install prompt yet — it waits until it has seen enough use. " + installHint(),
              icon: "info",
            });
          });
        })}
        <div className="sm-rspace" />
        <div className="sm-power">
          <button className="sm-shut" onClick={() => run(shutdown)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M6 1.2v4.1" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M3.1 2.9a4.1 4.1 0 1 0 5.8 0" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Shut down
          </button>
          <button className={"sm-arrow" + (pwr ? " on" : "")} onClick={() => setPwr(!pwr)}>▶</button>
          {pwr && (
            <div className={"ctx sm-pmenu" + (settings.taskbar.pos === "top" ? " top" : "")} onPointerDown={(e) => e.stopPropagation()}>
              {/* Windows 7 order: Switch user, Log off, Lock, Restart, Sleep,
                  Hibernate, Shut down. The arrow menu always lists Hibernate as
                  its own entry when hiberfil.sys exists (it is the "Shut down"
                  button's slot that Sleep/Hibernate share, not the menu); when
                  hibernation is off it is hidden, exactly like Windows. */}
              {([
                ["Switch user", () => lock()],
                ["Log off", () => logoff()],
                ["Lock", () => lock()],
                ["Restart", () => restart()],
                ["Sleep", () => sleep()],
                ...(settings.power.hibernate ? [["Hibernate", () => hibernate()]] : []),
                ["Shut down", () => shutdown()],
              ] as [string, () => void][]).map(([l, f]) => (
                <div key={l as string} className="ctx-item" onClick={() => run(f as () => void)}><span className="ctx-check" /><span className="ctx-label">{l as string}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>
      {void getState}
      {void view}
      {void appIcon}
    </div>
  );
}
