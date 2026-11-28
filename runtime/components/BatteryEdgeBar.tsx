import { React } from '../react';

export function BatteryEdgeBar({
  enabled,
  height = 2,
  battery,
}: {
  enabled: boolean;
  height?: number;
  battery: { percent?: number; plugged?: boolean; charging?: boolean } | null;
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

  return (
    <div
      data-battery-edge-bar
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-20 overflow-hidden"
      style={{ height: h, borderTopLeftRadius: 'inherit', borderTopRightRadius: 'inherit' }}
    >
      <div
        className={battery.charging ? 'animate-pulse' : ''}
        style={{
          width: `${pct}%`,
          height: '100%',
          backgroundColor: color,
          boxShadow: `0 0 8px ${color}aa`,
          transition: 'width 400ms ease, background-color 300ms ease',
        }}
      />
    </div>
  );
}
