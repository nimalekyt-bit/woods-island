import { React } from '../react';
import { invoke } from '../ipc/client';

type ApiStatus = {
  enabled: boolean;
  running: boolean;
  port: number;
  url: string;
  token: string;
  error?: string | null;
};

export function LocalApiSettings({
  settings,
  save,
  ru,
  Row,
  Toggle,
}: {
  settings: { localApiEnabled?: boolean; localApiPort?: number };
  save: (patch: { localApiEnabled?: boolean; localApiPort?: number }) => void;
  ru: boolean;
  Row: React.ComponentType<{ title: string; hint?: string; stacked?: boolean; children: React.ReactNode }>;
  Toggle: React.ComponentType<{ value: boolean; onChange: (value: boolean) => void }>;
}) {
  const t = (r: string, e: string) => (ru ? r : e);
  const [status, setStatus] = React.useState<ApiStatus | null>(null);
  const [portDraft, setPortDraft] = React.useState(() => String(settings.localApiPort ?? 47821));
  const [copied, setCopied] = React.useState(false);

  const load = React.useCallback(() => {
    invoke('local_api_status')
      .then((res) => setStatus(res as ApiStatus))
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    load();
    const timer = window.setTimeout(load, 400);
    return () => window.clearTimeout(timer);
  }, [settings.localApiEnabled, settings.localApiPort, load]);

  React.useEffect(() => {
    setPortDraft(String(settings.localApiPort ?? 47821));
  }, [settings.localApiPort]);

  const commitPort = () => {
    const parsed = Number.parseInt(portDraft, 10);
    if (Number.isFinite(parsed) && parsed >= 1024 && parsed <= 65535) {
      save({ localApiPort: parsed });
    } else {
      setPortDraft(String(settings.localApiPort ?? 47821));
    }
  };

  const regenerate = () => {
    invoke('local_api_regenerate_token')
      .then((res) => setStatus(res as ApiStatus))
      .catch(() => {});
  };

  const copyToken = () => {
    if (!status?.token) return;
    navigator.clipboard?.writeText(status.token).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const port = status?.port ?? settings.localApiPort ?? 47821;
  const masked = status?.token ? `${status.token.slice(0, 6)}••••••••${status.token.slice(-4)}` : '—';
  const curlExample = `curl -X POST http://127.0.0.1:${port}/v1/card -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"title":"DeskBuds","subtitle":"L 80% · R 75%","tone":"ok"}'`;

  return (
    <div data-local-api-settings className="flex flex-col">
      <Row
        title={t('Локальный HTTP API', 'Local HTTP API')}
        hint={t(
          'Слушает только 127.0.0.1. Позволяет сторонним утилитам и скриптам показывать карточки и статусы на острове.',
          'Listens on 127.0.0.1 only. Lets third-party apps and scripts show cards and status badges on the island.',
        )}
      >
        <Toggle
          value={settings.localApiEnabled === true}
          onChange={(localApiEnabled) => save({ localApiEnabled })}
        />
      </Row>
      {settings.localApiEnabled === true && (
        <>
          <Row
            title={t('Порт и состояние', 'Port & status')}
            hint={
              status?.error
                ? `${t('Ошибка запуска:', 'Bind error:')} ${status.error}`
                : status?.running
                  ? `${t('Работает на', 'Listening on')} ${status.url}`
                  : t('Ожидание запуска…', 'Starting…')
            }
          >
            <input
              type="number"
              min={1024}
              max={65535}
              value={portDraft}
              onChange={(event) => setPortDraft(event.target.value)}
              onBlur={commitPort}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className="h-8 w-24 rounded-lg bg-white/8 px-2.5 text-center font-mono text-[12px] text-white outline-none focus:ring-1 focus:ring-white/30"
            />
          </Row>
          <Row
            title={t('Токен доступа', 'Bearer token')}
            hint={masked}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={copyToken}
                className="press h-7 rounded-lg bg-white/10 px-2.5 text-[11.5px] font-medium text-white hover:bg-white/16"
              >
                {copied ? t('Скопировано', 'Copied') : t('Копировать', 'Copy')}
              </button>
              <button
                type="button"
                onClick={regenerate}
                className="press h-7 rounded-lg bg-white/10 px-2.5 text-[11.5px] font-medium text-white/80 hover:bg-white/16 hover:text-white"
              >
                {t('Обновить', 'Rotate')}
              </button>
            </div>
          </Row>
          <div className="px-4 pb-3">
            <pre className="overflow-x-auto rounded-lg bg-black/35 p-2.5 font-mono text-[10.5px] leading-relaxed text-white/65">
              {curlExample}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}
