import { React } from '../react';
import { getCursor, subscribeCursor } from '../characters/cursor';
import { isCharacterMotionReduced, onCharacterMotionChange } from '../characters/scheduler';
import { openingVector, type OpeningDirection, type PlacedLayout } from './placement';

export function bottomPull(point: { x: number; y: number } | null, rect: Pick<DOMRect, 'left' | 'right' | 'top'>) {
  if (!point) return 0;
  const vertical = rect.top - point.y;
  const side = Math.max(rect.left - point.x, point.x - rect.right, 0);
  return -pullStrength(vertical, side);
}

function pullStrength(distance: number, cross: number) {
  if (distance < -14 || distance > 100 || cross > 42) return 0;
  const strength = 1 - Math.max(0, distance) / 100;
  const inner = distance < 0 ? 1 + distance / 14 : 1;
  const lateral = 1 - cross / 42;
  return Math.round(20 * strength * strength * inner * lateral * lateral) / 4;
}

export function pullTowardCursor(
  point: { x: number; y: number } | null,
  bounds: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>,
  direction: OpeningDirection,
) {
  if (!point) return { x: 0, y: 0 };
  const horizontal = direction === 'left' || direction === 'right';
  const delta = {
    left: bounds.left - point.x, right: point.x - bounds.right,
    up: bounds.top - point.y, down: point.y - bounds.bottom,
  }[direction];
  const cross = horizontal
    ? Math.max(bounds.top - point.y, point.y - bounds.bottom, 0)
    : Math.max(bounds.left - point.x, point.x - bounds.right, 0);
  return openingVector(direction, pullStrength(delta, cross));
}

export function useBottomPull(enabled: boolean, placed: PlacedLayout | null = null, direction: OpeningDirection = 'up', paused = false) {
  const shell = React.useRef<HTMLElement>(null);
  const pause = React.useRef(paused);
  pause.current = paused;
  const reduced = React.useSyncExternalStore(onCharacterMotionChange, isCharacterMotionReduced);
  React.useEffect(() => {
    const host = shell.current;
    const island = host?.querySelector<HTMLElement>('[data-island]');
    const layout = host?.parentElement;
    if (!host || !layout || !island || !enabled || reduced) return;
    let current = { x: 0, y: 0 };
    let frame = 0;
    let bounds: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
    const measure = () => {
      const parent = layout.getBoundingClientRect();
      const width = island.offsetWidth;
      const left = parent.left + (placed ? host.offsetLeft : (parent.width - width) / 2);
      const top = parent.top + host.offsetTop;
      bounds = { left, right: left + width, top, bottom: top + island.offsetHeight };
      refresh();
    };
    const read = () => {
      frame = 0;
      if (pause.current) return;
      const offset = placed ? pullTowardCursor(getCursor(), bounds, direction) : { x: 0, y: bottomPull(getCursor(), bounds) };
      if (offset.x === current.x && offset.y === current.y) return;
      current = offset;
      host.style.setProperty(placed ? '--wi-pull-y' : '--wi-bottom-pull', `${offset.y}px`);
      if (placed) host.style.setProperty('--wi-pull-x', `${offset.x}px`);
      window.dispatchEvent(new Event('woods-pull-rect'));
    };
    const refresh = () => { if (!frame) frame = requestAnimationFrame(read); };
    const unsubscribe = subscribeCursor(refresh);
    const observer = new ResizeObserver(measure);
    observer.observe(island);
    observer.observe(layout);
    measure();
    return () => {
      unsubscribe();
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      host.style.removeProperty('--wi-bottom-pull');
      host.style.removeProperty('--wi-pull-x');
      host.style.removeProperty('--wi-pull-y');
      if (current.x || current.y) window.dispatchEvent(new Event('woods-pull-rect'));
    };
  }, [enabled, reduced, placed, direction]);
  return shell;
}
