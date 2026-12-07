export type PlacementMode = 'top' | 'bottom' | 'left' | 'right' | 'floating';
export type OpeningDirection = 'down' | 'up' | 'left' | 'right';
export interface Placement { mode: PlacementMode; x: number; y: number }
export interface PlacedLayout extends Placement { up: boolean; flush: boolean; clearance: number; lane: number }

export const SIDE_PILL_WIDTH = 52;
export const SIDE_PILL_MIN_HEIGHT = 128;
export const clampFraction = (value: number) => Math.min(1, Math.max(0, value));
export const isSidePlacement = (mode: string | undefined) => mode === 'left' || mode === 'right';

export function readPlacedLayout(value: unknown): PlacedLayout | null {
  if (!value || typeof value !== 'object') return null;
  const { mode, x, y, up, flush, clearance, lane } = value as Partial<PlacedLayout>;
  if (!mode || !['left', 'right', 'bottom', 'top', 'floating'].includes(mode) ||
    typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) return null;
  const nonnegative = (n?: number) => typeof n === 'number' && Number.isFinite(n) ? Math.max(0, n) : 0;
  return { mode, x: clampFraction(x), y: clampFraction(y), up: up === true, flush: flush === true,
    clearance: nonnegative(clearance), lane: nonnegative(lane) };
}

export function openingDirection(layout: PlacedLayout | null, bottom: boolean): OpeningDirection {
  if (layout?.mode === 'left') return 'right';
  if (layout?.mode === 'right') return 'left';
  return (layout?.up ?? bottom) ? 'up' : 'down';
}

export function openingVector(direction: OpeningDirection, distance: number) {
  return {
    x: direction === 'left' ? -distance : direction === 'right' ? distance : 0,
    y: direction === 'up' ? -distance : direction === 'down' ? distance : 0,
  };
}

export function snapPreview(x: number, y: number, width: number, height: number,
  previous?: PlacementMode, aim = { x, y }, forceEdge = false): Placement {
  const edges = [
    { mode: 'left', distance: x * width },
    { mode: 'right', distance: (1 - x) * width },
    { mode: 'top', distance: y * height },
    { mode: 'bottom', distance: (1 - y) * height },
  ] as const;
  const nearest = edges.reduce((closest, edge) => edge.distance < closest.distance ? edge : closest);
  const tolerance = Math.min(14, height * 0.12);
  const hold = edges.find(edge => edge.mode === previous && edge.distance <= tolerance + 4
    && (nearest.distance > tolerance || edge.distance <= nearest.distance + 3));
  const mode = forceEdge ? nearest.mode : hold?.mode ?? (nearest.distance <= tolerance ? nearest.mode : 'floating');
  const center = (n: number, length: number) => Math.abs(n - .5) * length <= 5 ? .5 : clampFraction(n);
  return {
    mode,
    x: mode === 'left' ? 0 : mode === 'right' ? 1 : center(aim.x, width),
    y: mode === 'top' ? 0 : mode === 'bottom' ? 1 : center(aim.y, height),
  };
}

export function fitPlacedPanel(width: number, height: number, maxWidth: number, maxHeight: number) {
  const scale = Math.min(1, Math.max(1, maxWidth) / width, Math.max(1, maxHeight) / height);
  return { width: width * scale, height: height * scale, scale };
}
