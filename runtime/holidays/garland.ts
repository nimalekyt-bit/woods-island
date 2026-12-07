import { contourY, type LiquidContour } from '../characters/liquid-contour';

export interface GarlandPoint {
  x: number;
  y: number;
  bottom: boolean;
  crown: boolean;
  phase: number;
}

/** Sample the rounded edge at a constant distance, including sides and capsule top. */
export function garlandPoints(
  width: number,
  height: number,
  capsule: boolean,
  corner = Math.min(height / 2, height > 60 ? 32 : 26),
): GarlandPoint[] {
  const radius = Math.max(0, Math.min(corner, width / 2, height / (capsule ? 2 : 1)));
  if (!(radius > 0)) return [];
  const straight = Math.max(0, width / 2 - radius);
  const arc = (Math.PI * radius) / 2;
  const side = Math.max(0, capsule ? height - 2 * radius : height - radius);
  const half = capsule ? 2 * straight + 2 * arc + side : straight + arc + Math.max(0, height - radius - 4);
  const points: GarlandPoint[] = [];
  for (
    let distance = 0, phase = 0;
    distance <= half + 0.01;
    distance += 15, phase++
  ) {
    let x = width / 2,
      y = height,
      nx = 0, ny = 1,
      bottom = false,
      crown = false,
      remaining = distance;
    if (remaining <= straight) {
      x += remaining;
      bottom = true;
    } else if ((remaining -= straight) <= arc) {
      const angle = Math.PI / 2 - remaining / radius;
      nx = Math.cos(angle); ny = Math.sin(angle);
      x = width - radius + nx * radius;
      y = height - radius + ny * radius;
    } else if ((remaining -= arc) <= side) {
      x = width;
      y = height - radius - remaining;
      nx = 1; ny = 0;
    } else if (!capsule) break;
    else if ((remaining -= side) <= arc) {
      crown = true;
      const angle = -remaining / radius;
      nx = Math.cos(angle); ny = Math.sin(angle);
      x = width - radius + nx * radius;
      y = radius + ny * radius;
    } else {
      crown = true;
      x = width - radius - (remaining - arc);
      y = 0;
      nx = 0; ny = -1;
    }
    x += nx * 2.5; y += 7 + ny * 2.5;
    points.push({ x, y, bottom, crown, phase });
    if (phase && !(capsule && half - distance < 15 * .45))
      points.push({ x: width - x, y, bottom, crown, phase: -phase });
  }
  return points.sort((a, b) => a.phase - b.phase);
}

interface PerimeterPoint { x: number; y: number; wave?: boolean }

/** Use the nominal perimeter for bulb spacing and the rendered curve for the moving edge. */
export function garlandPerimeter(width: number, height: number, corner: number, profile?: LiquidContour, open = false, backCorner = corner) {
  const r = Math.max(0, Math.min(corner, width / 2, height / 2));
  const back = Math.max(0, Math.min(backCorner, width / 2, height / 2));
  const w = width - 2 * r, h = height - r - back;
  const quarter = Math.PI / 2, arc = quarter * r;
  const round = (x: number, y: number, angle: number, radius = r) => (step: number): PerimeterPoint => ({
    x: x + radius * Math.cos(angle - step * quarter),
    y: y + radius * Math.sin(angle - step * quarter),
  });
  type Segment = { length: number; at: (t: number) => PerimeterPoint };
  const outer: Segment[] = [
    { length: w, at: (t) => {
      const x = r + t * w;
      return { x, y: profile ? contourY(profile, x, width, height) : height, wave: true };
    } },
    { length: arc, at: round(width - r, height - r, quarter) },
  ];
  const near = Math.min(14, Math.max(0, height - r - 2));
  const side = Math.max(0, height - r - near);
  const leftCorner = { length: arc, at: round(r, height - r, -Math.PI) };
  const segments: Segment[] = open ? [
    { length: side, at: t => ({ x: 0, y: near + t * side }) },
    leftCorner,
    ...outer,
    { length: side, at: t => ({ x: width, y: height - r - t * side }) },
  ] : [
    ...outer,
    { length: h, at: t => ({ x: width, y: height - r - t * h }) },
    { length: quarter * back, at: round(width - back, back, 0, back) },
    { length: width - 2 * back, at: t => ({ x: width - back - t * (width - 2 * back), y: 0 }) },
    { length: quarter * back, at: round(back, back, -quarter, back) },
    { length: h, at: t => ({ x: 0, y: back + t * h }) },
    leftCorner,
  ];
  const length = segments.reduce((sum, segment) => sum + segment.length, 0);
  return { length, point(from: number): PerimeterPoint {
    let distance = open ? Math.max(0, Math.min(length, from)) : length > 0 ? ((from % length) + length) % length : 0;
    for (const segment of segments) {
      if (segment.length > 0 && distance <= segment.length) return segment.at(distance / segment.length);
      distance -= segment.length;
    }
    return open ? segments[segments.length - 1].at(1) : segments[0].at(0);
  } };
}

function seed(value: number) { const wave = Math.sin(value * 127.1 + 311.7) * 43758.5453; return wave - Math.floor(wave); }
export function garlandBrightness(mode: string, phase: number, seconds: number, music = 0, beat = 0): number {
  if (mode === "wave") return .25 + .75 * (.5 + .5 * Math.sin(seconds * 4.2 - Math.abs(phase) * .55)) ** 2;
  if (mode === "music") return .22 + .78 * Math.max(0, Math.min(1, music * (.7 + .3 * Math.sin(Math.abs(phase) * 1.3 + beat * 2.1))));
  return .3 + .7 * (.5 + .5 * Math.sin(seconds * (1.1 + seed(phase) * 1.8) + seed(phase * 7 + 3) * Math.PI * 2)) ** 3;
}
