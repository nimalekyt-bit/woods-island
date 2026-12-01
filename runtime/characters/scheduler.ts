import type { CharacterMood } from './types';

export const STILL_INTERVAL_MS = 1e9;
export type AnimationSubscription = (() => void) & { refresh: () => void };

export interface CharacterSchedulerDependencies {
  requestFrame: (callback: (time: number) => void) => number;
  cancelFrame: (handle: number) => void;
  isHidden: () => boolean;
  onVisibilityChange: (callback: () => void) => () => void;
  scheduleDelay?: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancelDelay?: (handle: ReturnType<typeof setTimeout>) => void;
  now?: () => number;
}
interface Subscriber {
  frame: (time: number) => void;
  interval: () => number;
  last: number;
}

/** One RAF serves all animated characters, with the original per-view cadence. */
export function createCharacterScheduler(dependencies: CharacterSchedulerDependencies) {
  const subscribers = new Set<Subscriber>();
  const suspendReasons = new Set<string>();
  const suspendListeners = new Set<() => void>();
  let frameHandle: number | null = null;
  let delayHandle: ReturnType<typeof setTimeout> | null = null;
  let removeVisibilityListener: (() => void) | null = null;
  let disposed = false;

  const cancelDelay = () => {
    if (delayHandle !== null) {
      dependencies.cancelDelay?.(delayHandle);
      delayHandle = null;
    }
  };
  const cancel = () => {
    cancelDelay();
    if (frameHandle !== null) dependencies.cancelFrame(frameHandle);
    frameHandle = null;
  };
  function runnable() {
    if (disposed || dependencies.isHidden() || suspendReasons.size > 0) return false;
    for (const subscriber of subscribers) if (subscriber.interval() < STILL_INTERVAL_MS) return true;
    return false;
  }

  function scheduleNext(referenceTime?: number) {
    if (!runnable()) { cancel(); return; }
    if (frameHandle !== null) return;
    if (dependencies.scheduleDelay && dependencies.cancelDelay) {
      const current = referenceTime ?? dependencies.now?.() ?? performance.now();
      let minWait = Infinity;
      for (const subscriber of subscribers) {
        const every = subscriber.interval();
        if (every >= STILL_INTERVAL_MS) continue;
        if (every <= 20 || subscriber.last === 0) {
          minWait = 0;
          break;
        }
        const wait = subscriber.last + every - current;
        if (wait < minWait) minWait = wait;
      }
      if (minWait > 14 && Number.isFinite(minWait)) {
        if (delayHandle === null) {
          const delayMs = Math.max(1, Math.floor(minWait - 8));
          delayHandle = dependencies.scheduleDelay(() => {
            delayHandle = null;
            if (runnable() && frameHandle === null) {
              frameHandle = dependencies.requestFrame(tick);
            }
          }, delayMs);
        }
        return;
      }
      cancelDelay();
    }
    frameHandle = dependencies.requestFrame(tick);
  }
  function refresh() {
    scheduleNext();
  }
  function tick(time: number) {
    frameHandle = null;
    if (!runnable()) return;
    try {
      subscribers.forEach(subscriber => {
        const every = subscriber.interval();
        if (every < STILL_INTERVAL_MS && time - subscriber.last >= every - 2) {
          subscriber.last = time;
          subscriber.frame(time);
        }
      });
    } finally { scheduleNext(time); }
  }
  function subscribe(frame: Subscriber['frame'], interval: Subscriber['interval']): AnimationSubscription {
    const subscriber = { frame, interval, last: 0 };
    if (!disposed) {
      subscribers.add(subscriber);
      removeVisibilityListener ??= dependencies.onVisibilityChange(refresh);
      refresh();
    }
    const unsubscribe = () => {
      subscribers.delete(subscriber);
      if (subscribers.size === 0) {
        cancel();
        removeVisibilityListener?.();
        removeVisibilityListener = null;
      }
    };
    return Object.assign(unsubscribe, { refresh });
  }
  function suspend(reason: string, value: boolean) {
    const before = suspendReasons.size > 0;
    if (value) suspendReasons.add(reason); else suspendReasons.delete(reason);
    const after = suspendReasons.size > 0;
    refresh();
    if (before !== after) suspendListeners.forEach(listener => listener());
  }
  function isSuspended() {
    return suspendReasons.size > 0;
  }
  function onSuspendChange(listener: () => void) {
    suspendListeners.add(listener);
    return () => { suspendListeners.delete(listener); };
  }
  function dispose() {
    disposed = true;
    subscribers.clear();
    suspendReasons.clear();
    suspendListeners.clear();
    cancel();
    removeVisibilityListener?.();
    removeVisibilityListener = null;
  }
  function repaint(time: number) {
    if (disposed || dependencies.isHidden()) return;
    subscribers.forEach(subscriber => { subscriber.last = time; subscriber.frame(time); });
  }
  return { subscribe, suspend, isSuspended, onSuspendChange, refresh, repaint, dispose };
}

export function animationInterval(mood: CharacterMood, still = false): number {
  return still ? STILL_INTERVAL_MS : mood === 'sleep' ? 66 : mood === 'idle' ? 16 : 0;
}

const sharedScheduler = createCharacterScheduler({
  requestFrame: callback => requestAnimationFrame(callback),
  cancelFrame: handle => cancelAnimationFrame(handle),
  scheduleDelay: (callback, ms) => setTimeout(callback, ms),
  cancelDelay: handle => clearTimeout(handle),
  now: () => performance.now(),
  isHidden: () => typeof document !== 'undefined' && document.hidden,
  onVisibilityChange: callback => {
    if (typeof document === 'undefined') return () => {};
    document.addEventListener('visibilitychange', callback);
    return () => { document.removeEventListener('visibilitychange', callback); };
  },
});
export const subscribeAnimationFrames = sharedScheduler.subscribe;
export const suspendCharacterAnimations = sharedScheduler.suspend;
export const isCharacterAnimationSuspended = sharedScheduler.isSuspended;
export const onCharacterSuspendChange = sharedScheduler.onSuspendChange;
export const refreshCharacterScheduler = () => {
  sharedScheduler.repaint(performance.now());
  sharedScheduler.refresh();
};

export type CharacterMotionPreference = 'auto' | 'reduce' | 'full';
export function shouldReduceCharacterMotion(preference: CharacterMotionPreference, systemReduced: boolean) {
  return preference === 'reduce' || (preference === 'auto' && systemReduced);
}
const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let motionPreference: CharacterMotionPreference = 'auto';
let reducedMotion = shouldReduceCharacterMotion(motionPreference, motionQuery?.matches ?? false);
const motionListeners = new Set<() => void>();
export const isCharacterMotionReduced = () => reducedMotion;
export function onCharacterMotionChange(listener: () => void) {
  motionListeners.add(listener); return () => { motionListeners.delete(listener); };
}
function applyMotionPreference() {
  const next = shouldReduceCharacterMotion(motionPreference, motionQuery?.matches ?? false);
  if (next === reducedMotion) return;
  reducedMotion = next;
  sharedScheduler.suspend('reduced-motion', next);
  motionListeners.forEach(listener => listener());
  refreshCharacterScheduler();
}
export function setCharacterMotionPreference(preference: CharacterMotionPreference) {
  motionPreference = ['auto', 'reduce', 'full'].includes(preference) ? preference : 'auto';
  applyMotionPreference();
}
sharedScheduler.suspend('reduced-motion', reducedMotion);
motionQuery?.addEventListener('change', applyMotionPreference);
