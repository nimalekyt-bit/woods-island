import type { OpeningDirection } from '../island/placement';

export interface LiquidContour {
  width: number;
  height: number;
  points: readonly (readonly [number, number])[];
  direction?: OpeningDirection;
  audioWeight?: number;
  quadratic?: boolean;
  radius?: number;
}
const contours = new WeakMap<Element, LiquidContour>();
const observers = new WeakMap<Element, Set<() => void>>();
export function publishLiquidContour(owner: Element, contour: LiquidContour) {
  contours.set(owner, contour);
  observers.get(owner)?.forEach(notify => notify());
}
export function readLiquidContour(owner: Element): LiquidContour | undefined {
  return contours.get(owner);
}
export function clearLiquidContour(owner: Element) {
  contours.delete(owner);
  observers.get(owner)?.forEach(notify => notify());
}
export function observeLiquidContour(owner: Element, notify: () => void) {
  const listeners = observers.get(owner) ?? new Set<() => void>();
  listeners.add(notify);
  observers.set(owner, listeners);
  return () => {
    listeners.delete(notify);
    if (!listeners.size) observers.delete(owner);
  };
}
/** The profile uses liquid's centred x coordinates; decorations use 0..width. */
export function contourY(
  contour: LiquidContour,
  x: number,
  width: number,
  height: number,
): number {
  if (
    !(width > 0 && contour.width > 0 && contour.height > 0) ||
    contour.points.length < 2
  )
    return height;
  const local = (x / width) * contour.width - contour.width / 2,
    points = contour.points;
  let left = 0,
    right = points.length - 1;
  if (local <= points[0][0]) return (points[0][1] / contour.height) * height;
  if (local >= points[right][0])
    return (points[right][1] / contour.height) * height;
  while (right - left > 1) {
    const middle = (left + right) >> 1;
    if (points[middle][0] <= local) left = middle;
    else right = middle;
  }
  const a = points[left],
    b = points[right],
    blend = (local - a[0]) / (b[0] - a[0]);
  let y = a[1] + (b[1] - a[1]) * blend;
  if (contour.quadratic && points.length >= 3) {
    // The SVG is drawn right-to-left with quadratic curves between midpoints.
    const i = blend < .5 ? left : Math.min(right, points.length - 2);
    if (i > 0) {
      const p = points[i - 1], c = points[i], n = points[i + 1];
      const ax = (p[0] + c[0]) / 2, ay = (p[1] + c[1]) / 2;
      const bx = i === points.length - 2 ? n[0] : (c[0] + n[0]) / 2;
      const by = i === points.length - 2 ? n[1] : (c[1] + n[1]) / 2;
      let t = (local - ax) / Math.max(.001, bx - ax);
      const sample = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c;
      for (let step = 0; step < 2; step++) {
        const speed = Math.max(.001, 2 * ((1 - t) * (c[0] - ax) + t * (bx - c[0])));
        t = Math.max(0, Math.min(1, t + (local - sample(ax, c[0], bx)) / speed));
      }
      y = sample(ay, c[1], by);
    }
  }
  return (y / contour.height) * height;
}
