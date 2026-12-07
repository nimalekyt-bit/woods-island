import { React } from '../react';
import type { CharacterDefinition } from './catalog';
import type { CharacterMood } from './types';
import { createCharacterPose, type PoseFrame } from './pose';
import { subscribeAnimationFrames, animationInterval, refreshCharacterScheduler } from './scheduler';
import { createSvg } from './drawings/helpers';
import { attachedCharacterLayout, attachedLegOffsets, attachedVisualInsets } from './attached-layout';
import { observeLiquidContour, readLiquidContour } from './liquid-contour';

export function AttachedCharacter({ definition, mood = 'idle', look = 0, face = true, still = false, mirrored = false, portrait = false }: {
  definition: CharacterDefinition; mood?: CharacterMood; look?: number; face?: boolean; still?: boolean; mirrored?: boolean; portrait?: boolean;
}) {
  const svg = React.useRef<SVGSVGElement>(null);
  const latest = React.useRef({ mood, look, face, still, mirrored, portrait });
  latest.current = { mood, look, face, still, mirrored, portrait };
  const redraw = React.useRef<(time: number) => void>();
  React.useEffect(() => {
    const element = svg.current, parent = element?.parentElement;
    if (!element || !parent || definition.kind !== 'attach' || !definition.puppet) return;
    const art = createSvg('g', {}, element);
    const frame = definition.puppet.create(art, 0);
    const animator = createCharacterPose(() => latest.current.still);
    const legs = definition.id === 'legs';
    let time = 0;
    let poseTime = -1;
    let lastPose: PoseFrame;
    let geometryKey = '';
    let bounds: DOMRect | undefined;
    const measureParent = { getBoundingClientRect: () => bounds ??= parent.getBoundingClientRect() };
    const paint = () => {
      bounds = undefined;
      const width = parseFloat(parent.style.width) || parent.clientWidth;
      const height = parseFloat(parent.style.height) || parent.clientHeight;
      const props = latest.current;
      if (poseTime !== time) {
        lastPose = animator.pose(time, props.mood, props.look, null, measureParent);
        poseTime = time;
      }
      const layout = attachedCharacterLayout(definition.id, width, height);
      const [tx, baseY] = layout.translate;
      const size = props.portrait && legs ? 0.8 : 1;
      const ty = baseY + 30 * (1 - size);
      const facing = props.mirrored ? -1 : 1;
      const { pose, t: elapsed, dt } = lastPose;
      let faceOffsetY: number | undefined;
      if (definition.face && props.face) {
        const slot = parent.querySelector('[data-attached-face-slot]');
        if (slot) {
          const rect = slot.getBoundingClientRect();
          faceOffsetY = (rect.top - measureParent.getBoundingClientRect().top + rect.height / 2 - ty) / size - 13;
        }
      }
      const legOffsetsY = legs ? attachedLegOffsets(width, height, size, facing, [
        parseFloat(parent.style.borderBottomLeftRadius) || 0,
        parseFloat(parent.style.borderBottomRightRadius) || 0,
      ], readLiquidContour(parent)) : undefined;
      const key = `${width}:${height}:${size}:${facing}`;
      if (geometryKey !== key) {
        geometryKey = key;
        const [x, y, w, h] = layout.viewBox;
        const extra = props.mirrored ? layout.width - width : 0;
        element.setAttribute('width', String(layout.width));
        element.setAttribute('height', String(layout.height));
        element.setAttribute('viewBox', [x - extra, y, w, h].join(' '));
        art.setAttribute('transform', `translate(${tx * facing},${ty}) scale(${facing * size},${size})`);
      }
      try { frame.draw({ ...pose, lx: pose.lx * facing, h: height, face: props.face, faceOffsetY, legOffsetsY }, time, elapsed, dt); } catch { /* Isolate drawing failures. */ }
    };
    let queued = false;
    let disposed = false;
    // The contour and pose can update in the same animation callback. Paint their
    // newest values together before the browser presents the frame.
    const requestPaint = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (!disposed) paint();
      });
    };
    const draw = (now: number) => {
      time = now;
      requestPaint();
    };
    draw(performance.now());
    redraw.current = draw;
    const stop = subscribeAnimationFrames(draw, () => latest.current.still ? Infinity : animationInterval(latest.current.mood));
    // The pill and its liquid edge can resize between animation frames. Repaint
    // the attachment immediately with the last gait, even in still mode.
    const sizeObserver = legs && typeof ResizeObserver === 'function' ? new ResizeObserver(requestPaint) : undefined;
    sizeObserver?.observe(parent);
    const unobserve = legs ? observeLiquidContour(parent, requestPaint) : undefined;
    return () => {
      disposed = true;
      redraw.current = undefined;
      stop();
      sizeObserver?.disconnect();
      unobserve?.();
      element.replaceChildren();
    };
  }, [definition]);
  React.useEffect(() => { redraw.current?.(performance.now()); refreshCharacterScheduler(); }, [mood, still, mirrored, portrait]);
  const insets = attachedVisualInsets(definition.id);
  return <svg ref={svg} data-character-art data-ink-art data-character={definition.id} data-character-mood={mood}
    data-attached-character data-attachment-right={mirrored ? 0 : insets.right}
    data-attachment-left={mirrored ? insets.right : 0} data-attachment-bottom={insets.bottom}
    style={mirrored ? { left: -insets.right } : undefined}
    className="pointer-events-none absolute top-0 left-0 overflow-visible" aria-hidden/>;
}
