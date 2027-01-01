/**
 * Scene colours. The palette lives in style.css (--paper, --dusk-paper, --ink,
 * for light and dark); this reads it and mixes the paper toward dusk. Only
 * read it after stylesLoaded().
 */
import { lerp } from '../sketch/math';

type RGB = [number, number, number];

/** A #rrggbb colour from the stylesheet, or the fallback if it isn't one. */
const parse = (hex: string, fallback: RGB): RGB => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : fallback;
};

/**
 * Resolves once every stylesheet of the page has loaded (or failed to). A
 * module script may start before they have, and the palette lives in them.
 */
export function stylesLoaded(): Promise<void> {
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')];
  return Promise.all(links.map(link => link.sheet ? undefined : new Promise<void>(done => {
    link.addEventListener('load', () => done(), { once: true });
    link.addEventListener('error', () => done(), { once: true });
  }))).then(() => undefined);
}

export class Theme {
  private paper: RGB = [238, 241, 232];
  private duskPaper: RGB = [214, 210, 227];
  private ink: RGB = [58, 74, 68];

  constructor(onChange: () => void) {
    this.read();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { this.read(); onChange(); });
  }

  private read() {
    const css = getComputedStyle(document.documentElement);
    this.paper = parse(css.getPropertyValue('--paper'), this.paper);
    this.duskPaper = parse(css.getPropertyValue('--dusk-paper'), this.duskPaper);
    this.ink = parse(css.getPropertyValue('--ink'), this.ink);
  }

  /** Paper and ink at dusk level d (0..1). The pencil fades a little as the light goes. */
  at(d: number) {
    const [r, g, b] = this.paper.map((v, i) => Math.round(lerp(v, this.duskPaper[i], d)));
    const [ir, ig, ib] = this.ink;
    // the old comma form, which every browser's canvas reads
    return { paper: `rgb(${r}, ${g}, ${b})`, ink: `rgba(${ir}, ${ig}, ${ib}, ${lerp(0.9, 0.5, d).toFixed(3)})` };
  }
}
