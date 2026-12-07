import { React } from '../react';
import { clampFraction, isSidePlacement, snapPreview, type Placement, type PlacementMode } from '../island/placement';
import type { Settings } from '../ipc/generated';
import './island-position.css';

type Edge = Exclude<PlacementMode, 'floating'>;
type Taskbar = { edge: Edge; lanes: [number, number][] };
type Monitor = { name: string; width: number; height: number; primary?: boolean; taskbar?: Taskbar | null };
type PositionSettings = Pick<Settings, 'positionMode' | 'positionX' | 'positionY' | 'positionFlush' | 'offsetX' | 'monitor' | 'style'>;
type Preset = PlacementMode | 'taskbar' | 'auto';
const presets: Preset[] = ['top', 'bottom', 'left', 'right', 'floating', 'taskbar', 'auto'];
const edges: Edge[] = ['top', 'bottom', 'left', 'right'];
type Point = { x: number; y: number };
type Destination = Placement & { flush: boolean };
const puckStyle = (p: Point) => ({ '--wi-place-x': `${p.x * 100}%`, '--wi-place-y': `${p.y * 100}%` } as React.CSSProperties);

export function IslandPositionSettings({ settings, monitors, en, onChange }: {
  settings: PositionSettings;
  monitors: Monitor[];
  en: boolean;
  onChange: (patch: Partial<PositionSettings>) => void;
}) {
  const labels: Record<Preset, [string, string]> = {
    top: ['Сверху по центру', 'Top center'], bottom: ['Снизу по центру', 'Bottom center'],
    left: ['Слева по центру', 'Left center'], right: ['Справа по центру', 'Right center'],
    floating: ['Свободно', 'Free'], taskbar: ['У панели задач', 'By taskbar'], auto: ['Авто', 'Auto'],
  };
  const text = (ru: string, english: string) => en ? english : ru;
  const label = (mode: Preset) => labels[mode][en ? 1 : 0];
  const active = presets.includes(settings.positionMode as Preset) ? settings.positionMode as Preset : 'top';
  const notch = settings.style === 'notch';
  const monitor = monitors.find(m => settings.monitor === m.name) ?? monitors.find(m => m.primary) ?? monitors[0];
  const [preview, setPreview] = React.useState<{ landing: Destination; grip: Point } | null>(null);
  const screen = React.useRef<HTMLDivElement>(null);
  const pill = React.useRef<HTMLButtonElement>(null);
  const drag = React.useRef<{ id: number; x: number; y: number; moved: boolean; onPill: boolean;
    grip: Point; edge?: PlacementMode } | null>(null);
  const instructions = React.useId();
  const syntheticX = active === 'taskbar' ? 0.24 : 0.5 + (settings.offsetX || 0) / Math.max(1, monitor?.width ?? 1600);
  const x = settings.positionX >= 0 ? clampFraction(settings.positionX) : clampFraction(syntheticX);
  const y = settings.positionY >= 0 ? clampFraction(settings.positionY) : 0.5;
  const point: Destination = {
    mode: active === 'auto' ? 'top' : active === 'taskbar' ? 'bottom' : active,
    x: active === 'left' ? 0 : active === 'right' ? 1 : x,
    y: active === 'top' || active === 'auto' ? 0 : active === 'bottom' || active === 'taskbar' ? 1 : y,
    flush: settings.positionFlush && edges.includes(active as Edge),
  };
  const commit = ({ mode, x, y, flush }: Destination) => onChange({
    positionMode: mode, positionX: x, positionY: y, positionFlush: flush, offsetX: 0,
  });
  const bar = monitor?.taskbar;
  const barVertical = isSidePlacement(bar?.edge);
  const slot = (range: [number, number]): Destination => {
    const middle = (range[0] + range[1]) / 2;
    switch (bar?.edge) {
      case 'left': return { mode: 'left', x: 0, y: middle, flush: true };
      case 'right': return { mode: 'right', x: 1, y: middle, flush: true };
      case 'top': return { mode: 'top', x: middle, y: 0, flush: true };
      default: return { mode: 'bottom', x: middle, y: 1, flush: true };
    }
  };
  const destination = (clientX: number, clientY: number, pending: NonNullable<typeof drag.current>) => {
    const rect = screen.current!.getBoundingClientRect();
    const pointer = { x: clampFraction((clientX - rect.left) / rect.width), y: clampFraction((clientY - rect.top) / rect.height) };
    const grip = { x: clampFraction(pointer.x + pending.grip.x), y: clampFraction(pointer.y + pending.grip.y) };
    const target = snapPreview(pointer.x, pointer.y, rect.width, rect.height, pending.edge, grip);
    pending.edge = target.mode;
    const atRim = Math.min(pointer.x * rect.width, (1 - pointer.x) * rect.width,
      pointer.y * rect.height, (1 - pointer.y) * rect.height) <= 4;
    const flush = target.mode !== 'floating' && (settings.positionFlush || atRim);
    return { grip, landing: { ...target, flush } };
  };
  const choose = (mode: Preset) => {
    if (mode === 'auto' || mode === 'taskbar') {
      onChange({ positionMode: mode, positionX: -1, positionY: -1, positionFlush: false, offsetX: 0 });
      return;
    }
    commit({ mode, x: mode === 'left' ? 0 : mode === 'right' ? 1 : .5,
      y: mode === 'top' ? 0 : mode === 'bottom' ? 1 : .5, flush: mode !== 'floating' && settings.positionFlush });
  };
  const landing = preview?.landing ?? point;
  const notchAtEdge = notch && point.mode !== 'floating' && active !== 'taskbar';
  const landingNotch = notch && landing.mode !== 'floating' && (!!preview || active !== 'taskbar');
  const joined = point.flush || notchAtEdge;
  const centered = isSidePlacement(point.mode) ? Math.abs(point.y - .5) < .01 : Math.abs(point.x - .5) < .01;

  return <div className="wi-position-settings" data-position-editor>
    <div className="wi-position-screen" ref={screen} data-preview-edge={landing.mode} data-moving={preview ? '' : undefined}
      data-center-x={preview?.landing.x === .5 ? '' : undefined} data-center-y={preview?.landing.y === .5 ? '' : undefined}
      style={{ '--wi-screen-ratio': monitor ? Math.max(0.85, Math.min(2.7, monitor.width / monitor.height)) : 1.8 } as React.CSSProperties}
      role="group" aria-label={text('Схема экрана', 'Screen map')}
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        const onPill = !!(event.target as Element).closest('[data-map-pill]');
        const map = screen.current!.getBoundingClientRect();
        const puck = pill.current!.getBoundingClientRect();
        const grip = onPill ? { x: (puck.left + puck.width / 2 - event.clientX) / map.width,
          y: (puck.top + puck.height / 2 - event.clientY) / map.height } : { x: 0, y: 0 };
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, onPill, grip };
        event.currentTarget.setPointerCapture(event.pointerId);
        if (!onPill) setPreview(destination(event.clientX, event.clientY, drag.current));
      }}
      onPointerMove={event => {
        const pending = drag.current;
        if (!pending || pending.id !== event.pointerId) return;
        pending.moved ||= Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 3;
        if (pending.moved || !pending.onPill) setPreview(destination(event.clientX, event.clientY, pending));
      }}
      onPointerUp={event => {
        const pending = drag.current;
        if (!pending || pending.id !== event.pointerId) return;
        drag.current = null;
        if (pending.moved || !pending.onPill) commit(destination(event.clientX, event.clientY, pending).landing);
        setPreview(null);
      }}
      onLostPointerCapture={event => {
        if (event.target !== event.currentTarget || drag.current?.id !== event.pointerId) return;
        drag.current = null;
        setPreview(null);
      }}>
      <span className="wi-position-axis" aria-hidden="true" />
      {edges.map(edge => <span key={edge} className="wi-position-zone" data-edge={edge} aria-hidden="true" />)}
      {bar?.lanes.map(([lo, hi]) => <span key={lo} className="wi-position-lane" data-edge={bar.edge} aria-hidden="true"
        style={{ '--lane-start': `${lo * 100}%`, '--lane-length': `${(hi - lo) * 100}%` } as React.CSSProperties} />)}
      {preview && <span data-map-preview className="wi-position-puck" data-vertical={isSidePlacement(landing.mode) ? '' : undefined}
        data-edge={landing.mode} data-notch={landingNotch ? '' : undefined}
        data-flush={landing.flush || landingNotch ? '' : undefined} style={puckStyle(landing)} aria-hidden="true" />}
      <button ref={pill} type="button" data-map-pill data-vertical={isSidePlacement(point.mode) ? '' : undefined}
        data-edge={point.mode} data-notch={notchAtEdge ? '' : undefined}
        data-flush={!preview && joined ? '' : undefined}
        className="wi-position-puck" aria-describedby={instructions}
        aria-label={text('Положение пилюли', 'Pill position') + ' · ' + label(preview?.landing.mode ?? active)}
        style={puckStyle(preview?.grip ?? point)}
        onKeyDown={event => {
          const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
          if (event.key === 'Escape' && drag.current) {
            if (screen.current?.hasPointerCapture(drag.current.id)) screen.current.releasePointerCapture(drag.current.id);
            drag.current = null;
            setPreview(null);
            event.preventDefault();
          }
          if (!delta || event.repeat) return;
          event.preventDefault();
          const step = event.shiftKey ? 0.12 : 0.06;
          // Move away from an edge in one keypress, even on a portrait display.
          const stepX = delta[0] && (point.x === 0 || point.x === 1) ? Math.max(0.09, step) : step;
          const stepY = delta[1] && (point.y === 0 || point.y === 1) ? Math.max(0.11, step) : step;
          const rect = screen.current!.getBoundingClientRect();
          const target = snapPreview(clampFraction(point.x + delta[0] * stepX),
            clampFraction(point.y + delta[1] * stepY), rect.width, rect.height);
          commit({ ...target, flush: target.mode !== 'floating' && point.flush });
        }}><span /><i /></button>
    </div>
    <div className="wi-position-options" aria-label={text('Готовые положения', 'Position presets')}>
      {presets.map(mode => <button type="button" key={mode}
        aria-pressed={active === mode && (!edges.includes(mode as Edge) || centered)}
        onClick={() => choose(mode)}>{label(mode)}</button>)}
      {bar?.lanes.map((range, index) => {
        const candidate = slot(range);
        const selected = joined && point.mode === candidate.mode &&
          (barVertical ? Math.abs(point.y - candidate.y) : Math.abs(point.x - candidate.x)) < .015;
        const name = bar.lanes.length === 2
          ? barVertical ? [text('Сверху', 'Upper'), text('Снизу', 'Lower')][index]
            : [text('Слева', 'Left'), text('Справа', 'Right')][index]
          : String(index + 1);
        return <button key={range[0]} type="button" data-taskbar-slot aria-pressed={selected} onClick={() => commit(candidate)}>
          {text('В панели задач', 'In the taskbar')} · {name}
        </button>;
      })}
    </div>
    <div className="wi-position-options">
      <button type="button" data-position-flush aria-pressed={joined} disabled={notchAtEdge} onClick={() => {
        const rect = screen.current!.getBoundingClientRect();
        const target = active === 'floating' ? snapPreview(point.x, point.y, rect.width, rect.height, undefined, point, true) : point;
        commit({ ...target, flush: !point.flush });
      }}>{text('Вплотную к краю', 'Flush with edge')}</button>
    </div>
    <p className="wi-position-instructions" id={instructions}>{notchAtEdge ? text(
      'Перетащи пилюлю на схеме или на рабочем столе. У выреза нет отступа от края.',
      'Drag the pill on the map or on your desktop. The notch sits flush with the edge.',
    ) : text(
      'Перетащи пилюлю на схеме или на рабочем столе. Shift + клик по свёрнутой пилюле переключает отступ.',
      'Drag the pill on the map or on your desktop. Shift-click the folded pill to toggle the gap.',
    )}</p>
  </div>;
}
