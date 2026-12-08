# Windows 7 behavior references

This note records the behavior used for the shared-shell and Calculator accuracy pass.
It is deliberately about observable behavior, not modern Windows conventions.

## Shell and taskbar

- **Win+M** minimizes the current windows; **Win+Shift+M** restores that set. It must not
  restore windows that were already minimized. **Win+D** toggles Show Desktop using the
  same remembered set.
- **Win+1…0** addresses the first ten taskbar buttons. The normal form launches or switches
  (and toggles a single active window), Shift starts another instance, Ctrl cycles that
  program's windows, and Alt opens its Jump List. Pinned programs precede unpinned running
  programs, matching the rendered taskbar.
- **Win+Space** previews only while held. **Win+T** and **Win+Shift+T** move through the
  taskbar; **Win+B** targets the notification area.
- **Alt+Space** opens the active window's system menu. Restore/Move/Size/Minimize/Maximize
  are enabled according to the current frame state. Move and Size accept arrows, Enter to
  commit, and Escape to restore the original geometry.
- **Alt+Esc** cycles in window order, **Ctrl+Shift+Esc** opens Task Manager, and **Win+U**
  opens Ease of Access Center.

References:

- Microsoft Q&A, [14 Best Windows 7 Keyboard Shortcuts](https://learn.microsoft.com/en-us/answers/questions/9df7d646-efa4-4525-963d-7c265ad735e8/14-best-windows-7-keyboard-shortcuts)
- Microsoft Support, [Keyboard shortcuts in Windows](https://support.microsoft.com/en-us/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec)
  (current page; general window/menu commands are unchanged)
- Contemporary reproduction of Microsoft's Windows 7 shortcut table,
  [List of Windows 7 Keyboard Shortcuts](https://conetrix.com/blog/list-of-windows-7-keyboard-shortcuts)

## Explorer and desktop

Implemented accelerators include **Ctrl+N** (duplicate window), **Ctrl+W** (close),
**Ctrl+Shift+N** (new folder), **Alt+Left/Right/Up** (history/parent), **Alt+D/F4**
(address), **Ctrl+E/Ctrl+F/F3** (search), **Alt+P** (preview), **Alt+Enter** (properties),
**Shift+F10/Application key** (selected item's menu), **F2**, **F5**, **Delete**,
**Shift+Delete**, **Ctrl+A/C/X/V/Z**, type-ahead selection, and Ctrl+wheel view sizing.
These commands act on the same virtual file system and selection as their menu equivalents.

References:

- Microsoft Q&A, [Key bindings and microphones](https://learn.microsoft.com/en-us/answers/questions/11c8e88a-6769-43c2-89e7-866f6ce6edcd/key-bindings-and-microphones)
- Contemporary Windows 7 Explorer shortcut reference,
  [Windows Explorer keyboard shortcuts](https://what-when-how.com/windows-7/windows-explorer-keyboard-shortcuts-windows-7/)

## Calculator

Standard view uses immediate, left-to-right execution: `2 + 3 × 4 =` is **20**, while
Scientific view applies operator precedence and returns **14**. Additive percentages use a
percentage of the left operand (`200 + 10% = 220`); multiplicative percentages use
hundredths (`200 × 10% = 20`). Digit grouping changes only presentation and preserves an
in-progress decimal exactly.

The pure rules live in `src/win7/calcEngine.ts`; regression cases live in
`tests/calculator.test.mjs` (`npm run test:calc`).

Reference and cross-check:

- [Windows Calculator ignores order of operations](https://www.reddit.com/r/mildlyinfuriating/comments/5ddiyw/windows_calculator_ignores_order_of_operations/)
  (includes descriptions of the Windows 7 Standard/Scientific distinction)

## Shared menus and dialogs

Context menus support arrows, Home/End, Enter/Space, letter navigation, and Escape. Their
keyboard events stop at the menu so they cannot also activate the underlying application.
Message boxes accept Enter for the default action and Escape for the final cancel-style
action.

## Window management and embedding (accuracy pass)

- **Aero Snap has no assist.** After a window snaps to an edge, Windows 7 leaves the
  other half of the screen empty. Snap Assist — the grid of other windows offered to fill
  the gap — arrived with Windows 10, and quarter-screen corner snapping is also post-7, so
  neither is present. Dragging to the left/right edge or the top edge, and `Win`+arrows, are
  the Windows 7 gestures, and the snap outline drawn during the drag is the Windows 7 one.
  *Automatically arrange windows when dragged to the edge of the screen* (Control Panel →
  Aero options) is the real preference and switches the gesture off.
- **Dragging a maximised window restores it proportionally.** The grab point keeps its
  relative position inside the restored frame, so the caption stays under the pointer
  instead of the frame jumping.
- **The Start menu's right column** is, in order: user name, Documents, Pictures, Music,
  Games, then Computer, Control Panel, Devices and Printers, Default Programs, Help and
  Support. The Shut down arrow offers Switch user, Log off, Lock, Restart, Sleep —
  Hibernate replaces Sleep in that slot rather than appearing as a sixth item.
- **The desktop/shell `New` submenu** lists Folder, Shortcut, then the registered file types
  alphabetically (Bitmap image, Contact, Journal Document, Microsoft Word Document, Rich
  Text Document, Text Document), with Compressed (zipped) Folder last.

### Internet Explorer frames

The IE window renders real sites in an `<iframe>`, so two different limits apply:

1. **What the simulator may grant.** Remote pages get `allow-scripts allow-forms
   allow-popups allow-popups-to-escape-sandbox allow-modals allow-presentation
   allow-orientation-lock allow-pointer-lock allow-downloads
   allow-top-navigation-by-user-activation allow-same-origin`, plus a Permissions-Policy
   `allow` list for clipboard, fullscreen, geolocation, camera, microphone, autoplay,
   encrypted media, picture-in-picture, web-share and the motion/gamepad sensors. Pages from
   the virtual file system are injected with `srcdoc`; they are same-origin with the shell,
   so they deliberately do **not** receive `allow-same-origin` — their scripts run, but the
   document gets an opaque origin and cannot touch the desktop's storage.
2. **What the framed site allows.** `X-Frame-Options` and `Content-Security-Policy:
   frame-ancestors` are evaluated by the browser before the frame is drawn. No attribute,
   sandbox token or script on the embedding page can override them, so a site that refuses
   framing is not a bug the simulator can fix. The known-blocker list lives in
   `src/win7/embed.ts`; those hosts get a page that names the actual cause and offers the two
   real ways out (open in a real browser tab, or retry the frame). Everything else gets the
   IE 8-era information bar with the same "open in a new tab" link.

Both sandbox policies and the blocker list are asserted in `tests/accuracy.test.mjs`
(`npm run test:accuracy`).

References:

- MakeUseOf, [How to Disable Snap Assist in Windows 10](https://www.makeuseof.com/tag/disable-snap-assist-windows-10/)
  — Aero Snap is the Windows 7 feature; Snap Assist is the Windows 10 addition.
- [Snap feature](https://baike.baidu.com/en/item/Snap%20feature/2889383) — Windows 10 added
  Snap Assist and Corner Snap on top of the Windows 7 behaviour.
- [iframe cheat sheet](https://iframe-detector.com/iframe-cheat-sheet/) — every sandbox token.
- [How to Bypass X-Frame-Options and CSP frame-ancestors](https://iframetest.com/x-frame-options-bypass/)
  — framing headers cannot be overridden from the embedding page.

## Sound coverage (accuracy pass)

The simulator had **every** Windows 7 clip on disk and an event list in Control Panel —
but eleven of those events were never triggered anywhere, so they were silent no matter
what the user did. The events are now wired to the actions that raise them in Windows 7:

| Event | Raised by |
| --- | --- |
| Windows User Account Control | the consent prompt (it borrowed the *exclamation* sound before) |
| Print Complete | a finished print job |
| Device Connect / Disconnect / Connect Failed | plugging in, safely removing, and a driver that fails to restart |
| Battery Low / Critical | the charge dropping past the alarm levels (10% / 5%) |
| Feed Discovered | a page that advertises an RSS feed (the IE 8 Feeds button lights up) |
| Windows Pop-up Blocked | IE's pop-up bar |
| Windows Information Bar | the information bar appearing over a page |
| Menu Pop-up | any context menu opening |
| Complete | a finished Windows Defender scan or backup |
| New Mail Notification | a message arriving |

**Window events were also renamed to the real ones.** Windows 7's Program Events list has
no "Minimize" and no "Restore" event; it has **Maximize**, **Minimize**, **Restore Down**
(maximised → normal) and **Restore Up** (minimised → normal). The old code played a made-up
"Windows Restore" event. Both pairs now share the clips Windows assigns them
(Windows Restore.wav for Maximize and Restore Up, Windows Minimize.wav for Minimize and
Restore Down), which is what the Windows Default scheme actually does.

**Speech Recognition's five events** (Listening, Not listening, Sleeping, Misrecognition,
Disambiguation) are wired to the app, which gained the *Sleep / Wake up* state that Windows 7
has. The five `.mp3`s were shipped but unreachable before.

**The Sounds tab can now reassign an event.** Windows stores a scheme as event → .wav
assignments, so the tab has the real Sounds drop-down — every clip in the scheme's Media
folder plus **(None)** — and a *Restore this scheme's defaults* button. Assignments persist
in `win7.soundmap` and a silenced event is neither played nor downloaded.

**Printing is real.** Windows 7 ships the *Microsoft XPS Document Writer*, so "No printer is
installed" — which seven programs used to say — was simply wrong. Print now runs a job
through the queue and writes a `.xps` file into Documents, then fires Print Complete.

`tests/sounds.test.mjs` (`npm run test:sounds`) asserts that every event maps to a clip that
exists in all fourteen schemes, that every event is triggered from somewhere, and that no
sound helper is defined-but-uncalled (which is how the eleven silent events survived).

## Start menu (accuracy pass)

- The right pane is a **list of 16 px icons with labels**, not bare text; each item uses its
  shell icon (Documents, Pictures, Music, Games, Computer, Control Panel, Devices and
  Printers, Default Programs, Help and Support).
- The menu is **424 × 540** with a **252 px** left pane. The old 270 px left pane left too
  little room on the right for "Devices and Printers", which is the longest label Windows 7
  puts there; the real menu splits roughly 60/40.
- The Shut down button carries the **power glyph** and shares its row with the arrow at full
  width, as on the real taskbar.
- Search results are grouped **Programs → Control Panel → Files**. Control Panel used to be
  listed after the files, and keyboard navigation followed the same wrong order.
- *See more results* appears for Control Panel matches too.
- The power menu is **Switch user, Log off, Lock, Restart, Sleep** — Hibernate replaces Sleep
  in the same slot rather than being a sixth item (it is a separate entry in the real menu).

## Start menu scaling (fixed)

The panel used to be a hard `424 × 540` box with `maxHeight: 100%` forced on it. That is
right at 100% DPI on a 1080p screen, but Windows does not treat the Start menu as a fixed
rectangle: **the menu is as tall as the available work area** (it hangs off the taskbar and
never off the screen), and the left pane scrolls when it has to. On a short work area the
old box either clipped its bottom row or, with `max-height`, squeezed the flex children
without giving the list a chance to scroll.

`StartMenu.tsx` now measures the emulated screen (`state.screen`, which already has the DPI
zoom, the resolution zoom and the sub-900 px auto-zoom divided out) and:

- caps the height at the work area minus a 4 px margin, never below 300 px;
- scales the **whole panel** through a `--sm-scale` custom property when even that does not
  fit horizontally or vertically, so the art stays proportional instead of being squeezed;
- gives `.sm-left` and `.sm-list` `min-height: 0` so the frequent-programs list scrolls
  inside a shortened panel, as in Windows.

Verified against every display scale the shell can produce (100/125/150% DPI, the
1280-based resolution zoom, the sub-900 px auto-zoom, small taskbar icons, taskbar on each
edge): the panel fits inside the work area in all of them.

## Toggles and sliders (Win 7 art)

Windows 7 has **no pill-shaped toggle switches** — not in the Control Panel, not in
Personalization, nowhere. Every boolean is a 13 × 13 Aero check box and every exclusive
choice a 13 × 13 radio button: a 1 px `#8e8f93` rim, a `#fff → #f4f4f4 → #e4e4e4` vertical
gradient, a 3 px radius, a light inner bevel on the top-left and a dark one on the
bottom-right. Hover turns rim and fill sky-blue with a soft `rgba(110,190,240,.85)` glow;
pressed inverts the gradient into the blue glass state; the checked glyph is a **navy
(#12456e)** tick (a rotated 2 px corner) or a navy dot, not a coloured background image.
The rules are scoped to `.w7 input[type=checkbox|radio]`, so every app got them at once.

The slider is the Aero trackbar: a 4 px trough with a `#8a8f94` rim and a
`#a9a9a9 → #f2f2f2 → #fbfbfb` fill, and an **11 × 21** rounded-rectangle thumb (narrow, not
square, as the real trackbar is) with a `#fdfdfd → #d2d2d2` gradient, a 1 px `#7d7d7d`
rim, a white bevel on the leading edge and three grip lines. Hover and drag turn it Aero
blue (`#3c7fb1` rim, `rgba(120,200,255,.9)` glow). The volume flyout's vertical trough uses
the same art a quarter turn round (`writing-mode: vertical-lr; direction: rtl`); because it
is rotated, its gradient runs down the *short* axis so the seam of the bevel stays on the
trough's centre line instead of cutting the thumb into two blocks.

`Slider` also takes `step`, `vertical` and a value tooltip, which is how Windows shows the
current value while dragging. Windows never shows the number inline beside the trough, and
neither does this.

## Icon artwork

Every `icon:` name in the registry draws a real bitmap from `public/icons`, not a drawn
glyph. `Icon` serves `icons/<name>.png` for the names in `ART` (`src/win7/icons.tsx`) and
falls back to the vector glyphs in `IconDefs` for anything else; the list is the whole
contract, so a name that has a PNG but is missing from `ART` silently draws a flat glyph
instead of the artwork. That is exactly what happened to the six Games tiles — Chess Titans,
FreeCell, Mahjong Titans, Purble Place, Solitaire/Spider/Hearts and the *More Games* folder
had shipped their Windows 7 PNGs for months and were never listed.

`tests/registry.test.mjs` now checks both directions: every `icon:` in the registry is in
`ART`, and every name in `ART` has a PNG (a name without a file is worse than the glyph — the
tile renders empty). 106 bitmaps are in `public/icons`; the artwork is Windows 7's own,
taken from the `Icons/Windows7/<category>/*.png` tree of the community
[`Aperson2131/Windows7`](https://github.com/Aperson2131/Windows7) theme pack at its native
128 px and box-filtered to the 96 px the shell uses.

Four tiles have no source in any Windows 7 theme pack, so they are drawn as bitmaps here
instead of left as glyphs: **Google Chrome** (the mark is Google's, not Windows'), **Lightning
Tap Tap** (this repo's own app), **System Restore** (a clock with the return arrow around it,
in the shell's green) and the **Blue Screen of Death simulator** (a monitor showing the
`#0000AA` bug check). No two tiles in the set share a bitmap.

## Full Win 7 animation timings

| Motion | Windows 7 / DWM | This shell before | Now |
| --- | --- | --- | --- |
| Window open | 225 ms | 225 ms | 225 ms |
| Window close | 155 ms | 155 ms | 155 ms |
| Minimize | 250 ms, linear, to the taskbar button | 250 ms, eased | 250 ms, **linear** |
| Restore / maximize | 250 ms (`RESTORE_DURATION_MS`), linear | 175 ms, eased | 250 ms, **linear** |
| Start menu open | ~200 ms fade + slide | 180 ms | 200 ms |
| Tray flyout | 200 ms grow + fade | 140 ms | 200 ms |
| Context menu | 200 ms fade | 120 ms | 200 ms |
| Jump list | 200 ms | 120 ms | 200 ms |
| Thumbnail strip | 150 ms | 130 ms | 150 ms |
| Alt+Tab | 200 ms | 140–160 ms | 200 ms |
| Balloon tip | 250 ms in, 9 s on screen, 300 ms out | 200 ms in, 6 s, 280 ms out | **250 / 9000 / 300 ms**, opacity + translate only |
| Snap preview | 200 ms | 120–130 ms | 200 ms |
| Taskbar auto-hide | 200 ms | 200 ms | 200 ms |

DWM's minimize and maximize flights are **linear** — there is no easing curve, which is why
Aero motion looks mechanical rather than "designed". The previous cubic-bezier easings are
gone from those two paths.

## Minimize / maximize lag (fixed)

`.win` used to transition `left`, `top`, `width`, `height`, `border-radius` and `box-shadow`
over 250 ms. Animating geometry forces the browser to recalculate style, lay out the whole
window (and every descendant), repaint it and re-rasterise the client area **every frame**;
on top of that the frame carries `backdrop-filter: blur()` glass, so each of those frames
also re-blurred the desktop behind it. That is the stutter.

The frame now jumps straight to its new layout bounds and the motion is played as a
**FLIP transform** (`Window.tsx`): a Web Animation animates `translate + scale` from the old
rectangle to the new one, so only `transform` changes and the compositor owns the whole
250 ms while the main thread stays free. `will-change: transform` is only present while an
animation is running (a permanent hint would cost a compositor layer per window), and the
`backdrop-filter` is dropped for the duration of the flight. The same treatment applies to
minimize/restore, which already used the Web Animation API but now gets its endpoints from
the taskbar button's live rectangle with linear timing.

## Taskbar (Win 7 metrics)

- **Height 40 px** with large icons, **30 px** with small icons. Unknown DPI scales it,
  since the bar lives inside the emulated screen.
- **Button `MinWidth` 56 px** (40 px with small icons) — `HKCU\Control Panel\Desktop\
  WindowMetrics` — and the button fills the bar's inner height rather than being a 52 × 36
  tile. Only a never-combined labelled button stretches (160–200 px).
- **24 × 24 button glyphs** on the 40 px bar, **16 × 16** on the 30 px bar; the icon is
  never stretched to the button.
- The Aero button art is three layers: a 1 px rim, an inner top light line, and a vertical
  white-to-transparent sheen over the blue glass. Running buttons are the resting glass,
  the focused window is the brighter "pressed" glass with an inner glow, hover lights the
  button **from the pointer** (`radial-gradient` centred on `--mx`), and a press is a
  visibly darker glass rather than a flat modern fill. A grouped button keeps the two
  offset "cards" behind it.
- The notification area is a raised well separated from the buttons by a 1 px dark line and
  a 1 px inner highlight; its icons are **16 px in a 24 × 22 hit box** (20 × 18 with small
  icons) with the same glass hover. The overflow chevron is a small raised button, and the
  clock is Segoe UI 12 px, two centred lines, 68 px wide.
- Show Desktop is the narrow 12 px ridge with the Aero highlight, not a translucent slab.

`tests/accuracy.test.mjs` now pins all of these numbers (13 px check box, 21 px thumb, 56 /
24 / 40 / 16 taskbar metrics, 225 / 155 / 250 ms timings, linear flights) and asserts that
`.win` never transitions layout properties again.

## Web Frame (the paste-a-link program)

A new program, **Web Frame** (`webframe.exe`, Start menu, Run → `webframe <url>`,
`frame <url>`): one address box and one `<iframe>`. Type a link, press Enter, the site runs
inside the window with its own scripts, video, maps and forms.

It is deliberately *not* Internet Explorer — no history model, no favourites, no synthetic
pages — and it is deliberately honest about the one thing it cannot do. A page may send
`X-Frame-Options` or `Content-Security-Policy: frame-ancestors`, and the browser enforces
that **before any of our code runs**. No sandbox relaxation can override it. So:

- the frame uses the same relaxed sandbox and Permissions-Policy as IE (`embed.ts`), never a
  hand-rolled policy;
- if a host is known to refuse framing the explanation appears immediately; otherwise the
  program waits for the `load` event and treats "still nothing after 6 s" as refused, and the
  status bar also offers **“Came up blank?”** so the user can say so at once;
- the refusal page names the actual header, warns separately when the address is `http:` on
  an `https:` shell (mixed content), and offers **Open in a real browser tab**, which always
  works;
- a short list of sites known to allow framing (example.com, Wikipedia, Wikimedia Commons,
  archive.org, OpenStreetMap, MDN, Hacker News, lite.duckduckgo.com, this simulator) is on
  the start page and on the refusal page, so a first failure is recoverable;
- a bare host gets `https://`, and prose is turned into a search instead of a broken URL;
- **Saved** and **Recent** addresses persist in `win7.frame.bookmarks` / `win7.frame.recent`.

`tests/features7.test.mjs` guards the whole path: registration, mounting, the Start-menu
entry, the Run verbs, the iframe wiring, the shared sandbox helpers, the refusal copy, the
real-tab escape hatch, the example list (each entry must be an absolute URL), URL
normalisation, and both storage keys.

## Sound schemes: the Windows Vista sets

The fourteen Windows 7 sets were already there. This PC now also offers the **Windows Vista**
family, and the Sound dialog lists them by version:

| Scheme | What it is |
| --- | --- |
| Vista Default | Vista's own default scheme — the ~46-event assignment Vista shipped |
| Vista Glass | Vista's Aero Glass set (a partial set: it overrides the events Microsoft authored for it) |
| Vista Pearl | Vista's Pearl set (partial, same rule) |
| Vista Tinker | Vista's Tinker set (partial, same rule) |

These are the **genuine Vista recordings**, not approximations. The clips come from the
Windows Vista media (the `(2006) Windows Vista` folder of the community
[`MCPlayer2015/all-windows-sounds`](https://github.com/MCPlayer2015/all-windows-sounds)
archive, which preserves the Vista RTM `C:\Windows\Media` WAVs): 39 default clips, 38 Glass,
26 Pearl, 32 Tinker — 140 clips in all.

The source masters are 44.1 kHz/16-bit stereo PCM and are **not committed** (33 MB). Instead
`scripts/import-vista-sounds.mjs` imports them:

```sh
node scripts/import-vista-sounds.mjs "/path/(2006) Windows Vista"
```

It resolves `<path>/<set>`, `<path>/Windows Vista/<set>` or the archive layout, parses the
WAV headers itself (no ffmpeg dependency), downsamples to 22.05 kHz mono, and encodes
64 kbps MP3 with `lamejs` into `public/sounds/VistaDefault|VistaGlass|VistaPearl|VistaTinker`.
Unmapped files are skipped with a log line; the run is deterministic. The shipped sets are
~0.3 KB per second of audio: about 1.5 MB total, versus 2.9 MB per set as WAV.

Vista's *default* scheme is not identical to Windows 7's — Vista has its own startup, logon,
navigation and shutdown recordings — so "Vista Default" gets its own folder rather than
pointing at the Windows 7 clips. Glass, Pearl and Tinker are **partial** sets by design: they
only carry the events Microsoft authored for them, and everything else falls back to the
Vista Default clip (never a Windows 7 clip — `fallbackScheme()` keeps the two eras apart),
exactly as Windows does. Every scheme folder ships MP3s, so the URL builder is a plain
`…/${clip}.mp3`; there is no per-scheme container switch.

The Sounds drop-down (`SOUND_CLIPS`) also gained the four extra files Vista's Media folder
carries — `ir_begin`, `ir_end`, `ir_inter` and the long shutdown sting — because Windows lists
every `.wav` in the folder.

### The startup sound Windows 7 cut

Windows 7's `\Windows\Media` folder still contains a four-second **`Windows Startup.wav`**
that no program event is assigned to: the event called *Windows Startup* plays the logon
chime instead, and the loose WAV is a leftover of the Longhorn-era startup jingle Microsoft
replaced. So the longest startup sound Windows 7 shipped is one the release never plays.

It is now offered in Control Panel → Sound as `Windows Startup.wav (unused jingle)`, so it
can be assigned to *Windows Startup* (or any other event) the way the dialog's **Browse…**
button would. It lives in `public/sounds/default/extras/` rather than in a scheme folder,
because no scheme ever played it and copying it into all fourteen would be a lie about what
each set contains. `scripts/build-sounds.py` deliberately skips this file when it builds the
scheme folders for the same reason; the extras clip is transcoded from the same master WAV
with the same trim, peak-normalise and fade stage, so it sits at the same loudness as the
rest of the set.

`tests/sounds.test.mjs` asserts the clip exists, is offered in the catalogue, is more than
twice the size of the logon chime it replaces, and is addressed from `extras/`.

Control Panel → Sound gained a **Sound Schemes** tab: a card per scheme grouped by Windows
version, a one-line description, the current scheme highlighted, and *Play startup* /
*Play notify* previews. `tests/sounds.test.mjs` asserts each Vista folder exists, is a
full-size set, holds only known clip names, and that every file is real audio rather than a
placeholder — and that no synthesiser script has crept back in.

## More Windows 7 programs

Nine inbox programs that were missing, all of which actually do something:

- **Windows Activation** (`slui.exe`) — accepts a product key, "contacts the activation
  server", and really flips the activation flag the System page reads.
- **Windows Update Stand-alone Installer** (`wusa.exe`) — the .msu picker with a real
  progress bar and an install log.
- **Connect to a network** (`netshell.dll`) — the wireless wizard with signal bars, security
  state, the key prompt and a real "connected" list persisted in `win7.wifi`.
- **Window Color and Appearance** — live glass preview, colour swatches, intensity and
  transparency, writing the real `colorKey`/`intensity`/`transparency` settings.
- **Windows Help** (`winhlp32.exe`) — the three-pane help viewer: contents tree (expandable,
  with sub-topics), topic pane and search.
- **Tablet PC Settings** (`tabcal.exe`) — the crosshair touch calibration flow.
- **Fax Cover Page Editor** (`fxscover.exe`) — the field list with a live cover-page preview.
- **Disk Defragmenter** (`dfrgui.exe`) — drive list, schedule, *Analyze* and *Defragment*
  with a block map that settles. **`dfrgui.exe` used to open Disk Cleanup**, which is a
  different program; that mapping is corrected.
- **New Sync Partnership** — the Sync Center wizard.

All are registered in `registry.ts`, mounted in `appmap.tsx`, reachable from Run where they
have a real verb, and placed in the Start menu where Windows 7 puts them (Disk Defragmenter,
Windows Activation and Windows Help under Accessories → System Tools; the cover-page editor
next to Windows Fax and Scan; Tablet PC Settings in the Tablet PC folder; the update installer
under Maintenance; a Network leaf for the wizard and the sync wizard).

## Games: visual rework

Graphics only — no rules or AI were touched.

- **Cards (Solitaire, Spider, FreeCell)** — the old face was a rank plus one oversized suit
  glyph in the corner. `apps/CardArt.tsx` now draws the real thing: indexed corners at the
  top-left and rotated 180° at the bottom-right, a proper **pip layout** for A–10 (the
  standard three-column placement with the lower pips inverted), a framed **court panel**
  for J/Q/K, red `#c8102e` / black `#131313`, and the Win 7 blue lattice back with its white
  rule and inner shadow. Solitaire's table is the deep Win 7 green with a radial lift;
  selected cards get the soft yellow halo.
- **Minesweeper** — was the Windows 98 grey block grid. Now the Windows 7 Aero board: pale
  blue gradient tiles with a light bevel, a hover lift, a recessed opened cell, the round
  Aero smiley, and the sunken black LED counter with red glowing digits.
- **Mahjong Titans** — ivory tiles with the stacked "bamboo" edge and Win 7's cyan selection
  glow, and real faces: **character** tiles show the Chinese numeral over 萬, **dot** tiles
  show the actual dot patterns (large ring for 1, diagonals for 2/3, the 5 quincunx, …), and
  **bamboo** tiles show sticks (the sparrow for 1). Blocked tiles dim, as in the real game.
- **Chess Titans** — was a brown wooden board. Windows 7 draws blue-and-silver: pale
  blue-grey and slate squares in a bevelled silver frame, gold ring for the selected square,
  green for the last move, dot/ring move markers, and light/dark pieces with the Aero bevel.
- **Purble Place / Hearts** — the candy shell got its rounded pink controls and shadowed
  cake art; Hearts got the Win 7 blue table with the four seat plates and the gold
  current-player ring.

## Animations on the taskbar, Start menu and menus

Windows splits motion across **two** Performance Options check boxes, and this shell now
respects both:

| Setting | Owns |
| --- | --- |
| *Animate windows when minimizing and maximizing* (`aero.animations`) | the DWM open/close/minimize/maximize flights |
| *Animate controls and elements inside windows* (`aero.taskbarAnim`) | the Start menu panel, tray flyouts, context menus, jump lists, thumbnail strips, Alt+Tab, balloons, and the taskbar buttons/tray themselves |

`taskbarAnim` now **defaults to off**, and the root element gets `nomotion-panels` when it is
off, which zeroes the duration and delay of every panel/button transition and removes the
Start menu's fade entirely — so the Start menu, every menu, every flyout and every taskbar
button change state instantly. The window minimize/maximize flights are unaffected, because
they are the other switch. Turning the setting back on in Control Panel → System restores the
full Windows 7 timings from the previous accuracy pass.

## Completeness pass 2: the consoles and tabs that were still inert

The first pass built the inbox programs; this pass removed the remaining *inert* UI — panels
that drew a Windows 7 control but did nothing when clicked.

### Eight new consoles (`src/win7/apps/Inbox7.tsx`)

| Program | Run id / command | What actually happens |
| --- | --- | --- |
| Print Management | `printmgmt`, `printmanagement.msc`, `printui` | printers list persisted in `win7.printers`, add / set default / delete, "Print Test Page" really spools a job through `printDocument`, drivers, ports and the queue nodes |
| Component Services | `compsvc`, `dcomcnfg` | console tree, COM+ applications, DCOM Config, Running Processes with the dllhost PIDs, a shortcut into Services |
| ODBC Data Source Administrator | `odbcad`, `odbcad32.exe` | User / System / File DSN tabs stored in `win7.odbc`, add / remove / configure |
| File Signature Verification | `sigverif` | scans with a progress bar, lists the unsigned file, writes an optional log to Documents |
| Create a System Repair Disc | `recdisc` | label form → burn percentage → writes `<label>.iso.txt` into Documents and logs Kernel-General 34 |
| Color Management | `colorcpl` | `win7.colorprofiles`: devices, all profiles, advanced, set default, link to the display calibration |
| Display Switch | `displayswitch` (Win+P) | four tiles (computer only / duplicate / extend / projector only) persisted in `win7.display.mode` |
| Connect to a Network Projector | `netproj` | scan, passcode, connect → duplicate mode |

They are wired end-to-end: `registry.ts`, `appmap.tsx`, `RUN_MAP`/`runCommand`, the Start
menu (Accessories, System Tools, Administrative Tools, Backup), `catalog.ts` search and six
Control Panel items (Print Management, Color Management, Create a System Repair Disc,
Component Services, ODBC, File Signature Verification).

### Tabs and controls that became real

- **Mouse** — five tabs. *Pointer Options* now writes `pointerSpeed`, `pointerPrecision`,
  `snapTo`, `hidePointer` and `ptrLocate`; the wheel setting (`wheelLines`) is read by the
  Explorer wheel handler so one notch scrolls that many lines (or a screen). *Wheel* and
  *Hardware* are new and complete.
- **Keyboard** — the Speed tab gained a repeat-rate slider, "None" on the blink slider and a
  live key click in the test box; *Hardware* is a real device page.
- **Date and Time** — all three tabs. *Additional Clocks* stores two offsets + display
  names (`extraClocks`), *Internet Time* picks the server and records a real "Update now".
- **Region and Language** — all four tabs (Location, Keyboards and Languages, Administrative,
  Formats).
- **Folder Options** — General / View / Search are all rendered, with *Restore Defaults* and
  the new `openDouble` single-vs-double-click switch, which Explorer honours on tiles.
- **Sound → Communications** — the four radios are a real `commActivity` setting and the
  "Test the setting" button ducks or mutes the volume flyout.
- **Taskbar and Start Menu → Notification area** — each system icon (Clock, Volume, Network,
  Power, Action Center) can be turned off, which `Taskbar.tsx` respects via `showSys()`.
- **WordPad → View** — zoom presets (200/100/75/1 page), ± steps, ruler, status bar, wrap
  mode, units and the Paint-drawing insert.
- **Paint → View** — 50–800 % zoom presets, a working status-bar zoom slider up to 800 %,
  rulers, gridlines, the thumbnail strip (with the Pictures folder shortcut), full screen.
- **Explorer** — the Help button opens a real folder-options dialog; a wheel notch follows
  the Mouse setting.

### Shell and games

- **Quick Launch** is a fourth taskbar toolbar (right-click the taskbar ▸ Toolbars ▸ Quick
  Launch) with Explorer, IE, Media Player, Snipping Tool, Paint and Show Desktop.
- **cmd.exe** gets `echo.` (blank line), `@echo off`/`echo on` (suppresses the prompt echo)
  and `%VAR%` expansion against the same environment `set` prints.
- Windows Activation: *Change product key* reopens the key page, *Ask me later* dismisses the
  prompt, Windows Update's *Cancel* leaves the installer, and the Help topics' *Yes*/*No*
  vote records a real preference.
- Games: Hearts' *New game* deals again; the Games for Windows Marketplace *Download* button
  explains that the LIVE Marketplace closed in 2013 instead of being disabled.
- Windows Easy Transfer and Remote Desktop checkboxes (Desktop background, font smoothing,
  the transfer categories) are toggles, not decorations.

`npm test` covers all of it — the new guards assert the registry/appmap entries, the storage
keys, the tab wiring and the specific behaviours above.

## Administrative Tools is a folder, not a dead shortcut

Windows 7 does not ship an "Administrative Tools" program. The Start menu entry is the shell
folder `%ProgramData%\Microsoft\Windows\Start Menu\Programs\Administrative Tools`, and Control
Panel's *Administrative Tools* item (`control.exe /name Microsoft.AdministrativeTools`) opens
that same folder rendered inline by Explorer.

This build now does the same:

- **`admintools`** (`src/win7/apps/Inbox7.tsx`) is a real folder window — command bar with
  Back and an *Organize* menu (Tiles / Details / Show hidden items / Refresh), a search box,
  details and tile views, a status bar and double-click-to-open. It lists the 16 consoles a
  Windows 7 Ultimate machine carries: Component Services, Computer Management, Data Sources
  (ODBC), Event Viewer, iSCSI Initiator, Local Security Policy, Performance Monitor, Print
  Management, Resource Monitor, Security Configuration Management, Services, System
  Configuration, Task Scheduler, Windows Firewall with Advanced Security, Windows Memory
  Diagnostic and Windows PowerShell Modules. The two admin-only ones (iSCSI, Security
  Configuration Management) are hidden until *Organize ▸ Show hidden items*, and opening them
  raises the UAC prompt first, as Windows does. The view and the hidden-items state persist in
  `win7.admintools.view` / `win7.admintools.windows`.
- **Control Panel ▸ System and Security ▸ Administrative Tools** renders the folder inline
  (`AdminFolder`) and has an *Open the Administrative Tools folder* button.
- **Start menu**: the *Administrative Tools* group has a first leaf that opens the folder
  itself, plus the new *iSCSI Initiator* and *Authorization Manager* leaves.
- Run/search aliases: `admintools`, `administrative tools`, `admin tools`, `iscsicpl` /
  `iscsicpl.exe`, `azman.msc`, and the folder is a program in `catalog.ts`, so typing
  "administrative" in the Start menu search or the Control Panel search finds it.

### The two consoles that the folder needed

| Console | Run id | What it does |
| --- | --- | --- |
| **iSCSI Initiator** (`iscsicpl.exe`) | `iscsi` | General / Discovery / Targets / Volumes and Devices / RADIUS tabs. Quick Connect validates the IPv4 portal, "discovers" a target after a delay, Connect takes it to *Connected* and logs an iSCSI event (id 12), Disconnect logs id 13; targets persist in `win7.iscsi`. |
| **Authorization Manager** (`azman.msc`) | `azman` | Console tree of Applications / User Roles / Task Definitions; role membership (the real user accounts) and per-role task assignment persist in `win7.azman` and `win7.azman.tasks`. |

## Blue Screen of Death Simulator (`bsod.exe`)

The seventh task pass added a stop-screen simulator modelled on the two tools people really
use to fake a crash:

- **Sysinternals BlueScreen** (`BLUESCRN.SCR`, Mark Russinovich, 1996, still published by
  Microsoft on sysinternals.com). Its own description is the spec: it "accurately simulates
  Blue Screens, but simulated reboots as well (complete with CHKDSK)… it cycles between
  different Blue Screens and simulated boots every 15 seconds or so" and "virtually all the
  information shown is obtained from your system configuration — its build number, processor
  revision, loaded drivers and addresses, disk drive characteristics and memory size". It is
  a `.scr`, so it takes `/s` (run), `/c` (configure) and `/p` (preview).
- **CrashOnCtrlScroll**: `HKLM\SYSTEM\CurrentControlSet\Services\i8042prt\Parameters\
  CrashOnCtrlScroll = 1` makes **Ctrl+ScrollLock** bug-check the machine with **0xE2
  MANUALLY_INITIATED_CRASH**, Microsoft's documented way to force a dump from a hung desktop.

What the program does (`src/win7/apps/BSODSim.tsx`, Run alias `bsod`, `crashsim`, also in
Control Panel ▸ System and Security and the Start menu's System Tools group):

| Tab | Behaviour |
| --- | --- |
| Stop screen | Picks a stop code (the kernel's six plus 0xE2, 0x9F, 0x7E, 0x24, 0xD1, 0x8E), the failing driver, and shows the four parameters Windows prints. The parameters are derived from code + driver so a given pair always reports the same numbers. *Preview* renders the exact stop screen inside the window. *Write MEMORY.DMP now* creates a real `C:\Windows\MEMORY.DMP` and logs BugCheck 1001. |
| Crash | *Crash now* takes the session down the real `bugCheck()` path; *Crash with a boot failure* raises 0x7B. *Arm Ctrl+ScrollLock* writes the registry value's simulated twin (`win7.crashonctrlscroll`) and installs the key handler, so the combination bug-checks with 0xE2 from anywhere. *Unattended crash* crashes once after N seconds, with a live countdown that can be cancelled. |
| Screen saver | Applies the current stop code to the **BlueScreen** screen saver, toggles the simulated boot/CHKDSK stage and the cycle time (5–120 s). |
| About | The two source tools, quoted. |

The 0xE2 path logs Kernel-Power 41 first, as Windows does, and the dump/event is visible in
Event Viewer and Reliability Monitor afterwards.

### The real stop screen

`BlueScreenOfDeath` in `src/win7/system.tsx` now prints the whole Windows 7 block rather than
the first four lines of a text blob:

1. `A problem has been detected and Windows has been shut down to prevent damage to your computer.`
2. the stop-code title (`IRQL_NOT_LESS_OR_EQUAL`, …)
3. the two "If this is the first time…" / "Check to make sure any new hardware…" paragraphs
4. the "If problems continue, disable or remove any newly installed hardware… disable BIOS memory
   options… press F8…" paragraph
5. `Technical information:` and `*** STOP: 0x0000001A (0x00041284, 0x003A4001, 0x00000000, 0xC0802000)`
6. `*** nvlddmkm.sys - Address FFFFF88001339C7C base at FFFFF88001248000, DateStamp 4a5bc14f`
7. `Collecting data for crash dump …` / `Initializing disk for crash dump …` / `Beginning dump of
   physical memory.` / `Dumping physical memory to disk: <n>` / `Physical memory dump complete.` /
   `Contact your system admin or technical support group for further assistance.`
8. the restart countdown and `Dump size: <n> MB of <n> MB RAM.`

`crashParams()` in `store.ts` generates the four parameters; `win7.bsod.dump` and
`win7.bsod.countdown` still switch the dump lines and the countdown off.

## Hibernate

`hibernate()` (`store.ts`) writes the session away the way `powercfg /hibernate on` +
Start ▸ *Hibernate* does:

- The new power states are **`hibernating`** (the blackout screen with the "Hibernating… the
  session is being saved to hiberfil.sys" line and the power button) and **`resuming`**.
- The machine lands in `off` with `hibernated: true`. Pressing the power button then takes the
  **`resuming`** path, which shows **"Resuming Windows"** — not "Starting Windows" — because
  winresume restored the image; the boot screen also notes `winresume.exe restored the saved
  session`, and resume finishes in 3 s rather than the cold boot's 5.2 s.
- `Power ▸ hibernate`, `hybridSleep` and `hibernateAfter` (default 180 min) are real settings.
  `hybridSleep` logs Kernel-Power 42 ("entering hybrid sleep") before the S3 screen, and the
  idle watcher in `Shell.tsx` hibernates once `hibernateAfter` minutes pass.
- **Start menu power flyout**: Hibernate is inserted between *Sleep* and *Shut down* only while
  `settings.power.hibernate` is on; the logon screen's power menu behaves the same way.
- **`powercfg` in Run** and in cmd.exe: `/hibernate on|off`, `/h on|off` (creates or deletes
  hiberfil.sys and toggles the menu entry) and `/a` (the full "sleep states available / not
  available on this system" report). `shutdown /h`, `/s`, `/r`, `/l`, `/a` and `/t <sec>` work in
  cmd.exe.
- **Power Options** gained a *Sleep and hibernation* group: enable hibernation, allow hybrid
  sleep, the *Hibernate after* timeout, the hiberfil.sys size, *Hibernate now* and the
  `powercfg /hibernate` equivalent.

## Screen savers

`SCREENSAVERS` is now `none, blank, bubbles, mystify, ribbons, photos, text3d, bluescreen`, and
`Screensaver` (`system.tsx`) is a real switch over separate components in `Screensavers.tsx`:

| Saver | Implementation |
| --- | --- |
| **Bubbles** | Rising translucent spheres with a rim, specular highlight and shadow; count, size, shadow and a colour set from the settings dialog. |
| **Ribbons** | Eight-hue streamers with a persistent trail fade; number of ribbons and trail length are settings. |
| **Photos** | The Pictures library, one picture at a time with a fade, shuffle and slide speed (Fast/Medium/Slow/Very slow); explains itself when the library is empty. |
| **Blank** | Plain black, as Windows' own Blank.scr. |
| **BlueScreen** | The Sysinternals saver: a stop screen built from the chosen stop code, this PC's memory and driver list, a live dump counter, then a simulated *Starting Windows* splash and a CHKDSK pass, cycling every 5–120 s. |
| Mystify / 3D Text | As before, still driven by `ssText3D`. |

The dismissal follows the `.scr` contract: the first pointer move/down, key or wheel stops the
saver, and when **On resume, display logon screen** is ticked the session goes to the lock screen
(`lock()`) instead of straight back to the desktop. **Screen Saver Settings** (Control Panel ▸
Appearance ▸ *Change screen saver*) now has the little monitor preview, the *Wait* box with its
hour conversion, the logon-screen tick, *Preview* (which really starts the saver full-screen) and
a per-saver settings panel for every saver.

## Aero, the slider and the transitions

- **Flip 3D** (`aero.tsx`) is a true angled stack: each window is turned `rotateY(32deg)`, stepped
  `118 px` sideways and `300 px` back, with a diagonal glass sheen, a shadow that deepens with
  depth, a mirror reflection of the three nearest cards on the glass floor, and the selected
  window's title printed under the stack.
- **Aero frame** (`win7.css`): the active frame has a 1 px black key line, a bright 1 px inner rim,
  a 38 px inner glass bloom, a 22 px halo tinted with the window colour and a long soft drop
  shadow; the inactive frame drops to a 34 % tint with no glow, and the active caption text keeps
  its white glow. Jump lists are glass panels with hairline section rules and an inset-white hot
  row.
- **Slider** (`ui.tsx` + `win7.css`): a 4 px trough with the `#8a8f94` rim and an **11 × 21**
  Aero trackbar thumb (not the old 21 px square) with grip lines, hot/pressed blue states, a
  focus ring, a value tooltip while dragging, and keys — arrows step, Page Up/Down move a tenth,
  Home/End jump to the ends. The vertical volume trough rotates the same art to 21 × 11.
- **Transitions**: DWM's timings are unchanged (open 225 ms on `cubic-bezier(.2,.7,.3,1)`, close
  155 ms, minimize/restore and maximize/restore 250 ms linear), the caption row lights up 40 ms
  after the frame opens, the secure-desktop fade is linear in both directions (260 ms out,
  300 ms in), and every one of these is skipped when *Animate windows when minimizing and
  maximizing* is off.

### The stop screen's own presentation (accuracy pass 2)

- **One component, three callers.** `src/win7/bsod.tsx` exports `StopScreen`, and the real
  bug check (`system.tsx`), the BlueScreen screen saver and the simulator's preview all render
  it, so the three can never drift apart. `moduleLine()` builds the
  `*** driver.sys - Address … base at …, DateStamp 4a5bc14f` line from the parameter pair.
- **The hardware's canvas.** Vista and 7 draw the stop screen on a **640 × 480** text canvas in
  **bitmap Lucida Console** (8 × 13 cell, 80 columns × 30 rows) on the one blue every build uses,
  `#0000AA`, with plain white, **unbolded** text and a two-character margin; the block ends where
  the text ends and is not centred or stretched on a bigger display. `win7.css` now matches: 640 px
  column, `Lucida Console` first in the stack, 13 px/15 px, no bold anywhere, and the dump counter
  in tabular figures because the hardware repaints it in place. The simulator previews it inside a
  4:3 monitor (`.bsim-monitor`).
- **Stop codes live in one table.** `BUGCHECKS` in `kernel.ts` now also carries 0xE2, 0x9F, 0x7E,
  0x1E, 0xD1, 0x24, 0x8E, 0x77, 0xF4, 0x124, 0xFE and 0xD5, and `stopInfo()` resolves any code —
  including one this build has never heard of — to a title, so nothing can read `.title` off
  `undefined`. `bugCheck()` also normalises an empty or missing code before it reaches the screen.
- **The crash sound** (`sound.ts`, `startBlueScreenStutter`). A machine that bug checks does not
  *play* an alert — it stops. What is heard is the sound card still running the buffer it was handed,
  and **the length of that buffer is the whole character of the sound**.

  `captureRing()` reads **20 ms** — four of the driver's 5 ms periods — which is **50 repeats a
  second**: fast enough to be a hard buzz rather than a rhythm you can count, slow enough that the
  fragment the buzz is made of is still audible inside it. The ring is shaped the way dying hardware
  leaves it — AC-coupled, a rail droop across the buffer, driven into the amplifier's fixed-gain
  clipper, with the codec's noise floor baked into the buffer so it repeats with the sound — and the
  crash is **one voice**: a real machine has one buffer, so it makes one sound. A crash with nothing
  playing is silent.

  **The ring is read from the loudest point of the media, not from the play pointer.** The pointer is
  the honest answer and the wrong instant to sample: the bug check plays the critical sting and
  renders the stop screen in the same tick, so at capture time the new sting is 0–30 ms old and its
  attack is still silent (measured: 0.0017 RMS in the first 20 ms against 0.12 in the next 50).
  Sampling there produced a ring of near-silence, heard as the crash sound arriving a beat late. The
  buffer is now taken from the loudest window in the media, which is also what a dying codec holds —
  it refills *ahead* of the pointer.

  **Playback is Web Audio, not `<audio loop>`.** Chrome implements `loop` by seeking the media back to
  its start, and every seek re-opens the decoder: measured on the shipped file, a seek every 1114 ms
  for a 1000 ms file, each emitting a `waiting` gap. On a screen that stays up for a memory dump that
  is a dozen audible dropouts — the "sound stops mid-crash" bug. The ring is now played by an
  `AudioBufferSourceNode` with `loopEnd` set to **one ring**, so the audio thread itself does what the
  stuck DMA does (walk one ring, forever) with no seek and nothing to gap. This is playback of
  captured PCM, not synthesis: the samples are the ones read out of the buffer that was playing, and
  the only Web Audio nodes are a buffer source and a gain. The element path remains as a fallback for
  when a context cannot be started.

  The ring length is the one number in the project settled by **listening rather than measurement**:
  60 ms and 5 ms were both rejected by ear (too slow, then a pure tone — 99 % of the energy on
  harmonics of the repeat rate, which is as true of a synthesiser as of a buzz). 20 ms measures 37 %
  harmonic purity at 49.9 repeats a second.
- **The app's chrome.** The simulator now has the shell's own furniture: a working **menu bar**
  (File / Edit / View / Tools / Help, all backed by `showMenu`), a header with its title and build
  string, and the multi-pane **status bar** (`Ctrl+ScrollLock` state · scheduled crash · current
  code and driver).

## Animation rework 2: origins, dissolve and the taskbar rise

Three things Windows 7 does that a plain scale cannot imitate, and one bug class that was
removed while doing it:

- **Maximize / restore / snap anchor to an edge, not the centre** (`Window.tsx`, the FLIP
  flight). Un-maximizing peels the frame off the **top right** corner — that is where the
  Restore button is, and DWM's motion reads as the frame dropping out from under it.
  Maximizing anchors the same corner. A horizontal snap anchors the side the frame is not
  going to (`top left` when it flies left); a vertical snap anchors `top left` so the hem
  stays on the taskbar. Only `transform` and `transform-origin` change, both inside the
  keyframes, so nothing is left on the element when the 250 ms flight ends.
- **Close dissolves toward the button that was pressed.** The close flight is 155 ms of
  `opacity 1 → 0` and `scale 1 → 0.88` whose `transform-origin` is the pressed caption
  button, converted into the frame's own percentage coordinates. Clicking ✕ therefore
  collapses the window into the ✕ rather than into its middle. It is a Web Animation on
  compositor properties with `fill: forwards`, and `backdrop-filter` is already off for
  `.win.closing`.
- **A taskbar button rises as its window lands.** The minimize flight's endpoint is the
  live app button; the button itself now lights on the same 250 ms linear curve once the
  window reaches it (`animation-delay: .2s` in `win7.css`), so the eye follows the frame
  into the taskbar instead of the button being lit before anything got there.

**The bug that was fixed on the way:** `closeAnchor`/`setCloseAnchor` are declared with the
other close-flight refs, *above* the render that calls them — the same "declared after the
effect that assigns it" trap that the lightning loop had. Lint now fails on that class of
mistake (`react-hooks/set-state-in-effect`, plus the "cannot access variable before it is
declared" rule), and both instances were removed rather than silenced.

## Balloon tips rework

`.balloon` was a 280 px pale-yellow `#ffffe1` box with a 6 px radius — a tooltip pretending to
be a balloon. Windows 7 balloons are **speech bubbles**: a white body, a 1 px `#8b8b8b`
keyline, a 9 px radius, a soft drop shadow, and a rotated 12 px square tail aimed at the
notification area (the side depends on the taskbar edge — `ball-{bottom,top,left,right}`).
`Taskbar.tsx` draws it as `::before` inner mat plus the tail element, and:

- fades **and rises 8 px** over 250 ms on the Aero bezier (opacity + transform only),
- dwells **9 s**, then fades down over 300 ms — a timed balloon is dismissed by the same
  code path as a click, so it never pops out of existence,
- resets its exit state when a *new* balloon has a new id, during render rather than in an
  effect (no cascading render),
- dismisses on click anywhere on the bubble, or the ✕, or the keyboard focus target.

## Window chrome: the Aero state audit

The Aero visuals themselves were reviewed rather than redrawn: the active frame already
carries the four-part DWM shadow (black 1 px outer keyline, bright inner rim, 38 px inner
glass bloom, colour-tinted halo, long-throw drop shadow), the inactive frame drops to a
third-opacity tint with a grey rim, the caption text keeps its white glow, and the caption
buttons keep the asymmetric pearl bevel. What was missing was not paint but *motion
origin*, which the section above adds. The glass `::before` sheen (112° reflection band plus
the radial top bloom) is unchanged, because it was already the DWM structure.

## Lightning Tap Tap (`lightning.exe`)

A full-screen **event**, not a window. Run it from the Start menu, the Run box
(`lightning`, `lightning.exe`, `tap`, `lightningtaptap`) or Control Panel → Programs; it
closes its own launch window immediately and takes the desktop like a screen saver, above the
taskbar (`z-index: 40000`, below the saver's 90000) and with no taskbar button.

- **The storm sits on the last screen, whole and opaque.** As the event opens, `captureBackdrop()`
  rebuilds the screen into a canvas with `getContext("2d", { alpha: false })` — an opaque surface,
  so nothing the passes miss can show the page through as transparency. It rasterises **the whole
  `.w7` shell element** (every toolbar, menu, flyout and the taskbar at once) with a DOM-to-image
  pass, then the start menu, taskbar, flyouts and context menu individually as a top-up, with the
  live `.wp-layer` wallpaper underneath and a solid storm-navy fill under that. The result is saved
  as a **JPEG**, which has no alpha channel at all, and stored (`win7.lightning.backdrop`) so a
  re-open starts instantly. Every pass is individually guarded: a cross-origin wallpaper costs the
  wallpaper, not the backdrop.
- **Two things the capture has to do, found by actually running it in Chromium.** (1) The capture
  runs after the storm has mounted, so `.w7` already contains the event layer: rasterising it as-is
  painted the storm's own black backdrop over the desktop and the result was a black rectangle.
  The pass now sets `.event-layer { display: none }` for the duration of the clone (restored in a
  `finally`) and skips any element inside it. (2) A serialised `foreignObject` is loaded through an
  `<img>`, and an image document **cannot fetch external resources**, so every `<img>` icon came
  out as an empty box. `inlineImages()` fetches each same-origin icon once (cached in
  `ICON_CACHE`), swaps it for a data URL, and restores the originals afterwards. Both are verified
  by dumping the stored `win7.lightning.backdrop` from a real browser session — the result shows
  the desktop, its icons, the taskbar and the balloon.
- **The channel is generated, not photographed.** There is no image data in the storm at all
  (`public/lightning/` has been removed). `bolt()` builds each channel by **recursive midpoint
  displacement**: it starts from the straight chord between the cloud base and the touchdown,
  displaces the midpoint perpendicular to the chord, then recurses on both halves, shrinking
  the displacement by 0.52 each level. The endpoints are never displaced, so the channel
  **lands exactly on the tap**; the fractal dimension is the character of a stepped leader.
  The channel is instead a **persistent-direction walk grown downward from the cloud base**
  (`channel()`), landing on the tap:
  each step keeps the previous heading with a strong bias, occasionally snaps to a new one, and
  is pulled back toward the vertical axis — so the result is long straight runs joined by sharp
  kinks, which is how a real return stroke reads, rather than the uniformly wobbly line that
  midpoint displacement produced (both earlier attempts are why this was rebuilt: a free random
  walk drifted and never landed, and midpoint displacement made a rope). Branches leave kinks,
  are shorter and thinner, and `buildChannel()` adds a sibling stroke (70 % of strikes) and an
  occasional far-field channel (38 %).
  **The walk goes down, not up.** A strike is initiated at the cloud base and propagates toward
  the ground, so `buildChannel()` computes the cloud end (`head`) from the tap and walks with
  heading `+π/2` — straight down the screen — landing on the tap. The previous version grew the
  same walk *upward from the tap*, which draws the identical geometry backwards: the fine
  branching end sat at the ground and the terminus at the cloud, the exact opposite of a real
  leader, which branches in the cloud and terminates sharply at ground. The far-field channel
  is also clamped to stay on screen now, so it can no longer enter as a cut-off line at the top
  edge.
- **10 ms channel reseeding.** The strike's first frame is painted synchronously, then a
  `requestAnimationFrame` loop re-walks the channel every **10 ms** (`RESEED_MS`), with a fresh
  seed each time, for the 420 ms the strike lasts — about 40 new channel geometries. On a
  120 Hz panel that is one reseed per 10 ms as specified; on a 60 Hz panel it is one per
  frame, because reseeding faster than the display can show would be thrown-away work. The
  path `d` is written straight onto the two `<path>` elements from the loop, so a reseed costs
  no React render. This flicker between neighbouring paths is what a real channel does as it
  re-ionises on each return stroke.
- **No glow layers.** The stroke is one hairline (`.lt-channel`, 1.15 px, non-scaling) plus a
  thinner white core for the peak-current instant (`.lt-core`, 0.55 px). There is deliberately
  no blur, bloom or drop-shadow on the channel; the only light is a short white exposure flash
  (`.lt-flash.on`, 420 ms) and a one-shot sky brightening. The sky itself is layered CSS
  gradients (`radial-gradient` cloud decks over a vertical storm gradient), not a photograph.
- **The shake lasts ×4.5 as long; the channel does not.** These are two clocks, deliberately:
  `CHANNEL_MS = 420` is the bolt's own life — the reseed loop, the fade-out and the teardown all
  run on it, because a real channel is a ~420 ms event and stretching it just held a static
  skeleton on screen. `SHAKE_MS = 1890` (4.5 × 420) is the **shake envelope**: one kick releases
  up to **72 px** and the loop decays it to nothing over 1890 ms, so the flash is over and the room
  is still moving. The decay is time-based, not frame-based —
  `SHAKE_DECAY_PER_S = 0.005 ** (1000 / SHAKE_MS)`, raised to `dt / 1000` (dt clamped at 64 ms)
  each frame — so the same 1890 ms envelope plays on a 60 Hz and a 120 Hz panel, and a tab that
  comes back mid-decay does not collapse the rest of it into one frame. Measured in a real
  Chromium at 1280×800: the channel elements are gone at **444 ms**, the world is still writing
  transforms at **1587 ms**, and the last visible movement is ~1.9 s. The world layer is inset by
  12 % so a 72 px shake can never expose an edge, and the channel dims out over its last 140 ms
  instead of blinking off.
- **The shake is 120 Hz by construction.** One `requestAnimationFrame` loop reads a target
  amplitude, picks a **random angle** every frame (`Math.random() * 2π`, random magnitude,
  vertical share damped to 0.7) and writes `translate3d` onto the storm layer. On a 120 Hz
  panel that is 120 retargets a second; on a 60 Hz panel it is one per frame — the shake can
  never run faster than the display. The envelope itself is what carries the ×4.5: it decays over
  `SHAKE_MS` (see above), not over the channel's life.
- **Sound is real clips, not synthesis.** `playThunder` fires the Windows `ir_inter` clip as the
  crack and the `tada` clip slowed to 0.55× as the rolling rumble, delayed by distance.
- **Motion blur is a velocity smear, not a Gaussian.** It used to be
  `filter: blur(‖(dx,dy)‖ × 0.16 px)` on the whole storm layer — a real blur filter over a
  1.2 × viewport, re-rasterised every frame at a changing radius. That is expensive, and it is
  also *wrong*: a camera blur is directional, and it affects what is moving. The rework draws
  four `.lt-streak` slivers **outside** `.lt-world` (so they are neither shaken nor blurred
  themselves), rotated to the direction of travel (`atan2(dy, dx)`) and stretched and faded in
  proportion to speed. Every one is a `transform` + `opacity`: compositor work, no filter, no
  full-screen pass. The toggle and the end of a shake set their opacity to 0. The frame-time
  guard still exists for the remaining compositor cost.
- **The capture is drawn 1:1 at device resolution.** `.lt-world` is 12 % larger than the
  viewport, and the capture used to be painted into that oversized box — a 1280 px capture
  stretched over 1562 px before anything moved, which is what made it look zoomed in. `.lt-sky`
  is now sized to `100 % / 1.24` and centred, so the capture is drawn at exactly the size it was
  taken. It is also captured at `devicePixelRatio` (capped at 3) — canvas, SVG rasteriser and
  JPEG quality 0.92 — so on a 2× display the desktop underneath the storm is not a half-res
  image. And `filter: brightness(.88)` is gone: it ran the whole capture through a second
  resample pass and darkened it by another 12 % on top of two gradient overlays; a plain 6–20 %
  tint replaces it, and the vignette was lightened from 38 % to 22 %. Measured at DPR 2 in
  Chromium: `.lt-sky` is 1280 × 800, the same rect the capture came from.
- **No `mix-blend-mode` on the flash.** `screen` over a full-screen backdrop forces the whole
  viewport to be re-blended for every frame of the flash; the veil alone reads the same now that
  the capture is shown at full brightness.
- **Bubbles never shake.** They are siblings of `.lt-world`, not children, with
  `backdrop-filter` glass: a 268 px control bubble (motion blur, shake, flash, thunder, test
  strike, **End event**) and a 76 px round strike bubble. Both drag by pointer capture, clamp
  to the viewport, and remember their positions (`win7.lightning.ctrl` / `.fire`).
- **Tap to strike.** Striking is a *click* gesture: a press that releases within 12 px fires the
  channel there, so a finger can reach a bubble that sits over the sky and a drag or scroll-start
  never fires by accident. A thin ring-and-crosshair reticle (`.lt-aim`) tracks the pointer so the
  landing point is visible before committing, and the hint reads "Tap anywhere to strike lightning".
- **Ending it.** `End event` (or `Esc`) clears `state.event`; that is the only way out, and
  nothing behind the overlay is clickable while it runs. Thunder is the existing synthesiser
  (`playThunder`), one distance-randomised crack per strike.

## Vista sound sets: the level problem (fixed)

The four Vista schemes ship as the genuine Vista RTM recordings, imported at 22 kHz mono. They
were also **~18–20 dB quieter than the Windows 7 set**, which is why choosing them felt like
the speakers had been muted. Measured on the decoded PCM of the shipped files:

| set | peak | RMS over active audio |
| --- | --- | --- |
| Windows Default | −1 … −7 dBFS | −17.6 dBFS (median clip) |
| Vista Default | −17 … −41 dBFS | −35.6 dBFS (median clip) |

The Vista clips are also unmastered relative to *each other* — `menu` peaks 24 dB below
`ringout` — so one master fader cannot fix it: raising everything clips the loud clips and
still leaves the quiet ones quiet.

`sound.ts` now equalises **only** the imported Vista sets, once, at decode time (`equalise()`):
it measures RMS over samples above −60 dBFS (so silence between phrases does not drag the
measurement down), scales the clip to a −19 dBFS target, and clamps the result so no peak
exceeds −2 dBFS, with a ×32 cap. Measured after: median RMS **−20.6 dBFS** with max peak
−0.2 dBFS — within a few dB of the Windows 7 set, nothing clipping. The Windows 7 set is never
touched; it is already mastered.

## "Web based" → Windows 7 UI: Web Frame becomes IE8's chrome

Web Frame was a bare "paste a link" box with modern flat buttons. It now wears the browser
chrome Windows 7 actually had (`FrameViewer.tsx`):

- A **command bar** with labelled glass buttons — *Back* / *Forward* (real history state, both
  disabled when empty), *External* — instead of icon-only squares.
- An **address band** with a **breadcrumb**: the site's host in a tinted crumb, the path and
  query in a dimmer one, then the editable field, a Go arrow and Refresh. The address field
  keeps its Aero inset shadow and blue focus ring.
- `hostOf()`/`URL` parse the loaded address for the crumb, so it follows every navigation.

## No Web Audio API anywhere

`sound.ts` was rebuilt around `HTMLAudioElement`. Every sound is the real MP3 from
`public/sounds/<scheme>/`, played by cloning a warmed `preload="auto"` template element (one per
URL, so a file is fetched once) — not by decoding into an `AudioBuffer` and routing it through a
gain graph. What that changes:

- **Volume is `el.volume`.** The mixer slider times the scheme's trim, clamped to 0–1. The Vista
  sets keep their correction as a ×5.3 element trim (≈ +14.5 dB) instead of a gain node; measured
  on the files, that puts them within a few dB of the Windows 7 set and nothing clips.
- **Overlap is per-voice elements**, capped at six live voices, with the oldest dropped, so a
  burst of menu clicks or balloon chimes cannot stack into a wall of noise. A single element
  restarted mid-play would cut the previous sound off, which the shell does constantly.
- **Missing clips fall through** to the scheme's base folder. The imported Vista sets ship fewer
  files than the Windows 7 ones (Pearl has 26 of 43), so the real file list of every folder is in
  `CLIPS` and every lookup checks it before building a URL — no 404s, and an event Windows does not
  redefine plays the base scheme's clip, which is exactly what the OS does.
- **Two features were rebuilt on real clips** because they depended on synthesis: the bug check now
  loops `ir_end` at 0.62× (a stalled driver repeating its last buffer, which is the sound the old
  code was synthesising by hand) and the keyboard click plays `navigation` quietly at 1.6×.
  Thunder and the Media Player's sample music likewise use real clips.
- **Sound Recorder and the level meter** no longer borrow the audio graph: recording uses
  `MediaRecorder` on the microphone stream when the browser allows it, and the meter follows the
  recording clock instead of an `AnalyserNode`.
- **Ringin / Ringout finally fire.** The two program events Windows raises around a call had no
  call site, so they could never be heard; Windows Contacts now has a **Dial** button
  (`dial()` in `store.ts`) that plays Ringin and then Ringout.

## Taskbar: animations removed except the balloon

Every animation that belonged to the taskbar is gone — the bar's own slide/hover/press
transitions, the button light-up when a window is restored, the thumbnail strip's fly-in, the jump
list fade, and the tray flyouts' pop. They open and respond instantly. The **balloon tip** keeps its
250 ms rise / 300 ms fade, because that is the only motion on the bar that carries meaning.

## The cache worker: "my site isn't updating" (fixed)

The deploy was fine; the **service worker pinned the first build it ever saw**. Four separate
reasons, all fixed:

- **The version was a constant.** `registerServiceWorker()` read
  `process.env.NEXT_PUBLIC_BUILD_ID || "1"` — and nothing ever set that variable, so every deploy
  registered `/sw.js?v=1` into caches named `w7-shell-1`. The browser compared bytes with the old
  worker, saw nothing new, and the first build stayed in charge. `next.config.ts` now computes
  `buildId` (`GITHUB_SHA`, or a timestamp) and exposes it as `NEXT_PUBLIC_BUILD_ID`.
- **The worker script itself could stay byte-identical.** GitHub Pages serves `sw.js` with a
  long-lived cache header, so an unchanged script may never be re-fetched. `scripts/publish-pages.mjs`
  now replaces a `__W7_BUILD__` placeholder in the published `sw.js` on every publish: the bytes
  change, and cache names include the stamp (`w7-shell-<version>-<build>`).
- **Assets were cache-first.** Fingerprinted `/_next/static/*` files may be cache-first — a new
  build produces new names — but wallpapers, sounds, icons and stylesheets have *stable* URLs, and
  a cache-first stable URL is a stale file forever. They are now network-first (with
  `cache: "no-cache"`, storing only real 200s) and fall back to the cache offline.
- **Nothing ever took over.** Install calls `skipWaiting()` and activate calls `clients.claim()`;
  `pwa.ts` listens for `controllerchange` and reloads the page **once** (guarded by a
  `sessionStorage` stamp, so a bad deploy cannot reload-loop), so a new build lands on the next
  load instead of after every tab is closed. Registration uses `updateViaCache: "none"` and calls
  `reg.update()` on each load, so a tab left open for a week still notices the next deploy, and
  the document carries `Cache-Control: no-cache` because Pages cannot set response headers.

Verified in Chromium against a Pages-style `/windows7/` server: load with build A (`w7-shell-A`),
redeploy as build B, reload — the active worker is B, the caches are `w7-shell-B`/`w7-runtime-B`,
build A's caches are gone and the page is running B's chunks.

## Start menu: no animation

The Start menu used to fade and slide in (`translateY(22px) scale(.985)` → `scale(1)` over
200 ms) with a 140 ms fade on the search-results pane. It is a 424 × 540 panel with
`backdrop-filter: blur(12px)`, a 28 px shadow and a 400-odd-item tree inside it: every frame of
that transition re-rasterised all of it. It is now simply there and simply gone — `transition:
none`, no transform offset, and the results pane swaps with `animation: none`. Measured opening
Start in Chromium: **worst frame 17 ms, zero frames over 32 ms**.

That does not remove the *option*: Control Panel → System → Advanced → Performance →
"Animate controls and elements inside windows" (`aero.taskbarAnim`) still governs the rest of
the panels, and the Start menu is the one panel that stays instant either way, because it is
the one whose animation was measurably expensive.

## Minimize / maximize lag (fixed)

Reported as lag on minimizing and maximizing windows. Measured in Chromium 158 at 1280×800,
three flights per run: **100–300 ms frames** (a 250 ms animation running at ~8 fps). A/B runs
identified the cost, in order:

1. **the Aero shadow** — six stacked layers including a 44 px blur. A blurred shadow costs a
   re-raster *per scale factor*, so restoring from maximised (1280 → 720 px, a 0.56 × scale)
   was recomputing a 44 px blur every frame. That flight was 110–300 ms; with a single cheap
   shadow it is 62–78 ms.
2. **the frame's own contents** — the client tree, `backdrop-filter` glass and the two gradient
   overlays were being scaled live. `content-visibility: hidden` skips their layout and paint.
3. **a transform transition fighting the Web Animation** over the same property.

The fix is a *frozen frame* during the flight (`.win-frozen`, in `Window.tsx` and `win7.css`):
before the layout change the client gets `content-visibility: hidden` (its flex-basis keeps the
frame's size), the title text and caption icons are hidden, and the caption bar and its buttons
are repainted from CSS (`.w-btns .cmin`, `.w-btns::after`) so the box still reads as that
window. The six-layer `.win.active` shadow is replaced by one cheap shadow — `!important`,
because it is more specific — and the gradient overlays are skipped. `.win.changing` drops its
transform transition so only the Web Animation drives the flight, and the freeze lifts one
frame *after* the animation finishes, not inside its last frame.

Result, same test: **maximize worst ~45–55 ms with 1–2 frames over 32 ms, restore worst ~65 ms
with 1** (down from 100–300 ms and 5–11), and the duration and linear curve are unchanged
(DWM's 250 ms).

## Task Manager: End Process really ends it

Ending a system process used to be refused with "Unable to Terminate Process — Access is
denied" unless the process happened to own a window. That was a dead end, not a rule. Now
every row in Processes can be ended, and what happens is what Windows does:

| process | ending it |
|---|---|
| `System`, `smss.exe`, `csrss.exe`, `wininit.exe`, `services.exe`, `lsass.exe`, `winlogon.exe` | **0x000000F4 CRITICAL_OBJECT_TERMINATION** |
| `dwm.exe` | **0x0000000A IRQL_NOT_LESS_OR_EQUAL** (the compositor is a display driver's client) |
| `svchost.exe`, `audiodg.exe` | survivable — Windows restarts the service host |
| `explorer.exe` | survivable — the shell restarts |
| an app process | its windows close |
| `taskmgr.exe` | Task Manager closes itself |

The dialog says which of the two it will be *before* you commit ("will immediately stop the
machine with a bug check" and why: "the client/server subsystem"), because the point of the
exercise is to be able to see the mapping. Verified in Chromium: select `csrss.exe` → End
Process → warning → End process → the 0x000000F4 stop screen, with the real crash-dump text.

## Window open and close: what DWM actually does

The user's report was that the window animations "don't look accurate". They weren't. The
shell was running a **scale-from-85 % + fade** on open and a **scale-to-88 % + fade** on
close, both on a generic `cubic-bezier(.2,.7,.3,1)`. That is the web's idea of a window
animation; Aero has no such thing.

### The source

`Win7Animations` in the reverse-engineered DWM mod (xalejandro's *DWM 3D Transforms*,
`dwm-3d-experiment.wh.cpp`, which recreates the Vista/7 compositor visuals on Windows 10/11
from DWM's own matrix code) publishes the model:

| parameter | open | close |
| --- | --- | --- |
| duration | **250 ms** (`AnimationOpen`) | **166 ms** (`AnimationClose`) |
| easing | `sqrt(t)` | `1 - sqrt(1 - t)` |
| pitch (X rotation) | `(1 - ease) * +5°` → flat | `ease * -5°` |
| yaw (Y rotation) | 0 | `ease * -2°` |
| pivot Y | `0.5` (vertical centre) | `1` (bottom edge) |
| z translate | `(1 - ease) * 0.1` (a tenth of the height behind the screen) | none |
| y translate | `(1 - ease) * -0.017` (1.7 % of the height, upward) | none |
| opacity | `sqrt(t)` | `1 - t` (linear) |
| projection | perspective at depth `1.01` × a compensating `Scale(1/1.01)` | same |

Three things follow from that table, and they are exactly what was missing:

1. **The frame does not scale — it arrives at full size, tilted.** A 5° pitch under a
   1.01-depth perspective is a *projection*, so the far edge foreshortens while the near
   edge does not. A uniform `scale()` cannot produce that, which is why the old open read as
   a modal dialog popping up rather than a window unfolding.
2. **Open and close are not the same motion.** Open hinges on the middle of the frame and
   unfolds; close hinges on its **bottom edge**, peels up, yaws the other way and fades
   **linearly**. Close is also 155 ms against open's 225 — it is intentionally a flinch.
3. **The curve is `sqrt`, not a bezier.** It moves hard in the first frame and creeps in at
   the end; a cubic-bezier ease-out has a slow start, which is the "wrong" part the eye
   catches.
4. **The pivot is a hinge, not a transform origin.** DWM composes
   `T(-w/2,-h/2) · Perspective(1.01) · T(w/2,h/2)`, so the camera is *always* on the frame's
   centre and the rotation happens about a point inside that camera. CSS derives its
   vanishing point from `transform-origin`, so the first pass — which set the close's origin
   to `50% 100%` — moved the vanishing point down to the bottom edge as well, bowing the
   window the wrong way. The origin now stays centred and the hinge is baked into the
   transform chain (`translateY(pivot) → rotate → translateY(-pivot)`), exactly as
   `BuildMatrix` does.

Durations come from the compositor, not the theme: `CTopLevelWindow3D::StartAnimation` sets
`GetDurationValue()` to **0.25 s** for open, minimize and restore, and **0.166 s** for close.
The `.msstyle` storyboard constants (225 / 155 ms) are the *theme's* numbers; the animation
you actually see is the compositor's, so 250 / 166 is what the shell plays.

### What the shell does now

`Window.tsx` builds the DWM transform itself (`aeroStep`) and plays it as a 20-step Web
Animation on `transform` + `opacity`, so it is a single compositor layer for the whole
duration:

* `perspective(1.01 × height)` with `scale(1/1.01)`, `rotateX`, `rotateY`, the z/y offsets
  and DWM's own `sqrt` easing sampled per step;
* open: `250 ms`, camera centred, opacity `sqrt(t)`;
* close: `166 ms`, hinge on the bottom edge inside a centred camera, opacity `1 - t`;
* `.win` no longer carries `animation: winopen` and `.win.closing` no longer carries a
  `transition` — the two-timelines-fighting bug (a CSS transition and a Web Animation on the
  same properties) meant the close started late and finished twice. There is exactly one
  timeline per motion now;
* neither flight freezes the client. `win-frozen` exists to stop a *scale* flight
  re-rasterising a live window every frame; the open/close projection is effectively 1:1
  (`scale(1/1.01)`, a 5° tilt), so there is no raster cost to save — and freezing it showed
  an **empty window unfolding**, which is the one thing Aero never does. Verified by
  screenshot at 45 ms into the open: the menu bar and the caret are already painted and
  tilted with the frame. The freeze is kept for minimise/maximise, where the scale really
  does change 2×.

### Minimize / restore

The same source gives minimize/restore as: `finalW = buttonWidth * 0.6`, aspect preserved,
landing **above** the button (`finalY = buttonTop - finalH`), tilted `pitch -5°, yaw -8°,
roll -1°` about the bottom edge, opacity `cv * .85` with `cv = 1 - t` (minimize) and
`cv = 1 - sqrt(1 - t)` (restore). The shell previously shrank to a flat point *at* the button
and faded to zero, which is the generic "genie" minimize.

* opacity is **asymmetric**, as in the source: `minimize ? cv * .85 : cv`. An earlier pass
  clamped it to avoid a 15 % dim on the first frame; that clamp was fighting the source and
  is gone — the minimize really does drop a few percent immediately, and a restore comes back
  to full opacity;
* the perspective is the same `1.01 × height` the open/close uses, not an arbitrary 900 px,
  and the tilt hinges on the bottom edge through the same baked-in chain;
* the keyframes are now **generated from the curve** at 16 steps rather than declared as two
  endpoints — a two-endpoint animation with an intermediate opacity keyframe parks the frame
  near full size for 150 ms and then snaps it away in the last third, which is what the
  sampled frames showed (`0.86 → 0` in one frame);
* `.win.min` had its own `transition: opacity .25s linear, transform .25s linear` running
  **under** the Web Animation — a second, competing timeline on the same properties. It is
  `transition: none` now; the class only describes the resting state.

Measured in Chromium, sampling computed style every frame:

| motion | result |
| --- | --- |
| open | 250 ms, 21 samples, opacity `sqrt(t)`, pitch +5° → 0, settles at 282 ms (2 frames of slack) |
| close | 166 ms, 16 samples, opacity `1 - t` strictly linear, reaches 0 at 170 ms, pitch → −5°, yaw → −2° |
| minimize | 250 ms, 21 samples, scale 1 → 0.6·button, tilt −5/−8/−1°, opacity continuous |
| restore | 250 ms, 20 samples, launches out of the button, lands at `transform: none` |

## No delayed actions (the other half of the report)

Every hard-coded pause that was making a click feel ignored, and what replaced it:

| where | was | now |
| --- | --- | --- |
| taskbar button hover → thumbnail | 380 ms "hover intent" | immediate (a taskbar is not a mobile menu) |
| thumbnail hover → Aero Peek | 350 ms | immediate — hovering a *specific* thumbnail is unambiguous |
| Show desktop hover → peek | 400 ms | 400 ms (`PEEK_DELAY_MS`), the one dwell Windows really has |
| thumbnail hide on mouse-out | 220 ms | 120 ms (enough to cross the gap into the flyout) |
| window close → frame removed from the store | **300 ms** | **155 ms** (`CLOSE_MS`) — the taskbar button and focus now react when the window is actually gone |
| `?app=` deep link launch | 260 ms | immediate |
| Display Settings "keep these settings?" | 400 ms | immediate (it is a 15-second countdown) |
| Run → launch the command | 30 ms | immediate |
| sound-scheme change → "Windows Default" sting | 120 ms (and raced the preload, so the first change often played nothing) | immediate, before the preload |
| every system sound | cloned + `load()` + `play()` → a fresh HTTP fetch per play | played from an in-memory Blob URL, 3–18 ms |
| reopening a Sticky Notes session | 50 ms staircase per note | all notes at once |
| theme cross-dissolve bookkeeping | a `themeMix` timestamp nobody read, plus a 460 ms timer to clear it | gone — `<ThemeMix/>` already unmounts on its own transition end |

Delays that are **not** bugs and were kept: the 9 s a balloon tip stays up, the 15 s Display
Settings countdown, disc-spin/paint/print progress, boot and logon sequencing, the touch
long-press (600 ms) and double-tap window (380 ms), and the ~140–570 ms gap between a
lightning strike and its thunder — that is sound travelling, and the clip is scheduled, not
stuttered.

## Sound: the delay was the fetch, not the decode

System sounds were late — up to a few hundred milliseconds after the click, and the first
play of a rarely-used clip arrived *after* the whole file had downloaded. The cause was in
`play()`:

```ts
el = base.cloneNode(true)        // a copy of a warmed element
el.load()                        // ← throws away the clone's buffer and refetches
el.play()
```

Chrome does not share decoded audio between media elements, so every clone started from
`readyState 0` and re-requested the MP3. Measured in Chromium: `ready=0` on **every** single
sound, including the ones `preload()` had just warmed, and clones of the same clip competed
for the connection on rapid events.

Playback now reads each clip **once**, as an `ArrayBuffer`, and plays it from a
`URL.createObjectURL` Blob URL. Blob playback never touches the network and decodes from
memory on the tick it is told to play, so:

| | before | now |
| --- | --- | --- |
| first play of a warmed clip | new HTTP request, `ready=0` | in-memory, `ready=4` |
| repeat of the same clip | another request, races the previous one | same blob, no request |
| first play of an unwarmed clip | silent until the file arrives | starts when it arrives (never dropped) |
| voices | clones of a template | a small per-clip pool, reused once a voice has ended |

Measured start latency after the change: **3–18 ms** for a memory-backed clip (that is the
element's own `playing` event, not the request). `preload()` warms both the event clips and
the two the crash needs, and `clearCache()` revokes the Blob URLs when the scheme changes.

One more missing sound: **restoring a window from the taskbar played nothing**. Windows 7
plays "Restore Up" there, so `focusWin()` now does exactly that when the window was minimized
— and only then, so re-focusing an already-open window stays silent.

## The blue screen's stuck sound, from whatever was playing

A machine that stops mid-playback leaves the codec repeating the last DMA buffer it was
handed: a short fragment of *whatever was playing at that instant*, never a separate effect.
The simulator used to loop the stock `ir_end` clip, so a crash from a menu sounded identical
to a crash from silence.

* Every voice now records its clip URL when it starts (`playing`), and `bugCheck()` calls
  `startBlueScreenStutter()` **before** it changes the store — so what gets frozen is what was
  audible at the instant of the stop, not what the stop screen happens to look like. The stop
  screen adopts the running stutter instead of restarting it (`isCrashing()`).
* The stutter is a **90 ms window** of that clip, starting just before the crash, re-seeked
  from `requestAnimationFrame` as it is reached — the same fragment over and over, which is
  what a stuck buffer sounds like. Verified in Chromium: the frozen voice's `currentTime`
  tracks an 90 ms window and resets (`0.395 → 0.469 → 0.393 …`) while the crash screen is up.
* **The crash bed.** The user removed the 900 Hz tone that used to sit under the buffer: it
  read as a test signal, not as a bug check. `scripts/make-crash-loop.py` now builds
  `ir_crash_loop.mp3` from the real Windows Default critical-stop recording (`ir_end.mp3`): the
  loudest 40 ms window, 6-bit crushed and decimated 3:1, repeated sample-exactly to 0.360 s,
  plus a rail-collapse thump (96 -> 28 Hz over 90 ms) and a *noisy* whine whose pitch sags
  430 -> 190 Hz. The 840-960 Hz region is notched outright and the recipe **asserts** it landed
  under 2 % of total energy, so the removed tone cannot creep back in unnoticed.
* Out of silence the stop screen is **silent**. That is not an omission: a machine whose audio
  ring was empty when it died has nothing for the DAC to replay. The old build played a stock
  "crash sound" here, which is the same mistake as the 900 Hz tone in a different costume.

## The inverted flights (fixed)

The open was **shrinking into place**: measured frame by frame, a Notepad window started at
738 × 482 px and grew *down* to 640 × 440. That is the opposite of an Aero open, which
starts slightly small and behind the screen and comes forward.

Cause: **handedness**. DWM's `BuildMatrix` numbers belong to its own camera, and that camera
contains `Scale(1, 1, -1)` — it flips z before projecting. CSS has no such flip, so:

| DWM says | DWM means | in CSS, carried over verbatim |
| --- | --- | --- |
| `zTrans = +0.1` | a tenth of a height **behind** the screen | +z is **toward the viewer** → starts 15 % too big |
| `pitch = +5°` at t=0 | tilts one way | tilts the other |
| `yaw = −2°` on close | the same | mirrored |

The fix is the camera's flip made explicit (`HZ = −1` on z, pitch and yaw). Verified with a
box probe — the top edge measures 384 px under `rotateX(+5deg)` and 409 px under
`rotateX(−5deg)`, so CSS's sign convention is the opposite of DWM's — and then on the real
window: **600 → 640 px**, growing into place, with the opacity ramp unchanged. The close
still shrinks only a few percent (634 px) and fades linearly; that is correct, the close does
not zoom.

Minimise/restore needed the same correction on its `v1 * (−5°, −8°, −1°)` tilt.

## Balloon animations are back — fade only

Two separate problems:

1. **They were switched off.** `.nomotion-panels .balloon { animation: none !important }`
   sat in the group that kills animation on the taskbar, so with the default settings a
   notification appeared and disappeared at full opacity. The balloon is the one piece of
   motion Windows 7 *does* put on the bar, and that rule removed exactly the wrong thing.
   It is out of the group now and only has its duration pinned.
2. **They slid.** Both keyframes moved the bubble (`translateY(8px)` in, `6px` out). Removed
   — in and out are `opacity` only, 250 ms in and 300 ms out, linear.

Measured: opacity steps 0 → 0.07 → 0.13 → … → 1 over 250 ms with `transform: none` at every
frame, and a dismiss walks 1 → 0.93 → 0.87 → … → 0 with the same `transform: none`.

## The stop-screen sound, again

Three things were still wrong at the bug check:

- **The sound that was playing carried on.** Freezing a fragment of the exclaim tone while
  the exclaim tone itself kept playing to its natural end at full volume meant the stop
  screen sounded like the crash *interrupted nothing*. Everything audible is now cut at the
  moment of the freeze; only the frozen buffer and the crash bed run.
- **The crash obeyed the volume slider and the scheme trim.** A bug check at 20 % system
  volume was a whisper under the screen. The stutter is the *hardware*, so it plays at a
  fixed level now — frozen buffer 0.45, crash bed 0.85, measured on the elements. Mute is
  the one switch still honoured: that is an explicit instruction from the user and nothing
  in the simulator overrides it.
- The frozen buffer sits at 45 % so the bed is clearly the dominant layer, and it reads as a
  fragment rather than as a hum.

## The inverted flights, for real this time

PR #60 fixed the *open* (it was shrinking into place) but the minimize and maximize flights
were still wrong, and measured they were wrong in three separate ways.

| Flight | Before | After |
| --- | --- | --- |
| Minimize | `34×23 → 168×133 → … → 640×463`, i.e. it **grew** out of the button | `640×440 → 521×363 → … → 117×187`, folding into the button |
| Restore | static at `640×440` for the whole flight | `116×187 → 146×193 → … → 488×341 → 640×440` |
| Maximize | started at `x = −445` (a whole width off) | `250,120 → 217,104 → … → 0,0` |
| Restore down | started at `x = 820` | `0,0 → 17,8 → … → 217,104` |

**Minimize was interpolating the complement.** `minStep` computed DWM's curve as `cv` and then
drove *geometry, scale and tilt* off `cv` too — but `cv` is 1 − (progress towards the button),
so the minimize played the restore's geometry and the restore played the minimize's. The fix is
one term: let `k` be the progress towards the button (linear on the way down, `1 − sqrt(1 − t)`
of the way up), drive the geometry off `k`, and drive opacity off `1 − k` (which is DWM's
asymmetric `cv · .85` / `cv`).

**Maximize ignored the origin it declared.** The FLIP was written as
`translate(dx, dy) scale(sx, sy)` while declaring `transform-origin: top right` for the
caption-anchored cases. Those two only commute for origin `(0, 0)`, so an anchor on the right
edge was off by exactly the width of the frame. Scaling about an origin puts `q` at
`O + s·(q − O)`, so the translation that carries the *anchored corner* from its old page
position to its new one is measured on that corner — right edge for `top right`, left edge
otherwise. Measured afterwards: every sampled frame of both directions is monotonic and lands
exactly on the target rect.

## Black transitions

Windows 7 does not cut between sessions. DWM fades the *secure desktop* in and out over roughly
a quarter of a second each way and leaves a **fully black frame** between the two halves, which
is what makes sign-out read as "the session ended" rather than "the picture changed".

- `fadeThrough(mid, ms, hold)` in `store.ts` now takes that hold (90 ms default) and swaps
  screens **on** the black frame, so the old session and the new one are never on screen
  together.
- The curve is not linear: `fadeto` decelerates into black with
  `cubic-bezier(.2, 0, .58, 1)` over 300 ms and `fadefrom` accelerates back out with
  `cubic-bezier(.42, 0, .8, .6)` over 340 ms.
- **Sleep, wake and hibernate-resume** used to cut straight to their screens. The display
  powers on to black before anything is painted, so `wake()` and `resumeFromHibernate()` now
  pass through the same fade. Logon, logoff, shutdown, restart, lock and hibernate already did.

## The wallpaper

Both desktop and logon art were wrong, and in opposite directions.

* `public/wallpapers/win7.jpg` was **the logon backdrop** — the minimal streak-and-grass image
  Anderson and Attkisson drew alongside the desktop wallpaper — not the desktop wallpaper. The
  desktop's default, *Harmony* (internally `img0`), is the four-colour flag with flat trees,
  butterflies and grass on a blue field; the Windows Wallpaper Wiki records it as the default
  for every Windows 7 edition except Starter, at 1920×1200.
* `win7.jpg` is now Harmony at 1920×1200 (and `harmony.jpg`, previously a byte-identical
  duplicate of the wrong image, is the same file).
* The old image is kept as `public/wallpapers/logon.jpg` and is what the logon screen paints
  (`LOGIN_BG` now resolves the `logon` entry rather than `WALLPAPERS[0]`), which matches Windows
  7 using a *separate* logon backdrop rather than the desktop wallpaper.

## The crash sound is the hardware, so it is captured, not chosen

The user's requirement — "make the bsod crash sound actually catch any sound buffer" — turns out
to be the correct model of what the sound *is*, and the old build was wrong about it in one
structural way: it picked a clip.

**How the sound happens.** Windows does not hand the DAC one sample at a time. The audio driver
gives the codec a small **cyclic buffer in RAM** (a DMA ring), the DAC walks that ring forever,
and the driver's job is to write the next block *ahead* of the play pointer. A bug check kills
every driver, including that one. The DAC is hardware and cannot be told to stop, so it keeps
walking the same ring; nothing refills it, so the ring repeats. Every account of the phenomenon
describes the same two facts: *the last buffer repeats*, and *the buffer is short* — hence a
buzz rather than a recognisable sound. (Super User, "Explaining odd sound effects during BSOD";
r/askscience; r/explainlikeimfive; Microsoft Q&A "Why does blue screen make loud sound?".)

Three consequences drove the implementation:

1. **It is whatever was sounding**, never a stock effect. `captureBuffer()` now reads the PCM of
   *every* sounding voice: the shell's own pool (`live`) **and any `<audio>`/`<video>` on the
   page**, which is how Windows Media Player's output gets caught. Before this, only the shell's
   own system sounds were visible to the crash, so a crash during a song was silent.
2. **It is a real buffer**, so the captured window is built like one: the play position is snapped
   down to a 20 ms block boundary (`RING_MS`), three blocks are taken (`RINGS = 3`), so the loop is
   **2646 frames at 44.1 kHz = 60 ms**, sample-exact, wrapped into a WAV Blob. Verified in
   Chromium: the loop element reports `duration 0.060`, decodes to 2646 frames, RMS 0.072.
3. **Silence is silence.** A crash out of silence now plays *nothing*. Verified: with no media
   playing, zero looping voices after a bug check.

Smaller details that the naive version got wrong:

* The **source streams are paused only after the capture has read their play positions** — reading
  the ring requires the pointer, and pausing first froze `currentTime` at 0 in testing.
* A media element's `blob:` URL cannot be read through `fetch(..., { cache: "force-cache" })`, so
  the clip fetcher rejects it and the capture silently skips the element. Blob and data URLs are
  read directly instead.
* Arming is **synchronous** (`crashArmed`), because capture is async and the stop screen mounts
  inside that window: it used `isCrashing()` to decide whether to adopt or re-arm, and a
  voices-array-based answer made it re-arm and cancel the in-flight capture.
* The crash bed is layered **under** the ring only when the captured ring came from a short system
  sting (a 60 ms slice of a 0.65 s ding is a chatter, not a bug check). Verified: media playing ->
  one voice at 0.85 and no bed; system sting -> ring at 0.85 plus bed at 0.35.

`decodeAudioData` is still the only use of `AudioContext`, and it has no destination connected —
it is a decoder. Everything audible remains an `HTMLAudioElement`, preserving the standing
"no Web Audio API" rule, which the test suite now states precisely as *no Web Audio output*.

## More of Windows 7

* **Vertical maximize** — Win+Shift+Up / Win+Shift+Down. Windows 7 has a "maximized vertically"
  frame besides a fully maximized one: full work-area height, the frame's own width and horizontal
  position, and it is reversible with the same pair. Measured: `250,120 640x440` ->
  `250,0 640x760` -> back to `250,120 640x440`. It comes down with Restore Down, the same event a
  normal maximize uses.
* **Ctrl+Alt+Del — the Windows Security secure desktop.** This did not exist at all. Ctrl+Alt+Del
  is not a dialog and not Task Manager: Windows swaps the entire session for a monochrome secure
  desktop with a six-command column (Lock this computer / Switch user / Log off / Change a password
  / Start Task Manager / Cancel). It is its own power state (`lockedsecure`) with `secureFrom`
  remembered, so Cancel — or Escape, or a click on the field behind the panel — puts you back
  exactly where you pressed it. Pressed on the logon screen it is the same screen with the session
  commands disabled, which is what Windows does.
* **Aero Snap's gap is explicit.** `snapWin` documents the gap the snapped frame leaves at the
  edge it touches (0 in this build, because the frame border is drawn inside the rect); the
  constant is named so the geometry is not silently flush by accident.

### Aero glass on a budget

`backdrop-filter` re-samples and re-blurs the backdrop on every frame a window moves, which makes it
the most expensive thing a window can ask a compositor to do. The glass is kept, but it is constrained
so the cost stays flat:

- **one shared radius**, 4px, on the `--aero-blur` custom property. Blur cost scales with the kernel,
  and 4px reads as glass at these window sizes — the 9px and 14px that components used to declare for
  themselves were paying for detail nobody can see through a translucent caption;
- **no `saturate()` in the filter chain.** A second function is a second pass over the same backdrop;
  the saturation Aero has is baked into the background tint instead, so the backdrop is filtered once;
- **`contain: paint`**, so the blurred region is clipped to the window rather than extending past it;
- **none of it while animating.** A window that is opening, closing, minimising or snapping drops the
  blur entirely, so no frame ever pays for a re-blur;
- and `prefers-reduced-transparency: reduce` gets flat panels, which is also the cheapest path.

`tests/accuracy.test.mjs` asserts all five, so a future component cannot quietly reintroduce a
14px double-pass blur. The bug check screen is held to the same rule from the other side: it runs no
filters and no animations while it is up, and its dump counter climbs 1 % every 160 ms — about
sixteen seconds to 100 — instead of the 1.4 seconds it used to take, which read as a progress bar
rather than as a machine dying.

### Probes: the headless browser

The visual and sound probes drive a real Chromium. That browser is **tooling, not a runtime
dependency**, and the probe environment is disposable (`node_modules` and `/tmp` are wiped between
sessions), so installing it is one command:

```sh
npm run probe:setup          # node scripts/setup-probe.mjs
```

It installs `puppeteer-core` and `@sparticuz/chromium` together in a single `npm i --no-save` call —
with one package at a time, npm prunes the other, which is what broke this repeatedly — then extracts
the binary and its shared libraries to `$PROBE_DIR` (default `/tmp/w7-probe`) and prints the paths.
Probes import `launch()` and `recordedAudioPage()` from `scripts/probe-env.mjs` rather than
hard-coding `/tmp/chromium`, so a wiped environment produces a clear "run probe:setup" error instead
of `ERR_MODULE_NOT_FOUND`.

