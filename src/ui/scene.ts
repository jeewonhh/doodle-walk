/** Draws a Walk onto a canvas. Each layer is a paper fill (for solid shapes), then its pencil lines, then its dots. */
import { Pencil } from '../sketch/pen';
import type { Walk } from '../world/walk';

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private pencil = new Pencil();
  private dpr = 1;
  W = 0;
  H = 0;

  constructor(canvas: HTMLCanvasElement, onResize: (W: number, H: number) => void) {
    this.ctx = canvas.getContext('2d')!;
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 3);
      this.W = r.width; this.H = r.height;
      canvas.width = Math.round(r.width * this.dpr);
      canvas.height = Math.round(r.height * this.dpr);
      onResize(this.W, this.H);
    };
    new ResizeObserver(fit).observe(canvas);
    fit();
  }

  render(walk: Walk, paper: string, ink: string) {
    const { ctx, pencil } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, this.W, this.H);
    pencil.clear();
    walk.draw(pencil);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    for (const layer of pencil.layers) {
      if (layer.mask) { ctx.fillStyle = paper; ctx.fill(layer.mask); }
      ctx.stroke(layer.strokes);
      ctx.fillStyle = ink;
      ctx.fill(layer.dots);
    }
  }
}
