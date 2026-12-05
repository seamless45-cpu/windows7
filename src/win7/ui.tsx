"use client";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MenuItem, hideMenu, showMenu, useStore, view, locale, baseOf, Settings, getState, tbThick } from "./store";
import { Icon } from "./icons";
import { focusNoKeyboard } from "./softKeyboard";

/* --------------------------------------------------------- window previews */
/**
 * A scaled-down picture of a live window.
 *
 * This clones the window's *DOM* and parks the copy inside a `thumb-host`, which
 * is cheap: one `cloneNode` and a canvas copy, no React tree, no effects, no
 * timers. It is the same approach the taskbar's hover previews have always used.
 *
 * It replaces the other approach that had crept in — mounting the application
 * component itself, once per thumbnail — in the Alt+Tab switcher. That meant
 * pressing Alt+Tab with four windows open *started four more copies of every
 * app* (a fresh Media Player, a fresh Explorer, their effects and their
 * intervals) in the frame the switcher opened, which is exactly the hitch you
 * feel on Alt+Tab, and every one of them was thrown away when the key was
 * released.
 *
 * `maxW`/`maxH` are the box the picture is fitted into; the scale is uniform, so
 * a tall window stays tall rather than being squashed to fit.
 */
export function WindowThumb({ id, w, h, maxW = 190, maxH = 112, className = "thumb-host" }: {
  id: string; w: number; h: number; maxW?: number; maxH?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const k = Math.min(maxW / Math.max(1, w), maxH / Math.max(1, h));
  /**
   * Cloning a window whose app is heavy (Explorer, Paint, Media Player) is a few
   * hundred nodes. Four of those in the same frame is a visible hitch when
   * Alt+Tab opens — so only the first thumbnail is built synchronously, and the
   * rest are staggered a frame apart. The panel is up and interactive
   * immediately; the pictures fill in over the next ~50 ms, which reads as the
   * thumbnails arriving rather than as the switcher stalling.
   */
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const raf = requestAnimationFrame(() => {
      const src = document.querySelector(`[data-win="${id}"]`) as HTMLElement | null;
      if (!src || !host.isConnected) return;
    const clone = src.cloneNode(true) as HTMLElement;
    /* canvases have no content in a clone; copy their pixels across */
    const sc = src.querySelectorAll("canvas");
    const cc = clone.querySelectorAll("canvas");
    sc.forEach((c, i) => {
      const t = cc[i] as HTMLCanvasElement | undefined;
      if (!t) return;
      t.width = c.width;
      t.height = c.height;
      try { t.getContext("2d")?.drawImage(c, 0, 0); } catch { /* tainted */ }
    });
    /* a textarea's value is a property, not an attribute */
    const st = src.querySelectorAll("textarea");
    clone.querySelectorAll("textarea").forEach((t, i) => { t.textContent = (st[i] as HTMLTextAreaElement)?.value || ""; });
    /* nothing in a picture may be focusable, play media or accept input */
    clone.querySelectorAll("iframe,video,audio,[contenteditable]").forEach((e) => {
      if (e.tagName === "DIV" || e.tagName === "SPAN") e.removeAttribute("contenteditable");
      else e.remove();
    });
    clone.querySelectorAll("input").forEach((i) => i.removeAttribute("name"));
    clone.classList.remove("min", "closing", "peek-hide", "peek-show", "inactive");
    clone.classList.add("active", "thumb-clone");
    clone.removeAttribute("data-win");
    /* The clone is a whole *window* — it carries the live frame's own inline
       geometry (its x/y, its z-index, its padding). Parking that inside the tile
       left the picture offset inside its frame, which showed up as a black
       gutter down one side of a narrow window. The clone is flattened to a
       plain, unpadded box at the origin so the tile is exactly the content. */
    clone.style.cssText = "";
    Object.assign(clone.style, {
      position: "absolute", left: "0px", top: "0px",
      width: w + "px", height: h + "px", padding: "0",
      margin: "0", border: "0", borderRadius: "0",
      transform: `scale(${k})`, transformOrigin: "0 0", opacity: "1",
      visibility: "visible", pointerEvents: "none", zIndex: "0",
      animation: "none", boxShadow: "none",
    });
    host.replaceChildren(clone);
    });
    return () => cancelAnimationFrame(raf);
  }, [id, w, h, k]);
  return <div ref={ref} className={className} style={{ width: Math.round(w * k), height: Math.round(h * k) }} />;
}

/* ------------------------------------------------------------ clock utils */
export function nowTz(tz: number | null): Date {
  const d = new Date();
  if (tz === null) return d;
  return new Date(d.getTime() + d.getTimezoneOffset() * 60000 + tz * 60000);
}
export function useNow(ms = 1000): Date {
  const tz = useStore((s) => s.settings.tz);
  const [, setT] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setT((t) => t + 1), ms);
    return () => clearInterval(i);
  }, [ms]);
  return nowTz(tz);
}
export function fmtTime(d: Date, s: Settings, seconds = false): string {
  return d.toLocaleTimeString(s.region, { hour: "numeric", minute: "2-digit", second: seconds ? "2-digit" : undefined, hour12: !s.clock24 });
}
export function fmtShortDate(d: Date, s: Settings): string {
  return d.toLocaleDateString(s.region, { year: "numeric", month: "numeric", day: "numeric" });
}
export function fmtLongDate(d: Date, s: Settings): string {
  return d.toLocaleDateString(s.region, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

/* ----------------------------------------------------------- context menu */
function MenuPanel({ items, onClose, sub, flip }: { items: MenuItem[]; onClose: () => void; sub?: boolean; flip?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [fl, setFl] = useState(!!flip);
  const enabled = (i: number) => !!items[i] && !items[i].sep && !items[i].disabled;
  const move = (direction: number) => {
    if (!items.length) return;
    let i = active ?? (direction > 0 ? -1 : items.length);
    for (let n = 0; n < items.length; n++) {
      i = (i + direction + items.length) % items.length;
      if (enabled(i)) break;
    }
    setActive(i);
    setOpen(items[i]?.sub ? i : null);
  };
  const invoke = (i: number) => {
    const it = items[i];
    if (!it || it.disabled || it.sep) return;
    if (it.sub) { setOpen(i); setActive(i); return; }
    onClose();
    setTimeout(() => it.onClick?.(), 0);
  };
  const key = (e: React.KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " ", "Escape", "Tab"].includes(e.key) || e.key.length === 1) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Home" || e.key === "End") {
      const order = items.map((_, i) => e.key === "Home" ? i : items.length - 1 - i);
      const match = order.find(enabled);
      if (match !== undefined) { setActive(match); setOpen(items[match].sub ? match : null); }
    }
    else if (e.key === "ArrowRight" && active !== null && items[active]?.sub) setOpen(active);
    else if (e.key === "ArrowLeft" && sub) onClose();
    else if (e.key === "Escape" || e.key === "Tab") onClose();
    else if ((e.key === "Enter" || e.key === " ") && active !== null) invoke(active);
    else if (e.key.length === 1 && e.key !== " ") {
      const k = e.key.toLocaleLowerCase();
      const start = (active ?? -1) + 1;
      const order = items.map((_, i) => (start + i) % items.length);
      const match = order.find((i) => enabled(i) && items[i].label?.toLocaleLowerCase().startsWith(k));
      if (match !== undefined) { setActive(match); setOpen(items[match].sub ? match : null); }
    }
  };
  useLayoutEffect(() => {
    if (sub && ref.current) {
      const r = ref.current.getBoundingClientRect();
      if (r.right > window.innerWidth + 2) setFl(true);
    }
  }, [sub]);
  return (
    <div ref={ref} className={"ctx" + (sub ? " sub" : "") + (fl ? " flip" : "")} tabIndex={sub ? -1 : 0} onKeyDown={key} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => e.stopPropagation()}>
      {items.map((it, i) =>
        it.sep ? (
          <div key={i} className="ctx-sep" />
        ) : (
          <div
            key={i}
            className={"ctx-item" + (it.disabled ? " disabled" : "") + (open === i || active === i ? " open" : "") + (it.bold ? " bold" : "")}
            onMouseEnter={() => { setActive(i); setOpen(it.sub && !it.disabled ? i : null); }}
            onClick={(e) => {
              e.stopPropagation();
              invoke(i);
            }}
          >
            <span className="ctx-check">{it.checked ? (it.radio ? "●" : "✓") : it.icon ? <Icon name={it.icon} size={16} /> : null}</span>
            <span className="ctx-label">{it.label}</span>
            {it.shortcut && <span className="ctx-sc">{it.shortcut}</span>}
            {it.sub && <span className="ctx-arrow">▶</span>}
            {it.sub && open === i && <MenuPanel items={it.sub} onClose={onClose} sub />}
          </div>
        )
      )}
    </div>
  );
}

export function ContextMenuHost() {
  const menu = useStore((s) => s.menu);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (menu) ref.current?.querySelector<HTMLElement>(".ctx")?.focus();
  }, [menu]);
  useLayoutEffect(() => {
    if (!menu || !ref.current) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    const w = r.width / view.scale;
    const h = r.height / view.scale;
    const sw = window.innerWidth / view.scale;
    const st = getState();
    const tbb = st.settings.taskbar.pos === "bottom" && !st.settings.taskbar.autohide ? tbThick(st.settings) : 0;
    const sh = window.innerHeight / view.scale - tbb;
    setPos({ x: Math.max(0, menu.x + w > sw ? menu.x - w : menu.x), y: Math.max(0, menu.y + h > sh ? sh - h - 2 : menu.y) });
  }, [menu]);
  if (!menu) return null;
  return (
    <div ref={ref} className="ctx-host" style={{ left: (pos || menu).x, top: (pos || menu).y, visibility: pos ? "visible" : "hidden" }}>
      <MenuPanel items={menu.items} onClose={hideMenu} />
    </div>
  );
}

/* --------------------------------------------------------------- menu bar */
export function MenuBar({ menus }: { menus: { label: string; items: () => MenuItem[] }[] }) {
  /* Which menu is showing *while a menu is open*. Dismissing the popup closes
     both, so the highlight is read through the store rather than cleared from
     an effect after the fact — one less render per dismissal. */
  const [openMenu, setOpen] = useState<number | null>(null);
  const menu = useStore((s) => s.menu);
  const open = menu ? openMenu : null;
  const show = (i: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setOpen(i);
    showMenu({ x: r.left / view.scale, y: r.bottom / view.scale }, menus[i].items());
  };
  return (
    <div className="menubar">
      {menus.map((m, i) => (
        <div
          key={m.label}
          className={"mb-item" + (open === i ? " on" : "")}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => (open === i ? hideMenu() : show(i, e.currentTarget))}
          onMouseEnter={(e) => open !== null && open !== i && show(i, e.currentTarget)}
        >
          {m.label}
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------- MDI menu bar (Windows 7) */
/**
 * The Windows 7 program menu bar: the "Alt+" access keys are underlined while
 * Alt is held, and a thin divider separates the menu strip from the client area.
 */
export function ClassicMenu({ menus }: { menus: { label: string; items: () => MenuItem[] }[] }) {
  const [openMenu, setOpen] = useState<number | null>(null);
  const [alt, setAlt] = useState(false);
  const menu = useStore((s) => s.menu);
  const open = menu ? openMenu : null;
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key === "Alt") setAlt(true); };
    const up = (e: KeyboardEvent) => { if (e.key === "Alt") setAlt(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  const show = (i: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setOpen(i);
    showMenu({ x: r.left / view.scale, y: r.bottom / view.scale }, menus[i].items());
  };
  return (
    <div className={"cmenubar" + (alt ? " alt" : "")}>
      {menus.map((m, i) => (
        <div key={m.label} className={"cm-item" + (open === i ? " on" : "")} onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => (open === i ? hideMenu() : show(i, e.currentTarget))}
          onMouseEnter={(e) => open !== null && open !== i && show(i, e.currentTarget)}>
          <u>{m.label.charAt(0)}</u>{m.label.slice(1)}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ small parts */
export function Btn({ children, onClick, disabled, def, style, className = "" }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; def?: boolean; style?: React.CSSProperties; className?: string }) {
  return (
    <button className={"w7btn " + (def ? "def " : "") + className} disabled={disabled} onClick={onClick} style={style}>
      {children}
    </button>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (t: string) => void }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <div key={t} className={"tab" + (t === value ? " sel" : "")} onClick={() => onChange(t)}>
          {t}
        </div>
      ))}
    </div>
  );
}

export function Check({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; disabled?: boolean }) {
  return (
    <label className="w7check" style={disabled ? { opacity: 0.5 } : undefined}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}
export function Radio({ checked, onChange, label, name }: { checked: boolean; onChange: () => void; label: React.ReactNode; name?: string }) {
  return (
    <label className="w7check">
      <input type="radio" name={name} checked={checked} onChange={onChange} /> {label}
    </label>
  );
}

export function GroupBox({ title, children, style }: { title: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <fieldset className="groupbox" style={style}>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export function InlineEdit({ value, onDone, folder, multiline }: { value: string; onDone: (v: string | null) => void; folder?: boolean; multiline?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    focusNoKeyboard(el);
    el.setSelectionRange(0, folder ? value.length : baseOf(value).length);
  }, [value, folder]);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v);
  };
  return (
    <input
      ref={ref}
      className={"inline-edit" + (multiline ? " ml" : "")}
      defaultValue={value}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") finish((e.target as HTMLInputElement).value);
        if (e.key === "Escape") finish(null);
      }}
      onBlur={(e) => finish(e.target.value)}
    />
  );
}

/**
 * Windows 7 slider (the trackbar common control).
 *
 * Aero's trackbar is a 4 px trough with a 1 px #8a8f94 rim and a *narrow*
 * 11 x 21 rounded thumb — not a square — carrying a vertical grip, a
 * white→#d2d2d2 gradient and a bright inner bevel. Hovering the thumb turns it
 * sky blue; dragging turns it the deeper blue "pressed" state and shows the
 * value in a small tooltip above the thumb (Windows shows the number while you
 * drag, never inline).
 *
 * Keys follow the Win32 trackbar: ←/→ … actually Windows maps arrows to a
 * *page* on scrollbars but to a single step on trackbars, Page Up/Down to
 * 10 % (TBM_SETPAGESIZE), Home/End to the ends (TBM_SETTICFBI).
 */
export function Slider({ value, min = 0, max = 100, onChange, style, step, vertical, title, showValue }: { value: number; min?: number; max?: number; onChange: (v: number) => void; style?: React.CSSProperties; step?: number; vertical?: boolean; title?: string; showValue?: boolean }) {
  const [drag, setDrag] = useState(false);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const by = step && step > 0 ? step : 1;
  const page = Math.max(by, Math.round((max - min) / 10));
  const onKey = (e: React.KeyboardEvent) => {
    const up = vertical ? "ArrowUp" : "ArrowRight";
    const down = vertical ? "ArrowDown" : "ArrowLeft";
    let v: number | null = null;
    if (e.key === up) v = value + by;
    else if (e.key === down) v = value - by;
    else if (e.key === "PageUp") v = value + page;
    else if (e.key === "PageDown") v = value - page;
    else if (e.key === "Home") v = min;
    else if (e.key === "End") v = max;
    if (v === null) return;
    e.preventDefault();
    onChange(clamp(v));
  };
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <span className={"w7slide" + (vertical ? " is-vert" : "") + (drag ? " dragging" : "")} style={style}>
      <input
        type="range"
        className={"w7range" + (vertical ? " vert" : "")}
        min={min}
        max={max}
        step={step}
        value={value}
        title={title ?? String(value)}
        aria-valuetext={String(value)}
        onChange={(e) => onChange(+e.target.value)}
        onKeyDown={onKey}
        onPointerDown={() => setDrag(true)}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
        onBlur={() => setDrag(false)}
      />
      {(drag || showValue) && (
        <span className="w7slide-tip" style={vertical ? { bottom: `calc(${pct}% - 8px)`, left: 26 } : { left: `calc(${pct}% - 12px)`, top: -22 }}>{value}</span>
      )}
    </span>
  );
}

export function Spinner({ text }: { text: string }) {
  return (
    <div className="busy">
      <div className="busy-ring" />
      <span>{text}</span>
    </div>
  );
}

export function cmpLocale(a: string, b: string) {
  return a.localeCompare(b, locale, { numeric: true, sensitivity: "base" });
}

export function download(name: string, content: string) {
  const a = document.createElement("a");
  if (content.startsWith("data:")) a.href = content;
  else a.href = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  a.download = name;
  a.click();
}

export function GlassBar({ winId, children }: { winId: string; children: React.ReactNode }) {
  /* The glass strip lives in the frame, which is already in the DOM by the time
     any client renders — so the portal target is read directly. Looking it up
     into state from a layout effect cost an extra render before the first paint,
     which is exactly the flash this bar exists to avoid. */
  const [el] = useState<HTMLElement | null>(() => (typeof document === "undefined" ? null : document.getElementById("gs-" + winId)));
  return el ? createPortal(children, el) : null;
}
