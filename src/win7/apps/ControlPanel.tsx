"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Win, useStore, getState, setState, setSettings, openApp, openCP, msgBox, uac, notify, restart, lsGet, lsSet, children, setWin, promptBox, progressDialog, fmtBig, Settings, resetAll,
  runCommand, view, TaskbarBar, checkBattery, hibernate,
} from "../store";
import { Icon, nodeIcon } from "../icons";
import { useBattery, effectiveBattery, batteryOverride, setBatteryOverride } from "../battery";
import { FunFeatures } from "./FunFeatures";
import { BSODSimulator } from "./BSODSim";
import { IndexingOptions, ClearTypeTuner } from "./IndexingAndClearType";
import { GadgetGallery } from "../gadgets";
import { BackupRestore, BitLocker, HomeGroup, CredentialManager, ExperienceIndex, RemoteAssistance } from "./PanelTools";
import { GlassBar, Btn, Tabs, Check, Radio, GroupBox, Slider, useNow, fmtTime, fmtLongDate, nowTz } from "../ui";
import { WALLPAPERS, COLORS, USER_PICS, userPic } from "../data";
import { Mobility, Reliability, AnytimeUpgrade } from "./Utilities";
import { playSys, playClick, playPreview, SCHEMES, SCHEME_META, SOUND_EVENTS, isNoSounds, SOUND_CLIPS, clipLabel, soundFor, setSoundFor, type SysSound } from "../sound";
import { wpStyle } from "../fileops";
import { listMedia, addMedia, removeMedia, mediaUrl, prettySize, prettyDur, WP_FITS, type MediaMeta } from "../media";
import { DeviceManager } from "./ComputerManagement";

interface PageDef { title: string; icon: string; cat: string }
const CATS: { id: string; title: string; icon: string; items: string[]; links: [string, string][] }[] = [
  { id: "cat-system", title: "System and Security", icon: "security", items: ["actioncenter", "firewall", "system", "wupdate", "power", "devmgr", "reliability", "anytime", "eventvwr", "cleanmgr", "sysdiag", "services", "azman", "iscsi", "bsod", "msconfig", "compmgmt", "tasksched", "resmon", "diskmgmt", "sysrestore", "defender", "powershell", "secpol", "perfmon", "mdsched", "support", "backup", "bitlocker", "wei", "ra"], links: [["Review your computer's status", "actioncenter"], ["Back up your computer", "backup"], ["Find and fix problems", "support"], ["View event logs", "eventvwr"], ["Free up disk space", "cleanmgr"]] },
  { id: "cat-network", title: "Network and Internet", icon: "netcat", items: ["network", "inetopts", "rdp", "sync", "homegroup"], links: [["View network status and tasks", "network"], ["Choose homegroup and sharing options", "homegroup"]] },
  { id: "cat-hardware", title: "Hardware and Sound", icon: "hardware", items: ["devices", "sound", "power", "mouse", "keyboard", "mobility", "wfs"], links: [["View devices and printers", "devices"], ["Add a device", "devices"], ["Adjust commonly used mobility settings", "power"]] },
  { id: "cat-programs", title: "Programs", icon: "programs", items: ["programs", "defaultprogs", "features", "gadgets", "games", "lightning", "migwiz", "mce", "stkmgr"], links: [["Uninstall a program", "programs"], ["Default Programs", "defaultprogs"]] },
  { id: "cat-users", title: "User Accounts and Family Safety", icon: "users", items: ["users", "credmgr"], links: [["Add or remove user accounts", "users"], ["Set up parental controls for any user", "users"]] },
  { id: "cat-appearance", title: "Appearance and Personalization", icon: "appearance", items: ["personalization", "display", "taskbar", "folderopts", "fonts", "aero", "eudc"], links: [["Change the theme", "personalization"], ["Change desktop background", "wallpaper"], ["Adjust screen resolution", "display"]] },
  { id: "cat-clock", title: "Clock, Language, and Region", icon: "clock", items: ["datetime", "region"], links: [["Change keyboards or other input methods", "region"], ["Change display language", "region"]] },
  { id: "cat-ease", title: "Ease of Access", icon: "ease", items: ["ease", "tabtip"], links: [["Let Windows suggest settings", "ease"], ["Optimize visual display", "ease"]] },
];
const PAGES: Record<string, PageDef> = {
  actioncenter: { title: "Action Center", icon: "actioncenter", cat: "cat-system" },
  eventvwr: { title: "Event Viewer", icon: "history", cat: "cat-system" },
  cleanmgr: { title: "Disk Cleanup", icon: "drive", cat: "cat-system" },
  sysdiag: { title: "System Information", icon: "taskmgr", cat: "cat-system" },
  features: { title: "Windows Features", icon: "programs", cat: "cat-programs" },
  firewall: { title: "Windows Firewall", icon: "firewall", cat: "cat-system" },
  system: { title: "System", icon: "system", cat: "cat-system" },
  wupdate: { title: "Windows Update", icon: "update", cat: "cat-system" },
  power: { title: "Power Options", icon: "power", cat: "cat-system" },
  devmgr: { title: "Device Manager", icon: "devmgr", cat: "cat-system" },
  network: { title: "Network and Sharing Center", icon: "netcat", cat: "cat-network" },
  inetopts: { title: "Internet Options", icon: "inetopts", cat: "cat-network" },
  devices: { title: "Devices and Printers", icon: "devices", cat: "cat-hardware" },
  sound: { title: "Sound", icon: "sound", cat: "cat-hardware" },
  mouse: { title: "Mouse", icon: "mouse", cat: "cat-hardware" },
  keyboard: { title: "Keyboard", icon: "keyboard", cat: "cat-hardware" },
  programs: { title: "Programs and Features", icon: "programs", cat: "cat-programs" },
  defaultprogs: { title: "Default Programs", icon: "defaultprogs", cat: "cat-programs" },
  gadgets: { title: "Desktop Gadgets", icon: "gadgets", cat: "cat-programs" },
  users: { title: "User Accounts", icon: "users", cat: "cat-users" },
  personalization: { title: "Personalization", icon: "appearance", cat: "cat-appearance" },
  wallpaper: { title: "Desktop Background", icon: "appearance", cat: "cat-appearance" },
  wincolor: { title: "Window Color and Appearance", icon: "appearance", cat: "cat-appearance" },
  screensaver: { title: "Screen Saver Settings", icon: "display", cat: "cat-appearance" },
  deskicons: { title: "Desktop Icon Settings", icon: "desktop", cat: "cat-appearance" },
  display: { title: "Display", icon: "display", cat: "cat-appearance" },
  taskbar: { title: "Taskbar and Start Menu", icon: "taskbar", cat: "cat-appearance" },
  folderopts: { title: "Folder Options", icon: "folderopts", cat: "cat-appearance" },
  fonts: { title: "Fonts", icon: "fonts", cat: "cat-appearance" },
  indexing: { title: "Indexing Options", icon: "search", cat: "cat-system" },
  cleartype: { title: "ClearType Text Tuner", icon: "display", cat: "cat-appearance" },
  datetime: { title: "Date and Time", icon: "clock", cat: "cat-clock" },
  region: { title: "Region and Language", icon: "region", cat: "cat-clock" },
  ease: { title: "Ease of Access Center", icon: "ease", cat: "cat-ease" },
  mobility: { title: "Windows Mobility Center", icon: "power", cat: "cat-system" },
  reliability: { title: "Reliability Monitor", icon: "history", cat: "cat-system" },
  aero: { title: "Change the visuals and sounds on your computer", icon: "appearance", cat: "cat-appearance" },
  games: { title: "Games", icon: "gamecenter", cat: "cat-programs" },
  anytime: { title: "Windows Anytime Upgrade", icon: "trust", cat: "cat-system" },
  services: { title: "Administrative Tools", icon: "services", cat: "cat-system" },
  azman: { title: "Authorization Manager", icon: "shield", cat: "cat-system" },
  bsod: { title: "Blue Screen of Death Simulator", icon: "bsod", cat: "cat-system" },
  lightning: { title: "Lightning Tap Tap", icon: "lightning", cat: "cat-programs" },
  iscsi: { title: "iSCSI Initiator", icon: "drive", cat: "cat-system" },
  msconfig: { title: "System Configuration", icon: "msconfig", cat: "cat-system" },
  compmgmt: { title: "Computer Management", icon: "cmg", cat: "cat-system" },
  tasksched: { title: "Task Scheduler", icon: "tasksched", cat: "cat-system" },
  resmon: { title: "Resource Monitor", icon: "resmon", cat: "cat-system" },
  diskmgmt: { title: "Create and format hard disk partitions", icon: "diskmgmt", cat: "cat-system" },
  sysrestore: { title: "System Restore", icon: "sysrestore", cat: "cat-system" },
  defender: { title: "Windows Defender", icon: "defender", cat: "cat-system" },
  powershell: { title: "Windows PowerShell", icon: "powershell", cat: "cat-system" },

  fw: { title: "Windows Firewall with Advanced Security", icon: "shield", cat: "cat-system" },
  secpol: { title: "Local Security Policy", icon: "shield", cat: "cat-system" },
  perfmon: { title: "Performance Monitor", icon: "reliability", cat: "cat-system" },

  mdsched: { title: "Windows Memory Diagnostic", icon: "computer", cat: "cat-system" },
  rdp: { title: "Remote Desktop Connection", icon: "network", cat: "cat-network" },
  sync: { title: "Sync Center", icon: "share", cat: "cat-network" },
  migwiz: { title: "Windows Easy Transfer", icon: "programs", cat: "cat-programs" },
  mce: { title: "Windows Media Center", icon: "wmp", cat: "cat-programs" },
  backup: { title: "Backup and Restore", icon: "backup", cat: "cat-system" },
  bitlocker: { title: "BitLocker Drive Encryption", icon: "shield", cat: "cat-system" },
  homegroup: { title: "HomeGroup", icon: "homegroup", cat: "cat-network" },
  credmgr: { title: "Credential Manager", icon: "key", cat: "cat-users" },
  wei: { title: "Performance Information and Tools", icon: "taskmgr", cat: "cat-system" },
  ra: { title: "Windows Remote Assistance", icon: "help", cat: "cat-system" },
  eudc: { title: "Private Character Editor", icon: "charmap", cat: "cat-appearance" },
  wfs: { title: "Windows Fax and Scan", icon: "printer", cat: "cat-hardware" },
  support: { title: "Windows Support", icon: "help", cat: "cat-system" },
  tabtip: { title: "Tablet PC Input Panel", icon: "osk", cat: "cat-ease" },
  stkmgr: { title: "Sticky Notes", icon: "sticky2", cat: "cat-programs" },
  printmgmt: { title: "Print Management", icon: "printer", cat: "cat-hardware" },
  colorcpl: { title: "Color Management", icon: "display", cat: "cat-hardware" },
  recdisc: { title: "Create a System Repair Disc", icon: "cd", cat: "cat-system" },
  compsvc: { title: "Component Services", icon: "services", cat: "cat-system" },
  odbcad: { title: "ODBC Data Source Administrator", icon: "drive", cat: "cat-system" },
  sigverif: { title: "File Signature Verification", icon: "shield", cat: "cat-system" },
};
const ALL_ITEMS = ["admintools", "bsod", "lightning", "printmgmt", "colorcpl", "recdisc", "compsvc", "odbcad", "sigverif", "actioncenter", "eventvwr", "cleanmgr", "sysdiag", "features", "anytime", "datetime", "defaultprogs", "devmgr", "devices", "display", "ease", "folderopts", "fonts", "gadgets", "games", "inetopts", "keyboard", "mobility", "mouse", "network", "personalization", "power", "programs", "region", "reliability", "sound", "system", "taskbar", "wupdate", "users", "firewall", "aero", "services", "msconfig", "compmgmt", "tasksched", "resmon", "diskmgmt", "sysrestore", "defender", "powershell", "fw", "secpol", "perfmon", "indexing", "cleartype", "mdsched", "rdp", "sync", "migwiz", "mce", "eudc", "wfs", "support", "tabtip", "stkmgr", "backup", "bitlocker", "homegroup", "credmgr", "wei", "ra"];

const elevate = (name: string, fn: () => void) => uac({ name, publisher: "Microsoft Windows", onAllow: fn });

/* ------------------------------------------------------------ helper UI */
function Head({ title, desc }: { title: string; desc?: string }) {
  return (
    <>
      <h1 className="cp-h1">{title}</h1>
      {desc && <p className="cp-desc">{desc}</p>}
    </>
  );
}
function Sel<T extends string | number>({ value, onChange, opts }: { value: T; onChange: (v: T) => void; opts: [T, string][] }) {
  return (
    <select className="w7input" value={value} onChange={(e) => onChange((typeof value === "number" ? Number(e.target.value) : e.target.value) as T)}>
      {opts.map(([v, l]) => <option key={String(v)} value={v}>{l}</option>)}
    </select>
  );
}

/* ----------------------------------------------------------------- pages */
function System() {
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 4;
  const [name, setName] = useState(lsGet("win7.pcname", "PC"));
  return (
    <div>
      <Head title="View basic information about your computer" />
      <div className="cp-sec">Windows edition</div>
      <div className="cp-flex"><Icon name="flag" size={72} /><div><b>Windows 7 Ultimate</b><br />Copyright © 2009 Microsoft Corporation. All rights reserved.<br />Service Pack 1<br /><a onClick={() => openCP("wupdate")}>Get more features with a new edition of Windows 7</a></div></div>
      <div className="cp-sec">System</div>
      <table className="cp-t"><tbody>
        <tr><td>Rating:</td><td><b>7.4</b> Windows Experience Index</td></tr>
        <tr><td>Processor:</td><td>Virtual CPU @ 3.40GHz ({cores} cores)</td></tr>
        <tr><td>Installed memory (RAM):</td><td>{mem.toFixed(2)} GB ({(mem * 0.99).toFixed(2)} GB usable)</td></tr>
        <tr><td>System type:</td><td>64-bit Operating System</td></tr>
        <tr><td>Pen and Touch:</td><td>{navigator.maxTouchPoints > 0 ? "Touch Support with " + navigator.maxTouchPoints + " Touch Points" : "No Pen or Touch Input is available for this Display"}</td></tr>
      </tbody></table>
      <div className="cp-sec">Computer name, domain, and workgroup settings</div>
      <table className="cp-t"><tbody>
        <tr><td>Computer name:</td><td>{name}</td></tr>
        <tr><td>Full computer name:</td><td>{name}</td></tr>
        <tr><td>Workgroup:</td><td>WORKGROUP</td></tr>
      </tbody></table>
      <p><a onClick={() => elevate("System Properties", () => promptBox({ title: "Computer Name", text: "Type a new computer name:", value: name, onOk: (v) => { if (v.trim()) { setName(v.trim()); lsSet("win7.pcname", v.trim()); notify({ title: "Computer name", text: "Computer renamed to " + v.trim(), icon: "info" }); } } }))}>Change settings</a></p>
      <div className="cp-sec">Windows activation</div>
      <div className="cp-flex"><Icon name="shield" size={32} />Windows is activated<br />Product ID: 00426-OEM-8992662-00006</div>
    </div>
  );
}

function WUpdate() {
  const s = useStore((st) => st.settings);
  const [st, setSt] = useState<"idle" | "checking" | "found" | "installing" | "done">("idle");
  const [v, setV] = useState(0);
  const history = lsGet<string[]>("win7.wuhist", ["Security Update for Windows 7 (KB2813347) — Successful", "Update for Internet Explorer 8 (KB2598845) — Successful"]);
  /* The install completes in the tick that fills the bar: the record is written
     and the page advances there, so nothing has to watch for the number hitting
     a hundred in a second effect. */
  useEffect(() => {
    if (st !== "installing") return;
    const i = setInterval(() => setV((x) => {
      const next = Math.min(100, x + 6);
      if (next >= 100) {
        clearInterval(i);
        setSt("done");
        lsSet("win7.wuhist", ["Windows 7 Service Pack 1 (KB976932) — Successful", "Security Update for Windows 7 (KB3000483) — Successful", ...history]);
        notify({ title: "Windows Update", text: "Updates were installed. Restart your computer to finish.", icon: "info" });
      }
      return next;
    }), 250);
    return () => clearInterval(i);
  }, [st, history]);
  return (
    <div>
      <Head title="Windows Update" desc="Download and install updates to keep your computer secure." />
      <div className="cp-flex" style={{ gap: 14, padding: "10px 0" }}>
        <Icon name={st === "found" ? "warn" : "shield"} size={56} />
        <div style={{ flex: 1 }}>
          {st === "idle" && <><b style={{ fontSize: 15 }}>Windows is up to date</b><p>No updates are currently selected. Last checked: today.</p></>}
          {st === "checking" && <><b style={{ fontSize: 15 }}>Checking for updates...</b><div className="pbar" style={{ width: 300, marginTop: 8 }}><div style={{ width: "60%" }} /></div></>}
          {st === "found" && <><b style={{ fontSize: 15 }}>Download and install updates for your computer</b><p>3 important updates are available (48.2 MB).</p></>}
          {st === "installing" && <><b style={{ fontSize: 15 }}>Installing updates...</b><div className="pbar" style={{ width: 300, marginTop: 8 }}><div style={{ width: Math.min(100, v) + "%" }} /></div></>}
          {st === "done" && <><b style={{ fontSize: 15 }}>Restart your computer to finish installing important updates</b></>}
        </div>
        {(st === "idle") && <Btn onClick={() => { setSt("checking"); setTimeout(() => setSt("found"), 2200); }}>Check for updates</Btn>}
        {st === "found" && <Btn def onClick={() => elevate("Windows Update", () => { setV(0); setSt("installing"); })}>Install updates</Btn>}
        {st === "done" && <Btn def onClick={() => restart()}>Restart now</Btn>}
      </div>
      <GroupBox title="Important updates">
        {["Windows 7 Service Pack 1 (KB976932)", "Security Update for Windows 7 (KB3000483)", "Update for Microsoft .NET Framework (KB2736422)"].map((u) => <div key={u}><Icon name="update" size={14} /> {u}</div>)}
      </GroupBox>
      <GroupBox title="Change settings">
        {[["auto", "Install updates automatically (recommended)"], ["download", "Download updates but let me choose whether to install them"], ["notify", "Check for updates but let me choose whether to download and install them"], ["never", "Never check for updates (not recommended)"]].map(([k, l]) => <div key={k}><Radio checked={s.autoUpdate === k} onChange={() => setSettings({ autoUpdate: k })} label={l} /></div>)}
      </GroupBox>
      <div className="cp-sec">Update history</div>
      {history.slice(0, 6).map((h) => <div key={h} style={{ padding: "1px 0" }}>{h}</div>)}
    </div>
  );
}

function Firewall() {
  const fw = useStore((s) => s.settings.firewall);
  return (
    <div>
      <Head title="Help protect your computer with Windows Firewall" desc="Windows Firewall can help prevent hackers or malicious software from gaining access to your computer through the Internet or a network." />
      <div className={"fw-box " + (fw ? "on" : "off")}>
        <Icon name="shield" size={48} />
        <div>
          <b>Home or work (private) networks</b> {fw ? "Connected" : "Not protected"}
          <table className="cp-t"><tbody>
            <tr><td>Windows Firewall state:</td><td>{fw ? "On" : "Off"}</td></tr>
            <tr><td>Incoming connections:</td><td>{fw ? "Block all connections to programs that are not on the list of allowed programs" : "Allow all"}</td></tr>
            <tr><td>Active home or work (private) networks:</td><td>Network 2</td></tr>
            <tr><td>Notification state:</td><td>Notify me when Windows Firewall blocks a new program</td></tr>
          </tbody></table>
        </div>
      </div>
      <p><Btn onClick={() => openApp("fw")}>Advanced settings</Btn> <Btn def onClick={() => elevate("Windows Firewall", () => { setSettings({ firewall: !fw }); notify({ title: "Windows Firewall", text: fw ? "Windows Firewall is now turned off. Your computer may be at risk." : "Windows Firewall is turned on.", icon: fw ? "warn" : "info" }); })}>{fw ? "Turn Windows Firewall off" : "Turn Windows Firewall on"}</Btn> <Btn onClick={() => msgBox({ title: "Windows Firewall", text: "Settings were restored to default values.", icon: "info" })}>Restore defaults</Btn></p>
    </div>
  );
}

function Power() {
  const p = useStore((s) => s.settings.power);
  /* Whether this device has a battery decides whether the battery UI exists at
     all — a desktop PC shows none, exactly as Windows 7 does. */
  const battery = useBattery();
  const shown = effectiveBattery(p.batteryLevel ?? 100, p.charging ?? true);
  const plans: [string, string, string][] = [["balanced", "Balanced (recommended)", "Automatically balances performance with energy consumption on capable hardware."], ["saver", "Power saver", "Saves energy by reducing your computer's performance where possible."], ["high", "High performance", "Favors performance, but may use more energy."]];
  const times: [number, string][] = [[1, "1 minute"], [5, "5 minutes"], [10, "10 minutes"], [15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [0, "Never"]];
  return (
    <div>
      <Head title="Select a power plan" desc="Power plans can help you maximize your computer's performance or conserve energy." />
      {plans.map(([k, n, d]) => (
        <div key={k} className="plan"><Radio checked={p.plan === k} onChange={() => setSettings({ power: { ...p, plan: k } })} label={<b>{n}</b>} /><div className="cp-desc" style={{ marginLeft: 22 }}>{d}</div></div>
      ))}
      <GroupBox title="Edit plan settings">
        <table className="cp-t"><tbody>
          <tr><td>Turn off the display:</td><td><Sel value={p.display} onChange={(v) => setSettings({ power: { ...p, display: v } })} opts={times} /></td></tr>
          <tr><td>Put the computer to sleep:</td><td><Sel value={p.sleep} onChange={(v) => setSettings({ power: { ...p, sleep: v } })} opts={times} /></td></tr>
        </tbody></table>
        <p className="cp-desc">The computer goes to sleep after the selected idle time. Click or press a key to wake it.</p>
      </GroupBox>
      {/* Windows 7 → Power Options → Change plan settings → Change advanced
          power settings → Sleep. Hibernation is a hiberfil.sys you either have
          or do not: the "Hibernate" entry on the power button menu appears only
          while this is on, and hybrid sleep writes the hiberfile before sleeping. */}
      <GroupBox title="Sleep and hibernation">
        <p><Check checked={p.hibernate} onChange={(v) => { setSettings({ power: { ...p, hibernate: v } }); lsSet("win7.hiberfil", v); notify({ title: "Power Options", text: v ? "Hibernation was turned on: hiberfil.sys now exists and Hibernate appears on the Start menu power menu." : "Hibernation was turned off and hiberfil.sys was deleted.", icon: "info" }); }} label="Enable hibernation (creates hiberfil.sys)" /></p>
        <p><Check checked={p.hybridSleep} disabled={!p.hibernate} onChange={(v) => setSettings({ power: { ...p, hybridSleep: v } })} label="Allow hybrid sleep (save the session to disk before sleeping)" /></p>
        <table className="cp-t"><tbody>
          <tr><td>Hibernate after:</td><td><Sel value={p.hibernateAfter} onChange={(v) => setSettings({ power: { ...p, hibernateAfter: v } })} opts={[[30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [180, "3 hours"], [360, "6 hours"], [0, "Never"]]} /></td></tr>
          <tr><td>hiberfil.sys size:</td><td>{p.hibernate ? Math.round(((navigator as unknown as { deviceMemory?: number }).deviceMemory || 8) * 1024 * 0.75) + " MB (75% of RAM)" : "Not present"}</td></tr>
        </tbody></table>
        <p><Btn onClick={() => hibernate()}>Hibernate now</Btn> <Btn onClick={() => { setSettings({ power: { ...p, hibernate: !p.hibernate } }); }}>{p.hibernate ? "Run powercfg /hibernate off" : "Run powercfg /hibernate on"}</Btn></p>
        <p className="cp-desc">The command prompt equivalent is <code>powercfg /hibernate on</code> or <code>off</code>; <code>powercfg /a</code> lists the sleep states this PC reports.</p>
      </GroupBox>
      {/*
       * Windows 7 → Power Options → Change plan settings → Change advanced power
       * settings → Battery. This whole group exists only on hardware with a
       * battery: on a desktop tower Power Options has no Battery branch at all,
       * and the plan settings read "Plugged in" only. `useBattery` asks the
       * device, so the group now appears on a laptop and disappears on a
       * desktop instead of always being there.
       *
       * The override at the bottom is not a Windows setting; it is here so a
       * device the browser cannot identify (a VM, a laptop with the pack pulled)
       * can still be told what it is.
       */}
      {battery.present ? (
        <GroupBox title="Battery">
          <p>Battery charge: <b>{shown.level}%</b>{shown.charging ? " (plugged in)" : " (on battery)"}</p>
          <p><Slider value={shown.level} min={0} max={100} onChange={(v) => { setSettings({ power: { ...p, batteryLevel: v } }); checkBattery(v, p.charging ?? true); }} /></p>
          <p><Check checked={shown.charging} onChange={(v) => setSettings({ power: { ...p, charging: v } })} label="Plugged in (charging)" /></p>
          <p className="cp-desc">Low battery alarm at 10%, critical battery alarm at 5% — the Windows 7 defaults. Each plays its program event once until the charge recovers.</p>
          <p className="cp-desc">Detected from {battery.source === "api" ? "this device's battery" : battery.source === "override" ? "the setting below" : "the type of device this browser reports"}.</p>
        </GroupBox>
      ) : (
        <GroupBox title="Battery">
          <p className="cp-desc">This PC has no battery, so Windows does not show a battery meter, a charge level or the battery alarms. The power plan below still applies.</p>
        </GroupBox>
      )}
      <GroupBox title="Battery detection">
        <p className="cp-desc">The battery settings above {battery.present ? "are" : "are not"} shown because this browser reports {battery.present ? "a battery" : "no battery"}. Choose what this PC is:</p>
        <p>
          <Radio checked={batteryOverride() === null} onChange={() => setBatteryOverride(null)} label="Detect automatically" />
          <Radio checked={batteryOverride() === true} onChange={() => setBatteryOverride(true)} label="This PC has a battery" />
          <Radio checked={batteryOverride() === false} onChange={() => setBatteryOverride(false)} label="This PC has no battery" />
        </p>
      </GroupBox>
    </div>
  );
}

function SoundPage({ nav }: { nav: (p: string) => void }) {
  void nav;
  const s = useStore((st) => st.settings);
  const [tab, setTab] = useState("Sounds");
  const [ev, setEv] = useState<SysSound>("logon");
  /** bumped when an assignment changes so the selects re-read localStorage */
  const [tick, setTick] = useState(0);
  void tick;
  return (
    <div className="cp-dialog">
      <Tabs tabs={["Playback", "Recording", "Sounds", "Sound Schemes", "Communications"]} value={tab} onChange={setTab} />
      <div className="cp-tabbody">
        {tab === "Playback" && (
          <div>
            <p>Select a playback device below to modify its settings:</p>
            <div className="dev-card sel"><Icon name="audio" size={40} /><div><b>Speakers</b><br />High Definition Audio Device<br />Default Device</div></div>
            <p>Master volume: <Slider value={s.volume} onChange={(v) => setSettings({ volume: v, muted: false })} style={{ width: 220 }} /> {s.muted ? "Muted" : s.volume + "%"}</p>
            <Check checked={s.muted} onChange={(v) => setSettings({ muted: v })} label="Mute" />
            <p><Btn onClick={() => playSys("ding")}>Test</Btn></p>
          </div>
        )}
        {tab === "Recording" && <div><div className="dev-card sel"><Icon name="recorder" size={40} /><div><b>Microphone</b><br />High Definition Audio Device<br />Default Device</div></div><p><Btn onClick={() => openApp("recorder")}>Open Sound Recorder</Btn></p></div>}
        {tab === "Sounds" && (
          <div className="sound-page">
            <p>A sound scheme is a set of sounds applied to events in Windows and programs. You can select Windows Default, one of the extra schemes, or No Sounds.</p>
            <p>
              Sound Scheme:{" "}
              <Sel value={s.soundScheme} onChange={(v) => setSettings({ soundScheme: v })} opts={SCHEMES.map((x) => [x as string, x as string])} />
              {s.soundScheme !== "Windows Default" && s.soundScheme !== "No Sounds" ? <span className="dim"> (modified)</span> : null}
            </p>
            {/* Windows 7 shows the scheme's description under the drop-down;
                this PC offers two Windows versions' worth of schemes, so the
                line also says which one a scheme came from. */}
            <p className="dim">
              {SCHEME_META[s.soundScheme as keyof typeof SCHEME_META]?.version ?? "Windows 7"} — {SCHEME_META[s.soundScheme as keyof typeof SCHEME_META]?.note ?? ""}
            </p>
            <div className="sound-grid">
              <div className="ev-list">
                <div className="ev-head">Program Events</div>
                {SOUND_EVENTS.map((e) => (
                  <div key={e.key} className={"ev-row" + (ev === e.key ? " sel" : "")} onClick={() => setEv(e.key)}>
                    <Icon name="audio" size={14} /> {e.label}
                  </div>
                ))}
              </div>
              <div className="ev-side">
                {/* Windows 7 lets you change the sound for an event, not just
                    test it: the Sounds drop-down lists every clip in the
                    scheme's Media folder and (None) silences the event. */}
                <p className="dim">Sounds:</p>
                <Sel
                  value={soundFor(s.soundScheme, ev) ?? "(None)"}
                  onChange={(v) => { setSoundFor(s.soundScheme, ev, v === "(None)" ? null : v); setTick((t) => t + 1); }}
                  opts={[["(None)", "(None)"], ...SOUND_CLIPS.map((c) => [c, clipLabel(c)] as [string, string])]}
                />
                <p><Btn onClick={() => playPreview(s.soundScheme, ev)} disabled={isNoSounds(s.soundScheme) || soundFor(s.soundScheme, ev) === null}>Test</Btn></p>
                <p className="dim">Click an event to select it, choose a sound, then press Test to hear it in the current scheme.</p>
                <p className="dim">
                  Schemes: {SCHEMES.filter((x) => x !== "No Sounds").length} sound schemes plus No Sounds —{" "}
                  {SCHEMES.filter((x) => !x.startsWith("Vista ") && x !== "No Sounds").length} from Windows 7,{" "}
                  {SCHEMES.filter((x) => x.startsWith("Vista ")).length} from Windows Vista.
                </p>
                <p><Btn onClick={() => { SOUND_EVENTS.forEach((e) => setSoundFor(s.soundScheme, e.key, undefined)); setTick((t) => t + 1); }}>Restore this scheme&apos;s defaults</Btn></p>
              </div>
            </div>
            <p><Check checked={s.playStartupSound} onChange={(v) => setSettings({ playStartupSound: v })} label="Play Windows Startup sound" /></p>
          </div>
        )}
        {tab === "Sound Schemes" && (
          <div className="schemes-page">
            <p>
              A sound scheme is a set of sounds applied to the events in Windows and programs. This PC carries the Windows 7
              sets and the Windows Vista sets; pick one below and every program event is reassigned to it.
            </p>
            {(["Windows 7", "Windows Vista"] as const).map((version) => (
              <div key={version} className="scheme-group">
                <h3>{version} schemes</h3>
                <div className="scheme-grid">
                  {SCHEMES.filter((x) => SCHEME_META[x].version === version).map((x) => (
                    <div
                      key={x}
                      className={"scheme-card" + (s.soundScheme === x ? " on" : "")}
                      onClick={() => { setSettings({ soundScheme: x }); }}
                      title={`Use the ${x} scheme`}
                    >
                      <div className="scheme-head">
                        <Icon name="audio" size={18} />
                        <b>{x}</b>
                      </div>
                      <span>{SCHEME_META[x].note}</span>
                      <div className="scheme-actions">
                        <Btn onClick={() => playPreview(x, "startup")} disabled={isNoSounds(x)}>Play startup</Btn>
                        <Btn onClick={() => playPreview(x, "notify")} disabled={isNoSounds(x)}>Play notify</Btn>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="dim">
              The Windows Vista sets are the genuine Vista recordings, imported from the Vista media by{" "}
              <code>scripts/import-vista-sounds.mjs</code>. Glass, Pearl and Tinker only override the events they
              were authored for; everything else falls back to the Vista Default clip, as in Windows.
            </p>
          </div>
        )}
        {tab === "Communications" && (
          <div>
            <p>When Windows detects communications activity:</p>
            <div><Radio checked={s.commActivity === "none"} onChange={() => setSettings({ commActivity: "none" })} label="Do nothing" /></div>
            <div><Radio checked={s.commActivity === "80"} onChange={() => setSettings({ commActivity: "80" })} label="Reduce the volume of other sounds by 80%" /></div>
            <div><Radio checked={s.commActivity === "50"} onChange={() => setSettings({ commActivity: "50" })} label="Reduce the volume of other sounds by 50%" /></div>
            <div><Radio checked={s.commActivity === "mute"} onChange={() => setSettings({ commActivity: "mute" })} label="Mute all other sounds" /></div>
            <p className="cp-desc">In Windows 7 this setting lets a voice call duck the music and system sounds. Here it is applied to the volume flyout when a simulated call starts.</p>
            <p><Btn onClick={() => { const lvl = s.volume; setSettings({ volume: s.commActivity === "mute" ? 0 : s.commActivity === "80" ? Math.round(lvl * 0.2) : s.commActivity === "50" ? Math.round(lvl * 0.5) : lvl, muted: s.commActivity === "mute" }); notify({ title: "Sound", text: "Communication activity detected — the other sounds were adjusted.", icon: "info" }); }}>Test the setting</Btn></p>
          </div>
        )}
      </div>
    </div>
  );
}

const THEMES: { name: string; theme: Settings["theme"]; wp: string; color: string; group: string; sound: string }[] = [
  // The seven Aero themes that shipped with a clean Windows 7 install (a
  // country theme is added on top of these by the OEM/region).
  { name: "Windows 7", theme: "aero", wp: "win7", color: "sky", group: "Aero Themes", sound: "Windows Default" },
  { name: "Architecture", theme: "aero", wp: "architecture", color: "slate", group: "Aero Themes", sound: "Cityscape" },
  { name: "Characters", theme: "aero", wp: "characters", color: "violet", group: "Aero Themes", sound: "Characters" },
  { name: "Landscapes", theme: "aero", wp: "landscapes", color: "leaf", group: "Aero Themes", sound: "Landscape" },
  { name: "Nature", theme: "aero", wp: "nature", color: "leaf", group: "Aero Themes", sound: "Delta" },
  { name: "Scenes", theme: "aero", wp: "scenes", color: "sea", group: "Aero Themes", sound: "Sonata" },
  { name: "United Kingdom", theme: "aero", wp: "geometric", color: "frost", group: "Aero Themes", sound: "Heritage" },
  { name: "Windows 7 Basic", theme: "basic", wp: "win7", color: "twilight", group: "Basic and High Contrast Themes", sound: "Windows Default" },
  { name: "Windows Classic", theme: "classic", wp: "bluesolid", color: "twilight", group: "Basic and High Contrast Themes", sound: "No Sounds" },
  { name: "High Contrast #1", theme: "hc", wp: "blacksolid", color: "smoke", group: "Basic and High Contrast Themes", sound: "No Sounds" },
  { name: "High Contrast #2", theme: "hc", wp: "blacksolid", color: "smoke", group: "Basic and High Contrast Themes", sound: "No Sounds" },
  { name: "High Contrast Black", theme: "hc", wp: "blacksolid", color: "smoke", group: "Basic and High Contrast Themes", sound: "No Sounds" },
  { name: "High Contrast White", theme: "hc", wp: "blacksolid", color: "frost", group: "Basic and High Contrast Themes", sound: "No Sounds" },
];
function Personalization({ nav }: { nav: (p: string) => void }) {
  const s = useStore((st) => st.settings);
  const cur = THEMES.find((t) => t.theme === s.theme && t.wp === s.wallpaper && t.color === s.colorKey);
  const mine = lsGet<string[]>("win7.mythemes", []);
  const [selTheme, setSelTheme] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const groups = ["My Themes", "Aero Themes", "Basic and High Contrast Themes"];
  void tick;
  return (
    <div>
      <Head title="Change the visuals and sounds on your computer" desc="Click a theme to change the desktop background, window color, sounds, and screen saver all at once." />
      {groups.map((g) => (
        <div key={g}>
          <div className="cp-sec">{g}</div>
          <div className="theme-grid">
            {g === "My Themes" && !mine.length && <div className="cp-note">You have not saved any themes yet. Change your desktop background, window colour, sounds or screen saver, then click <b>Save theme</b>.</div>}
            {g === "My Themes"
              ? mine.map((name) => {
                  const t = lsGet<{ wp: string; color: string; theme: Settings["theme"]; sound: string } | null>("win7.theme." + name, null);
                  if (!t) return null;
                  return (
                    <div key={name} className={"theme-card" + (selTheme === name ? " sel" : "")} onClick={() => { setSelTheme(name); setSettings({ ...t }); }} onContextMenu={(e) => { e.preventDefault(); msgBox({ title: "Personalization", text: `Delete the theme "${name}"?`, icon: "warn", buttons: ["Delete", "Cancel"], onResult: (b) => { if (b !== "Delete") return; lsSet("win7.mythemes", mine.filter((n) => n !== name)); setSelTheme(null); setTick(tick + 1); } }); }}>
                      <div className="theme-prev" style={wpStyle(t.wp, "fill")}><div className="tp-win" style={{ background: `rgba(${COLORS.find((c) => c.key === t.color)?.rgb.join(",") || "116,184,252"},.7)` }}><i /></div></div>
                      {name}
                    </div>
                  );
                })
              : THEMES.filter((t) => t.group === g).map((t) => (
              <div key={t.name} className={"theme-card" + (cur?.name === t.name ? " sel" : "")} onClick={() => setSettings({ theme: t.theme, wallpaper: t.wp, colorKey: t.color, soundScheme: t.sound, transparency: t.theme === "aero" ? true : s.transparency })}>
                <div className={"theme-prev t-" + t.theme} style={wpStyle(t.wp, "fill")}>
                  <div className="tp-win" style={{ background: t.theme === "aero" ? `rgba(${COLORS.find((c) => c.key === t.color)!.rgb.join(",")},.7)` : undefined }}><i /></div>
                </div>
                {t.name}
              </div>
            ))}
          </div>
        </div>
      ))}
      <p style={{ marginTop: 10 }}>
        <Btn onClick={() => {
          const name = prompt("Save theme as:", "My Theme")?.trim();
          if (!name) return;
          lsSet("win7.theme." + name, { wp: s.wallpaper, color: s.colorKey, theme: s.theme, sound: s.soundScheme });
          lsSet("win7.mythemes", [...new Set([...mine, name])]);
          setSelTheme(name);
          setTick(tick + 1);
        }}>Save theme</Btn>
        <span style={{ marginLeft: 10, color: "#4d647c" }}>Aero theme {cur ? cur.name : "custom"}{s.transparency ? " · transparency on" : ""}</span>
      </p>
      <div className="cp-bottom">
        {[["wallpaper", "Desktop Background", "appearance"], ["wincolor", "Window Color", "appearance"], ["sound", "Sounds", "sound"], ["screensaver", "Screen Saver", "display"]].map(([p, l, ic]) => (
          <div key={p} className="cp-bt" onClick={() => nav(p)}><Icon name={ic} size={32} /><span>{l}</span></div>
        ))}
      </div>
    </div>
  );
}

function Wallpaper() {
  const s = useStore((st) => st.settings);
  const fs = useStore((st) => st.fs);
  const pics = children("pics", fs).filter((n) => n.type === "file" && n.content?.startsWith("data:image"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /* The media library is read straight from the store on first paint, and then
     re-read whenever the shell says it changed. */
  const [media, setMedia] = useState(() => listMedia());
  const refresh = useCallback(() => setMedia(listMedia()), []);
  useEffect(() => {
    const on = () => refresh();
    window.addEventListener("win7-media-changed", on);
    return () => window.removeEventListener("win7-media-changed", on);
  }, [refresh]);

  const upload = async (files: FileList | File[] | null) => {
    if (!files || !files.length) return;
    setErr("");
    setBusy(true);
    try {
      let last: MediaMeta | null = null;
      for (const f of Array.from(files)) {
        if (!/^(image|video)\//.test(f.type)) {
          setErr(`"${f.name}" is not a photo or video.`);
          continue;
        }
        last = await addMedia(f);
      }
      refresh();
      window.dispatchEvent(new Event("win7-media-changed"));
      if (last) setSettings({ wallpaper: "media:" + last.id });
    } catch {
      setErr("That file could not be saved — it may be too large for this browser.");
    } finally {
      setBusy(false);
    }
  };

  const del = async (m: MediaMeta) => {
    await removeMedia(m.id);
    if (s.wallpaper === "media:" + m.id) setSettings({ wallpaper: "win7" });
    refresh();
    window.dispatchEvent(new Event("win7-media-changed"));
  };

  return (
    <div>
      <Head title="Choose your desktop background" desc="Click a picture to make it your desktop background, or add your own photo or video." />
      <div
        className={"wp-drop" + (drag ? " drag" : "")}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
      >
        <Icon name="photos" size={32} />
        <div>
          <b>Add a photo or video</b>
          <p>Drop a file here, or <a onClick={() => fileRef.current?.click()}>browse your computer</a>. JPG, PNG, GIF, WebP, MP4, WebM and MOV · kept in this browser only.</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => { upload(e.target.files); e.currentTarget.value = ""; }}
        />
      </div>
      {busy && <p className="cp-desc">Adding your file…</p>}
      {err && <p className="cp-err">{err}</p>}

      {media.length > 0 && (
        <>
          <div className="cp-sec">Your backgrounds</div>
          <div className="wp-grid">
            {media.map((m) => (
              <div
                key={m.id}
                className={"wp-item media" + (s.wallpaper === "media:" + m.id ? " sel" : "") + (m.kind === "video" ? " is-video" : "")}
                title={`${m.name} — ${m.w}×${m.h}${m.kind === "video" ? ` · ${prettyDur(m.duration)}` : ""} · ${prettySize(m.size)}`}
                onClick={() => setSettings({ wallpaper: "media:" + m.id })}
              >
                <MediaThumb id={m.id} kind={m.kind} />
                <span className="wp-badge">{m.kind === "video" ? "▶ " + (prettyDur(m.duration) || "Video") : "Photo"}</span>
                <button className="wp-del" title="Remove" onClick={(e) => { e.stopPropagation(); del(m); }}>✕</button>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="cp-sec">Windows backgrounds</div>
      {[...new Set(WALLPAPERS.map((w) => w.pack))].map((pack) => (
        <div key={pack} className="wp-pack">
          <div className="wp-pack-h">{pack}</div>
          <div className="wp-grid">
            {WALLPAPERS.filter((w) => w.pack === pack).map((w) => (
              <div key={w.key} className={"wp-item" + (s.wallpaper === w.key ? " sel" : "")} style={wpStyle(w.key, "fill")} title={w.name} onClick={() => setSettings({ wallpaper: w.key })}>{w.name}</div>
            ))}
          </div>
        </div>
      ))}
      <div className="wp-pack">
        <div className="wp-pack-h">Your pictures</div>
        <div className="wp-grid">
          {pics.map((p) => <div key={p.id} className={"wp-item" + (s.wallpaper === "fs:" + p.id ? " sel" : "")} style={{ backgroundImage: `url("${p.content}")` }} title={p.name} onClick={() => setSettings({ wallpaper: "fs:" + p.id })}>{p.name}</div>)}
        </div>
      </div>
      <p>
        Picture position:{" "}
        <Sel
          value={s.wpPos}
          onChange={(v) => setSettings({ wpPos: v as typeof s.wpPos })}
          opts={s.wallpaper.startsWith("media:") ? WP_FITS.map((f) => [f.key, f.label]) as [string, string][] : [["fill", "Fill"], ["fit", "Fit"], ["stretch", "Stretch"], ["tile", "Tile"], ["center", "Center"]]}
        />{" "}
        <span className="cp-desc">
          {s.wallpaper.startsWith("media:") ? "(Stretch is not offered — it distorts photos and videos.)" : "(applies to pictures from your Pictures library)"}
        </span>
      </p>
      {s.wallpaper.startsWith("media:") && (
        <p><Check checked={s.wpSound} onChange={(v) => setSettings({ wpSound: v })} label="Play audio from the video background" /></p>
      )}
    </div>
  );
}

/** Small preview of a stored background (object URL is created on demand). */
function MediaThumb({ id, kind }: { id: string; kind: "image" | "video" }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    mediaUrl(id).then((u) => live && setUrl(u));
    return () => { live = false; };
  }, [id]);
  if (!url) return <div className="wp-thumb-empty" />;
  return kind === "video" ? <video src={url} muted playsInline preload="metadata" className="wp-thumb" /> : <img src={url} alt="" className="wp-thumb" />;
}

function WinColor() {
  const s = useStore((st) => st.settings);
  return (
    <div>
      <Head title="Change the color of your window borders, Start menu, and taskbar" />
      <div className="color-grid">
        {COLORS.map((c) => <div key={c.key} title={c.name} className={"color-sw" + (s.colorKey === c.key ? " sel" : "")} style={{ background: `rgb(${c.rgb.join(",")})` }} onClick={() => setSettings({ colorKey: c.key, theme: s.theme === "classic" || s.theme === "hc" ? "aero" : s.theme })} />)}
      </div>
      <p><Check checked={s.transparency} onChange={(v) => setSettings({ transparency: v })} label="Enable transparency" disabled={s.theme !== "aero"} /></p>
      <p>Color intensity: <Slider value={s.intensity} onChange={(v) => setSettings({ intensity: v })} style={{ width: 240 }} /> {s.intensity}%</p>
      <p>Current color: <b>{COLORS.find((c) => c.key === s.colorKey)?.name}</b>. Theme: <b>{{ aero: "Windows 7 (Aero)", basic: "Windows 7 Basic", classic: "Windows Classic", hc: "High Contrast" }[s.theme]}</b></p>
      <p><Btn onClick={() => setSettings({ theme: "aero", transparency: true })}>Switch to Aero</Btn> <Btn onClick={() => setSettings({ theme: "basic" })}>Switch to Basic</Btn></p>
    </div>
  );
}

function ScreenSaver() {
  const s = useStore((st) => st.settings);
  const [preview, setPreview] = useState(false);
  const SS: [Settings["screensaver"], string][] = [
    ["none", "(None)"],
    ["blank", "Blank"],
    ["bubbles", "Bubbles"],
    ["mystify", "Mystify"],
    ["ribbons", "Ribbons"],
    ["photos", "Photos"],
    ["text3d", "3D Text"],
    ["bluescreen", "BlueScreen"],
  ];
  return (
    <div className="cp-dialog">
      <div className="cp-tabbody">
        <div className="sssel-row">
          {/* the little monitor in the Windows 7 dialog shows the chosen saver */}
          <span className={"sssel-mini ss-" + s.screensaver} aria-hidden="true" />
          <table className="cp-t"><tbody>
            <tr><td>Screen saver:</td><td>
              <Sel value={s.screensaver} onChange={(v) => setSettings({ screensaver: v })} opts={SS} />
              <Btn disabled={s.screensaver === "none"} onClick={() => { setPreview(true); setState({ screensaverOn: true }); }}>Preview</Btn>
            </td></tr>
            <tr><td>Wait:</td><td>
              <input className="w7input" type="number" min={1} max={9999} value={s.ssWait} onChange={(e) => setSettings({ ssWait: Math.max(1, +e.target.value || 1) })} style={{ width: 64 }} /> minutes
              <span className="ss-resume"><Check checked={s.ssPassword} onChange={(v) => setSettings({ ssPassword: v })} label="On resume, display logon screen" /></span>
            </td></tr>
          </tbody></table>
        </div>
        {/* The per-saver settings dialog Windows 7 shows behind "Settings…" */}
        {s.screensaver === "bubbles" && (
          <GroupBox title="Bubbles Settings">
            <p>Bubbles: <Slider value={s.ssBubbles.count} min={3} max={80} onChange={(v) => setSettings({ ssBubbles: { ...s.ssBubbles, count: v } })} /> {s.ssBubbles.count}</p>
            <p>Size: <Slider value={s.ssBubbles.size} min={12} max={160} onChange={(v) => setSettings({ ssBubbles: { ...s.ssBubbles, size: v } })} /> {s.ssBubbles.size}</p>
            <p><Check checked={s.ssBubbles.shadow} onChange={(v) => setSettings({ ssBubbles: { ...s.ssBubbles, shadow: v } })} label="Show bubbles with shadows" /></p>
            <p>Colours:
              {["#8fd0ff", "#ffffff", "#ffd28f", "#b6ffb0", "#ffb0e9", "#ffe98a"].map((c) => (
                <button key={c} className={"ss-swatch" + (s.ssBubbles.colors.includes(c) ? " on" : "")} style={{ background: c }} title={c}
                  onClick={() => setSettings({ ssBubbles: { ...s.ssBubbles, colors: s.ssBubbles.colors.includes(c) ? s.ssBubbles.colors.filter((x) => x !== c) : [...s.ssBubbles.colors, c].slice(-3) } })} />
              ))}
            </p>
            <p className="cp-desc">The screen saver cycles through the ticked colours. It needs at least one.</p>
          </GroupBox>
        )}
        {s.screensaver === "ribbons" && (
          <GroupBox title="Ribbons Settings">
            <p>Number of ribbons: <Slider value={s.ssRibbons.count} min={1} max={10} onChange={(v) => setSettings({ ssRibbons: { ...s.ssRibbons, count: v } })} /> {s.ssRibbons.count}</p>
            <p>Trail length: <Slider value={Math.round(s.ssRibbons.trail * 100)} min={1} max={40} onChange={(v) => setSettings({ ssRibbons: { ...s.ssRibbons, trail: v / 100 } })} /> {Math.round(s.ssRibbons.trail * 100)}</p>
          </GroupBox>
        )}
        {s.screensaver === "photos" && (
          <GroupBox title="Photos Settings">
            <p>Slide show speed: <Sel value={s.ssPhotos.every} onChange={(v) => setSettings({ ssPhotos: { ...s.ssPhotos, every: v } })} opts={[[3, "Fast"], [6, "Medium"], [12, "Slow"], [30, "Very slow"]]} /></p>
            <p><Check checked={s.ssPhotos.shuffle} onChange={(v) => setSettings({ ssPhotos: { ...s.ssPhotos, shuffle: v } })} label="Shuffle the pictures" /></p>
            <p className="cp-desc">Photos come from the Pictures library. Add a picture there and it joins the slide show.</p>
          </GroupBox>
        )}
        {s.screensaver === "text3d" && (
          <GroupBox title="3D Text Settings">
            <div className="cp-flex" style={{ gap: 8, alignItems: "center" }}><span>Text:</span>
              <input className="w7input" style={{ width: 200 }} value={s.ssText3D.text} onChange={(e) => setSettings({ ssText3D: { ...s.ssText3D, text: e.target.value } })} /></div>
            <p>Font: <Sel value={s.ssText3D.font} onChange={(v) => setSettings({ ssText3D: { ...s.ssText3D, font: v } })} opts={[["Segoe UI Light", "Segoe UI Light"], ["Segoe UI", "Segoe UI"], ["Tahoma", "Tahoma"], ["Times New Roman", "Times New Roman"], ["Arial Black", "Arial Black"], ["Consolas", "Consolas"]]} /></p>
            <p>Size: <Slider value={s.ssText3D.size} onChange={(v) => setSettings({ ssText3D: { ...s.ssText3D, size: v } })} style={{ width: 160 }} /> {s.ssText3D.size}</p>
            <p>Rotating speed: <Slider value={s.ssText3D.spin} onChange={(v) => setSettings({ ssText3D: { ...s.ssText3D, spin: v } })} style={{ width: 160 }} /> {s.ssText3D.spin}</p>
            <p>Surface: <Sel value={s.ssText3D.surface} onChange={(v) => setSettings({ ssText3D: { ...s.ssText3D, surface: v } })} opts={[["solid", "Solid colour"], ["texture", "Texture"], ["reflective", "Reflective"]]} /></p>
          </GroupBox>
        )}
        {/* The Sysinternals BlueScreen saver — Microsoft's own 1996-vintage
            prank tool, still published on sysinternals.com. It deliberately
            mimics a bug check, and then a cold boot with CHKDSK. */}
        {s.screensaver === "bluescreen" && (
          <GroupBox title="BlueScreen Settings">
            <p>Stop code: <Sel value={s.ssBsod.stop} onChange={(v) => setSettings({ ssBsod: { ...s.ssBsod, stop: v } })} opts={[["random", "Random (cycles through the stop codes)"], ["0x0000007B", "0x0000007B INACCESSIBLE_BOOT_DEVICE"], ["0x0000000A", "0x0000000A IRQL_NOT_LESS_OR_EQUAL"], ["0x00000050", "0x00000050 PAGE_FAULT_IN_NONPAGED_AREA"], ["0x000000C2", "0x000000C2 BAD_POOL_CALLER"], ["0x0000003B", "0x0000003B SYSTEM_SERVICE_EXCEPTION"], ["0x000000ED", "0x000000ED UNMOUNTABLE_BOOT_VOLUME"]]} /></p>
            <p><Check checked={s.ssBsod.simulateBoot} onChange={(v) => setSettings({ ssBsod: { ...s.ssBsod, simulateBoot: v } })} label="Simulate the startup screen and a CHKDSK pass after the blue screen" /></p>
            <p><Check checked={s.ssBsod.restart} onChange={(v) => setSettings({ ssBsod: { ...s.ssBsod, restart: v } })} label="Show the simulated restart counter" /></p>
            <p>Switch screen every: <Slider value={s.ssBsod.cycle} min={5} max={120} onChange={(v) => setSettings({ ssBsod: { ...s.ssBsod, cycle: v } })} /> {s.ssBsod.cycle} s</p>
            <p className="cp-desc">This is the Windows Sysinternals BlueScreen screen saver (BLUESCRN.SCR): it mimics a stop screen and the boot that follows it, cycling every 15 seconds by default. It never touches your files.</p>
          </GroupBox>
        )}
        {(s.screensaver === "mystify" || s.screensaver === "blank") && (
          <GroupBox title={(s.screensaver === "mystify" ? "Mystify" : "Blank") + " Settings"}>
            <p className="cp-desc">{s.screensaver === "mystify" ? "Mystify draws a pair of ribbons that fold over themselves, leaving arcs of coloured light behind them." : "Blank shows a black screen when the computer is idle."} Windows 7 has no options for this saver beyond the wait time.</p>
          </GroupBox>
        )}
        <p className="cp-desc">The screen saver starts after the computer has been idle for the selected time. Pressing any key, moving the mouse or clicking returns to the desktop{s.ssPassword ? ", and the logon screen is shown first because \"On resume, display logon screen\" is ticked" : ""}.</p>
      </div>
      {preview && (
        <div className="ss-preview-note">Previewing {s.screensaver} — click the desktop or press a key to stop</div>
      )}
      {void setPreview}
    </div>
  );
}

function DeskIcons() {
  const s = useStore((st) => st.settings);
  const set = (k: string, v: boolean) => setSettings({ sysIcons: { ...s.sysIcons, [k]: v } });
  return (
    <div className="cp-dialog">
      <div className="cp-tabbody">
        <GroupBox title="Desktop icons">
          {[["computer", "Computer"], ["user", "User's Files"], ["network", "Network"], ["recycle", "Recycle Bin"], ["cpanel", "Control Panel"]].map(([k, l]) => <div key={k}><Check checked={!!s.sysIcons[k]} onChange={(v) => set(k, v)} label={l} /></div>)}
        </GroupBox>
        <p><Check checked={s.showIcons} onChange={(v) => setSettings({ showIcons: v })} label="Show desktop icons" /></p>
        <p>Icon size: <Sel value={s.iconSize} onChange={(v) => setSettings({ iconSize: v })} opts={[["large", "Large icons"], ["medium", "Medium icons"], ["small", "Small icons"]]} /></p>
        <p><Btn onClick={() => setSettings({ sysIcons: { computer: true, user: true, network: true, recycle: true, cpanel: true } })}>Restore Default</Btn></p>
      </div>
    </div>
  );
}

const RES = ["800x600", "1024x768", "1280x720", "1366x768", "1600x900", "1920x1080"];
function Display() {
  const s = useStore((st) => st.settings);
  const [res, setRes] = useState(s.resolution === "native" ? "1366x768" : s.resolution);
  const [dpi, setDpi] = useState(s.dpi);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    const initialSync = window.setTimeout(sync, 0);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      window.clearTimeout(initialSync);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, []);
  const toggleFullscreen = async (enabled: boolean) => {
    try {
      if (enabled) {
        if (!document.documentElement.requestFullscreen) throw new Error("Full screen is not supported by this browser.");
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement) await document.exitFullscreen();
    } catch {
      setFullscreen(!!document.fullscreenElement);
      notify({ title: "Display Settings", text: "Full screen mode could not be changed. Your browser may block this feature.", icon: "warn" });
    }
  };
  const apply = () => {
    const old = { resolution: s.resolution, dpi: s.dpi };
    setSettings({ resolution: res, dpi });
    /* Windows asks "keep these settings?" immediately: the countdown is the
       point, and every millisecond spent before the dialog appears is a
       millisecond off the user's 15. The 400 ms pause here was waiting for
       nothing. */
    msgBox({ title: "Display Settings", text: "Do you want to keep these display settings?\nReverting to previous display settings in 15 seconds.", icon: "question", buttons: ["Keep changes", "Revert"], onResult: (b) => b === "Revert" && setSettings(old) });
  };
  return (
    <div>
      <Head title="Make it easier to read what's on your display" desc="You can change the size of text and other items on your screen." />
      <div className="cp-flex" style={{ gap: 20 }}>
        <div style={{ flex: 1 }}>
          {[100, 125, 150].map((d) => <div key={d}><Radio checked={dpi === d} onChange={() => setDpi(d)} label={d === 100 ? "Smaller - 100% (default)" : d === 125 ? "Medium - 125%" : "Larger - 150%"} /></div>)}
          <div className="cp-sec">Screen resolution</div>
          <table className="cp-t"><tbody>
            <tr><td>Display:</td><td>1. Generic PnP Monitor</td></tr>
            <tr><td>Resolution:</td><td><Sel value={res} onChange={setRes} opts={[["native", "Native (fit window)"], ...RES.map((r) => [r, r.replace("x", " × ") + (r === "1366x768" ? " (Recommended)" : "")] as [string, string])]} /></td></tr>
            <tr><td>Orientation:</td><td><Sel value="l" onChange={() => {}} opts={[["l", "Landscape"], ["p", "Portrait"]]} /></td></tr>
          </tbody></table>
          <p><Check checked={fullscreen} onChange={toggleFullscreen} label="Use full screen (hide browser controls; press Esc to exit)" /></p>
          <p><Btn def onClick={apply}>Apply</Btn> <Btn onClick={() => msgBox({ title: "Identify", text: "1", icon: "info" })}>Identify</Btn> <Btn onClick={() => msgBox({ title: "Display", text: "No other displays were detected.", icon: "info" })}>Detect</Btn></p>
        </div>
        <div className="monitor"><div className="monitor-screen" style={{ aspectRatio: res === "native" ? "16/9" : res.replace("x", "/") }}>{res === "native" ? "Native" : res}</div></div>
      </div>
    </div>
  );
}

function Mouse() {
  const s = useStore((st) => st.settings);
  const [tab, setTab] = useState("Buttons");
  const [speed, setSpeed] = useState(lsGet("win7.dbl", 50));
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState(0);
  return (
    <div className="cp-dialog">
      <Tabs tabs={["Buttons", "Pointers", "Pointer Options", "Wheel", "Hardware"]} value={tab} onChange={setTab} />
      <div className="cp-tabbody">
        {tab === "Buttons" && (
          <div>
            <GroupBox title="Double-click speed">
              <p>Double-click the folder to test your setting. If the folder does not open or close, try using a slower setting.</p>
              <div className="cp-flex">Speed: Slow <Slider value={speed} onChange={(v) => { setSpeed(v); lsSet("win7.dbl", v); }} style={{ width: 150 }} /> Fast
                <span style={{ marginLeft: 20 }} onClick={() => { const now = Date.now(); if (now - last < 900 - speed * 7) { setOpen(!open); setLast(0); } else setLast(now); }}><Icon name={open ? "folder" : "drive"} size={40} /></span>
              </div>
            </GroupBox>
          </div>
        )}
        {tab === "Pointers" && (
          <div>
            <p>Scheme: <Sel value={s.pointer} onChange={(v) => setSettings({ pointer: v })} opts={[["aero", "Windows Aero (system scheme)"], ["large", "Windows Aero (extra large)"], ["black", "Windows Black (system scheme)"]]} /></p>
            <div className="ptr-prev" style={{ cursor: s.pointer === "large" ? "zoom-in" : "default" }}>Move your mouse here to preview the pointer scheme.</div>
          </div>
        )}
        {tab === "Pointer Options" && (
          <div>
            <GroupBox title="Motion">
              <div className="cp-flex">Select a pointer speed: Slow
                <Slider value={s.pointerSpeed} min={1} max={11} onChange={(v) => setSettings({ pointerSpeed: v })} style={{ width: 150 }} /> Fast</div>
              <Check checked={s.pointerPrecision} onChange={(v) => setSettings({ pointerPrecision: v })} label="Enhance pointer precision" />
              <p className="cp-desc">The pointer speed is applied to the simulated desktop pointer and to the cursor inside Explorer, Paint and WordPad.</p>
            </GroupBox>
            <GroupBox title="Snap To">
              <Check checked={s.snapTo} onChange={(v) => setSettings({ snapTo: v })} label="Automatically move pointer to the default button in a dialog box" />
            </GroupBox>
            <GroupBox title="Visibility">
              <Check checked={s.trails} onChange={(v) => setSettings({ trails: v })} label="Display pointer trails" />
              <Check checked={s.hidePointer} onChange={(v) => setSettings({ hidePointer: v })} label="Hide pointer while typing" />
              <Check checked={s.ptrLocate} onChange={(v) => setSettings({ ptrLocate: v })} label="Show location of pointer when I press the CTRL key" />
            </GroupBox>
          </div>
        )}
        {tab === "Wheel" && (
          <div>
            <GroupBox title="Vertical Scrolling">
              <p>Roll the wheel one notch to scroll:</p>
              <Sel value={String(s.wheelLines)} onChange={(v) => setSettings({ wheelLines: +v })} opts={[["1", "1 line at a time"], ["2", "2 lines at a time"], ["3", "The number of lines set here:"], ["0", "One screen at a time"]]} />
            </GroupBox>
            <GroupBox title="Horizontal Scrolling">
              <p>Roll the wheel one notch to scroll:</p>
              <Sel value={String(s.wheelHorz)} onChange={(v) => setSettings({ wheelHorz: +v })} opts={[["1", "1 character at a time"], ["3", "The number of characters set here:"], ["0", "One screen at a time"]]} />
            </GroupBox>
            <p className="cp-desc">The wheel settings apply to Explorer, Notepad and every list that scrolls in this simulator.</p>
          </div>
        )}
        {tab === "Hardware" && (
          <div>
            <GroupBox title="Devices">
              <table className="cp-t"><tbody>
                <tr><td>Microsoft PS/2 Mouse</td><td>Type: Mouse<br />Manufacturer: Microsoft<br />Location: plugged into PS/2 mouse port</td></tr>
              </tbody></table>
            </GroupBox>
            <GroupBox title="Device Properties">
              <p>Device status: This device is working properly.</p>
              <p><Btn onClick={() => openCP("devices")}>Troubleshoot...</Btn> <Btn onClick={() => msgBox({ title: "Microsoft PS/2 Mouse Properties", text: "Driver Provider: Microsoft\nDriver Date: 21/06/2006\nDriver Version: 6.1.7600.16385\nDigital Signer: Microsoft Windows", icon: "info" })}>Properties</Btn></p>
            </GroupBox>
          </div>
        )}
      </div>
    </div>
  );
}

function Keyboard() {
  const s = useStore((st) => st.settings);
  const [blink, setBlink] = useState(lsGet("win7.blink", 50));
  const [delay, setDelay] = useState(lsGet("win7.kdelay", 50));
  const [rate, setRate] = useState(lsGet("win7.krate", 30));
  const [ktab, setKtab] = useState("Speed");
  return (
    <div className="cp-dialog">
      <Tabs tabs={["Speed", "Hardware"]} value={ktab} onChange={setKtab} />
      <div className="cp-tabbody">
        {ktab === "Speed" ? (
        <>
        <GroupBox title="Character repeat">
          <p>Repeat delay: Long <Slider value={delay} onChange={(v) => { setDelay(v); lsSet("win7.kdelay", v); }} style={{ width: 150 }} /> Short</p>
          <p>Repeat rate: Slow <Slider value={rate} onChange={(v) => { setRate(v); lsSet("win7.krate", v); }} style={{ width: 150 }} /> Fast</p>
          <textarea className="w7input" style={{ width: "100%", height: 50 }} placeholder="Click here and hold down a key to test repeat rate" onKeyDown={(e) => { if (s.keyClick && !e.repeat) playClick(); }} />
        </GroupBox>
        <GroupBox title="Cursor blink rate">
          <div className="cp-flex">None <Slider value={blink} min={0} max={100} onChange={(v) => { setBlink(v); lsSet("win7.blink", v); }} style={{ width: 150 }} /> Fast <span className="caret-demo" style={{ animationDuration: blink === 0 ? "0s" : 2.2 - blink * 0.02 + "s", opacity: blink === 0 ? 0 : undefined }} /></div>
        </GroupBox>
        <GroupBox title="Key click"><Check checked={s.keyClick} onChange={(v) => setSettings({ keyClick: v })} label="Play a click sound when typing" /></GroupBox>
        </>
        ) : (
        <div>
          <GroupBox title="Devices">
            <table className="cp-t"><tbody>
              <tr><td>Standard PS/2 Keyboard</td><td>Type: Keyboard<br />Manufacturer: (Standard keyboards)<br />Location: plugged into PS/2 keyboard port</td></tr>
            </tbody></table>
          </GroupBox>
          <GroupBox title="Device Properties">
            <p>Device status: This device is working properly.</p>
            <p><Btn onClick={() => openCP("devices")}>Troubleshoot...</Btn> <Btn onClick={() => msgBox({ title: "Standard PS/2 Keyboard Properties", text: "Driver Provider: Microsoft\nDriver Date: 21/06/2006\nDriver Version: 6.1.7600.16385\nDigital Signer: Microsoft Windows", icon: "info" })}>Properties</Btn></p>
          </GroupBox>
        </div>
        )}
      </div>
    </div>
  );
}

function DateTime() {
  const s = useStore((st) => st.settings);
  const now = useNow(1000);
  const zones: [string, string][] = [["local", "(Local) — this computer's time zone"], ["-480", "(UTC-08:00) Pacific Time (US & Canada)"], ["-300", "(UTC-05:00) Eastern Time (US & Canada)"], ["0", "(UTC) Dublin, Edinburgh, Lisbon, London"], ["60", "(UTC+01:00) Berlin, Paris, Madrid"], ["330", "(UTC+05:30) Chennai, Mumbai, New Delhi"], ["540", "(UTC+09:00) Osaka, Tokyo"], ["600", "(UTC+10:00) Sydney"]];
  const val = s.tz === null ? "local" : String(s.tz);
  const [edit, setEdit] = useState(false);
  const [d, setD] = useState("");
  const [t, setT] = useState("");
  const [dtab, setDtab] = useState("Date and Time");
  return (
    <div className="cp-dialog">
      <Tabs tabs={["Date and Time", "Additional Clocks", "Internet Time"]} value={dtab} onChange={setDtab} />
      {dtab === "Additional Clocks" ? (
        <div className="cp-tabbody">
          <p className="cp-desc">You can add up to two additional clocks for different time zones.</p>
          {[1, 2].map((n) => {
            const on = !!s.extraClocks?.[n];
            return (
              <GroupBox key={n} title={"Clock " + n}>
                <Check checked={on} label={"Show this clock"} onChange={(v) => setSettings({ extraClocks: { ...(s.extraClocks || {}), [n]: v ? (s.extraClocks?.[n] || -480) : 0 } })} />
                <p>Select time zone: <Sel value={String(s.extraClocks?.[n] || -480)} onChange={(v) => setSettings({ extraClocks: { ...(s.extraClocks || {}), [n]: Number(v) } })} opts={zones.filter(([k]) => k !== "local")} /></p>
                <p>Enter display name: <input className="w7input" value={s.extraClockNames?.[n] || ""} placeholder={n === 1 ? "Clock 1" : "Clock 2"} onChange={(e) => setSettings({ extraClockNames: { ...(s.extraClockNames || {}), [n]: e.target.value } })} /></p>
              </GroupBox>
            );
          })}
          <p className="cp-desc">The extra clocks appear when you point at the taskbar clock.</p>
        </div>
      ) : dtab === "Internet Time" ? (
        <div className="cp-tabbody">
          <p>This computer is set to automatically synchronize with an Internet time server.</p>
          <table className="cp-t"><tbody>
            <tr><td>Server:</td><td><Sel value={s.ntpServer || "time.windows.com"} onChange={(v) => setSettings({ ntpServer: v })} opts={[["time.windows.com", "time.windows.com"], ["time.nist.gov", "time.nist.gov"], ["time-nw.nist.gov", "time-nw.nist.gov"]]} /></td></tr>
            <tr><td>Synchronization:</td><td>{s.lastSync ? "Last successful synchronization: " + new Date(s.lastSync).toLocaleString(s.region) : "This computer has not been synchronized yet."}</td></tr>
          </tbody></table>
          <p><Btn onClick={() => { setSettings({ lastSync: Date.now() }); notify({ title: "Date and Time", text: "The clock was successfully synchronized with " + (s.ntpServer || "time.windows.com") + " on " + new Date().toLocaleDateString(s.region) + " at " + new Date().toLocaleTimeString(s.region) + ".", icon: "info" }); }}>Update now</Btn></p>
          <p className="cp-desc" style={{ marginTop: 20 }}>Synchronizing needs an Internet connection; the offset this simulator reports is the real one taken from your browser clock.</p>
        </div>
      ) : (
      <div className="cp-tabbody">
        <div className="cp-flex" style={{ gap: 20, alignItems: "flex-start" }}>
          <div>
            <b style={{ fontSize: 20, fontWeight: 400 }}>{fmtTime(now, s, true)}</b>
            <div>{fmtLongDate(now, s)}</div>
            <p><Btn onClick={() => elevate("Date and Time", () => { const n = nowTz(s.tz); setD(n.toISOString().slice(0, 10)); setT(`${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`); setEdit(true); })}>Change date and time...</Btn></p>
            {edit && (
              <GroupBox title="Date and Time Settings">
                <input type="date" className="w7input" value={d} onChange={(e) => setD(e.target.value)} /> <input type="time" className="w7input" value={t} onChange={(e) => setT(e.target.value)} />
                <p><Btn def onClick={() => { const target = new Date(`${d}T${t}:00`).getTime(); const real = Date.now(); const off = Math.round((target - real) / 60000) + (-new Date().getTimezoneOffset()); const utcOff = off; setSettings({ tz: utcOff }); setEdit(false); }}>OK</Btn> <Btn onClick={() => setEdit(false)}>Cancel</Btn></p>
              </GroupBox>
            )}
          </div>
          <Clock />
        </div>
        <GroupBox title="Time zone">
          <Sel value={val} onChange={(v) => setSettings({ tz: v === "local" ? null : Number(v) })} opts={zones} />
          <p className="cp-desc">Changing the time zone updates the taskbar clock, calendar and clock gadget immediately.</p>
        </GroupBox>
        <Check checked={s.clock24} onChange={(v) => setSettings({ clock24: v })} label="Use 24-hour time" />
      </div>
      )}
    </div>
  );
}
function Clock() {
  const tz = useStore((s) => s.settings.tz);
  const [, t] = useState(0);
  useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i); }, []);
  const d = nowTz(tz);
  return (
    <svg width="110" height="110" viewBox="0 0 130 130"><circle cx="65" cy="65" r="60" fill="#f4f7fb" stroke="#6b7b92" strokeWidth="3" />{Array.from({ length: 12 }, (_, i) => <line key={i} x1="65" y1="12" x2="65" y2="19" stroke="#234" strokeWidth="2.500" transform={`rotate(${i * 30} 65 65)`} />)}<line x1="65" y1="65" x2="65" y2="34" stroke="#123" strokeWidth="5" strokeLinecap="round" transform={`rotate(${(d.getHours() % 12) * 30 + d.getMinutes() / 2} 65 65)`} /><line x1="65" y1="65" x2="65" y2="20" stroke="#123" strokeWidth="3" strokeLinecap="round" transform={`rotate(${d.getMinutes() * 6} 65 65)`} /><line x1="65" y1="72" x2="65" y2="16" stroke="#c22" strokeWidth="1.500" transform={`rotate(${d.getSeconds() * 6} 65 65)`} /></svg>
  );
}

function Region() {
  const s = useStore((st) => st.settings);
  const now = useNow(1000);
  const [rtab, setRtab] = useState("Formats");
  return (
    <div className="cp-dialog">
      <Tabs tabs={["Formats", "Location", "Keyboards and Languages", "Administrative"]} value={rtab} onChange={setRtab} />
      {rtab === "Location" ? (
        <div className="cp-tabbody">
          <p>Your current location: <Sel value={s.homeLocation || "United States"} onChange={(v) => setSettings({ homeLocation: v })} opts={[["United States", "United States"], ["United Kingdom", "United Kingdom"], ["Germany", "Germany"], ["France", "France"], ["Japan", "Japan"], ["Spain", "Spain"], ["Thailand", "Thailand"]]} /></p>
          <p className="cp-desc">Windows can use this information to provide you with local content such as news and weather, without asking for your address.</p>
        </div>
      ) : rtab === "Keyboards and Languages" ? (
        <div className="cp-tabbody">
          <GroupBox title="Format">
            <p>Choose a display language: <Sel value={s.displayLanguage || "English (United States)"} onChange={(v) => setSettings({ displayLanguage: v })} opts={[["English (United States)", "English (United States)"], ["English (United Kingdom)", "English (United Kingdom)"], ["Deutsch (Deutschland)", "Deutsch (Deutschland)"], ["Français (France)", "Français (France)"], ["日本語 (日本)", "日本語 (日本)"]]} /></p>
            <p className="cp-desc">Display languages other than English need the matching language pack.</p>
          </GroupBox>
          <GroupBox title="Keyboards and other input languages">
            <p>Installed services:</p>
            <table className="cp-t"><tbody>
              <tr><td>EN</td><td>English (United States) - US</td></tr>
              <tr><td>TH</td><td>Thai Kedmanee</td></tr>
            </tbody></table>
            <p><Btn onClick={() => msgBox({ title: "Text Services and Input Languages", text: "The Thai Kedmanee keyboard is installed and can be switched to with Alt+Shift.", icon: "info" })}>Add...</Btn> <Btn onClick={() => msgBox({ title: "Text Services and Input Languages", text: "At least one keyboard layout must stay installed.", icon: "warn" })}>Remove</Btn></p>
          </GroupBox>
        </div>
      ) : rtab === "Administrative" ? (
        <div className="cp-tabbody">
          <GroupBox title="Language for non-Unicode programs">
            <p>This setting changes the language used for programs that do not support Unicode.</p>
            <p>Current language: <b>{s.region === "ja-JP" ? "Japanese (Japan)" : s.region === "de-DE" ? "German (Germany)" : s.region === "fr-FR" ? "French (France)" : "English (United States)"}</b></p>
          </GroupBox>
          <GroupBox title="Copy settings">
            <p>Copy your regional settings to the welcome screen and new user accounts.</p>
            <p><Btn onClick={() => notify({ title: "Region and Language", text: "Regional settings were copied to the welcome screen and new user accounts.", icon: "info" })}>Copy settings...</Btn></p>
          </GroupBox>
        </div>
      ) : (
      <div className="cp-tabbody">
        <p>Format: <Sel value={s.region} onChange={(v) => setSettings({ region: v })} opts={[["en-US", "English (United States)"], ["en-GB", "English (United Kingdom)"], ["de-DE", "Deutsch (Deutschland)"], ["fr-FR", "Français (France)"], ["ja-JP", "日本語 (日本)"], ["es-ES", "Español (España)"]]} /></p>
        <GroupBox title="Date and time formats">
          <table className="cp-t"><tbody>
            <tr><td>Short date:</td><td>{now.toLocaleDateString(s.region)}</td></tr>
            <tr><td>Long date:</td><td>{fmtLongDate(now, s)}</td></tr>
            <tr><td>Time:</td><td>{fmtTime(now, s, true)}</td></tr>
            <tr><td>Number:</td><td>{(123456789.12).toLocaleString(s.region)}</td></tr>
            <tr><td>Currency:</td><td>{(1234.5).toLocaleString(s.region, { style: "currency", currency: s.region === "en-GB" ? "GBP" : s.region === "ja-JP" ? "JPY" : s.region.startsWith("en") ? "USD" : "EUR" })}</td></tr>
          </tbody></table>
        </GroupBox>
        <Check checked={s.clock24} onChange={(v) => setSettings({ clock24: v })} label="24-hour clock" />
      </div>
      )}
    </div>
  );
}

function Users() {
  const s = useStore((st) => st.settings);
  const me = s.users.find((u) => u.name === s.currentUser)!;
  const [view2, setView2] = useState<"main" | "pic" | "manage">("main");
  const upd = (name: string, patch: Partial<typeof me>) => setSettings({ users: s.users.map((u) => (u.name === name ? { ...u, ...patch } : u)) });
  if (view2 === "pic")
    return (
      <div>
        <Head title="Choose a new picture for your account" />
        <div className="pic-grid">{USER_PICS.map((p) => <img key={p} src={userPic(p)} alt="" className={me.pic === p ? "sel" : ""} onClick={() => upd(me.name, { pic: p })} />)}</div>
        <p><Btn onClick={() => setView2("main")}>Back</Btn></p>
      </div>
    );
  if (view2 === "manage")
    return (
      <div>
        <Head title="Choose the account you would like to change" />
        <div className="cp-flex" style={{ flexWrap: "wrap", gap: 16 }}>
          {s.users.map((u) => (
            <div key={u.name} className="acct-card" onContextMenu={(e) => e.preventDefault()}>
              <img src={userPic(u.pic)} alt="" /><div><b>{u.name}</b><br />{u.admin ? "Administrator" : "Standard user"}{u.pass ? <><br />Password protected</> : null}
                {u.name !== s.currentUser && <><br /><a onClick={() => elevate("User Accounts", () => { setSettings({ users: s.users.filter((x) => x.name !== u.name) }); })}>Delete the account</a></>}</div>
            </div>
          ))}
          <div className="acct-card add" onClick={() => elevate("User Accounts", () => promptBox({ title: "Create New Account", text: "Type a name for the new standard user account:", onOk: (v) => { v = v.trim(); if (!v || s.users.some((u) => u.name.toLowerCase() === v.toLowerCase())) return msgBox({ title: "User Accounts", text: "That account name is invalid or already in use.", icon: "warn" }); setSettings({ users: [...s.users, { name: v, pic: USER_PICS[s.users.length % USER_PICS.length], admin: false }] }); } }))}><b>+ Create a new account</b></div>
        </div>
        <p><Btn onClick={() => setView2("main")}>Back</Btn></p>
      </div>
    );
  return (
    <div>
      <Head title="Make changes to your user account" />
      <div className="cp-flex" style={{ gap: 20, alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <p><a onClick={() => promptBox({ title: me.pass ? "Change your password" : "Create a password", text: "Type a new password (leave blank to remove):", onOk: (v) => { upd(me.name, { pass: v || undefined }); notify({ title: "User Accounts", text: v ? "Your password has been set." : "Your password has been removed.", icon: "info" }); } })}>{me.pass ? "Change your password" : "Create a password for your account"}</a></p>
          {me.pass && <p><a onClick={() => { upd(me.name, { pass: undefined }); }}>Remove your password</a></p>}
          <p><a onClick={() => setView2("pic")}>Change your picture</a></p>
          <p><a onClick={() => promptBox({ title: "Change your account name", text: "Type a new account name:", value: me.name, onOk: (v) => { v = v.trim(); if (!v) return; setSettings({ users: s.users.map((u) => (u.name === me.name ? { ...u, name: v } : u)), currentUser: v }); } })}>Change your account name</a></p>
          <p><a onClick={() => setView2("manage")}>Manage another account</a></p>
        </div>
        <div className="acct-card big"><img src={userPic(me.pic)} alt="" /><div><b>{me.name}</b><br />{me.admin ? "Administrator" : "Standard user"}<br />{me.pass ? "Password protected" : ""}</div></div>
      </div>
    </div>
  );
}

function Fonts() {
  const fs = useStore((s) => s.fs);
  const list = [...children("c_fonts", fs).map((f) => f.name.replace(/\.ttf$/, "")), "Segoe UI", "Georgia", "Courier New", "Comic Sans MS", "Impact", "Trebuchet MS"];
  const [sel, setSel] = useState(list[0]);
  return (
    <div>
      <Head title="Preview, delete, show, or hide the fonts installed on your computer" />
      <div className="font-grid">{list.map((f) => <div key={f} className={"font-card" + (sel === f ? " sel" : "")} onClick={() => setSel(f)} style={{ fontFamily: f }}><span>Abc</span><small style={{ fontFamily: "Segoe UI" }}>{f}</small></div>)}</div>
      <div className="font-prev" style={{ fontFamily: sel }}><b>{sel}</b><div style={{ fontSize: 28 }}>The quick brown fox jumps over the lazy dog</div><div style={{ fontSize: 16 }}>ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789</div></div>
    </div>
  );
}

function DefaultProgs() {
  const s = useStore((st) => st.settings);
  const set = (k: string, v: string) => setSettings({ defaults: { ...s.defaults, [k]: v } });
  return (
    <div>
      <Head title="Choose the programs that Windows uses by default" desc="These choices decide which program opens when you open a file." />
      <table className="cp-t wide"><tbody>
        <tr><td>Web browser</td><td><Sel value={s.defaults.browser} onChange={(v) => set("browser", v)} opts={[["ie", "Internet Explorer"]]} /></td></tr>
        <tr><td>Music files</td><td><Sel value={s.defaults.music} onChange={(v) => set("music", v)} opts={[["wmp", "Windows Media Player"]]} /></td></tr>
        <tr><td>Pictures</td><td><Sel value={s.defaults.photos} onChange={(v) => set("photos", v)} opts={[["photos", "Windows Photo Viewer"], ["paint", "Paint"]]} /></td></tr>
        <tr><td>Text documents</td><td><Sel value={s.defaults.text} onChange={(v) => set("text", v)} opts={[["notepad", "Notepad"], ["wordpad", "WordPad"]]} /></td></tr>
      </tbody></table>
      <p className="cp-desc">The selected program is used when you double-click a file of that type.</p>
    </div>
  );
}

function FolderOpts() {
  const f = useStore((s) => s.settings.folder);
  const [ftab, setFtab] = useState("View");
  const set = (p: Partial<typeof f>) => setSettings({ folder: { ...f, ...p } });
  return (
    <div className="cp-dialog">
      <Tabs tabs={["General", "View", "Search"]} value={ftab} onChange={setFtab} />
      {ftab === "General" ? (
      <div className="cp-tabbody">
        <GroupBox title="Browse folders">
          <div><Radio checked={f.openDouble} onChange={() => set({ openDouble: true })} label="Double-click to open an item (single-click to select)" /></div>
          <div><Radio checked={!f.openDouble} onChange={() => set({ openDouble: false })} label="Single-click to open an item (point to select)" /></div>
        </GroupBox>
        <GroupBox title="Click items as follows">
          <p className="cp-desc">The single-click option underlines icon titles, the way the web does. It is applied to Explorer, the Desktop and the Start menu.</p>
        </GroupBox>
      </div>
      ) : ftab === "Search" ? (
      <div className="cp-tabbody">
        <GroupBox title="What to search">
          <div><Radio checked={f.searchContent !== false} onChange={() => set({ searchContent: true })} label="In indexed locations, search file names and contents" /></div>
          <div><Radio checked={f.searchContent === false} onChange={() => set({ searchContent: false })} label="In non-indexed locations, search file names only" /></div>
        </GroupBox>
        <GroupBox title="How to search">
          <Check checked={!!f.searchSubfolders} onChange={(v) => set({ searchSubfolders: v })} label="Include subfolders in search results when searching in this folder" />
          <Check checked={!!f.searchNatural} onChange={(v) => set({ searchNatural: v })} label="Use natural language search" />
          <Check checked={!!f.searchHidden} onChange={(v) => set({ searchHidden: v })} label="Include system directories" />
        </GroupBox>
        <p className="cp-desc">Search from the Explorer search box, or press F3 in any window.</p>
      </div>
      ) : (
      <div className="cp-tabbody">
        <GroupBox title="Advanced settings">
          <div><Check checked={f.showHidden} onChange={(v) => set({ showHidden: v })} label="Show hidden files, folders, and drives" /></div>
          <div><Check checked={!f.showExt} onChange={(v) => set({ showExt: !v })} label="Hide extensions for known file types" /></div>
          <div><Check checked={f.navPane} onChange={(v) => set({ navPane: v })} label="Show navigation pane in new Explorer windows" /></div>
          <div><Check checked={f.details} onChange={(v) => set({ details: v })} label="Show details pane in new Explorer windows" /></div>
          <div><Check checked={f.preview} onChange={(v) => set({ preview: v })} label="Show preview pane in new Explorer windows" /></div>
          <div><Check checked={!!f.alwaysIcons} onChange={(v) => set({ alwaysIcons: v })} label="Always show icons, never thumbnails" /></div>
          <div><Check checked={!!f.tips} onChange={(v) => set({ tips: v })} label="Show pop-up description for folder and desktop items" /></div>
          <div><Check checked={!!f.compact} onChange={(v) => set({ compact: v })} label="Use compact mode" /></div>
        </GroupBox>
        <p><Btn onClick={() => set({ showHidden: false, showExt: true, navPane: true, details: true, preview: false, openDouble: true, alwaysIcons: false, tips: true, compact: false })}>Restore Defaults</Btn></p>
        <p className="cp-desc">Open Explorer windows pick up these options after you reopen them. Hidden files and extensions apply immediately on the Desktop.</p>
      </div>
      )}
    </div>
  );
}

function InetOpts() {
  const s = useStore((st) => st.settings);
  const [home, setHome] = useState(s.ie.home);
  const [tab, setTab] = useState("General");
  return (
    <div className="cp-dialog">
      <Tabs tabs={["General", "Security", "Privacy", "Content", "Connections", "Programs", "Advanced"]} value={tab} onChange={setTab} />
      <div className="cp-tabbody">
        {tab === "General" ? (
          <>
            <GroupBox title="Home page">
              <p>To create home page tabs, type each address on its own line.</p>
              <input className="w7input" style={{ width: "100%" }} value={home} onChange={(e) => setHome(e.target.value)} />
              <p><Btn onClick={() => setHome("about:home")}>Use default</Btn> <Btn onClick={() => setHome("about:blank")}>Use blank</Btn> <Btn def onClick={() => { setSettings({ ie: { ...s.ie, home } }); notify({ title: "Internet Options", text: "Home page saved.", icon: "info" }); }}>Apply</Btn></p>
            </GroupBox>
            <GroupBox title="Browsing history">
              <p>Delete temporary files, history, cookies, saved passwords, and web form information. ({s.ie.history.length} pages in history)</p>
              <Btn onClick={() => { setSettings({ ie: { ...s.ie, history: [] } }); msgBox({ title: "Delete Browsing History", text: "Your browsing history was deleted.", icon: "info" }); }}>Delete...</Btn>
            </GroupBox>
          </>
        ) : (
          <p className="cp-desc">{tab} settings use the recommended defaults for this simulated browser.</p>
        )}
      </div>
    </div>
  );
}

function Programs() {
  const s = useStore((st) => st.settings);
  const [sel, setSel] = useState<string | null>(null);
  const item = s.installed.find((i) => i.id === sel);
  return (
    <div>
      <Head title="Uninstall or change a program" desc="To uninstall a program, select it from the list and then click Uninstall." />
      <div className="cp-toolbar"><Btn disabled={!item} onClick={() => item && elevate("Programs and Features", () => msgBox({ title: "Programs and Features", text: `Are you sure you want to uninstall ${item.name}?`, icon: "question", buttons: ["Yes", "No"], onResult: (b) => b === "Yes" && progressDialog({ title: "Uninstalling", text: "Uninstalling " + item.name, ms: 1800, onDone: () => { setSettings({ installed: getState().settings.installed.filter((i) => i.id !== item.id) }); setSel(null); notify({ title: "Programs and Features", text: item.name + " was uninstalled.", icon: "info" }); } }) }))}>Uninstall</Btn><Btn onClick={() => openApp("explorer", { path: "dl" })}>Install a program…</Btn></div>
      <table className="cp-list"><thead><tr><th>Name</th><th>Publisher</th><th>Installed On</th><th>Size</th><th>Version</th></tr></thead><tbody>
        {s.installed.map((i) => <tr key={i.id} className={sel === i.id ? "sel" : ""} onClick={() => setSel(i.id)}><td>{i.name}</td><td>{i.publisher}</td><td>{i.date}</td><td>{i.size}</td><td>{i.version}</td></tr>)}
      </tbody></table>
      <p className="cp-desc">{s.installed.length} programs installed. Run an installer from your Downloads folder (setup_sample.exe) to add one.</p>
    </div>
  );
}

function Network() {
  const s = useStore((st) => st.settings);
  const online = s.defaults.net !== "off";
  return (
    <div>
      <Head title="View your basic network information and set up connections" />
      <div className="net-map">
        <div><Icon name="computer" size={48} /><br />PC<br /><small>(This computer)</small></div>
        <div className={"net-line" + (online ? "" : " down")} />
        <div><Icon name="network" size={48} /><br />Network 2</div>
        <div className={"net-line" + (online ? "" : " down")} />
        <div><Icon name="ie" size={48} /><br />Internet</div>
      </div>
      <div className="cp-sec">View your active networks</div>
      <table className="cp-t"><tbody>
        <tr><td>Network 2</td><td>Access type: <b>{online ? "Internet" : "No network access"}</b></td></tr>
        <tr><td>Home network</td><td>Connections: {online ? "Local Area Connection" : "None"}</td></tr>
      </tbody></table>
      <p><Btn onClick={() => { setSettings({ defaults: { ...s.defaults, net: online ? "off" : "on" } }); notify({ title: "Network", text: online ? "Local Area Connection disabled." : "Local Area Connection enabled.", icon: online ? "warn" : "info" }); }}>{online ? "Disable connection" : "Enable connection"}</Btn> <Btn onClick={() => msgBox({ title: "Local Area Connection Status", text: `Connection\nIPv4 Connectivity: ${online ? "Internet" : "No network access"}\nSpeed: 1.0 Gbps\nDuration: 02:14:07\n\nActivity\nBytes sent: 12,408,221\nBytes received: 98,114,903`, icon: "info" })}>Status</Btn> <Btn onClick={() => runCommand("ipconfig")}>Details</Btn></p>
    </div>
  );
}

function ActionCenter() {
  const s = useStore((st) => st.settings);
  const notifs = useStore((st) => st.notifications);
  return (
    <div>
      <Head title="Review recent messages and resolve problems" desc="Action Center has detected no issues with your computer." />
      <div className="cp-sec">Security</div>
      <table className="cp-t wide"><tbody>
        <tr><td>Network firewall</td><td className={s.firewall ? "ok" : "bad"}>{s.firewall ? "On" : "Off — turn on now"}</td></tr>
        <tr><td>Windows Update</td><td className="ok">{s.autoUpdate === "never" ? "Never check (not recommended)" : "Install updates automatically"}</td></tr>
        <tr><td>Virus protection</td><td className="ok">Windows Defender is turned on</td></tr>
        <tr><td>User Account Control</td><td className="ok">{{ always: "Always notify", default: "Notify me only when programs try to make changes", never: "Never notify" }[s.uac]}</td></tr>
      </tbody></table>
      <GroupBox title="UAC level"><Sel value={s.uac} onChange={(v) => elevate("User Account Control", () => setSettings({ uac: v }))} opts={[["always", "Always notify"], ["default", "Default — notify when programs make changes"], ["never", "Never notify"]]} /></GroupBox>
      <div className="cp-sec">Maintenance</div>
      <p>Check for solutions to problem reports: <a onClick={() => msgBox({ title: "Problem Reports", text: "No new solutions were found.", icon: "info" })}>Check for solutions</a></p>
      <div className="cp-sec">Recent messages ({notifs.length})</div>
      {notifs.slice(0, 8).map((n) => <div key={n.id} className="cp-flex" style={{ padding: "3px 0" }}><Icon name={n.icon === "error" ? "error" : n.icon === "warn" ? "warn" : "info"} size={18} /> <b>{n.title}</b> — {n.text}</div>)}
      {!notifs.length && <p className="cp-desc">No messages.</p>}
      <p><a onClick={() => setState({ notifications: [] })}>Clear messages</a> · <a onClick={() => confirmReset()}>Reset this simulated PC…</a></p>
    </div>
  );
}
function confirmReset() {
  msgBox({ title: "Reset Windows 7", text: "This removes all saved files, settings and wallpapers from this browser and restores the original system. Continue?", icon: "warn", buttons: ["Reset", "Cancel"], onResult: (b) => b === "Reset" && resetAll() });
}

function Devices() {
  const items: [string, string, string][] = [["PC", "computer", "Computer"], ["Generic PnP Monitor", "display", "Monitor"], ["Standard PS/2 Keyboard", "keyboard", "Keyboard"], ["HID-compliant mouse", "mouse", "Mouse"], ["Speakers", "sound", "Speakers"], ["Microsoft XPS Document Writer", "printer", "Printer"], ["Fax", "printer", "Fax"], ["Generic USB Flash Disk", "drive", "Storage"]];
  const [sel, setSel] = useState("");
  return (
    <div>
      <Head title="Devices and Printers" />
      <div className="cp-sec">Devices ({items.length})</div>
      <div className="dev-grid">{items.map(([n, ic, t]) => <div key={n} className={"dev-it" + (sel === n ? " sel" : "")} onClick={() => setSel(n)} onDoubleClick={() => msgBox({ title: n + " Properties", text: `${n}\nCategory: ${t}\nStatus: This device is working properly.`, icon: "info" })}><Icon name={ic} size={48} /><span>{n}</span></div>)}</div>
      <p><Btn onClick={() => msgBox({ title: "Add a device", text: "Searching for devices...\nNo new devices were found.", icon: "info" })}>Add a device</Btn> <Btn onClick={() => msgBox({ title: "Add a printer", text: "No printers were found on the network.", icon: "info" })}>Add a printer</Btn></p>
    </div>
  );
}

function TaskbarPage() {
  const s = useStore((st) => st.settings);
  const t = s.taskbar;
  const set = (p: Partial<typeof t>) => setSettings({ taskbar: { ...t, ...p } });
  const [tab, setTab] = useState("Taskbar");
  return (
    <div className="cp-dialog">
      <Tabs tabs={["Taskbar", "Start Menu", "Toolbars"]} value={tab} onChange={setTab} />
      <div className="cp-tabbody">
        {tab === "Taskbar" && (
          <>
            <GroupBox title="Taskbar appearance">
              <div><Check checked={t.lock} onChange={(v) => set({ lock: v })} label="Lock the taskbar" /></div>
              <div><Check checked={t.autohide} onChange={(v) => set({ autohide: v })} label="Auto-hide the taskbar" /></div>
              <div><Check checked={t.small} onChange={(v) => set({ small: v })} label="Use small icons" /></div>
              <p>Taskbar location on screen: <Sel value={t.pos} onChange={(v) => set({ pos: v })} opts={[["bottom", "Bottom"], ["top", "Top"], ["left", "Left"], ["right", "Right"]]} /></p>
              <p>Taskbar buttons: <Sel value={t.combine} onChange={(v) => set({ combine: v })} opts={[["always", "Always combine, hide labels"], ["never", "Never combine"]]} /></p>
            </GroupBox>
            <GroupBox title="Preview desktop with Aero Peek"><Check checked={t.peek} onChange={(v) => set({ peek: v })} label="Use Aero Peek to preview the desktop" /></GroupBox>
          </>
        )}
        {tab === "Start Menu" && <GroupBox title="Start menu"><p>Power button action: Shut down</p><p><Btn onClick={() => setSettings({ recent: [] })}>Clear recent programs list</Btn></p><p><Btn onClick={() => setSettings({ pinned: ["ie", "explorer", "wmp"] })}>Reset pinned taskbar programs</Btn></p></GroupBox>}
        {tab === "Toolbars" && (
          <GroupBox title="Toolbars">
            <p className="cp-desc">Select which toolbars to add to the taskbar. You can also right-click the taskbar and point to Toolbars.</p>
            {([["address", "Address"], ["links", "Links"], ["desktop", "Desktop"]] as [TaskbarBar, string][]).map(([id, label]) => (
              <div key={id}>
                <Check
                  checked={t.bars.includes(id)}
                  onChange={(v) => set({ bars: v ? [...t.bars.filter((x) => x !== id), id] : t.bars.filter((x) => x !== id) })}
                  label={label}
                />
              </div>
            ))}
            <p className="cp-desc">The Address toolbar opens a path or a web address; Links shows the Favorites Links folder; Desktop lists the icons on the desktop.</p>
          </GroupBox>
        )}
        <GroupBox title="Notification area">
          <p className="cp-desc">Windows 7 keeps system icons on the taskbar and moves the rest into the overflow. Choose which system icons appear, and how they behave.</p>
          <table className="cp-t"><tbody>
            {([["clock", "Clock"], ["volume", "Volume"], ["network", "Network"], ["power", "Power"], ["actioncenter", "Action Center"]] as const).map(([k, label]) => {
              const on = !s.hiddenTray.includes("sys:" + k);
              return (
                <tr key={k}><td>{label}:</td><td>
                  <Sel value={on ? "on" : "off"} onChange={(v) => setSettings({ hiddenTray: v === "on" ? s.hiddenTray.filter((x) => x !== "sys:" + k) : [...s.hiddenTray.filter((x) => x !== "sys:" + k), "sys:" + k] })} opts={[["on", "On"], ["off", "Off"]]} />
                </td></tr>
              );
            })}
          </tbody></table>
          <p><Check checked={s.hiddenTray.includes("alwaysAll")} onChange={(v) => setSettings({ hiddenTray: v ? [...s.hiddenTray.filter((x) => x !== "alwaysAll"), "alwaysAll"] : s.hiddenTray.filter((x) => x !== "alwaysAll") })} label="Always show all icons and notifications on the taskbar" /></p>
          <p className="cp-desc">Hidden icons: {s.hiddenTray.filter((x) => !x.startsWith("sys:")).length + 3}. Click the ▲ arrow on the taskbar to view them.</p>
        </GroupBox>
      </div>
    </div>
  );
}

function Ease() {
  const s = useStore((st) => st.settings);
  const mag = useStore((st) => st.mag);
  return (
    <div>
      <Head title="Make your computer easier to use" desc="Quick access to common tools" />
      <div className="ease-grid">
        <div onClick={() => { setState({ mag: { on: !mag.on, level: mag.level } }); if (!mag.on) openApp("magnifier"); }}><Icon name="magnifier" size={40} /><b>{mag.on ? "Stop Magnifier" : "Start Magnifier"}</b></div>
        <div onClick={() => setSettings(s.theme === "hc" ? { theme: "aero", wallpaper: "win7" } : { theme: "hc", wallpaper: "blacksolid" })}><Icon name="display" size={40} /><b>{s.theme === "hc" ? "Turn off High Contrast" : "Turn on High Contrast"}</b></div>
        <div onClick={() => setSettings({ highContrastText: !s.highContrastText })}><Icon name="fonts" size={40} /><b>{s.highContrastText ? "Normal text size" : "Make text bigger"}</b></div>
        <div onClick={() => openApp("narrator")}><Icon name="narrator" size={40} /><b>Start Narrator</b></div>
        <div onClick={() => openApp("osk")}><Icon name="osk" size={40} /><b>Start On-Screen Keyboard</b></div>
        <div onClick={() => openApp("psr")}><Icon name="support" size={40} /><b>Record the steps to a problem</b></div>
        <div onClick={() => openApp("speech")}><Icon name="speech" size={40} /><b>Use speech recognition</b></div>
        <div onClick={() => openApp("mip")}><Icon name="mip" size={40} /><b>Use the Math Input Panel</b></div>
      </div>
    </div>
  );
}

function AeroPage() {
  const s = useStore((st) => st.settings);
  const a = s.aero;
  const set = (p: Partial<typeof a>) => setSettings({ aero: { ...a, ...p } });
  return (
    <div>
      <Head title="Change the visuals and sounds on your computer" desc="Windows Aero makes your desktop easier to read and more pleasant to use." />
      <GroupBox title="Aero effects">
        <div><Check checked={s.transparency} onChange={(v) => setSettings({ transparency: v })} label="Enable transparency" /></div>
        <div><Check checked={a.animations} onChange={(v) => set({ animations: v })} label="Animate windows when minimizing and maximizing" /></div>
        <p className="dim">
          Windows keeps these two separate: the first owns the DWM minimize/maximize flights, the second owns every menu, panel and
          taskbar transition. Turning the second off makes the Start menu, every menu and every flyout open instantly.
        </p>
        <div><Check checked={a.shadows} onChange={(v) => set({ shadows: v })} label="Show shadows under windows" /></div>
        <div><Check checked={a.taskbarAnim} onChange={(v) => set({ taskbarAnim: v })} label="Animate controls and elements inside windows (Start menu, menus, flyouts, taskbar buttons)" /></div>
        <div><Check checked={a.smoothScroll} onChange={(v) => set({ smoothScroll: v })} label="Use smooth scrolling for lists" /></div>
        <div><Check checked={s.shake} onChange={(v) => setSettings({ shake: v })} label="Enable Aero Shake (shake a window to minimize the others)" /></div>
        <div><Check checked={s.aeroSnap} onChange={(v) => setSettings({ aeroSnap: v })} label="Automatically arrange windows when dragged to the edge of the screen" /></div>
      </GroupBox>
      <GroupBox title="Desktop background slideshow">
        <div><Check checked={s.wpShuffle} onChange={(v) => setSettings({ wpShuffle: v })} label="Rotate the desktop background automatically" /></div>
        <p>Change picture every <Sel value={s.wpInterval} onChange={(v) => setSettings({ wpInterval: Number(v) })} opts={[[1, "1 minute"], [5, "5 minutes"], [10, "10 minutes"], [30, "30 minutes"], [60, "1 hour"]]} /></p>
      </GroupBox>
      <GroupBox title="Sound scheme">
        <Sel value={s.soundScheme} onChange={(v) => setSettings({ soundScheme: v })} opts={SCHEMES.map((x) => [x as string, x as string])} />
        <p className="dim">{SCHEME_META[s.soundScheme as keyof typeof SCHEME_META]?.note}</p>
      </GroupBox>
      <p><Btn onClick={() => setSettings({ theme: s.theme === "aero" ? "basic" : "aero" })}>Switch to Windows {s.theme === "aero" ? "7 Basic" : "Aero"}</Btn></p>
    </div>
  );
}

function GamesPage() {
  const plays = lsGet<Record<string, number>>("win7.games.plays", {});
  const list: [string, string, string][] = [["solitaire", "Solitaire", "solitaire"], ["spider", "Spider Solitaire", "spider"], ["hearts", "Hearts", "hearts"], ["minesweeper", "Minesweeper", "mines"]];
  return (
    <div>
      <Head title="Games" desc="Play the games that come with Windows 7." />
      {list.map(([id, name, ic]) => (
        <div key={id} className="cp-item" onClick={() => openApp(id)}>
          <Icon name={ic} size={36} />
          <div><a className="cp-cat-t">{name}</a><div className="cp-desc">{plays[id] ? `${plays[id]} time(s) played` : "Never played"}</div></div>
        </div>
      ))}
      <p><Btn onClick={() => openApp("gamecenter")}>Open Games Explorer</Btn></p>
    </div>
  );
}

/* --------------------------------------------------------------- shell */
const COMP: Record<string, (p: { nav: (p: string) => void }) => React.ReactNode> = {
  system: () => <System />, devmgr: () => <DeviceManager win={{ id: "cp-devmgr", app: "controlpanel", title: "Device Manager", x: 0, y: 0, w: 0, h: 0, z: 0, min: false, max: false } as unknown as Win} />, wupdate: () => <WUpdate />, firewall: () => <Firewall />, power: () => <Power />, sound: (p) => <SoundPage nav={p.nav} />,
  personalization: (p) => <Personalization nav={p.nav} />, wallpaper: () => <Wallpaper />, wincolor: () => <WinColor />, screensaver: () => <ScreenSaver />, deskicons: () => <DeskIcons />, display: () => <Display />,
  mouse: () => <Mouse />, keyboard: () => <Keyboard />, datetime: () => <DateTime />, region: () => <Region />, users: () => <Users />, fonts: () => <Fonts />, defaultprogs: () => <DefaultProgs />,
  folderopts: () => <FolderOpts />, inetopts: () => <InetOpts />, programs: () => <Programs />, network: () => <Network />, actioncenter: () => <ActionCenter />, devices: () => <Devices />,
  taskbar: () => <TaskbarPage />, ease: () => <Ease />, mobility: () => <Mobility />, reliability: () => <Reliability />,
  aero: () => <AeroPage />, games: () => <GamesPage />, anytime: () => <AnytimeUpgrade />,
  // these open their own tools, which is what the real Control Panel does
  eventvwr: () => <CPLaunch app="eventvwr" text="Event Viewer shows the System, Application and Security logs. Open it to read the events this PC has recorded." />,
  cleanmgr: () => <CPLaunch app="cleanmgr" text="Disk Cleanup frees space by removing temporary files, thumbnails, crash dumps and the contents of the Recycle Bin." />,
  sysdiag: () => <CPLaunch app="sysdiag" text="System Information shows hardware resources, components and the software environment." />,
  services: () => <AdminFolder />,
  compmgmt: () => <CPLaunch app="compmgmt" text="Computer Management is the console that groups the System Tools, Storage and Services snap-ins — Task Scheduler, Event Viewer, Device Manager, Disk Management and Services." />,
  tasksched: () => <CPLaunch app="tasksched" text="Task Scheduler runs programs at a time, at logon or at startup. Run a task to see it move to Running and record its result." />,
  resmon: () => <CPLaunch app="resmon" text="Resource Monitor shows live CPU, memory, disk and network graphs and the processes behind each of them." />,
  diskmgmt: () => <CPLaunch app="diskmgmt" text="Disk Management shows the physical disks and the volumes on them, and changes drive letters." />,
  sysrestore: () => <CPLaunch app="sysrestore" text="System Restore rolls the system settings — theme, wallpaper, sound scheme, DPI — back to an earlier restore point without touching your files." />,
  defender: () => <CPLaunch app="defender" text="Windows Defender scans for spyware, keeps a quarantine and reports its scan history." />,
  powershell: () => <CPLaunch app="powershell" text="Windows PowerShell runs cmdlets over the same files, processes and services as the rest of the shell, with working pipelines." />,
  fw: () => <CPLaunch app="fw" text="Windows Firewall with Advanced Security manages the inbound and outbound rules for every network profile." />,
  secpol: () => <CPLaunch app="secpol" text="Local Security Policy holds the password, account lockout and security options for this computer." />,
  perfmon: () => <CPLaunch app="perfmon" text="Performance Monitor charts a performance counter live — processor time, memory, disk and network." />,
  mdsched: () => <CPLaunch app="mdsched" text="Windows Memory Diagnostic tests the memory for faults and reports the result in the System log." />,
  rdp: () => <CPLaunch app="rdp" text="Remote Desktop Connection connects to another Windows computer over the network." />,
  sync: () => <CPLaunch app="sync" text="Sync Center keeps offline files and portable devices in step with this PC." />,
  migwiz: () => <CPLaunch app="migwiz" text="Windows Easy Transfer saves your files and settings into one .MIG file to move to another PC." />,
  backup: () => <BackupRestore />,
  bitlocker: () => <BitLocker />,
  homegroup: () => <HomeGroup />,
  credmgr: () => <CredentialManager />,
  wei: () => <ExperienceIndex />,
  ra: () => <RemoteAssistance />,
  mce: () => <CPLaunch app="mce" text="Windows Media Center turns the PC into a ten-foot media player for your pictures, music, videos and recorded TV." />,
  eudc: () => <CPLaunch app="eudc" text="Private Character Editor draws characters that the Character Map can insert into any document." />,
  wfs: () => <CPLaunch app="wfs" text="Windows Fax and Scan scans documents on a flatbed scanner and sends or receives faxes over a modem." />,
  support: () => <CPLaunch app="support" text="Windows Support troubleshoots a problem and applies a fix automatically." />,
  tabtip: () => <CPLaunch app="tabtip" text="Tablet PC Input Panel writes, taps or types into any text box on the desktop." />,
  stkmgr: () => <CPLaunch app="stkmgr" text="Sticky Notes keeps quick notes on the desktop in any of six colours." />,

  msconfig: () => <CPLaunch app="msconfig" text="System Configuration (msconfig) controls how Windows starts, which services run and which programs load at startup." />,
  gadgets: () => <GadgetGallery />,
  indexing: () => <IndexingOptions />,
  cleartype: () => <ClearTypeTuner />,
  // Win7 renders Control Panel items inline in the same window; the crash toys
  // belong here rather than behind an "Open" button.
  fun: () => <FunFeatures />,
  features: () => <CPLaunch app="features" text="Turn Windows features on or off, and see everything this simulated PC can do." />,
  printmgmt: () => <CPLaunch app="printmgmt" text="Print Management lists the printers, drivers and ports on this PC, the print queue and the default printer." />,
  colorcpl: () => <CPLaunch app="colorcpl" text="Color Management associates colour profiles with your displays and devices so colours stay consistent." />,
  recdisc: () => <CPLaunch app="recdisc" text="A system repair disc can start this PC and open the Windows Recovery Environment: Startup Repair, System Restore, Memory Diagnostic and Command Prompt." />,
  compsvc: () => <CPLaunch app="compsvc" text="Component Services is the console for COM+ applications, DCOM configuration and running COM+ processes." />,
  odbcad: () => <CPLaunch app="odbcad" text="ODBC Data Source Administrator manages the User, System and File data sources that programs use to reach a database." />,
  sigverif: () => <CPLaunch app="sigverif" text="File Signature Verification checks that the system files on this PC carry a valid digital signature." />,
  azman: () => <CPLaunch app="azman" text="Authorization Manager defines user roles and the tasks each role can perform in this computer's authorization store." />,
  bsod: () => <BSODSimulator win={{ id: "cp", app: "bsod", title: "", x: 0, y: 0, w: 0, h: 0, min: false, max: false, z: 0, props: {} }} />,
  lightning: () => <CPLaunch app="lightning" text="Tap the screen to strike real lightning. The storm takes over the desktop with its own draggable bubble controls — motion blur, shake strength and the End event button live there. Run: lightning" />,
  iscsi: () => <CPLaunch app="iscsi" text="iSCSI Initiator connects this computer to a storage device over the network, so its disk appears under Computer." />,
};

/**
 * Control Panel's "Administrative Tools" item is not a property sheet: it is
 * the shell folder. Windows 7 renders it in place, so this does the same and
 * then hands over to the real folder window (admintools) when asked.
 */
function AdminFolder() {
  return (
    <div>
      <Head title="Administrative Tools" desc="Manage this computer with the Microsoft Management Console snap-ins, the same folder that the Start menu's Administrative Tools entry shows." />
      <div className="cp-small">
        {[
          ["Component Services", "compsvc", "COM+ applications and DCOM configuration"],
          ["Computer Management", "compmgmt", "System tools, storage and services"],
          ["Data Sources (ODBC)", "odbcad", "ODBC Data Source Administrator"],
          ["Event Viewer", "eventvwr", "Application, security and system logs"],
          ["iSCSI Initiator", "iscsi", "Connect this computer to a storage device over the network"],
          ["Local Security Policy", "secpol", "Security settings for this computer"],
          ["Performance Monitor", "perfmon", "Real-time performance counters"],
          ["Print Management", "printmgmt", "Printers, drivers, ports and queues"],
          ["Resource Monitor", "resmon", "CPU, disk, network and memory use"],
          ["Services", "services", "Start, stop and configure Windows services"],
          ["System Configuration", "msconfig", "Startup, boot and service selection"],
          ["Task Scheduler", "tasksched", "Scheduled tasks and triggers"],
          ["Windows Firewall with Advanced Security", "fw", "Inbound and outbound rules"],
          ["Windows Memory Diagnostic", "mdsched", "Test the RAM at the next restart"],
          ["Authorization Manager", "azman", "User roles and task authorisation"],
        ].map(([name, app, desc]) => (
          <div key={name} className="cp-sm-it" onClick={() => openApp(app)} title={desc}>
            <Icon name={ALL_ICONS[app] || "cmg"} size={24} />
            <span>{name}</span>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 12 }}><Btn def onClick={() => openApp("admintools")}>Open the Administrative Tools folder</Btn> <Btn onClick={() => openApp("help")}>Help and Support</Btn></p>
      <p className="cp-desc">Every console here is a working snap-in; the ones that change the machine write to the simulated registry, services or event log.</p>
    </div>
  );
}

function CPLaunch({ app, text }: { app: string; text: string }) {
  return (
    <div>
      <Head title={ALL_TITLES[app] || app} desc={text} />
      <p><Btn def onClick={() => openApp(app)}>Open {ALL_TITLES[app] || app}</Btn></p>
    </div>
  );
}
const ALL_ICONS: Record<string, string> = Object.fromEntries([...ALL_ITEMS, "eventvwr", "cleanmgr", "sysdiag", "features"].map((i) => [i, PAGES[i]?.icon || "cmg"])) as Record<string, string>;
const ALL_TITLES = Object.fromEntries([...ALL_ITEMS, "eventvwr", "cleanmgr", "sysdiag", "features"].map((i) => [i, PAGES[i]?.title || i])) as Record<string, string>;

const SIDE: Record<string, [string, string][]> = {
  system: [["Device Manager", "devmgr"], ["Windows Update", "wupdate"], ["Action Center", "actioncenter"], ["Reliability Monitor", "reliability"]],
  personalization: [["Change desktop icons", "deskicons"], ["Change mouse pointers", "mouse"], ["Change your account picture", "users"], ["Change the visuals and sounds", "aero"]],
  display: [["Adjust resolution", "display"], ["Personalization", "personalization"]],
  wupdate: [["Check for updates", "wupdate"], ["Change settings", "wupdate"]],
  sound: [["Manage audio devices", "sound"]],
  reliability: [["Action Center", "actioncenter"], ["Windows Update", "wupdate"]],
  mobility: [["Power Options", "power"], ["Display", "display"]],
};

export function ControlPanel({ win }: { win: Win }) {
  const [hist, setHist] = useState<string[]>([win.props.page || "home"]);
  const [hi, setHi] = useState(0);
  const [mode, setMode] = useState<"cat" | "small">("cat");
  const [q, setQ] = useState("");
  const page = hist[hi];
  const nav = (p: string) => {
    if (p === "gadgets") return openApp("gadgets");
    if (p === page) return;
    const h = [...hist.slice(0, hi + 1), p];
    setHist(h);
    setHi(h.length - 1);
    setQ("");
  };
  /*
   * Opening Control Panel again on a different page (the taskbar's "More power
   * options", a tray link) bumps `nonce` on the running window. The history is
   * adjusted while rendering the new props, which is the pattern React documents
   * for state that follows a prop — an effect would paint the old page first and
   * then jump.
   */
  const [nonce, setNonce] = useState(win.props.nonce);
  if (win.props.nonce !== nonce) {
    setNonce(win.props.nonce);
    const target = win.props.page || "home";
    if (win.props.nonce && target !== hist[hi]) {
      const h = [...hist.slice(0, hi + 1), target];
      setHist(h);
      setHi(h.length - 1);
    }
  }
  const cat = CATS.find((c) => c.id === page);
  const def = PAGES[page];
  const title = page === "home" ? "Control Panel" : cat ? cat.title : def?.title || "Control Panel";
  useEffect(() => {
    setWin(win.id, { title });
  }, [title, win.id]);
  const crumbs: [string, string][] = [["Control Panel", "home"]];
  if (cat) crumbs.push([cat.title, cat.id]);
  else if (def) {
    const c = CATS.find((x) => x.id === def.cat)!;
    if (page !== "wallpaper" && page !== "wincolor" && page !== "screensaver" && page !== "deskicons") crumbs.push([c.title, c.id]);
    else crumbs.push([c.title, c.id], ["Personalization", "personalization"]);
    crumbs.push([def.title, page]);
  }
  const Body = COMP[page];
  const results = q.trim() ? ALL_ITEMS.filter((i) => PAGES[i].title.toLowerCase().includes(q.toLowerCase())) : null;
  void view;
  return (
    <div className="cpanel">
      <GlassBar winId={win.id}>
        <div className="ex-navbar">
          <div className="ex-navbtns">
            <button className="navbtn" disabled={hi === 0} onClick={() => setHi(hi - 1)}><svg width="16" height="16" viewBox="0 0 16 16"><path d="M10 2L4 8l6 6" stroke="#fff" strokeWidth="3" fill="none" strokeLinejoin="round" /></svg></button>
            <button className="navbtn fwd" disabled={hi >= hist.length - 1} onClick={() => setHi(hi + 1)}><svg width="16" height="16" viewBox="0 0 16 16"><path d="M6 2l6 6-6 6" stroke="#fff" strokeWidth="3" fill="none" strokeLinejoin="round" /></svg></button>
          </div>
          <div className="ex-addr">
            <Icon name="controlpanel" size={16} />
            <div className="ex-crumbs">{crumbs.map(([l, p], i) => <React.Fragment key={p + i}><span className="crumb" onClick={() => nav(p)}>{l}</span><span className="crumb-sep">▸</span></React.Fragment>)}</div>
          </div>
          <div className="ex-search"><input placeholder="Search Control Panel" value={q} onChange={(e) => setQ(e.target.value)} />{q ? <span className="ex-clear" onClick={() => setQ("")}>✕</span> : <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="5.500" cy="5.500" r="4" fill="none" stroke="#5a7aa8" strokeWidth="1.600" /><path d="M8.500 8.500L13 13" stroke="#5a7aa8" strokeWidth="2" /></svg>}</div>
        </div>
      </GlassBar>
      <div className="cp-body">
        <div className="cp-side">
          <div className="cp-side-h">Tasks</div>
          <a onClick={() => nav("home")}>Control Panel Home</a>
          {(SIDE[page] || []).map(([l, p]) => <a key={l} onClick={() => nav(p)}>{l}</a>)}
          <a onClick={() => openApp("help")}>Help and Support</a>
          <div className="cp-side-h" style={{ marginTop: 14 }}>See also</div>
          <a onClick={() => nav("actioncenter")}>Action Center</a>
          <a onClick={() => nav("wupdate")}>Windows Update</a>
          <a onClick={() => nav("system")}>System</a>
        </div>
        <div className="cp-main">
          {results ? (
            <div><Head title={`Search results (${results.length})`} /><div className="cp-small">{results.map((i) => <div key={i} className="cp-sm-it" onClick={() => nav(i)}><Icon name={PAGES[i].icon} size={24} />{PAGES[i].title}</div>)}</div></div>
          ) : page === "home" ? (
            <div>
              <div className="cp-home-h"><b>Adjust your computer&apos;s settings</b><span>View by: <a className={mode === "cat" ? "on" : ""} onClick={() => setMode("cat")}>Category</a> | <a className={mode === "small" ? "on" : ""} onClick={() => setMode("small")}>Small icons</a></span></div>
              {mode === "cat" ? (
                <div className="cp-cats">
                  {CATS.map((c) => (
                    <div key={c.id} className="cp-cat">
                      <div onClick={() => nav(c.id)}><Icon name={c.icon} size={48} /></div>
                      <div><a className="cp-cat-t" onClick={() => nav(c.id)}>{c.title}</a>{c.links.map(([l, p]) => <div key={l}><a onClick={() => nav(p)}>{l}</a></div>)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="cp-small">{ALL_ITEMS.map((i) => <div key={i} className="cp-sm-it" onClick={() => nav(i)}><Icon name={PAGES[i].icon} size={24} />{PAGES[i].title}</div>)}</div>
              )}
            </div>
          ) : cat ? (
            <div>
              <Head title={cat.title} />
              {cat.items.map((i) => <div key={i} className="cp-item" onClick={() => nav(i)}><Icon name={PAGES[i].icon} size={36} /><div><a className="cp-cat-t">{PAGES[i].title}</a></div></div>)}
            </div>
          ) : Body ? (
            Body({ nav })
          ) : (
            <p>This page is unavailable.</p>
          )}
        </div>
      </div>
      {void nodeIcon}
    </div>
  );
}
