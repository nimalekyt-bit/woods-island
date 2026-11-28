import { React } from '../react';
import { invoke } from '../ipc/client';
import { listen } from '@tauri-apps/api/event';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2, XIcon } from './settings-icons';
import './calendar-panel.css';

const iconButton = 'press grid size-7 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-white/10 hover:text-ink disabled:opacity-40';

export interface CalendarEventItem {
  id: string;
  title: string;
  location?: string;
  startMs: number;
  endMs: number;
  allDay?: boolean;
  source?: string;
  color?: string;
}

const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function CalendarMiniPanel({ ru }: { ru: boolean }) {
  const [events, setEvents] = React.useState<CalendarEventItem[]>([]);
  const [month, setMonth] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = React.useState(() => dayKey(new Date()));
  const [title, setTitle] = React.useState('');
  const [time, setTime] = React.useState('10:00');
  const [duration, setDuration] = React.useState(60);
  const [allDay, setAllDay] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [chooser, setChooser] = React.useState<'months' | 'years' | null>(null);
  const [yearPage, setYearPage] = React.useState(new Date().getFullYear());
  const [saving, setSaving] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [error, setError] = React.useState('');

  const load = React.useCallback(() => {
    void invoke('calendar_list', {})
      .then((res) => {
        if (Array.isArray(res)) setEvents(res as unknown as CalendarEventItem[]);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    let alive = true;
    const subscription = listen<CalendarEventItem[]>('calendar:update', ({ payload }) => {
      if (alive && Array.isArray(payload)) setEvents(payload);
    });
    void subscription.then(() => { if (alive) load(); }, () => { if (alive) load(); });
    return () => { alive = false; void subscription.then(stop => stop(), () => {}); };
  }, [load]);

  const byDay = React.useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      const first = new Date(month.getFullYear(), month.getMonth(), 1);
      const last = new Date(month.getFullYear(), month.getMonth() + 1, 1);
      const date = new Date(Math.max(ev.startMs, first.getTime()));
      date.setHours(0, 0, 0, 0);
      for (; date < last && date.getTime() < ev.endMs; date.setDate(date.getDate() + 1)) {
        const key = dayKey(date);
        const entries = map.get(key) ?? [];
        entries.push(ev);
        map.set(key, entries);
      }
    }
    return map;
  }, [events, month]);

  const todayKey = dayKey(new Date());
  const firstDay = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: Array<{ key: string; day: number } | null> = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(month.getFullYear(), month.getMonth(), d);
    cells.push({ key: dayKey(dt), day: d });
  }

  const dayEvents = byDay.get(selected) ?? [];
  const selectedDate = new Date(selected + 'T12:00:00');
  const language = ru ? 'ru-RU' : 'en-US';
  const pickDate = (date: Date) => {
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelected(dayKey(date));
    setChooser(null);
    setEditingId(null);
  };
  const moveMonth = (offset: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(selectedDate.getDate(), last));
    pickDate(next);
  };

  const addEvent = async () => {
    const clean = title.trim();
    if (!clean || (!time && !allDay) || saving) return;
    setError('');
    setSaving(true);
    const [y, m, d] = selected.split('-').map(Number);
    const [hh, mm] = time.split(':').map((v) => Number(v) || 0);
    const start = new Date(y, m - 1, d, allDay ? 0 : hh, allDay ? 0 : mm).getTime();
    try {
      const updated = await invoke('calendar_upsert', {
        event: {
          ...(editingId ? { id: editingId } : {}),
          title: clean,
          startMs: start,
          endMs: allDay ? new Date(y, m - 1, d + 1).getTime() : start + duration * 60_000,
          allDay,
          color: '#8ea2ff',
        },
      });
      if (Array.isArray(updated)) setEvents(updated as unknown as CalendarEventItem[]);
      setTitle('');
      setEditingId(null);
    } catch (error) { setError(String(error)); }
    finally { setSaving(false); }
  };

  const removeEvent = async (id: string) => {
    try {
      const updated = await invoke('calendar_remove', { id });
      if (Array.isArray(updated)) setEvents(updated as unknown as CalendarEventItem[]);
    } catch (error) { setError(String(error)); }
  };

  const syncFeeds = async () => {
    setSyncing(true);
    setError('');
    try {
      const updated = await invoke('calendar_sync', {});
      if (Array.isArray(updated)) setEvents(updated as unknown as CalendarEventItem[]);
    } catch (error) {
      setError(String(error));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="scroll-thin wi-calendar" data-calendar-panel>
      <div className="wi-calendar-month">
        <div className="mb-2 flex items-center justify-between gap-1">
          <button
            type="button"
            aria-label={ru ? 'Предыдущий месяц' : 'Previous month'}
            onClick={() => chooser === 'years' ? setYearPage(yearPage - 12) : moveMonth(-1)}
            className={iconButton}
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <div className="wi-calendar-jump">
            <button type="button" data-calendar-month aria-pressed={chooser === 'months'}
              onClick={() => setChooser(chooser === 'months' ? null : 'months')}>
              {month.toLocaleDateString(language, { month: 'long' })}
            </button>
            <button type="button" data-calendar-year aria-pressed={chooser === 'years'}
              onClick={() => { setYearPage(month.getFullYear()); setChooser(chooser === 'years' ? null : 'years'); }}>
              {month.getFullYear()}
            </button>
          </div>
          <button
            type="button"
            aria-label={ru ? 'Следующий месяц' : 'Next month'}
            onClick={() => chooser === 'years' ? setYearPage(yearPage + 12) : moveMonth(1)}
            className={iconButton}
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
        {chooser ? <div className="wi-calendar-chooser" aria-label={chooser === 'months' ? (ru ? 'Выбрать месяц' : 'Choose month') : (ru ? 'Выбрать год' : 'Choose year')}>
          {Array.from({ length: 12 }, (_, index) => {
            const year = chooser === 'years' ? yearPage - 5 + index : month.getFullYear();
            const value = chooser === 'years' ? year : index;
            const active = chooser === 'years' ? year === month.getFullYear() : index === month.getMonth();
            return <button type="button" data-calendar-choice={value} key={value} aria-pressed={active}
              onClick={() => {
                pickDate(new Date(year, chooser === 'months' ? index : month.getMonth(), 1));
                if (chooser === 'years') setChooser('months');
              }}>
              {chooser === 'years' ? year : new Date(2024, index, 1).toLocaleDateString(language, { month: 'short' })}
            </button>;
          })}
        </div> : <>
        <div className="wi-calendar-weekdays">
          {(ru ? WEEKDAYS_RU : WEEKDAYS_EN).map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="wi-calendar-days">
          {cells.map((cell, idx) =>
            cell ? (
              <button
                key={cell.key}
                type="button"
                onClick={() => pickDate(new Date(cell.key + 'T12:00:00'))}
                data-calendar-day={cell.key}
                aria-label={new Date(cell.key + 'T12:00:00').toLocaleDateString(language, { dateStyle: 'full' })}
                aria-pressed={selected === cell.key}
                aria-current={cell.key === todayKey ? 'date' : undefined}
                className="press"
              >
                <span>{cell.day}</span>
                {(byDay.get(cell.key)?.length ?? 0) > 0 && (
                  <i className="wi-calendar-dots" aria-hidden>{byDay.get(cell.key)?.slice(0, 3).map(ev =>
                    <b key={ev.id} style={{ background: ev.color || 'var(--color-accent)' }} />)}</i>
                )}
              </button>
            ) : (
              <span key={`empty-${idx}`} />
            ),
          )}
        </div>
        </>}
        <button type="button" data-calendar-today className="wi-calendar-today" onClick={() => pickDate(new Date())}>
          {ru ? 'К сегодняшнему дню' : 'Back to today'}
        </button>
      </div>

      <div className="wi-calendar-agenda">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-ink">
            <CalendarDays size={14} className="shrink-0 text-accent-ink" aria-hidden />
            <span className="truncate">{selectedDate.toLocaleDateString(language, { weekday: 'short', day: 'numeric', month: 'long' })}</span>
          </span>
          <button
            type="button"
            onClick={syncFeeds}
            disabled={syncing}
            aria-label={ru ? 'Синхронизировать ICS' : 'Sync ICS feeds'}
            title={ru ? 'Синхронизировать ICS' : 'Sync ICS feeds'}
            className={iconButton}
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} aria-hidden />
          </button>
        </div>

        <div className="wi-calendar-compose">
          <input
            value={title}
            aria-label={ru ? 'Название события' : 'Event title'}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            onPointerDown={() => { if (!document.hasFocus()) void invoke('take_focus'); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void addEvent();
            }}
            placeholder={ru ? 'Новое событие…' : 'New event…'}
            className="min-w-0 flex-1 rounded-xl bg-tile px-2.5 py-1.5 text-[12px] text-ink placeholder:text-ink-3 ring-1 ring-white/10 outline-none focus:ring-[#8ea2ff]/50"
          />
          <input
            type="time"
            aria-label={ru ? 'Время события' : 'Event time'}
            value={time}
            disabled={allDay}
            onChange={(e) => setTime(e.target.value)}
            className="w-[74px] rounded-xl bg-tile px-2 py-1.5 text-[11.5px] text-ink ring-1 ring-white/10 outline-none"
          />
          <button
            type="button"
            onClick={() => void addEvent()}
            disabled={!title.trim() || (!time && !allDay) || saving}
            aria-label={editingId ? (ru ? 'Сохранить событие' : 'Save event') : (ru ? 'Добавить событие' : 'Add event')}
            className="press grid size-8 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent-ink hover:bg-accent/30 disabled:opacity-40"
          >
            <Plus size={16} aria-hidden />
          </button>
        </div>
        <div className="wi-calendar-event-options">
          <label><input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)} />{ru ? 'Весь день' : 'All day'}</label>
          {!allDay && <select aria-label={ru ? 'Длительность' : 'Duration'} value={duration} onChange={e => setDuration(Number(e.target.value))}>
            {[15, 30, 45, 60, 90, 120].concat([15, 30, 45, 60, 90, 120].includes(duration) ? [] : [duration]).map(value =>
              <option key={value} value={value}>{value} {ru ? 'мин' : 'min'}</option>)}
          </select>}
          {editingId && <button type="button" title={ru ? 'Отменить правку' : 'Cancel edit'}
            aria-label={ru ? 'Отменить правку' : 'Cancel edit'} onClick={() => { setEditingId(null); setTitle(''); }}><XIcon size={14} /></button>}
        </div>

        {error && <p role="alert" className="text-[11px] text-danger">{error}</p>}
        <div className="scroll-thin flex min-h-16 flex-1 flex-col gap-1.5 overflow-y-auto p-px">
          {dayEvents.length === 0 ? (
            <div className="grid flex-1 place-items-center rounded-xl bg-white/[0.03] text-[11.5px] text-ink-3">
              {ru ? 'Событий нет' : 'No events'}
            </div>
          ) : (
            dayEvents.map((ev) => {
              const dt = new Date(ev.startMs);
              const hhmm = ev.allDay
                ? ru
                  ? 'Весь день'
                  : 'All day'
                : dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              return (
                <div
                  key={ev.id}
                  className="flex items-center gap-2 rounded-xl bg-tile px-2.5 py-1.5 ring-1 ring-white/8"
                >
                  <span className="h-4 w-1 shrink-0 rounded-full bg-accent" style={{ background: ev.color || 'var(--color-accent)' }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-ink">{ev.title}</div>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-ink-3">
                      <span className="tabular">{hhmm}</span>
                      {ev.location && <span className="truncate" title={ev.location}>{ev.location}</span>}
                      {ev.source && ev.source !== 'local' && (
                        <span className="rounded bg-[#8ea2ff]/15 px-1 text-[9.5px] text-accent-ink">
                          {ev.source}
                        </span>
                      )}
                    </div>
                  </div>
                  {(!ev.source || ev.source === 'local') && (
                    <button type="button" className="wi-calendar-edit" onClick={() => {
                      pickDate(dt);
                      setEditingId(ev.id); setTitle(ev.title); setAllDay(Boolean(ev.allDay));
                      setTime(`${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`);
                      setDuration(Math.max(1, Math.round((ev.endMs - ev.startMs) / 60_000)));
                    }}>{ru ? 'Править' : 'Edit'}</button>
                  )}
                  {(!ev.source || ev.source === 'local') && (
                    <button
                      type="button"
                      onClick={() => void removeEvent(ev.id)}
                      title={ru ? 'Удалить' : 'Delete'}
                      aria-label={ru ? 'Удалить событие' : 'Delete event'}
                      className="press grid size-6 place-items-center rounded-lg text-[11px] text-ink-3 hover:bg-danger/20 hover:text-danger"
                    >
                      <Trash2 size={13} aria-hidden />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
