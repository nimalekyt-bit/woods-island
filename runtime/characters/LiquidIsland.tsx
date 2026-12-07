import { React } from '../react';
import type { CharacterMood } from './types';
import { getCursor, subscribeCursor } from './cursor';
import { subscribeAnimationFrames } from './scheduler';
import { mountLiquidIsland, type LiquidAudio, type LiquidOptions } from './liquid';
import type { OpeningDirection } from '../island/placement';

export interface LiquidIslandProps {
  mood: CharacterMood; accent?: string | null; ears?: boolean; round?: boolean; rain?: boolean;
  tint?: string | null; scaled?: boolean; still?: boolean; readAudio: () => LiquidAudio;
  direction?: OpeningDirection;
  radius?: number;
  dragging?: boolean;
}
export function LiquidIsland({ mood, accent, ears = false, round = false, rain = false,
  tint = null, scaled = false, still = false, readAudio, direction, radius, dragging = false }: LiquidIslandProps) {
  const svg = React.useRef<SVGSVGElement>(null);
  const options = React.useRef<LiquidOptions>({ mood, accent, ears, round, rain, scaled, direction, radius, dragging });
  options.current = { mood, accent, ears, round, rain, scaled, direction, radius, dragging };
  const audio = React.useRef(readAudio); audio.current = readAudio;
  const fill = tint ? `color-mix(in srgb, ${tint} 30%, var(--color-island))` : 'var(--color-island)';
  const currentFill = React.useRef(fill); currentFill.current = fill;
  const engine = React.useRef<ReturnType<typeof mountLiquidIsland> | null>(null);
  React.useEffect(() => { engine.current?.updateFill(fill); }, [fill]);
  React.useEffect(() => { engine.current?.draw(performance.now()); }, [mood, accent, ears, round, rain, scaled, direction, radius]);
  React.useEffect(() => {
    const root = svg.current;
    if (!root?.parentElement) return;
    const mounted = mountLiquidIsland(root, {
      options: () => options.current, audio: () => audio.current(), cursor: getCursor,
    }, currentFill.current);
    engine.current = mounted;
    const effectiveInterval = () => {
      const base = mounted.interval();
      if (base === 16 && options.current.mood === 'idle' && !getCursor() && !options.current.rain) {
        return 42;
      }
      // Cap 144Hz+ monitors at smooth 60fps for the liquid wave so music/active
      // visualization doesn't burn 2.4x GPU/DWM compositing budget unnecessarily.
      return base === 0 ? 16 : base;
    };
    const unsubscribe = still ? null : subscribeAnimationFrames(mounted.draw, effectiveInterval);
    const stopCursor = still ? () => {} : subscribeCursor(() => {
      if (getCursor()) unsubscribe?.refresh();
    });
    return () => { stopCursor(); unsubscribe?.(); engine.current = null; mounted.dispose(); };
  }, [still]);
  return <svg ref={svg} data-character="liquid" data-character-mood={mood} className="pointer-events-none absolute top-0 left-0 overflow-visible" aria-hidden/>;
}
