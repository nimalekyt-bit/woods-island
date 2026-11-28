import { React } from '../react';
import type { KeyboardEvent } from 'react';
import { invoke } from '../ipc/client';
import { listen } from '@tauri-apps/api/event';
import { Check, Clipboard, ExternalLink, FolderOpen, Images, Link2, RefreshCw, Video } from './settings-icons';
import './captures.css';

interface CaptureItem {
  path: string;
  name: string;
  kind: 'image' | 'video';
  size: number;
  modifiedAt: number;
  thumb?: string | null;
}
type Filter = 'all' | CaptureItem['kind'];

function CapturePreview({ item, detail = false }: { item: CaptureItem; detail?: boolean }) {
  const [failed, setFailed] = React.useState(false);
  const KindIcon = item.kind === 'video' ? Video : Images;
  return <span className="wi-capture-thumb" aria-hidden="true">
    {item.thumb && !failed
      ? <img src={item.thumb} alt="" loading={detail ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setFailed(true)} />
      : <KindIcon size={detail ? 34 : 22} />}
  </span>;
}

export function RecentCapturesStrip({ ru, onOpen, onReveal }: {
  ru: boolean;
  onOpen: (path: string) => Promise<unknown>;
  onReveal: (path: string) => Promise<unknown>;
}) {
  const label = (russian: string, english: string) => ru ? russian : english;
  const [items, setItems] = React.useState<CaptureItem[]>([]);
  const [selectedPath, setSelectedPath] = React.useState('');
  const [filter, setFilter] = React.useState<Filter>('all');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState<{ text: string; error?: boolean } | null>(null);
  const generation = React.useRef(0);
  const grid = React.useRef<HTMLDivElement>(null);

  const load = React.useCallback(async () => {
    const request = ++generation.current;
    setLoading(true);
    setError('');
    try {
      const captures = await invoke('recent_captures', { limit: 24 });
      if (request === generation.current) setItems(captures as unknown as CaptureItem[]);
    } catch (reason) {
      if (request === generation.current) setError(String(reason));
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, []);
  React.useEffect(() => {
    void load();
    let active = true;
    const subscriptions = [listen('capture:done', () => { if (active) void load(); }),
      listen('record:done', () => { if (active) void load(); })];
    return () => {
      active = false;
      generation.current++;
      for (const subscription of subscriptions) void subscription.then(unsubscribe => unsubscribe(), () => {});
    };
  }, [load]);

  const displayed = items.filter(item => filter === 'all' || item.kind === filter);
  const active = displayed.find(item => item.path === selectedPath) ?? displayed[0];
  const locale = ru ? 'ru-RU' : 'en';
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const filters: [Filter, string][] = [
    ['all', label('Все', 'All')],
    ['image', label('Скриншоты', 'Screenshots')],
    ['video', label('Записи', 'Recordings')],
  ];
  const metadata = (item: CaptureItem) => {
    const ext = item.name.split('.').pop()?.toUpperCase() ?? '';
    const mb = item.size >= 1024 * 1024;
    const amount = new Intl.NumberFormat(locale, { maximumFractionDigits: mb ? 1 : 0 })
      .format(item.size / (mb ? 1024 * 1024 : 1024));
    return `${ext} · ${amount} ${mb ? label('МБ', 'MB') : label('КБ', 'KB')}`;
  };
  async function perform(action: () => Promise<unknown>, done = '') {
    setNotice(null);
    try {
      await action();
      if (done) setNotice({ text: done });
    } catch (reason) {
      setNotice({ text: String(reason), error: true });
    }
  }

  function select(item: CaptureItem) {
    setSelectedPath(item.path);
    setNotice(null);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void perform(() => onOpen(displayed[index].path));
      return;
    }
    const shifts: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 };
    if (!(event.key in shifts) && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const end = displayed.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? end : Math.max(0, Math.min(end, index + shifts[event.key]));
    select(displayed[next]);
    (grid.current?.children[next] as HTMLButtonElement | undefined)?.focus();
  }

  return (
    <section data-recent-captures className="wi-captures">
      <header className="wi-capture-toolbar">
        <div className="wi-capture-filters" role="group" aria-label={label('Тип файла', 'File type')}>
          {filters.map(([key, title]) =>
            <button type="button" key={key} aria-pressed={filter === key} onClick={() => {
              setFilter(key); setNotice(null);
              if (grid.current) grid.current.scrollTop = 0;
            }}>{title}</button>)}
        </div>
        <button type="button" className="wi-capture-refresh" onClick={() => void load()} disabled={loading}
          aria-label={label('Обновить снимки', 'Refresh captures')} title={label('Обновить', 'Refresh')}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden />
        </button>
      </header>
      {active ? (
        <div className="wi-capture-workspace">
          <div ref={grid} className="wi-capture-grid scroll-thin" role="group" aria-label={label('Недавние снимки и записи', 'Recent captures')}>
            {displayed.map((item, index) =>
              <button type="button" className="wi-capture-card" key={item.path} aria-pressed={item.path === active.path}
                tabIndex={item.path === active.path ? 0 : -1} title={item.name} onDoubleClick={() => void perform(() => onOpen(item.path))}
                onClick={() => select(item)} onKeyDown={event => navigate(event, index)}>
                <CapturePreview key={item.modifiedAt + ':' + item.thumb?.length} item={item} />
                <span className="wi-capture-caption">{item.kind === 'video' && <Video size={13} aria-hidden />}<span>{item.name}</span></span>
              </button>
            )}
          </div>
          <aside className="wi-capture-selection" aria-label={label('Выбранный файл', 'Selected file')}>
            <button type="button" className="wi-capture-detail-preview" data-capture-preview
              aria-label={label('Открыть ' + active.name, 'Open ' + active.name)}
              onClick={() => void perform(() => onOpen(active.path))}>
              <CapturePreview key={active.path + active.modifiedAt + active.thumb?.length} item={active} detail />
              <span className="wi-capture-preview-open"><ExternalLink size={13} aria-hidden /></span>
            </button>
            <div className="wi-capture-details">
              <strong title={active.name}>{active.name}</strong>
              <span>{active.modifiedAt ? date.format(active.modifiedAt) + ' · ' : ''}{metadata(active)}</span>
            </div>
            <div className="wi-capture-actions" role="group" aria-label={label('Действия с файлом', 'File actions')}>
              <button type="button" data-capture-action="open" onClick={() => void perform(() => onOpen(active.path))}>
                <ExternalLink size={14} aria-hidden />{label('Открыть', 'Open')}
              </button>
              <button type="button" data-capture-action="copy" onClick={() => void perform(
                () => invoke('capture_copy', { path: active.path }),
                active.kind === 'image' ? label('Изображение скопировано', 'Image copied') : label('Файл скопирован', 'File copied'),
              )}><Clipboard size={14} aria-hidden />{label('Копировать', 'Copy')}</button>
              <button type="button" data-capture-action="path" title={label('Скопировать путь', 'Copy path')}
                aria-label={label('Скопировать путь', 'Copy path')}
                onClick={() => void perform(() => invoke('clip_set_text', { text: active.path }), label('Путь скопирован', 'Path copied'))}><Link2 size={15} aria-hidden /></button>
              <button type="button" data-capture-action="reveal" title={label('Показать в папке', 'Show in folder')}
                aria-label={label('Показать в папке', 'Show in folder')}
                onClick={() => void perform(() => onReveal(active.path))}><FolderOpen size={15} aria-hidden /></button>
            </div>
          </aside>
        </div>
      ) : <div className="wi-capture-empty"><Images size={22} aria-hidden />
        {loading ? label('Загружаю снимки…', 'Loading captures…') :
          error ? label('Не удалось загрузить файлы', 'Could not load files') :
            filter === 'image' ? label('Скриншотов пока нет', 'No screenshots yet') :
              filter === 'video' ? label('Записей пока нет', 'No recordings yet') :
                label('Здесь появятся снимки и записи острова', 'Your island captures will appear here')}
      </div>}
      {(error || notice) && <p className="wi-capture-status" role={error || notice?.error ? 'alert' : 'status'}>
        {!error && !notice?.error && <Check size={13} aria-hidden />}{error || notice?.text}
      </p>}
    </section>
  );
}
