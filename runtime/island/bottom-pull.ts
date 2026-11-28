import { React } from '../react';
import { getCursor, subscribeCursor } from '../characters/cursor';
import { isCharacterMotionReduced, onCharacterMotionChange } from '../characters/scheduler';

export function bottomPull(point: { x: number; y: number } | null, rect: Pick<DOMRect, 'left' | 'right' | 'top'>) {
  if (!point) return 0;
  const vertical = rect.top - point.y;
  const side = Math.max(rect.left - point.x, point.x - rect.right, 0);
  if (vertical < -14 || vertical > 100 || side > 42) return 0;
  const strength = 1 - Math.max(0, vertical) / 100;
  const inner = vertical < 0 ? 1 + vertical / 14 : 1;
  const lateral = 1 - side / 42;
  return -Math.round(20 * strength * strength * inner * lateral * lateral) / 4;
}

export function useBottomPull(enabled: boolean) {
  const shell = React.useRef<HTMLElement>(null);
  const reduced = React.useSyncExternalStore(onCharacterMotionChange, isCharacterMotionReduced);
  React.useEffect(() => {
    const host = shell.current;
    const island = host?.querySelector<HTMLElement>('[data-island]');
    const layout = host?.parentElement;
    if (!host || !layout || !island || !enabled || reduced) return;
    let current = 0;
    let frame = 0;
    let bounds: Pick<DOMRect, 'left' | 'right' | 'top'>;
    const measure = () => {
      const parent = layout.getBoundingClientRect();
      const width = island.offsetWidth;
      const left = parent.left + (parent.width - width) / 2;
      bounds = { left, right: left + width, top: parent.top + host.offsetTop };
      refresh();
    };
    const read = () => {
      frame = 0;
      const offset = bottomPull(getCursor(), bounds);
      if (offset === current) return;
      current = offset;
      host.style.setProperty('--wi-bottom-pull', `${offset}px`);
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
      if (current) window.dispatchEvent(new Event('woods-pull-rect'));
    };
  }, [enabled, reduced]);
  return shell;
}
