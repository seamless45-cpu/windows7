/**
 * The colour the *browser* paints before React has rendered anything.
 *
 * A reload is not a reboot. The store already resumes a saved session instead of
 * replaying the boot sequence, but the HTML that comes down the wire is
 * prerendered — it cannot know what localStorage holds, so it always contained
 * the "Starting Windows" screen. The result was that a refresh painted the boot
 * logo for a fifth of a second and *then* showed the desktop: the desktop looked
 * like it was reloading every time, which is exactly what it was doing.
 *
 * The document now starts black (the colour of both the boot screen and the
 * desktop's own background) and a tiny inline script in `<head>` paints the
 * saved wallpaper over it before the first frame whenever a session exists. The
 * boot screen keeps its own black backdrop and covers whatever is underneath, so
 * a real boot is unaffected; a resume never shows the logo at all.
 *
 * This module is only the string; `layout.tsx` inlines it, so it runs before the
 * stylesheet is applied and never depends on React hydrating.
 */

/** localStorage key written by `saveSession` in store.ts (must match). */
const SESSION_KEY = "win7.session";
/** Same key the store reads the wallpaper from. */
const WALLPAPER_KEY = "win7.settings";

/**
 * Source of the inline first-paint script.
 *
 * Kept deliberately tiny and total: every step is wrapped, because a browser
 * with storage disabled must simply keep the default black rather than throw
 * before the app's own script runs. The colour is set on `<html>` (not `<body>`,
 * which React owns) so nothing React renders has to be replaced.
 */
export const FIRST_PAINT_SCRIPT = `(function(){try{
var s=localStorage.getItem(${JSON.stringify(SESSION_KEY)});
if(!s)return;
var d=JSON.parse(s);
if(!d||!Array.isArray(d.windows))return;
var st={};try{st=JSON.parse(localStorage.getItem(${JSON.stringify(WALLPAPER_KEY)})||"{}")||{};}catch(e){}
var wp=st.wallpaper||"win7";
var c=st.wallColor||"#0a2c5c";
var r=document.documentElement;
r.style.backgroundColor=c;
r.setAttribute("data-w7-resume","1");
var custom=wp.indexOf("fs:")===0||wp.indexOf("media:")===0;
if(typeof wp==="string"&&wp.length>1&&!custom){
  var b="__W7_BASE__";
  var abs=wp.indexOf("data:")===0||wp.indexOf("blob:")===0||wp.indexOf("http")===0||wp.charAt(0)==="/";
  var u=abs?wp:b+"/wallpapers/"+wp+".jpg";
  r.style.backgroundImage='url("'+u.replace(/"/g,"%22")+'")';
  r.style.backgroundSize="cover";
  r.style.backgroundPosition="center";
}
}catch(e){}})();`;

/**
 * Inline styles for the first paint.
 *
 * The `html[data-w7-resume]` rules only ever match when a saved session exists,
 * so a real boot (first run, Restart, Shut down) is untouched. The `.boot` rule
 * hides the *prerendered placeholder* — the only boot element on the page before
 * the bundle runs — so a resume shows the wallpaper it is about to show anyway
 * instead of 200 ms of "Starting Windows".
 */
export const PAINT_STYLE = [
  "html{background:#0a2c5c}",
  "html[data-w7-resume]{background-color:#0a2c5c;background-size:cover;background-position:center}",
  "html[data-w7-resume] .boot{visibility:hidden}",
].join("");

/**
 * The script with this deploy's base path baked in.
 *
 * GitHub Pages serves the site from `/windows7/`, so the wallpaper URL has to
 * carry the same prefix the app's own assets do.
 */
export const firstPaintScript = (base: string) => FIRST_PAINT_SCRIPT.split("__W7_BASE__").join(base);
