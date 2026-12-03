"use client";
/**
 * The Windows 7 boot animation.
 *
 * What the real screen is: black, a glowing four-colour Windows flag in the
 * centre, "Starting Windows" in Segoe UI Light underneath, and the copyright
 * line at the bottom. Nothing else. The animation — designed by Rolf Ebeling for
 * Windows 7 — is four balls of light that drift in from the dark, settle into the
 * four panes of the flag, and then the whole flag breathes: a slow pulse of the
 * glow with the panes very slightly larger, repeating while the machine boots.
 *
 * This used to be driven by a `setTimeout` at 15 fps that re-rendered a React
 * component on every frame, with the orbs computed in JavaScript. That is both
 * expensive for something that runs on every boot and not what the animation
 * actually is: the whole thing is a pair of keyframes. It is now CSS-only —
 * no timers, no per-frame React work, no layout on the main thread — so the boot
 * screen costs nothing while the kernel is "loading", which is the one time the
 * machine should be doing nothing else.
 */
import React from "react";

/** The four panes, in the Windows logo's order, with their halo colours. */
const PANES = [
  { key: "red", core: "#ff8a4d", edge: "#e5411c", x: -1, y: -1 },
  { key: "green", core: "#b3e85c", edge: "#6ea800", x: 1, y: -1 },
  { key: "blue", core: "#6fd2ff", edge: "#0090dd", x: -1, y: 1 },
  { key: "yellow", core: "#ffe07a", edge: "#f0a800", x: 1, y: 1 },
];

export function BootAnimation() {
  return (
    <div className="boot-anim" role="img" aria-label="Windows 7 startup animation">
      <div className="boot-halo" />
      <div className="boot-flag">
        {PANES.map((p, i) => (
          <span
            key={p.key}
            className={"boot-pane boot-pane-" + p.key}
            style={{
              /* the resting offset of each pane inside the flag, and the
                 direction it drifts in from — the drift is in percentages of
                 the flag, so it scales with the flag */
              ["--x" as string]: p.x,
              ["--y" as string]: p.y,
              ["--delay" as string]: `${i * 90}ms`,
              background: `radial-gradient(circle at 38% 32%, #fff 0%, ${p.core} 42%, ${p.edge} 100%)`,
              boxShadow: `0 0 14px 3px ${p.core}66, 0 0 34px 8px ${p.edge}33`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
