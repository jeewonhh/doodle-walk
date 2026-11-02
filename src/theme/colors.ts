/** Palette from the prototypes. Pencil on pale sketchbook paper, dusk at the end. */
export type RGB = [number, number, number];

export interface Palette {
  paper: RGB; dusk: RGB; ink: RGB;
  muted: string; accent: string; surface: string; text: string;
}

const hex = (h: string): RGB => [0, 2, 4].map(i => parseInt(h.slice(1 + i, 3 + i), 16)) as RGB;

export const light: Palette = {
  paper: hex('#eef1e8'), dusk: hex('#d8d4e4'), ink: hex('#3a4a44'),
  muted: '#7d8a83', accent: '#6f8b7c', surface: '#f8f9f4', text: '#3a4a44',
};

export const dark: Palette = {
  paper: hex('#1e2423'), dusk: hex('#14151d'), ink: hex('#cfd8d2'),
  muted: '#8c9792', accent: '#93ad9f', surface: '#262c2b', text: '#cfd8d2',
};

/** Handwritten font for labels on the scene. Loaded in src/app/_layout.tsx. */
export const HAND = 'PatrickHand_400Regular';

export const mix =(a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
export const rgba = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
