import { publishLiquidContour, clearLiquidContour } from './liquid-contour';
import { liquidSpectrumBands } from '../media/spectrum-state';
import type { CharacterMood } from './types';
import type { OpeningDirection } from '../island/placement';
import { advanceLiquidWave, createEnvelope, gaussian, liquidBottomAt, LIQUID_POINTS,
  smoothLiquidPath, updateEnvelope, liquidAxis, type LiquidPoint } from './liquid-geometry';

export interface LiquidOptions {
  mood: CharacterMood; accent?: string | null; ears: boolean; round: boolean; rain: boolean; scaled: boolean;
  /** False retains the historical sampled-corner geometry for reference fixtures. */
  smoothCorners?: boolean;
  direction?: OpeningDirection;
  radius?: number;
  dragging?: boolean;
}
export interface LiquidAudio {
  level: number; bands: readonly number[]; bandsAt: number; liquidSpectrum: boolean;
}
export const LIQUID_SPECTRUM_BOTTOM = 36;
export interface LiquidPorts {
  options: () => LiquidOptions;
  audio: () => LiquidAudio;
  cursor: () => { x: number; y: number } | null;
  now?: () => number;
  random?: () => number;
}
interface Drop {
  x: number; y: number; vy: number; r: number; g: SVGGElement;
  age: number; mode: 'fall' | 'orbit' | 'home';
}
const measuredIslands = new Set<() => void>();
export function measureLiquidIslands() { measuredIslands.forEach(measure => measure()); }
const rimColors: Record<CharacterMood, string> = {
  idle: 'var(--liquid-rim, rgb(255 255 255 / 0.22))', music: '#F0997B', think: '#AFA9EC',
  happy: '#97C459', attn: '#EF9F27', sad: '#ff6b6b', eat: '#85B7EB', sleep: '#5F5E5A',
};
const namespace = 'http://www.w3.org/2000/svg';
const taperWeights = Array.from({ length: LIQUID_POINTS }, (_, index) => Math.sin(Math.PI * index / 89) ** 0.7);
function element<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string>, parent: SVGElement): SVGElementTagNameMap[K] {
  const node = document.createElementNS(namespace, tag);
  for (const name in attributes) node.setAttribute(name, attributes[name]);
  parent.appendChild(node);
  return node;
}

/** Each mounted island owns its arrays and SVG nodes; frame updates mutate them. */
export function mountLiquidIsland(svg: SVGSVGElement, ports: LiquidPorts, initialFill: string) {
  const parent = svg.parentElement;
  if (!parent) throw new Error('Liquid island needs a parent');
  const contourOwner = parent.closest('[data-island]') ?? parent;
  const now = ports.now ?? (() => performance.now()), random = ports.random ?? Math.random;
  const dropLayer = element('g', {}, svg);
  const gradientId = `liquid-${random().toString(36).slice(2)}`;
  const gradient = element('linearGradient', { id: gradientId, gradientUnits: 'userSpaceOnUse', x1: '0', x2: '0', y1: '0', y2: '30' }, svg);
  const stop = (offset: string, color: string) => {
    const node = element('stop', { offset }, gradient);
    node.style.stopColor = color;
    node.style.transition = 'stop-color 0.45s ease';
    return node;
  };
  stop('0.35', 'var(--color-island)');
  const tintStop = stop('1', initialFill);
  const body = element('path', {}, svg);
  body.style.fill = `url(#${gradientId})`; body.style.stroke = 'var(--island-edge, transparent)';
  const rim = element('path', { fill: 'none', 'stroke-width': '1.8', 'stroke-linecap': 'round' }, svg);
  let halo: SVGPathElement | null = null;
  const displacement = new Float32Array(LIQUID_POINTS), velocity = new Float32Array(LIQUID_POINTS), target = new Float32Array(LIQUID_POINTS);
  let width = 150, height = 30, previousHeight = 30, previousWidth = 150, previousHeightVelocity = 0;
  let resizeUntil = 0, mood = ports.options().mood, moodSince = now(), lastFrame = 0;
  let happyDrop = false, eaten = false, lastIdleImpulse = 0, lastRainDrop = 0;
  let shrinking = false, collapsedAt = -1e9, thinkingDrop: Drop | null = null;
  let drops: Drop[] = [];
  const envelope = createEnvelope();
  const spikeStrengths = new Float32Array(Math.ceil(LIQUID_POINTS / 7)).fill(1);
  const bandLevels = new Float32Array(spikeStrengths.length);
  const measuredLobes = new Float32Array(spikeStrengths.length);
  let spectrumBlend = 0, sidePeak = 0.24;
  let audioWeight = mood === 'music' ? 1 : 0, publishedAudioWeight = -1;
  let animatedRadius: number | undefined, joinedRadius = 0, earScale = 1;
  const radius = () => Math.min(width / 2, height / 2, animatedRadius ?? (height > 60 ? 32 : 26));
  const bottomAt = (x: number) => liquidBottomAt(x, width, height, radius());
  const smoothCorners = () => ports.options().smoothCorners !== false;
  const xAt = (index: number) => smoothCorners() ? -width / 2 + radius() + index / 89 * (width - 2 * radius()) : -width / 2 + index / 89 * width;
  const impulse = (x: number, strength: number, spread: number) => {
    for (let index = 0; index < LIQUID_POINTS; index++) velocity[index] += strength * gaussian((xAt(index) - x) / spread) * taperWeights[index];
  };
  const createDrop = (x: number, y: number, vy: number, r: number): Drop => {
    const group = element('g', {}, dropLayer);
    const circle = element('circle', { r: String(r) }, group);
    circle.style.fill = 'var(--color-island)'; circle.style.stroke = 'var(--island-edge, transparent)';
    element('circle', { r: String(Math.max(1, r * 0.28)), cx: String(-r * 0.35), cy: String(-r * 0.35), fill: '#FFFFFF', opacity: '0.4' }, group);
    const drop: Drop = { x, y, vy, r, g: group, age: 0, mode: 'fall' };
    drops.push(drop); return drop;
  };
  let svgWidthAttr = '', svgHeightAttr = '', svgViewBoxAttr = '';
  let direction: OpeningDirection = 'down', axis = liquidAxis(direction, 150, 30);
  let axisWidth = 150, axisHeight = 30;
  const measure = (options: LiquidOptions, bounds?: DOMRect) => {
    const style = options.scaled ? getComputedStyle(parent) : options.direction ? parent.style : null;
    let actualWidth = parseFloat(style?.width ?? '');
    let actualHeight = parseFloat(style?.height ?? '');
    if (!actualWidth || !actualHeight) {
      const rect = bounds ?? parent.getBoundingClientRect();
      actualWidth ||= rect.width;
      actualHeight ||= rect.height;
    }
    const nextDirection = options.direction ?? 'down';
    // Read an inward corner while the shape is springing.
    const key = nextDirection === 'up' ? 'borderTopLeftRadius'
      : nextDirection === 'left' ? 'borderBottomLeftRadius' : 'borderBottomRightRadius';
    const corner = parseFloat(parent.style?.[key] ?? '');
    animatedRadius = options.radius === undefined ? undefined : Number.isFinite(corner) ? corner : options.radius;
    const bottomNotch = nextDirection === 'up' && options.ears;
    const ears = bottomNotch ? parseFloat(parent.style.getPropertyValue('--wi-notch-ears')) : NaN;
    earScale = Number.isFinite(ears) ? ears : 1;
    joinedRadius = bottomNotch ? parseFloat(parent.style.borderBottomLeftRadius) || 0 : 0;
    const lateral = nextDirection === 'left' || nextDirection === 'right';
    width = lateral ? actualHeight : actualWidth;
    height = lateral ? actualWidth : actualHeight;
    const turned = direction !== nextDirection;
    if (turned) {
      direction = nextDirection;
      displacement.fill(0); velocity.fill(0);
      previousWidth = width; previousHeight = height;
      clearLiquidContour(contourOwner);
      lastBodyD = '';
    }
    if (!svgViewBoxAttr || turned || axisWidth !== actualWidth || axisHeight !== actualHeight) {
      axisWidth = actualWidth; axisHeight = actualHeight;
      if (turned || direction !== 'down') {
        axis = liquidAxis(direction, actualWidth, actualHeight);
        svg.style.transform = direction === 'down' ? '' : `matrix(${axis.matrix.join(',')})`;
        svg.style.transformOrigin = direction === 'down' ? '' : '0 0';
        svg.dataset.liquidAxis = direction;
      }
      const nextW = width.toFixed(2);
      const nextH = (height + 120).toFixed(1);
      const nextVb = `${(-width / 2).toFixed(2)} 0 ${nextW} ${nextH}`;
      if (nextW !== svgWidthAttr) { svg.setAttribute('width', nextW); svgWidthAttr = nextW; }
      if (nextH !== svgHeightAttr) { svg.setAttribute('height', nextH); svgHeightAttr = nextH; }
      if (nextVb !== svgViewBoxAttr) { svg.setAttribute('viewBox', nextVb); svgViewBoxAttr = nextVb; }
    }
  };
  const clip = parent.querySelector<HTMLElement>(':scope > [data-liquid-clip]');
  const squash = clip?.querySelector<HTMLElement>(':scope > [data-liquid-squash]') ?? null;
  let clipApplied = false, squashApplied = false, gradientHeight = 30;
  let lastBodyD = '', lastRimD = '', lastRimStroke = '', lastRimOpacity = '', lastSideSpectrum = false;
  const applyContentShape = (points: LiquidPoint[], halfWidth: number, sideHeight: number) => {
    if (!clip) return;
    let upward = 0, center = 0, count = 0;
    for (let index = 0; index < LIQUID_POINTS; index++) {
      upward = Math.max(upward, -displacement[index]);
      if (index > LIQUID_POINTS * 0.15 && index < LIQUID_POINTS * 0.85) { center += displacement[index]; count++; }
    }
    center /= count;
    if (upward > 5 && direction !== 'down') {
      const outline: LiquidPoint[] = [[0, 0], [width, 0], [width, height],
        ...points.slice().reverse().map(([x, y]): LiquidPoint => [x + halfWidth, y]), [0, height]];
      clip.style.clipPath = `polygon(${outline.map(([u, v]) => axis.point(u, v).map(n => `${n.toFixed(1)}px`).join(' ')).join(',')})`;
      clipApplied = true;
    } else if (upward > 5) {
      const path = smoothLiquidPath(points.map(([x, y]): LiquidPoint => [x + halfWidth, y]).reverse());
      const r = radius();
      clip.style.clipPath = smoothCorners()
        ? `path("M0,0 H${(2 * halfWidth).toFixed(1)} L${(2 * halfWidth).toFixed(1)},${sideHeight.toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${(2 * halfWidth - r).toFixed(1)},${height.toFixed(1)} L${path} A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 0,${sideHeight.toFixed(1)} Z")`
        : `path("M0,0 H${(2 * halfWidth).toFixed(1)} L${(2 * halfWidth).toFixed(1)},${sideHeight.toFixed(1)} L${path} L0,${sideHeight.toFixed(1)} Z")`;
      clipApplied = true;
    } else if (clipApplied) { clip.style.clipPath = ''; clipApplied = false; }
    if (!squash) return;
    const narrow = Math.max(0, Math.min(1, (90 - height) / 42));
    const depression = center < -3 ? center * Math.min(1, (-center - 3) / 4) : 0;
    const scale = depression < 0 && narrow > 0 ? 1 + depression / Math.max(height, 1) * narrow : 1;
    if (scale < 1) {
      const axis = direction === 'left' || direction === 'right' ? 'X' : 'Y';
      squash.style.transform = `scale${axis}(${scale.toFixed(3)})`; squashApplied = true;
    }
    else if (squashApplied) { squash.style.transform = ''; squashApplied = false; }
  };
  const renderShape = () => {
    const points: LiquidPoint[] = [];
    for (let index = 0; index < LIQUID_POINTS; index++) { const x = xAt(index); points.push([x, bottomAt(x) + displacement[index]]); }
    const curveRadius = radius(), halfWidth = width / 2, sideHeight = Math.max(0, height - curveRadius);
    const options = ports.options();
    const ears = options.ears ? Math.min(14, sideHeight) * earScale : 0;
    const round = ears === 0 ? (options.round ? curveRadius : Math.min(curveRadius, joinedRadius)) : 0;
    const top = options.ears ? -Number((2 * earScale).toFixed(2)) : 0;
    const format = (value: number) => value.toFixed(2);
    const nextBodyD = `M${format(-halfWidth - ears + round)},${top} H${format(halfWidth + ears - round)}`
      + (top < 0 ? ' V0' : '')
      + (ears > 0 ? ` A${format(ears)},${format(ears)} 0 0 0 ${format(halfWidth)},${format(ears)}` : '')
      + (round > 0 ? ` A${format(round)},${format(round)} 0 0 1 ${format(halfWidth)},${format(round)}` : '')
      + (smoothCorners()
        ? ` L${format(halfWidth)},${format(sideHeight)} A${format(curveRadius)},${format(curveRadius)} 0 0 1 ${format(halfWidth - curveRadius)},${format(height)} L${smoothLiquidPath(points.slice().reverse())} A${format(curveRadius)},${format(curveRadius)} 0 0 1 ${format(-halfWidth)},${format(sideHeight)}`
        : ` L${format(halfWidth)},${format(sideHeight)} L${smoothLiquidPath(points.slice().reverse())} L${format(-halfWidth)},${format(sideHeight)}`)
      + (ears > 0 ? ` L${format(-halfWidth)},${format(ears)} A${format(ears)},${format(ears)} 0 0 0 ${format(-halfWidth - ears)},0` : '')
      + (round > 0 ? ` L${format(-halfWidth)},${format(round)} A${format(round)},${format(round)} 0 0 1 ${format(-halfWidth + round)},0` : '') + ' Z';
    const weight = direction === 'up' ? Math.round(audioWeight * 20) / 20 : 0;
    if (nextBodyD !== lastBodyD || weight !== publishedAudioWeight) {
      body.setAttribute('d', nextBodyD); lastBodyD = nextBodyD;
      publishedAudioWeight = weight;
      publishLiquidContour(contourOwner, { width, height, points, direction, audioWeight: weight, quadratic: true, radius: curveRadius });
    }
    const nextRimD = 'M' + smoothLiquidPath(points.slice(4, 86).map(([x, y]): LiquidPoint => [x, y - 2.2]));
    if (nextRimD !== lastRimD) { rim.setAttribute('d', nextRimD); lastRimD = nextRimD; }
    if (height !== gradientHeight) { gradient.setAttribute('y2', format(height)); gradientHeight = height; }
    applyContentShape(points, halfWidth, sideHeight);
  };
  const draw = (timeMs: number) => {
    const dt = Math.min(0.05, lastFrame ? (timeMs - lastFrame) / 1e3 : 0.016); lastFrame = timeMs;
    const options = ports.options(), nextMood = options.mood;
    if (nextMood !== mood) {
      mood = nextMood; moodSince = timeMs; happyDrop = eaten = false;
      if (mood === 'music') impulse(0, -120, 80);
    }
    // The audio contour keeps ringing briefly after playback stops.
    audioWeight = mood === 'music' ? 1 : Math.max(0, audioWeight - dt * 1.65);
    const cursor = options.dragging ? null : ports.cursor();
    const bounds = cursor && (options.direction || !contourOwner.closest('[data-island-layout="bottom"]'))
      ? parent.getBoundingClientRect() : undefined;
    const elapsed = timeMs - moodSince;
    measure(options, bounds);
    const heightVelocity = (height - previousHeight) / Math.max(dt, 0.004);
    if (!shrinking && heightVelocity < -300 && height < previousHeight) shrinking = true;
    else if (shrinking && heightVelocity > -40) { shrinking = false; collapsedAt = height < 70 ? timeMs : timeMs - 620 * 0.45; }
    const recovering = shrinking || timeMs - collapsedAt < 620;
    const restored = shrinking ? 0 : Math.min(1, Math.max(0, (timeMs - collapsedAt - 620 * 0.45) / (620 * 0.55)));
    const sizeImpulse = Math.max(-140, Math.min(140, -(heightVelocity - previousHeightVelocity) * 0.45));
    if (Math.abs(sizeImpulse) > 0.5) for (let index = 1; index < 89; index++) velocity[index] += sizeImpulse * taperWeights[index];
    if (Math.abs(height - previousHeight) > 0.3 || Math.abs(width - previousWidth) > 0.3) resizeUntil = timeMs + 400;
    previousHeightVelocity = heightVelocity; previousHeight = height; previousWidth = width;
    let volumeEnvelope = 0, heard = 0;
    const audio = ports.audio();
    if (mood === 'music') {
      const signal = updateEnvelope(envelope, audio.level, timeMs, dt); volumeEnvelope = signal.env; heard = signal.heard;
      if (signal.hit) for (let index = 0; index < spikeStrengths.length; index++) spikeStrengths[index] = 0.5 + 0.5 * random();
    }
    const bands = liquidSpectrumBands(audio, mood === 'music', now());
    const islandSpectrum = smoothCorners() && mood === 'music' && audio.liquidSpectrum;
    spectrumBlend += (+!!bands - spectrumBlend) * (1 - Math.exp(-dt / 0.2));
    let strongestLobe = 0;
    for (let index = 0; index < bandLevels.length; index++) {
      let level = 0;
      if (bands) {
        const exponent = islandSpectrum ? 1.15 : 1.2;
        const position = bandLevels.length > 1 ? (index / (bandLevels.length - 1)) ** exponent * (bands.length - 1) : 0;
        const low = Math.floor(position), high = Math.min(bands.length - 1, low + 1);
        level = bands[low] + (bands[high] - bands[low]) * (position - low);
      }
      const response = level > bandLevels[index] ? 0.02 : islandSpectrum ? 0.1 : 0.11;
      bandLevels[index] += (level - bandLevels[index]) * (1 - Math.exp(-dt / response));
      if (islandSpectrum) {
        const shaped = Math.min(1, Math.max(0, bandLevels[index]) ** 1.3);
        measuredLobes[index] = shaped;
        if (shaped > strongestLobe) strongestLobe = shaped;
      }
    }
    const lateral = direction === 'left' || direction === 'right';
    const sideSpectrum = lateral && mood === 'music';
    sidePeak = Math.max(0.24, strongestLobe, sidePeak * Math.exp(-dt / 0.9));
    const sideLobes = Math.max(4, Math.min(9, Math.round((width - 2 * radius()) / 13)));
    const musicDepth = lateral ? Math.min(16, height * 0.33) : Math.min(30, height * 0.9);
    const measuredDepth = lateral ? Math.min(19, height * 0.4) : Math.min(32, height * 0.92);
    const activeFloor = islandSpectrum ? 0.08 * Math.min(1, strongestLobe * 4) : 0;
    const beat = mood === 'music' ? 0.25 + 0.75 * Math.max(0, Math.sin(timeMs / 545 * Math.PI)) ** 2 : 0;
    const envelopeLevel = beat + (volumeEnvelope - beat) * heard;
    let pointer: readonly [number, number] | null = null;
    if (cursor && bounds) {
      const sx = options.direction && bounds.width > 0 ? axisWidth / bounds.width : 1;
      const sy = options.direction && bounds.height > 0 ? axisHeight / bounds.height : 1;
      pointer = axis.cursor((cursor.x - bounds.left) * sx, (cursor.y - bounds.top) * sy);
    }
    for (let index = 0; index < LIQUID_POINTS; index++) {
      const x = xAt(index), taper = taperWeights[index];
      let amplitude = 0;
      if (mood === 'idle') amplitude = 2.5 * Math.sin(index * 0.12 + timeMs / 1100);
      if (mood === 'music') {
        const phase = index / (LIQUID_POINTS - 1) * (sideLobes - 1);
        const lobe = Math.round(phase);
        const bandIndex = lateral ? Math.round(lobe * (bandLevels.length - 1) / (sideLobes - 1)) : Math.floor(index / 7);
        const variation = 1 + (spikeStrengths[bandIndex] - 1) * heard;
        const offset = index % 7 - 3, spike = Math.max(0, 1 - Math.abs(offset) / 3.5);
        const shoulder = lateral ? (0.5 + 0.5 * Math.cos(2 * Math.PI * (phase - lobe))) ** 0.9 : spike * spike;
        const signal = envelopeLevel * variation;
        const edgeDistance = Math.min(index, 89 - index) - 4;
        const edge = Math.max(0, Math.min(1, edgeDistance / 6)), smoothEdge = edge * edge * (3 - 2 * edge);
        if (islandSpectrum) {
          // Match Island's sleek quadratic spike profile while settling cleanly to zero in silence.
          const band = measuredLobes[bandIndex];
          const liveLobe = activeFloor + (1 - activeFloor) * (lateral ? Math.min(1, band / sidePeak) : band);
          const combined = signal + (liveLobe - signal) * spectrumBlend;
          amplitude = measuredDepth * combined * shoulder * (1 + (smoothEdge - 1) * spectrumBlend);
        } else {
          const combined = signal + (0.1 + 0.9 * bandLevels[bandIndex] - signal) * spectrumBlend;
          amplitude = musicDepth * combined * shoulder * (1 + (smoothEdge - 1) * spectrumBlend);
        }
      }
      if (mood === 'think') amplitude = 4 * Math.sin(index * 0.32 - timeMs / 130);
      if (mood === 'happy') amplitude = elapsed < 520 ? 18 * Math.min(1, elapsed / 520) * gaussian(x / 26) : 0;
      if (mood === 'attn' || mood === 'sad') {
        const offset = index % 5 - 2, spike = Math.max(0, 1 - Math.abs(offset) / 2.5);
        amplitude = (10 + 3 * Math.sin(timeMs / 30 + index)) * spike * spike;
      }
      if (mood === 'eat') amplitude = elapsed < 700 ? 12 * Math.min(1, elapsed / 700) * gaussian(x / 24) : 0;
      if (mood === 'sleep') amplitude = 10 * taper ** 2 + 1.2 * Math.sin(timeMs / 1500);
      if (pointer && mood !== 'sleep' && pointer[1] > height * 0.6 && Math.abs(pointer[0] - width / 2) < width / 2 + 60)
        amplitude += (lateral ? 14 : 22) * Math.exp(-Math.max(0, pointer[1] - height) / 140) * gaussian((x - pointer[0] + width / 2) / 40);
      target[index] = amplitude * taper * restored;
    }
    const spiky = !recovering && (mood === 'music' || mood === 'attn' || mood === 'sad');
    advanceLiquidWave(displacement, velocity, target, height, dt, spiky ? 80 : 700, spiky ? 420 : mood === 'sleep' ? 40 : 70, spiky ? 30 : 6);
    if (mood === 'happy' && elapsed >= 520 && !happyDrop) {
      happyDrop = true; createDrop(0, height + 12, 40, Math.min(7, height * 0.22)); impulse(0, -240, 20);
    }
    if (mood === 'eat' && elapsed >= 700 && !eaten) { eaten = true; impulse(0, -360, 22); }
    if (mood === 'idle' && timeMs - lastIdleImpulse > 3600) { lastIdleImpulse = timeMs; impulse((random() - 0.5) * width * 0.6, -120, 16); }
    if (mood === 'idle' && options.rain && timeMs - lastRainDrop > 1500 + random() * 900) {
      lastRainDrop = timeMs; createDrop((random() - 0.5) * width * 0.7, height + 4, 26, 2.3);
    }
    if (mood === 'think' && !thinkingDrop) { thinkingDrop = createDrop(0, height + 20, 0, 4); thinkingDrop.mode = 'orbit'; }
    else if (mood !== 'think' && thinkingDrop) { thinkingDrop.mode = 'home'; thinkingDrop = null; }
    drops = drops.filter(drop => {
      drop.age += dt;
      if (drop.mode === 'orbit') { const phase = timeMs / 650; drop.x = Math.cos(phase) * width * 0.32; drop.y = height + 20 + Math.sin(phase * 2) * 6; }
      else if (drop.mode === 'fall') {
        drop.vy += 520 * dt; drop.y += drop.vy * dt;
        if (mood === 'happy' && drop.age > 0.5) drop.mode = 'home';
        if (drop.r < 4) drop.g.setAttribute('opacity', Math.max(0, 1 - drop.age / 1.3).toFixed(2));
        if ((drop.r < 4 && drop.age > 1.3) || drop.y > height + 120 || drop.age > 3) { drop.g.remove(); return false; }
      } else {
        drop.vy += (-60 * (drop.y - (bottomAt(drop.x) - 2)) - 5 * drop.vy) * dt;
        drop.y += drop.vy * dt;
        if (drop.y < bottomAt(drop.x) + drop.r * 0.6 || drop.age > 4) { impulse(drop.x, -300, 18); drop.g.remove(); return false; }
      }
      drop.g.setAttribute('transform', `translate(${drop.x.toFixed(1)},${drop.y.toFixed(1)})`); return true;
    });
    renderShape();
    const tone = mood === 'music' && options.accent ? options.accent : rimColors[mood];
    const nextStroke = sideSpectrum ? `color-mix(in srgb, ${tone} 82%, #ffe9d7)` : tone;
    if (nextStroke !== lastRimStroke) { rim.style.stroke = nextStroke; lastRimStroke = nextStroke; }
    if (sideSpectrum !== lastSideSpectrum) {
      rim.setAttribute('stroke-width', sideSpectrum ? '1.45' : '1.8');
      lastSideSpectrum = sideSpectrum;
      if (!sideSpectrum) { halo?.remove(); halo = null; }
    }
    if (sideSpectrum) {
      halo ??= element('path', { fill: 'none', 'stroke-width': '3.5', 'stroke-linecap': 'round',
        'data-side-spectrum': '', opacity: '0.17' }, svg);
      if (halo.style.stroke !== tone) halo.style.stroke = tone;
      if (halo.getAttribute('d') !== lastRimD) halo.setAttribute('d', lastRimD);
    }
    const nextOpacity = sideSpectrum ? '0.85' : mood === 'sleep' ? '0.35' : mood === 'attn' ? (0.5 + 0.4 * Math.abs(Math.sin(timeMs / 120))).toFixed(2) : '0.75';
    if (nextOpacity !== lastRimOpacity) { rim.setAttribute('opacity', nextOpacity); lastRimOpacity = nextOpacity; }
  };
  const measureChanged = () => {
    const beforeWidth = width, beforeHeight = height, beforeRadius = radius();
    const beforeJoinedRadius = joinedRadius, beforeEarScale = earScale;
    measure(ports.options());
    if (width !== beforeWidth || height !== beforeHeight || radius() !== beforeRadius ||
        joinedRadius !== beforeJoinedRadius || earScale !== beforeEarScale) renderShape();
  };
  measuredIslands.add(measureChanged);
  draw(now());
  return {
    draw,
    updateFill(fill: string) { tintStop.style.stopColor = fill; },
    interval() { return now() < resizeUntil ? 0 : ports.options().mood === 'sleep' ? 50 : ports.options().mood === 'idle' ? 16 : 0; },
    dispose() { measuredIslands.delete(measureChanged); clearLiquidContour(contourOwner); svg.replaceChildren(); if (clip) clip.style.clipPath = ''; if (squash) squash.style.transform = ''; },
  };
}
