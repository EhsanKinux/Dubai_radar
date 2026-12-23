import { routes } from "@/shared/config/routes";
import { storageKeys } from "@/shared/config/storage-keys";

import { lightOverDubai } from "./dubai-light";

/** `public/launch`, written by `scripts/generate-icons.mjs`. */
const launchPictures = "/launch";

/**
 * Runs synchronously in <head>, before first paint and before React loads.
 * It sets attributes on <html> that CSS and client components then read:
 *
 * - `data-light`  : morning, day, sunset or night over Dubai now, for the
 *                   picture at the top of Home (`DubaiClock` keeps it right).
 * - `data-theme`  : the saved theme, so there is no dark/light flash.
 *                   Mirrored to `data-lg-theme` for Glassy UI (ADR-015).
 * - `data-lg-quality`: Glassy UI's render quality, so glass does not change
 *                   blur when its provider hydrates. Same rule as its
 *                   `computeAutomaticSafeguards()` (glassyui/lib/preferences.ts):
 *                   low with reduced transparency or 4 GB of memory or less,
 *                   medium on touch screens or with reduced motion.
 * - `data-gate`   : "onboarding" when a first-time visitor lands on the home
 *                   page and should be taken to the introduction.
 * - `data-splash` : "done" when the splash must not show. The splash is an
 *                   app-launch moment, so it only plays on the home page or in
 *                   an installed (standalone) app, once per session. Deep
 *                   links opened in a browser tab render immediately.
 * - `data-recent` : there are buildings to go on with, so Home keeps their
 *                   place free until React has drawn them.
 *
 * Crawlers skip the gate so the home page is indexed as itself.
 *
 * It also holds on to `beforeinstallprompt`, which can fire before React has
 * hydrated; the install store picks it up from `window.__drInstallPrompt`.
 *
 * On an iPhone or iPad it names the launch picture for this screen, which iOS
 * keeps when the app is added to the home screen. There is one per screen size
 * (`npm run icons`), and only the device's own is worth a tag.
 *
 * Keep this dependency-free ES5: it is inlined as a string.
 */
export const bootScript = `(function(){
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__drInstallPrompt=e});
document.documentElement.setAttribute("data-light",(${lightOverDubai})(Date.now()));
try{
var d=document.documentElement,l=localStorage,s=sessionStorage;
var t=l.getItem(${JSON.stringify(storageKeys.theme)});
if(t==="system")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
if(t==="light"||t==="dark"){d.setAttribute("data-theme",t);d.setAttribute("data-lg-theme",t)}
var mq=function(q){return matchMedia(q).matches},mem=navigator.deviceMemory;
d.setAttribute("data-lg-quality",mq("(prefers-reduced-transparency: reduce)")||(mem!==undefined&&mem<=4)?"low":mq("(pointer: coarse)")||mq("(prefers-reduced-motion: reduce)")?"medium":"high");
var home=location.pathname===${JSON.stringify(routes.home)};
var bot=/bot|crawl|spider|slurp|lighthouse|headless/i.test(navigator.userAgent);
var gate=home&&!bot&&!l.getItem(${JSON.stringify(storageKeys.onboarded)});
if(gate)d.setAttribute("data-gate","onboarding");
var standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
var seen=s.getItem(${JSON.stringify(storageKeys.splashSeen)})==="1";
if(!gate&&(seen||!(home||standalone)))d.setAttribute("data-splash","done");
if(l.getItem(${JSON.stringify(storageKeys.recentBuildings)}))d.setAttribute("data-recent","");
if(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1){
var w=screen.width,h=screen.height,r=devicePixelRatio;
var launch=function(a,b,o){var k=document.createElement("link");k.rel="apple-touch-startup-image";k.media="(orientation: "+o+")";k.href=${JSON.stringify(`${launchPictures}/`)}+a*r+"x"+b*r+".png";document.head.appendChild(k)};
launch(Math.min(w,h),Math.max(w,h),"portrait");
if(Math.min(w,h)>=700)launch(Math.max(w,h),Math.min(w,h),"landscape");
}
}catch(e){document.documentElement.setAttribute("data-splash","done")}})()`;
