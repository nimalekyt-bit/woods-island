import { React } from '../react';
import { invoke } from '../ipc/client';

export interface ActiveCall {
  active: boolean;
  app: string;
  executable: string;
  startedAt: number;
  mic: boolean;
  cam: boolean;
}

function formatDuration(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function CallStatusPill({
  call,
  ru,
  compact = false,
}: {
  call: ActiveCall | null;
  ru: boolean;
  compact?: boolean;
}) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!call?.active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [call?.active]);

  if (!call?.active) return null;

  const elapsed = formatDuration(now - call.startedAt);
  if (compact) {
    return (
      <span
        data-call-badge
        className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-300"
      >
        <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
        <span className="tabular">{elapsed}</span>
      </span>
    );
  }

  return (
    <div
      data-call-bar
      className="flex items-center gap-2 rounded-xl bg-emerald-400/15 px-2.5 py-1.5 ring-1 ring-emerald-400/25"
    >
      <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[11.5px] font-semibold text-ink">
          {call.app}
        </div>
        <div className="tabular text-[10px] text-emerald-300/90">
          {ru ? 'Звонок' : 'In call'} · {elapsed}
        </div>
      </div>
      <button
        type="button"
        onClick={() => void invoke('mic_toggle', {})}
        title={ru ? 'Выкл/вкл микрофон' : 'Toggle microphone'}
        className="press rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-medium text-ink hover:bg-white/18"
      >
        {ru ? 'Мик' : 'Mic'}
      </button>
      <button
        type="button"
        onClick={() => void invoke('call_focus', {})}
        title={ru ? 'Перейти к звонку' : 'Focus call window'}
        className="press rounded-lg bg-emerald-400/25 px-2 py-1 text-[10.5px] font-semibold text-emerald-300 hover:bg-emerald-400/35"
      >
        {ru ? 'Открыть' : 'Open'}
      </button>
    </div>
  );
}
