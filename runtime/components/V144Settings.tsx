import { React } from '../react';
import { invoke } from '../ipc/client';
import { CHARACTER_TINTS } from '../characters/tint';
import './character-tint.css';

export function CharacterTintPicker({
  value,
  onChange,
  ru,
}: {
  value?: string;
  onChange: (tint: string) => void;
  ru: boolean;
}) {
  const current = value ?? '';
  return (
    <div data-character-tint role="group" aria-label={ru ? 'Оттенок персонажа' : 'Character tint'}>
      {CHARACTER_TINTS.map((preset) => {
        const active = current === preset.id;
        return (
          <button
            key={preset.id || 'orig'}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(preset.id)}
            className="press"
          >
            <span
              data-character-swatch
              aria-hidden
              style={{ background: preset.swatch }}
            />
            <span>{ru ? preset.ru : preset.en}</span>
          </button>
        );
      })}
    </div>
  );
}

export function HotkeyConflictOwnersHint({ ru }: { ru: boolean }) {
  const [owners, setOwners] = React.useState<string[]>([]);
  React.useEffect(() => {
    void invoke('hotkey_conflict_owners', {})
      .then((list) => {
        if (Array.isArray(list)) setOwners(list as unknown as string[]);
      })
      .catch(() => {});
  }, []);
  if (owners.length === 0) return null;
  return (
    <div
      data-hotkey-owners
      className="mt-1 rounded-xl bg-black/25 px-3 py-2 text-[11.5px] text-white/75"
    >
      <span className="font-medium text-white/90">
        {ru ? 'Сейчас запущены и часто занимают клавиши: ' : 'Currently running apps that often claim hotkeys: '}
      </span>
      <span>{owners.join(', ')}</span>
    </div>
  );
}

export function SecondVpnSettings({
  s,
  save,
  ru,
  Toggle,
}: {
  s: Record<string, unknown>;
  save: (patch: Record<string, unknown>) => void;
  ru: boolean;
  Toggle: React.ComponentType<{ label?: string; value: boolean; onChange: (v: boolean) => void }>;
}) {
  const [open, setOpen] = React.useState(
    Boolean(s.vpnCustom2Name || s.vpnCustom2On || s.vpnCustom2Off),
  );
  const [name, setName] = React.useState(String(s.vpnCustom2Name ?? ''));
  const [cmdOn, setCmdOn] = React.useState(String(s.vpnCustom2On ?? ''));
  const [cmdOff, setCmdOff] = React.useState(String(s.vpnCustom2Off ?? ''));

  const field = (
    mark: string,
    val: string,
    setVal: (v: string) => void,
    key: string,
    placeholder: string,
    mono = true,
  ) => (
    <input
      data-vpn-custom2={mark}
      value={val}
      placeholder={placeholder}
      onChange={(e) => setVal(e.target.value)}
      onBlur={() => {
        const trimmed = val.trim();
        setVal(trimmed);
        if (trimmed !== String(s[key] ?? '')) save({ [key]: trimmed });
      }}
      spellCheck={false}
      className={`h-9 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 focus:ring-[#8ea2ff]/40 ${
        mono ? 'font-mono' : ''
      }`}
    />
  );

  return (
    <div className="border-t border-white/[0.06] px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13.5px] text-white/90">
            {ru ? 'Второй свой VPN-клиент' : 'Second custom VPN client'}
          </div>
          <div className="text-[11.5px] text-white/45">
            {ru
              ? 'Отдельный слот с собственной горячей клавишей (например, рабочий WireGuard + личный AmneziaWG)'
              : 'Separate slot with its own hotkey (e.g. work WireGuard + personal AmneziaWG)'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="press h-8 shrink-0 rounded-lg bg-white/[0.07] px-3 text-[12px] text-white/80 hover:bg-white/[0.12] hover:text-white"
        >
          {open ? (ru ? 'Свернуть' : 'Collapse') : (ru ? 'Настроить' : 'Configure')}
        </button>
      </div>
      {open && (
        <div className="mt-2.5 flex flex-col gap-2">
          {field('name', name, setName, 'vpnCustom2Name', ru ? 'Название, например Рабочий VPN' : 'Name, e.g. Work VPN', false)}
          {field('on', cmdOn, setCmdOn, 'vpnCustom2On', ru ? 'Подключить: команда или ссылка' : 'Connect: command or URL')}
          {field('off', cmdOff, setCmdOff, 'vpnCustom2Off', ru ? 'Отключить: команда или ссылка' : 'Disconnect: command or URL')}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[12px] text-white/65">
              {ru ? 'Запускать второй VPN от имени администратора' : 'Run second VPN commands as administrator'}
            </span>
            <Toggle
              label={ru ? 'Второй VPN от администратора' : 'Second VPN as administrator'}
              value={s.vpnCustom2Admin === true}
              onChange={(v) => save({ vpnCustom2Admin: v })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function CalendarFeedsSettings({
  feeds,
  save,
  ru,
}: {
  feeds: string[];
  save: (patch: { calendarFeeds: string[] }) => Promise<unknown> | void;
  ru: boolean;
}) {
  const [draft, setDraft] = React.useState(() => (feeds ?? []).join('\n'));
  const [status, setStatus] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const commit = () => {
    const next = draft
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return save({ calendarFeeds: next });
  };

  const syncNow = () => {
    setBusy(true);
    setStatus(ru ? 'Синхронизирую…' : 'Syncing…');
    void Promise.resolve(commit()).then(() => invoke('calendar_sync', {}))
      .then((res) => {
        const count = Array.isArray(res) ? (res as unknown as { source?: string }[]).filter(event => event.source && event.source !== 'local').length : 0;
        setStatus(
          ru ? `Синхронизировано событий: ${count}` : `Synced events: ${count}`,
        );
      })
      .catch((err) => setStatus(String(err)))
      .finally(() => setBusy(false));
  };

  return (
    <div data-calendar-feeds className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] text-white/90">
            {ru ? 'Календарь ICS (Google, Apple iCloud, TickTick)' : 'ICS Calendar feeds (Google, Apple iCloud, TickTick)'}
          </div>
          <div className="text-[12px] leading-snug text-white/45">
            {ru
              ? 'Вставь ссылки .ics или webcal:// по одной на строку. События видны во вкладке «Календарь». Остров напомнит за 10 минут до начала.'
              : 'Paste .ics or webcal:// links, one per line. Events appear in the Calendar tab. The island alerts 10 minutes before start.'}
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={syncNow}
          className="press h-8 shrink-0 rounded-lg bg-[#8ea2ff]/18 px-3 text-[12px] font-medium text-[#c5d1ff] hover:bg-[#8ea2ff]/28 disabled:opacity-50"
        >
          {busy ? (ru ? 'Обновляю…' : 'Syncing…') : (ru ? 'Синхронизировать' : 'Sync now')}
        </button>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        rows={3}
        spellCheck={false}
        placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
        className="resize-none rounded-lg bg-black/40 p-2.5 font-mono text-[12px] text-white/85 outline-none placeholder:text-white/25 focus:ring-1 focus:ring-[#8ea2ff]/40"
      />
      {status && <div className="text-[11.5px] text-white/55">{status}</div>}
    </div>
  );
}

interface PluginInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  commands: { id: string; title: string; action: string }[];
}

export function LocalPluginsSettings({
  ru,
  Toggle,
}: {
  ru: boolean;
  Toggle: React.ComponentType<{ label?: string; value: boolean; onChange: (v: boolean) => void }>;
}) {
  const [plugins, setPlugins] = React.useState<PluginInfo[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [error, setError] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [guide, setGuide] = React.useState(false);

  const reload = React.useCallback(() => {
    void invoke('plugins_list', {})
      .then((res) => {
        if (Array.isArray(res)) setPlugins(res as unknown as PluginInfo[]);
        setLoaded(true);
      })
      .catch(reason => { setError(String(reason)); setLoaded(true); });
  }, []);

  React.useEffect(() => {
    reload();
  }, [reload]);

  const toggle = (id: string, enabled: boolean) => {
    void invoke('plugins_toggle', { id, enabled })
      .then(reload)
      .catch(reason => setError(String(reason)));
  };

  return (
    <div data-plugins-settings className="flex flex-col gap-2.5 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] text-white/90">
            {ru ? 'Локальные плагины (команды Alt+Space)' : 'Local plugins (Alt+Space commands)'}
          </div>
          <div className="text-[12px] leading-snug text-white/45">
            {ru
              ? 'Добавляют свои команды в поиск острова. Например, открыть рабочую ссылку или скопировать часто используемый текст.'
              : 'Add your commands to island search, such as opening a work link or copying a frequent reply.'}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={reload}
            className="press h-8 rounded-lg bg-white/[0.06] px-2.5 text-[12px] text-white/75 hover:bg-white/[0.12] hover:text-white"
          >
            {ru ? 'Обновить' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => void invoke('plugins_open_dir', {}).catch(reason => setError(String(reason)))}
            className="press h-8 rounded-lg bg-[#8ea2ff]/18 px-3 text-[12px] font-medium text-[#c5d1ff] hover:bg-[#8ea2ff]/28"
          >
            {ru ? 'Открыть папку' : 'Open folder'}
          </button>
        </div>
      </div>
      <div className="rounded-xl bg-white/[0.05] px-3 py-2.5 text-[12px] text-white/65">
        <button type="button" aria-expanded={guide} onClick={() => setGuide(value => !value)}
          className="press rounded-md text-left font-semibold text-white/85 hover:text-white">
          {ru ? 'Как добавить свою команду' : 'How to add your own command'}
        </button>
        {guide && <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>{ru ? 'Создай пример и нажми «Открыть папку».' : 'Create the sample and open the folder.'}</li>
          <li>{ru ? 'В подпапке woods-example открой plugin.json. Поле title задаёт название команды, target — текст или ссылку, action — действие.' : 'Open plugin.json in woods-example. Set title for the command name, target for its text or link, and action for what it does.'}</li>
          <li>{ru ? 'Сохрани файл, нажми «Обновить», затем найди команду через Alt+Space.' : 'Save the file, click Refresh, and find the command with Alt+Space.'}</li>
        </ol>}
      </div>
      {loaded && plugins.length === 0 ? (
        <div className="rounded-xl bg-black/30 px-3 py-2.5 text-[12px] text-white/45">
          {ru
            ? 'Плагинов пока нет.'
            : 'No plugins installed yet.'}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {plugins.map((pl) => (
            <div
              key={pl.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-black/30 px-3 py-2 ring-1 ring-white/[0.05]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-white/90">
                  <span className="truncate">{pl.name}</span>
                  <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-white/50">
                    v{pl.version} · {pl.commands.length}
                  </span>
                </div>
                {pl.description && (
                  <div className="truncate text-[11.5px] text-white/45">{pl.description}</div>
                )}
                {pl.commands.map(command => (
                  <div key={command.id} className="mt-1 flex items-center gap-2 text-[11px] text-white/65">
                    <span className="truncate">{command.title}</span>
                    <span className="text-white/40">{command.action === 'copy' ? (ru ? 'Копирование' : 'Copy')
                      : command.action === 'url' ? (ru ? 'Ссылка' : 'Link') : (ru ? 'Запуск' : 'Launch')}</span>
                    {pl.enabled && pl.id === 'woods-example' && command.id === 'copy-example' && command.action === 'copy' &&
                      <button type="button" className="press rounded-md bg-white/10 px-2 py-1 text-white/80" onClick={() => {
                        setError('');
                        void invoke('plugins_run', { pluginId: pl.id, commandId: command.id }).then(() =>
                          setStatus(ru ? 'Пример выполнен. Текст в буфере.' : 'Sample ran. Text copied.'),
                        ).catch(reason => setError(String(reason)));
                      }}>{ru ? 'Попробовать' : 'Try it'}</button>}
                  </div>
                ))}
              </div>
              <Toggle
                label={pl.name}
                value={pl.enabled}
                onChange={(v) => toggle(pl.id, v)}
              />
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="press rounded-lg bg-white/10 px-3 py-1.5 text-[12px] text-white/85 hover:bg-white/15"
          onClick={() => {
            setError('');
            void invoke('plugins_create_sample', {}).then(() => {
              reload();
              setStatus(ru ? 'Пример доступен. Найди Woods Example через Alt+Space.' : 'Sample ready. Search for Woods Example with Alt+Space.');
            }).catch(err => setError(String(err)));
          }}
        >
          {ru ? 'Создать пример плагина' : 'Create sample plugin'}
        </button>
        {error && <span role="alert" className="text-[12px] text-danger">{error}</span>}
      </div>
      {status && <span role="status" className="text-[12px] text-white/70">{status}</span>}
    </div>
  );
}
