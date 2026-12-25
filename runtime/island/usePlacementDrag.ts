import { React } from '../react';
import { invoke } from '../ipc/client';

const HOLD_MS = 310;
const DRAG_THRESHOLD = 9;
const INTERACTIVE = 'button, a, input, textarea, select, [role="button"], [contenteditable="true"], [draggable="true"], [data-media-bar]';

export function usePlacementDrag(enabled: boolean, setPressing: (pressing: boolean) => void) {
  const press = React.useRef<{ id: number; x: number; y: number; grabX: number; grabY: number; timer: number; started: boolean } | null>(null);
  const skipClick = React.useRef(false);
  const stop = React.useCallback(() => {
    if (!press.current) return;
    window.clearTimeout(press.current.timer);
    press.current = null;
    setPressing(false);
  }, [setPressing]);
  React.useEffect(() => {
    const release = (event: PointerEvent) => {
      if (press.current?.id === event.pointerId) stop();
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      window.removeEventListener('blur', stop);
      stop();
    };
  }, [stop]);
  React.useEffect(() => { if (!enabled) stop(); }, [enabled, stop]);

  const start = () => {
    const pending = press.current;
    if (!pending || pending.started) return;
    pending.started = true;
    window.clearTimeout(pending.timer);
    skipClick.current = true;
    void invoke('island_placement_drag', { grabX: pending.grabX, grabY: pending.grabY }).then(started => {
      if (!started && press.current === pending) stop();
    }).catch(() => { if (press.current === pending) stop(); });
  };
  return {
    onPointerDownCapture(event: React.PointerEvent<HTMLElement>) {
      if (event.button !== 0 || !event.isPrimary) return;
      skipClick.current = false;
      if (!enabled || event.shiftKey || (event.target as Element).closest(INTERACTIVE)) return;
      stop();
      setPressing(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      press.current = { id: event.pointerId, x: event.screenX, y: event.screenY, grabX: event.clientX, grabY: event.clientY,
        timer: window.setTimeout(start, HOLD_MS), started: false };
    },
    onPointerMove(event: React.PointerEvent<HTMLElement>) {
      const pending = press.current;
      if (pending && pending.id === event.pointerId &&
        Math.hypot(event.screenX - pending.x, event.screenY - pending.y) >= DRAG_THRESHOLD) start();
    },
    onClickCapture(event: React.MouseEvent) {
      const target = event.target as Element;
      const flush = enabled && event.shiftKey && (!target.closest(INTERACTIVE) || target.closest('[data-compact-peek]'));
      if (!skipClick.current && !flush) return;
      skipClick.current = false;
      event.preventDefault();
      event.stopPropagation();
      if (flush) void invoke('island_placement_flush').catch(() => {});
    },
  };
}
