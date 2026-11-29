"use client";
/**
 * The Windows 7 stop screen, in one place.
 *
 * The bug check, the BlueScreen screen saver and the simulator's preview all
 * have to print the *same* text — that is the whole point of the simulation —
 * so the markup lives here once and the three callers only supply the stop
 * code, the failing driver, the four parameters and how far the dump has got.
 *
 * The wording below is verbatim Windows 7 (Vista and 7 share the block): the
 * opening sentence, the stop-code title on its own line, the two paragraphs
 * about new hardware and BIOS memory options, "Technical information:", the
 * `*** STOP:` line with its four parenthesised parameters, the failing module
 * with its load address and linker date stamp, and the crash-dump progress.
 */
import React from "react";
import { stopInfo, type StopCodeLike } from "./kernel";

/** Format a 32-bit address the way the kernel prints a module address. */
export function hx32(n: number) {
  return (n >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

/**
 * Windows prints the faulting address inside the module's image, then the
 * module's load base (the address rounded down to its 1 MB section alignment)
 * and the linker timestamp of the .sys file.
 */
export function moduleLine(driver: string, addr: number) {
  const base = (addr & 0xfff00000) >>> 0;
  return `*** ${driver} - Address FFFFF8${"80"}${hx32(addr)} base at FFFFF8${"80"}${hx32(base)}, DateStamp 4a5bc14f`;
}

export function StopScreen({
  stop, driver, params, pct = 100, showDump = true,
}: {
  stop: StopCodeLike;
  driver?: string;
  params: string[];
  /** how far the physical-memory dump has got, 0-100 */
  pct?: number;
  showDump?: boolean;
}) {
  const info = stopInfo(stop);
  const addr = parseInt(params[1] ?? "0", 16) >>> 0;
  return (
    <div className="bsod-inner bsod-win7">
      <p>A problem has been detected and Windows has been shut down to prevent damage to your computer.</p>
      <p>{info.title}</p>
      <p>If this is the first time you&apos;ve seen this Stop error screen, restart your computer. If this screen appears again, follow these steps:</p>
      <p>Check to make sure any new hardware or software is properly installed. If this is a new installation, ask your hardware or software manufacturer for any Windows updates you might need.</p>
      <p>If problems continue, disable or remove any newly installed hardware or software. Disable BIOS memory options such as caching or shadowing. If you need to use Safe Mode to remove or disable components, restart your computer, press F8 to select Advanced Startup Options, and then select Safe Mode.</p>
      <p>Technical information:</p>
      <p className="bsod-tech">{`*** STOP: ${stop} (${params.join(", ")})`}</p>
      {driver && <p className="bsod-tech">{moduleLine(driver, addr)}</p>}
      {showDump && (
        <>
          <p>Collecting data for crash dump ...</p>
          <p>Initializing disk for crash dump ...</p>
          <p>Beginning dump of physical memory.</p>
          <p className="bsod-count">Dumping physical memory to disk: {Math.min(100, Math.round(pct))}</p>
          {pct >= 100 && (
            <>
              <p>Physical memory dump complete.</p>
              <p>Contact your system admin or technical support group for further assistance.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
