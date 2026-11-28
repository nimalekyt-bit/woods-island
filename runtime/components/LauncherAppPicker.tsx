import type { KeyboardEvent, RefObject } from 'react';
import { scoreAppSearch } from '../island/app-search';
import { focusInputAfterActivation } from '../island/input-focus';
import { handleLauncherPaste, launcherWebsiteUrl } from '../island/launcher-input';
import { invoke } from '../ipc/client';
import type { JsonValue } from '../ipc/generated';
import { React } from '../react';
import { ProgramIcon } from './ProgramIcon';
import { Check, FolderOpen, Link2, Monitor, Plus, SearchIcon, XIcon } from './settings-icons';

type AppEntry = { path: string; name: string; launchKey?: string };
type Props = {
  panelRef: RefObject<HTMLElement>;
  items: AppEntry[];
  ru: boolean;
  onClose: () => void;
  onLink: (url?: string) => void;
  onSaved: (items: JsonValue[]) => void;
  setAsking: (asking: boolean) => void;
};

const MAX_RESULTS = 12;
const pathKey = (path: string) => path.replace(/\//g, '\\').toLowerCase();
const isAppEntry = (value: JsonValue): value is AppEntry =>
  typeof value === 'object' && value !== null && !Array.isArray(value) &&
  typeof value.name === 'string' && typeof value.path === 'string';

export function LauncherAppPicker({ panelRef, items, ru, onClose, onLink, onSaved, setAsking }: Props) {
  const text = (russian: string, english: string) => ru ? russian : english;
  const [query, setQuery] = React.useState('');
  const [catalog, setCatalog] = React.useState<AppEntry[] | null>(null);
  const [catalogFailed, setCatalogFailed] = React.useState(false);
  const [active, setActive] = React.useState<number | null>(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const pending = React.useRef(false);
  const mounted = React.useRef(false);
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  React.useEffect(() => {
    mounted.current = true;
    let listening = true;
    const cancelFocus = focusInputAfterActivation(() => input.current, () => invoke('take_focus'));
    void invoke('palette_apps').then(entries => {
      if (!listening) return;
      const unique = new Map<string, AppEntry>();
      for (const entry of entries.filter(isAppEntry)) {
        const key = pathKey(entry.path);
        if (!unique.has(key)) unique.set(key, entry);
      }
      setCatalog([...unique.values()]);
    }).catch(() => {
      if (listening) setCatalogFailed(true);
    });
    return () => {
      mounted.current = false;
      listening = false;
      cancelFocus();
    };
  }, []);

  const addedPaths = React.useMemo(() => new Set(items.filter(item => item?.path).flatMap(item =>
    item.launchKey ? [pathKey(item.path), item.launchKey] : [pathKey(item.path)])), [items]);
  const term = query.trim();
  const website = launcherWebsiteUrl(term);
  const apps = React.useMemo(() => (catalog ?? [])
    .map(app => ({ ...app, added: addedPaths.has(pathKey(app.path)) || (!!app.launchKey && addedPaths.has(app.launchKey)), score: term ? scoreAppSearch(app.name, term) : 1 }))
    .filter(app => app.score > 0 && (term || !app.added))
    .sort((a, b) => b.score - a.score || Number(a.added) - Number(b.added))
    .slice(0, MAX_RESULTS), [addedPaths, catalog, term]);
  const results = website
    ? [{ path: website, name: term, added: false }, ...apps]
    : apps;
  const selected = active !== null && active < results.length ? active
    : results.length ? Math.max(0, results.findIndex(app => !app.added)) : -1;

  React.useLayoutEffect(() => {
    if (active !== null) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
    else if (list.current) list.current.scrollTop = 0;
  }, [active, term]);

  async function add(paths?: string[]) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (!paths) {
        setAsking(true);
        try {
          paths = await invoke('launcher_pick_paths');
        } finally {
          setAsking(false);
        }
      }
      if (!paths.length || !mounted.current) return;
      if (paths.every(path => addedPaths.has(pathKey(path)))) {
        setError(text('Эти ярлыки уже в лаунчере.', 'These shortcuts are already in the launcher.'));
        return;
      }
      const saved = await invoke('launcher_add', { paths });
      if (mounted.current) onSaved(saved);
    } catch {
      if (mounted.current) setError(text('Не удалось добавить ярлык. Проверь, доступен ли файл.', 'Could not add the shortcut. Check that the file is available.'));
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!pending.current) onClose();
      return;
    }
    if (!input.current || event.target !== input.current) return;
    if (handleLauncherPaste(event, input.current) || !results.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActive((selected + direction + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const app = results[selected];
      if (app && !app.added) {
        if (app.path === website) onLink(website);
        else void add([app.path]);
      }
    }
  }

  const noResults = catalogFailed ? text('Каталог Windows недоступен.', 'The Windows app list is unavailable.')
    : catalog === null ? text('Загружаю ярлыки…', 'Loading shortcuts…')
    : term ? text('Ничего не найдено.', 'No matches.')
    : text('Нет новых ярлыков в каталоге.', 'No new shortcuts in the app list.');
  return (
    <section ref={panelRef} data-launcher-picker role="dialog" aria-label={text('Добавить в лаунчер', 'Add to launcher')}
      onKeyDown={handleKeys} aria-busy={busy} className="absolute bottom-[calc(100%+6px)] left-0 z-10 flex flex-col rounded-2xl bg-sheet p-1.5 shadow-2xl">
      <div className="flex h-8 shrink-0 items-center gap-2 rounded-xl bg-tile px-2.5 focus-within:ring-1 focus-within:ring-accent/50">
        <SearchIcon size={14} className="shrink-0 text-ink-2" aria-hidden="true" />
        <input ref={input} data-launcher-search type="text" role="combobox" aria-expanded="true"
          aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={results[selected] ? `${listId}-${selected}` : undefined}
          aria-label={text('Поиск приложений и ярлыков', 'Search apps and shortcuts')}
          placeholder={text('Найти приложение или ярлык…', 'Find an app or shortcut…')}
          autoComplete="off" spellCheck={false} value={query} onChange={event => {
            setQuery(event.target.value);
            setActive(null);
            setError('');
          }} className="min-w-0 flex-1 text-[12px] text-ink outline-none placeholder:text-ink-3" />
        <button type="button" onClick={onClose} disabled={busy} title={text('Закрыть (Esc)', 'Close (Esc)')}
          aria-label={text('Закрыть', 'Close')} className="press grid size-6 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-tile-hover hover:text-ink">
          <XIcon size={14} />
        </button>
      </div>
      <div ref={list} id={listId} role="listbox" aria-label={text('Ярлыки Windows', 'Windows shortcuts')}
        data-launcher-results className="scroll-thin mt-1">
        {results.map((app, index) => (
          <button type="button" key={app.path} id={`${listId}-${index}`}
            data-launcher-app={app.path === website ? undefined : app.path}
            data-launcher-website={app.path === website ? true : undefined}
            role="option" aria-selected={selected === index} aria-disabled={app.added || busy} tabIndex={-1}
            title={app.name} onMouseDown={event => event.preventDefault()} onClick={() => {
              if (busy || app.added) return;
              if (app.path === website) onLink(website);
              else void add([app.path]);
            }}
            className={`flex h-7 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] ${selected === index ? 'bg-tile-hover' : 'hover:bg-tile'} ${app.added ? 'text-ink-2' : 'text-ink'}`}>
            <span className="wi-launcher-result-icon">
              {app.path === website
                ? <Link2 size={15} className="text-accent-ink" aria-hidden="true" />
                : <ProgramIcon path={app.path} fallback={<Monitor size={15} className="text-ink-3" aria-hidden="true" />} />}
            </span>
            <span className="min-w-0 flex-1 truncate">{app.name}</span>
            {app.path === website
              ? <span className="shrink-0 text-[10px] text-ink-2">{text('Добавить сайт', 'Add website')}</span>
              : app.added
              ? <span className="flex shrink-0 items-center gap-1 text-[10px] text-ink-2"><Check size={12} />{text('Добавлено', 'Added')}</span>
              : <Plus size={13} className="shrink-0 text-ink-3" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {!results.length && <p role="status" className="flex min-h-9 items-center px-2 text-[11px] text-ink-2">{noResults}</p>}
      {error && <p role="alert" className="px-2 py-1 text-[11px] leading-tight text-danger">{error}</p>}
      <div data-launcher-actions className="mt-1 flex shrink-0 items-center justify-between gap-1 px-0.5 pt-1">
        <button type="button" data-launcher-browse disabled={busy} className="press" onClick={() => void add()}>
          <FolderOpen size={14} aria-hidden="true" />{text('Выбрать файл…', 'Choose a file…')}
        </button>
        <button type="button" data-launcher-link disabled={busy} className="press" onClick={() => onLink()}>
          <Link2 size={14} aria-hidden="true" />{text('Добавить ссылку', 'Add a link')}
        </button>
      </div>
    </section>
  );
}
