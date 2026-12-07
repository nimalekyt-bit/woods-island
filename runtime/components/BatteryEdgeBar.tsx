import { React } from '../react';

export function BatteryEdgeBar({
  enabled,
  height = 2,
  battery,
  edge = 'top',
}: {
  enabled: boolean;
  height?: number;
  battery: { percent?: number; plugged?: boolean; charging?: boolean } | null;
  edge?: 'top' | 'bottom' | 'left' | 'right';
}) {
  if (!enabled || !battery || typeof battery.percent !== 'number') return null;
  const pct = Math.max(0, Math.min(100, battery.percent));
  const h = Math.max(1, Math.min(6, Math.round(height || 2)));
  const color =
    battery.charging || battery.plugged
      ? '#5fe0a0'
      : pct <= 20
        ? '#ff6b6b'
        : pct <= 45
          ? '#ff9f0a'
          : '#8ea2ff';

  const vertical = edge === 'left' || edge === 'right';
  return (
    <div
      data-battery-edge-bar
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      style={{ borderRadius: 'inherit' }}
    >
      <div
        className={`absolute ${battery.charging ? 'animate-pulse' : ''}`}
        style={{
          [edge]: 0,
          [vertical ? 'top' : 'left']: 0,
          width: vertical ? h : `${pct}%`,
          height: vertical ? `${pct}%` : h,
          backgroundColor: color,
          boxShadow: `0 0 8px ${color}aa`,
          transition: `${vertical ? 'height' : 'width'} 400ms ease, background-color 300ms ease`,
        }}
      />
    </div>
  );
}
