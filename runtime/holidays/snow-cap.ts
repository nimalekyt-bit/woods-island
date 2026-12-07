import { contourY, type LiquidContour } from '../characters/liquid-contour';

interface Point { x: number; y: number }
export const SNOW_CAP_HEIGHT = 46;
export const SNOW_PILL_TOP = 7;

function smooth(points: Point[], move = true) {
  const coordinate = (point: Point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  let path = `${move ? 'M' : 'L'}${coordinate(points[0])}`;
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1], end = points[i];
    const previous = points[i - 2] ?? start;
    const next = points[i + 1] ?? end;
    const control = (at: Point, from: Point, to: Point) => ({
      x: Math.max(Math.min(start.x,end.x),Math.min(Math.max(start.x,end.x),at.x+(to.x-from.x)/6)),
      y: Math.max(Math.min(start.y,end.y),Math.min(Math.max(start.y,end.y),at.y+(to.y-from.y)/6)),
    });
    path += ` C${coordinate(control(start,previous,end))} ${coordinate(control(end,next,start))} ${coordinate(end)}`;
  }
  return path;
}

export const SNOW_CROWN_SEGMENTS = 16;

/** Sample the same upward curve as the garland, including its peaks and valleys. */
export function snowCrownOffsets(profile: LiquidContour | undefined, width: number, height: number, corner: number) {
  if (profile?.direction !== 'up' || profile.points.length < 2) return [];
  const radius = Math.min(width / 2, corner);
  const segments = Math.max(SNOW_CROWN_SEGMENTS, profile.points.length - 1);
  return Array.from({ length: segments - 1 }, (_, index) => {
    const x = radius + (width - 2 * radius) * (index + 1) / segments;
    return Math.round((height - contourY(profile, x, width, height)) * 4) / 4;
  });
}

/** Packed snow follows the same shoulders and sample positions during a spring. */
export function snowCapPaths(width: number, corner: number, density: number, garland: boolean, crown: readonly number[] = []) {
  const w = Math.max(20, Number.isFinite(width) ? width : 20);
  const radius = Math.max(2, Math.min(Number.isFinite(corner) ? corner : 12, w / 2, 32));
  const depth = Math.max(.83, Math.min(1.15, Number.isFinite(density) ? Math.sqrt(density) : 1));
  const crests = [7.9,10.2,7.4,8.6,10.5,7.5,8.9,7.0,9.9,8.1,9.2];
  const lips = [3.6,6.1,4.1,6.8,3.7,5.4,4.4,7.4,4.3,5.1,3.9];
  const span = w - radius * 2;
  const detail = Math.min(1, span / 200);
  const outer: Point[] = [], inner: Point[] = [];
  const rise = (crest: number) => Math.min(11.9, crest * depth - (garland ? 1.25 : 0));
  const shoulder = (side: 'left' | 'right') => {
    const rows = [0,.12,.26,.42,.59,.77,1].map(t => {
      const angle = t * Math.PI / 2;
      const nx = Math.cos(angle), ny = Math.sin(angle);
      const x = radius - radius * nx, y = SNOW_PILL_TOP + radius * (1 - ny);
      const taper = Math.pow(t, .83);
      const bank = rise(side === 'left' ? 7.4 : 8.8) * taper;
      const lip = (side === 'left' ? 5.7 : 4.6) * depth * taper;
      const toSide = (position: number) => side === 'left' ? position : w - position;
      return {
        top: {x:toSide(Math.max(-1.65,x - nx * bank)),y:y - ny * bank},
        bottom: {x:toSide(x + nx * lip),y:y + ny * lip},
      };
    });
    for (const pair of side === 'left' ? rows : rows.reverse()) {
      outer.push(pair.top);
      inner.push(pair.bottom);
    }
  };
  shoulder('left');
  const segments = crown.length ? crown.length + 1 : SNOW_CROWN_SEGMENTS;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const x = radius + span * t;
    const y = SNOW_PILL_TOP + (crown[i - 1] ?? 0);
    const textureIndex = Math.max(0, Math.round(t * SNOW_CROWN_SEGMENTS) - 1);
    const crest = crown.length ? 6.0 + Math.sin(t * 47) * .5
      : 8.1 + (crests[textureIndex % crests.length] - 8.1) * detail;
    const lip = crown.length ? 3.3 + Math.cos(t * 39) * .45
      : 5.1 + (lips[textureIndex % lips.length] - 5.1) * detail;
    outer.push({ x, y: y - rise(crest) });
    // The peaks lift the top of the snow. Keep the lower edge on the pill,
    // letting it descend only if the liquid itself dips below its resting line.
    inner.push({ x, y: Math.max(SNOW_PILL_TOP, y) + lip * depth });
  }
  shoulder('right');
  return snowLayers(outer, inner, crown.length > 0);
}

/** Follow the rounded corner and the concave shoulder where a notch meets its wall. */
export function sideSnowCapPaths(width: number, left: number, right: number, density: number, wall?: 'left' | 'right') {
  const w = Math.max(20, width);
  const leftRadius = wall === 'left' ? 0 : Math.max(0, Math.min(w / 2, left));
  const rightRadius = wall === 'right' ? 0 : Math.max(0, Math.min(w / 2, right));
  const ear = Math.min(14, w - Math.max(leftRadius, rightRadius));
  const start = wall === 'left' ? 0 : Math.max(1.75, leftRadius * .14);
  const end = wall === 'right' ? w : w - Math.max(1.75, rightRadius * .14);
  const arcEnd = Math.max(start, wall === 'left' ? ear : leftRadius);
  const arcStart = Math.max(arcEnd, Math.min(end, w - (wall === 'right' ? ear : rightRadius)));
  const depth = Math.max(.85, Math.min(1.12, Math.sqrt(density)));
  const spread = Math.max(0, Math.min(1, (w - 52) / 210));
  const outer: Point[] = [], inner: Point[] = [];
  const samples = [start];
  const sample = (from: number, to: number, segments: number) => {
    if (to <= from) return;
    for (let i = 1; i <= segments; i++) samples.push(from + (to - from) * i / segments);
  };
  sample(start, arcEnd, 7);
  sample(arcEnd, arcStart, 23);
  sample(arcStart, end, 7);
  const taper = (distance: number) => Math.min(1, distance / 8) ** .65;
  for (const x of samples) {
    const normalX = x < leftRadius ? (x - leftRadius) / leftRadius
      : x > w - rightRadius ? (x - w + rightRadius) / rightRadius : 0;
    const normalY = Math.sqrt(1 - normalX * normalX);
    const radius = normalX < 0 ? leftRadius : rightRadius;
    const wallDistance = wall === 'left' ? x : wall === 'right' ? w - x : ear;
    const scoop = Math.max(0, ear - wallDistance);
    const y = SNOW_PILL_TOP + radius * (1 - normalY) - (ear - Math.sqrt(ear * ear - scoop * scoop));
    const shoulder = (wall === 'left' ? 1 : taper(x - start)) * (wall === 'right' ? 1 : taper(end - x));
    const texture = .7 * Math.sin(x * .125 + .65) + .44 * Math.sin(x * .31 - .5);
    const bank = (5.3 + 1.6 * spread + texture) * shoulder * depth;
    const lip = (2.8 + spread + texture * .35) * shoulder;
    outer.push({ x: x + normalX * bank, y: y - normalY * bank });
    inner.push({ x: x - normalX * lip, y: y + normalY * lip });
  }
  return snowLayers(outer, inner);
}

function snowLayers(outer: Point[], inner: Point[], raised = false) {
  const surface = (amount: number) => outer.map(({x,y},i) => {
    const thickness = inner[i].y - y;
    const blend = !raised || thickness <= 10 ? amount
      : amount < .5 ? amount * 10 / thickness : 1 - (1 - amount) * 10 / thickness;
    return { x:x+(inner[i].x-x)*blend, y:y+thickness*blend };
  });
  const rim = surface(.18).slice(2,-2);
  const grain = surface(.34).slice(3,-3).map(({x,y},index) => {
    const offset = ((index * 5) % 7) - 3;
    return `M${(x+offset).toFixed(2)} ${y.toFixed(2)} h${index % 3 === 0 ? 2.1 : .9}`;
  }).join(' ');
  const ice = smooth(surface(.72).slice(6,-6));
  return {
    body: `${smooth(outer)} ${smooth(inner.reverse(), false)} Z`,
    rim: smooth(rim),
    grain,
    ice,
  };
}
