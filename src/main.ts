/**
 * Doodle Walk: a calm, hand-drawn path to scroll instead of a feed. Every walk
 * winds down into evening and ends.
 *
 * This file wires the pieces together: settings, the walk, the canvas, the
 * overlays, and the frame loop. The walk itself (src/world) knows nothing about
 * the DOM.
 */
import '@fontsource/patrick-hand/latin-400.css';
import './style.css';

import { isDark, loadSettings, saveSettings, type Settings } from './settings';
import { Session } from './world/session';
import { Walk } from './world/walk';
import { Scene } from './ui/scene';
import { Theme, stylesLoaded } from './ui/theme';
import { attachInput } from './ui/input';
import { setupSettings } from './ui/settingsSheet';
import { setupEnd } from './ui/endCard';
import { registerServiceWorker } from './pwa/register';

// the page's layout and palette come from the stylesheet, which may still be loading when this starts
await stylesLoaded();

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

let settings: Settings = loadSettings();
const walk = new Walk(new Session(settings.seconds * 1000));
const applySettings = () => {
  walk.session.lengthMs = settings.seconds * 1000;
  walk.dusk = settings.dusk;
  walk.heavy = settings.heavy;
};
applySettings();

let redraw = true, settingsOpen = false, shownPaper = '';
const paused = () => settingsOpen || document.hidden;

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
walk.still = reduceMotion.matches;
reduceMotion.addEventListener('change', () => { walk.still = reduceMotion.matches; redraw = true; });

const canvas = $<HTMLCanvasElement>('#scene');
const scene = new Scene(canvas, (W, H) => { walk.resize(W, H); redraw = true; });
const theme = new Theme();

// light or dark: the appearance setting, or the phone's own when it is "system"
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function applyAppearance() {
  const mode = isDark(settings.appearance, systemDark.matches) ? 'dark' : 'light';
  if (document.documentElement.dataset.theme !== mode) document.documentElement.dataset.theme = mode;
  theme.read();
  redraw = true;
}
systemDark.addEventListener('change', applyAppearance);
applyAppearance();
// phones may throw away a canvas's picture while the app is in the background, so paint it again on return,
// even if the walk is paused (settings open)
const repaint = () => { redraw = true; };
document.addEventListener('visibilitychange', repaint);
window.addEventListener('pageshow', repaint);
window.addEventListener('focus', repaint);
canvas.addEventListener('contextrestored', repaint);
attachInput(canvas, walk, paused);

// ---------- top bar and hint ----------
const dist = $('#dist'), cats = $('#cats'), hint = $('#hint');
hint.textContent = matchMedia('(pointer: coarse)').matches ? 'swipe up to walk' : 'scroll or drag to walk';
let shownMetres = -1, shownCats = -1;
function updateHud() {
  if (walk.metres !== shownMetres) dist.textContent = `${(shownMetres = walk.metres)} m`;
  if (walk.catsMet !== shownCats) {
    shownCats = walk.catsMet;
    cats.textContent = shownCats === 1 ? '1 cat met' : `${shownCats} cats met`;
  }
  if (walk.offset > 80) hint.classList.add('gone');
  document.body.classList.toggle('ended', walk.ended);
}

// ---------- ending and settings ----------
function newWalk() {
  walk.reset();
  end.hide();
  hint.classList.remove('gone');
  redraw = true;
}

const end = setupEnd({
  moreTime: () => { walk.moreTime(); end.hide(); },
  newWalk,
});

setupSettings({
  get: () => settings,
  set: s => { settings = s; saveSettings(s); applySettings(); applyAppearance(); },
  newWalk,
  opened: () => { settingsOpen = true; },
  closed: () => { settingsOpen = false; },
});

// ---------- frame loop ----------
const themeColor = document.querySelector('meta[name=theme-color]')!;
let last = performance.now();

function frame(now: number) {
  // clamp, so a frame after the tab was in the background doesn't jump ahead
  const dt = Math.min(64, now - last);
  last = now;
  if (!paused()) {
    if (walk.step(dt)) end.show(walk.metres, walk.catsMet);
    redraw = true;
  }
  if (redraw) {
    const { paper, ink } = theme.at(walk.duskLevel);
    scene.render(walk, paper, ink);
    if (paper !== shownPaper) {
      // the top bar's backdrop and the browser chrome follow the paper as it darkens
      document.documentElement.style.setProperty('--paper-now', paper);
      themeColor.setAttribute('content', paper);
      shownPaper = paper;
    }
    updateHud();
    redraw = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

registerServiceWorker();
