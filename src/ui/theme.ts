/**
 * Scene colours. The palette lives in style.css (--paper, --dusk-paper, --ink,
 * for light and dark); this reads it and mixes the paper toward dusk.
 */
import { lerp } from '../sketch/math';

type RGB = [number, number, number];

const parse = (hex: string): RGB => {
  const h = hex.trim().replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
};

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
    this.paper = parse(css.getPropertyValue('--paper'));
    this.duskPaper = parse(css.getPropertyValue('--dusk-paper'));
    this.ink = parse(css.getPropertyValue('--ink'));
  }

  /** Paper and ink at dusk level d (0..1). The pencil fades a little as the light goes. */
  at(d: number) {
    const [r, g, b] = this.paper.map((v, i) => Math.round(lerp(v, this.duskPaper[i], d)));
    const [ir, ig, ib] = this.ink;
    return { paper: `rgb(${r} ${g} ${b})`, ink: `rgb(${ir} ${ig} ${ib} / ${lerp(0.9, 0.5, d).toFixed(3)})` };
  }
}
