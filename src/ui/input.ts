/**
 * Touch, mouse, wheel and keyboard, turned into walking.
 * Dragging up (or scrolling down) walks forward, like a feed. A short touch that
 * barely moves is a tap on whatever is under it.
 */
import type { Walk } from '../world/walk';

const TAP_MOVE = 8, TAP_MS = 350, VELOCITY_WINDOW = 80;

export function attachInput(el: HTMLElement, walk: Walk, paused: () => boolean) {
  let pointer: number | null = null, lastY = 0, moved = 0;
  let start = { x: 0, y: 0, t: 0 };
  let samples: { y: number; t: number }[] = [];

  el.addEventListener('pointerdown', e => {
    if (pointer !== null || paused() || e.button > 0) return;
    pointer = e.pointerId;
    el.setPointerCapture(pointer);
    lastY = e.clientY; moved = 0;
    start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    samples = [{ y: e.clientY, t: e.timeStamp }];
    walk.grab();
  });

  el.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer) return;
    walk.move(lastY - e.clientY);
    lastY = e.clientY;
    moved = Math.max(moved, Math.hypot(e.clientX - start.x, e.clientY - start.y));
    samples.push({ y: e.clientY, t: e.timeStamp });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 200) samples.shift();
  });

  const release = (e: PointerEvent, canTap: boolean) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    // speed over the last few moves; a finger that stopped before lifting has none
    const from = samples.find(s => e.timeStamp - s.t < VELOCITY_WINDOW);
    const dt = from ? e.timeStamp - from.t : 0;
    walk.letGo(from && dt > 0 ? (from.y - e.clientY) / dt : 0);
    if (canTap && moved < TAP_MOVE && e.timeStamp - start.t < TAP_MS) {
      const r = el.getBoundingClientRect();
      walk.tap(start.x - r.left, start.y - r.top);
    }
  };
  el.addEventListener('pointerup', e => release(e, true));
  el.addEventListener('pointercancel', e => release(e, false));

  el.addEventListener('wheel', e => {
    e.preventDefault();
    if (paused()) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
    walk.wheel(e.deltaY * unit);
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (paused() || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement | null;
    if (t && t !== document.body && t !== el) return;
    const dir = ({ ArrowDown: 1, PageDown: 1, ' ': 1, j: 1, ArrowUp: -1, PageUp: -1, k: -1 } as const)[e.key as 'j'];
    if (!dir) return;
    e.preventDefault();
    walk.push(dir);
  });
}
