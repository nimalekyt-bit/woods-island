import { contourY, type LiquidContour } from "../characters/liquid-contour";
import { garlandPoints, garlandBrightness, garlandPerimeter } from "./garland";
import type { OpeningDirection } from '../island/placement';

const colors = ["#ff5a5a", "#ffd25a", "#5ae08a", "#5ab8ff", "#ff7ad8"];
const LEVELS = 12;
interface SpriteAtlas {
  canvas: HTMLCanvasElement;
  cell: number;
}
const cache = new Map<string, SpriteAtlas>();
function sprites(scale: number, onSnow = false): SpriteAtlas {
  const rasterScale = Math.round(scale * 100) / 100;
  const key = `${rasterScale}:${onSnow}`;
  const cached = cache.get(key);
  if (cached) return cached;
  // Pack all 5x12 lamp frames into ONE GPU canvas instead of 65 separate canvases.
  const cell = Math.ceil(22 * rasterScale);
  const ratio = cell / 22;
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = cell;
  const glowCtx = glowCanvas.getContext("2d")!;
  const atlas = document.createElement("canvas");
  atlas.width = cell * LEVELS;
  atlas.height = cell * colors.length;
  const ctx = atlas.getContext("2d")!;
  colors.forEach((color, colorIndex) => {
    glowCtx.setTransform(1, 0, 0, 1, 0, 0);
    glowCtx.clearRect(0, 0, cell, cell);
    glowCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const gradient = glowCtx.createRadialGradient(11, 11, 0, 11, 11, onSnow ? 9 : 11);
    gradient.addColorStop(0, color);
    if (onSnow) gradient.addColorStop(.48, `${color}80`);
    const rgb = parseInt(color.slice(1), 16);
    gradient.addColorStop(1, `rgba(${(rgb >> 16) & 255},${(rgb >> 8) & 255},${rgb & 255},0)`);
    glowCtx.globalAlpha = onSnow ? 0.48 : 0.65;
    glowCtx.fillStyle = gradient;
    glowCtx.fillRect(0, 0, 22, 22);
    glowCtx.globalAlpha = 1;
    glowCtx.fillStyle = color;
    glowCtx.beginPath();
    glowCtx.ellipse(11, 11, onSnow ? 2.55 : 2.2, onSnow ? 3.2 : 2.9, 0, 0, Math.PI * 2);
    glowCtx.fill();
    if (onSnow) {
      glowCtx.strokeStyle = "rgba(39,49,81,.54)";
      glowCtx.lineWidth = .65;
      glowCtx.stroke();
    }
    glowCtx.globalAlpha = 0.8;
    glowCtx.fillStyle = "#fff";
    glowCtx.beginPath();
    glowCtx.arc(10.4, 10.1, 0.7, 0, Math.PI * 2);
    glowCtx.fill();

    const oy = colorIndex * cell;
    for (let level = 0; level < LEVELS; level++) {
      const ox = level * cell;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(ratio, ratio);
      ctx.globalAlpha = onSnow ? .82 : .45;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(11, 11, onSnow ? 2.55 : 2.2, onSnow ? 3.2 : 2.9, 0, 0, Math.PI * 2);
      ctx.fill();
      if (onSnow) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(39,49,81,.42)";
        ctx.lineWidth = .65;
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = level / (LEVELS - 1);
      ctx.drawImage(glowCanvas, ox, oy);
      ctx.restore();
    }
  });
  const entry = { canvas: atlas, cell };
  if (cache.size >= 8) cache.delete(cache.keys().next().value!);
  cache.set(key, entry);
  return entry;
}
export function warmGarlandSprites(scale = Math.min(2, window.devicePixelRatio || 1)) {
  sprites(scale);
}
type GarlandMotion = { mode: string; time: number; music: number; still: boolean; beat: number };
function paintLamp(
  context: CanvasRenderingContext2D, atlas: SpriteAtlas, x: number, y: number, size: number, phase: number, motion: GarlandMotion,
) {
  const { mode, time, music, still, beat } = motion;
  const brightness = still ? 0.6 : garlandBrightness(mode, phase, time / 1000, music, beat);
  const color = (((phase + (mode === "music" ? beat : 0)) % colors.length) + colors.length) % colors.length;
  const level = Math.max(0, Math.min(LEVELS - 1, Math.round(brightness * (LEVELS - 1))));
  const cell = atlas.cell;
  context.drawImage(atlas.canvas, level * cell, color * cell, cell, cell, x - size / 2, y - size / 2, size, size);
}

export function paintPerimeterGarland(
  context: CanvasRenderingContext2D, span: number, depth: number, profile: LiquidContour | undefined,
  corner: number, direction: OpeningDirection, snow: boolean, scale: number, motion: GarlandMotion,
  connection: { open: boolean; inset: number; backCorner?: number } = { open: false, inset: 0 },
) {
  const perimeter = garlandPerimeter(span, depth, corner, profile, connection.open, connection.backCorner);
  const { length } = perimeter;
  const point = (distance: number) => {
    const p = perimeter.point(distance);
    return p.y < connection.inset ? { ...p, y: connection.inset } : p;
  };
  if (!(length > 4)) return;
  const spacing = profile ? Math.max(.65, Math.min(2, span / profile.points.length)) : 2;
  const steps = Math.ceil(length / spacing);
  const shoulder = Math.min(corner, depth / 2, span / 2) + 2;
  const buried = ({ x, y, wave }: ReturnType<typeof point>) => {
    if (!snow) return false;
    if (direction === 'up') return wave || y >= depth - shoulder;
    if (direction === 'down') return y <= Math.min(13, shoulder);
    return (direction === 'right' ? span - x : x) <= Math.min(14, shoulder * .65);
  };
  const seamOpacity = connection.backCorner === undefined ? 1 : Math.min(1, connection.backCorner / Math.max(1, corner));
  const seamDepth = Math.min(depth, 16);
  context.globalAlpha = 1;
  context.strokeStyle = 'rgba(38, 82, 48, .9)';
  if (seamOpacity < 1) {
    const wire = context.createLinearGradient(0, 0, 0, seamDepth);
    wire.addColorStop(0, `rgba(38, 82, 48, ${.9 * seamOpacity})`);
    wire.addColorStop(1, context.strokeStyle);
    context.strokeStyle = wire;
  }
  context.lineWidth = 1;
  context.lineCap = 'round';
  context.beginPath();
  let drawing = !buried(point(0)), continuous = drawing && !connection.open;
  if (drawing) {
    const { x, y } = point(0);
    context.moveTo(x, y);
  }
  for (let i = 0; i <= steps; i++) {
    const p = point(length * i / steps);
    if (buried(p)) {
      continuous = false;
      drawing = false;
    } else if (drawing) {
      context.lineTo(p.x, p.y);
    } else {
      context.moveTo(p.x, p.y);
      drawing = true;
    }
  }
  if (continuous) context.closePath();
  context.stroke();
  const atlas = sprites(scale);
  const snowyAtlas = snow ? sprites(scale, true) : atlas;
  const lamps = Math.max(4, Math.round(length / 15));
  for (let i = 0; i < lamps; i++) {
    const p = point(length * (i + .5) / lamps);
    if (seamOpacity < 1) context.globalAlpha = seamOpacity + (1 - seamOpacity) * Math.min(1, Math.max(0, p.y / seamDepth));
    paintLamp(context, buried(p) ? snowyAtlas : atlas, p.x, p.y, direction === 'up' ? 19 : 16, i, motion);
  }
  context.globalAlpha = 1;
}

export function paintGarland(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  capsule: boolean,
  profile: LiquidContour | undefined,
  mode: string,
  time: number,
  music: number,
  still: boolean,
  scale: number,
  corner?: number,
  beat = 0,
  snowyCap = false,
) {
  const points = garlandPoints(width, height, capsule, corner),
    atlas = sprites(scale);
  const snowAtlas = snowyCap && capsule ? sprites(scale, true) : null;
  const buried = (point: (typeof points)[number]) => snowAtlas !== null && point.crown;
  const y = (point: (typeof points)[number]) =>
    profile && point.bottom
      ? contourY(profile, point.x, width, height) + 9.5
      : point.y + (buried(point) ? 2.35 + .65 * Math.cos(point.phase * 1.8) : 0);
  context.globalAlpha = 1;
  context.strokeStyle = "rgba(34,74,44,.85)";
  context.lineWidth = 1;
  context.beginPath();
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (!previous) {
      context.moveTo(point.x, y(point));
      return;
    }
    // The snow covers the wire across the crown. Fade the transition by
    // ending each exposed run between the last side lamp and the first buried lamp.
    if (buried(previous) || buried(point)) {
      if (buried(previous) !== buried(point)) {
        const exposed = buried(previous) ? point : previous;
        const covered = buried(previous) ? previous : point;
        context.moveTo(exposed.x, y(exposed));
        context.quadraticCurveTo(
          exposed.x + (covered.x - exposed.x) * .29, y(exposed) + (y(covered) - y(exposed)) * .29 + .7,
          exposed.x + (covered.x - exposed.x) * .56, y(exposed) + (y(covered) - y(exposed)) * .56,
        );
      }
      context.moveTo(point.x, y(point));
      return;
    }
    if (profile && point.bottom && previous.bottom) {
      const steps = Math.ceil(Math.abs(point.x - previous.x) / 6);
      for (let step = 1; step < steps; step++) {
        const x = previous.x + ((point.x - previous.x) * step) / steps;
        context.lineTo(x, contourY(profile, x, width, height) + 9.5);
      }
      context.lineTo(point.x, y(point));
    } else
      context.quadraticCurveTo(
        (previous.x + point.x) / 2,
        (y(previous) + y(point)) / 2 + 1.6,
        point.x,
        y(point),
      );
  });
  if (capsule && !snowAtlas && points.length > 2) {
    const first=points[0],last=points[points.length-1];
    context.quadraticCurveTo((last.x+first.x)/2,(y(last)+y(first))/2+1.6,first.x,y(first));
  }
  context.stroke();
  const motion = { mode, time, music, still, beat };
  points.forEach((point) => {
    const onSnow = buried(point);
    const frame = onSnow ? snowAtlas! : atlas;
    const x = onSnow ? Math.max(-.7, Math.min(width + .7, point.x)) : point.x;
    paintLamp(context, frame, x, y(point), 22, point.phase, motion);
  });
  context.globalAlpha = 1;
}
