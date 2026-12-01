import { React } from '../react';
import { listen } from '@tauri-apps/api/event';
import { api } from '../ipc/legacy-api';
import { SectionHeader, SettingGroup } from './SettingsChrome';
import woodsLogo from '../../src-tauri/icons/icon.png';

export interface DiscordRpcUser {
  id?: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string | null;
}

export interface DiscordRpcStatus {
  enabled: boolean;
  state: 'off' | 'missing_client_id' | 'searching' | 'connected' | 'error';
  connected: boolean;
  hasDefaultClientId: boolean;
  clientIdConfigured: boolean;
  user: DiscordRpcUser | null;
  activeMode: string | null;
  activeSummary: string | null;
  activity: Record<string, any> | null;
  testMode: string | null;
  error: string | null;
  updatedAt?: number;
}

interface DiscordSettingsProps {
  settings: Record<string, any>;
  onSave: (patch: Record<string, any>) => void;
  en: boolean;
}

type PreviewScene = 'live' | 'music' | 'pause' | 'focus' | 'obs' | 'agents' | 'pet';

const PET_NAMES: Record<string, [string, string]> = {
  liquid: ['Жидкий остров', 'Liquid island'],
  tail: ['Хвост', 'Tail'],
  legs: ['Остров на ножках', 'Island on legs'],
  pixel: ['Пиксель', 'Pixel'],
  spark: ['Искра', 'Spark'],
  eyes: ['Глазки', 'Eyes'],
  bot: ['Бот', 'Bot'],
  cat: ['Котик', 'Kitty'],
  blob: ['Капля', 'Blob'],
  jelly: ['Медуза', 'Jellyfish'],
  sloth: ['Ленивец', 'Sloth'],
  astro: ['Космонавт', 'Astronaut'],
  sprout: ['Росток', 'Sprout'],
  swarm: ['Рой', 'Swarm'],
  kao: ['Каомодзи', 'Kaomoji'],
  hamster: ['Хомяк в колесе', 'Hamster wheel'],
  stick: ['Человечек', 'Stick figure'],
  koi: ['Карп кои', 'Koi'],
  snail: ['Улитка', 'Snail'],
  fire: ['Огонёк', 'Campfire'],
  lava: ['Лава-лампа', 'Lava lamp'],
  iris: ['Объектив', 'Lens'],
  coffee: ['Кофе', 'Coffee'],
  cradle: ['Маятник Ньютона', "Newton's cradle"],
  pulse: ['Пульс', 'Pulse'],
  fox: ['Лисичка', 'Fox'],
  snowman: ['Снеговик', 'Snowman'],
  frost: ['Дед Мороз', 'Father Frost'],
  bullfinch: ['Снегирь', 'Bullfinch'],
  ginger: ['Пряник', 'Gingerbread man'],
  deer: ['Олень', 'Reindeer'],
  pumpkin: ['Тыква', 'Pumpkin'],
  'iskorka-cat': ['Искорка', 'Iskorka'],
  'artifact-foldling': ['Складень', 'Foldling'],
  'artifact-knotling': ['Узелок', 'Knotling'],
  'noct-manta': ['Лунный Нокт', 'Lunar Noct'],
  'null-star-thief': ['Нуль', 'Null'],
  'paradox-fold': ['Парадокс', 'Paradox'],
  kryazhik: ['Кряжик', 'Kryazhik'],
  nokt: ['Нокт', 'Nokt'],
  latunchik: ['Латунчик', 'Latunchik'],
  shursh: ['Шурш', 'Shursh'],
  skol: ['Скол', 'Skol'],
};

function petName(id: string | undefined, en: boolean): string {
  const key = id || 'liquid';
  const found = PET_NAMES[key];
  if (found) return en ? found[1] : found[0];
  if (key === 'none') return 'Woods Island';
  return key.replace(/[-_]/g, ' ');
}

function isValidHttpUrl(raw: string): boolean {
  const v = raw.trim();
  if (!v) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function DiscordIcon({ size = 15, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

function Switch({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      onClick={() => onChange(!value)}
      className="press wi-discord-switch"
    >
      <span className="wi-discord-switch-thumb" />
    </button>
  );
}

function PresetThumb({ id }: { id: string }) {
  if (id === 'music') {
    return (
      <div className="wi-dp-thumb" aria-hidden="true">
        <div className="wi-dp-row">
          <div className="wi-dp-art wi-dp-art-music" />
          <div className="wi-dp-lines">
            <span className="wi-dp-line-a" />
            <span className="wi-dp-line-b" />
          </div>
        </div>
        <div className="wi-dp-bar">
          <div className="wi-dp-bar-fill" style={{ width: '58%' }} />
        </div>
      </div>
    );
  }
  if (id === 'focus') {
    return (
      <div className="wi-dp-thumb" aria-hidden="true">
        <div className="wi-dp-row">
          <div className="wi-dp-ring">
            <div className="wi-dp-ring-inner" />
          </div>
          <div className="wi-dp-lines">
            <span className="wi-dp-line-a" style={{ width: '68%' }} />
            <span className="wi-dp-time-chip">18:42</span>
          </div>
        </div>
      </div>
    );
  }
  if (id === 'streamer') {
    return (
      <div className="wi-dp-thumb" aria-hidden="true">
        <div className="flex items-center justify-between gap-2">
          <span className="wi-dp-live-pill">
            <span className="wi-dp-live-dot" />
            LIVE
          </span>
          <span className="font-mono text-[9.5px] text-white/45">30:40</span>
        </div>
        <div className="wi-dp-mini-btn" />
      </div>
    );
  }
  return (
    <div className="wi-dp-thumb" aria-hidden="true">
      <div className="wi-dp-row">
        <div className="wi-dp-art wi-dp-art-woods">
          <img src={woodsLogo} alt="" style={{ width: 16, height: 16, objectFit: 'contain' }} />
          <span className="wi-dp-pet-dot" />
        </div>
        <div className="wi-dp-lines">
          <span className="wi-dp-line-a" style={{ width: '84%' }} />
          <div className="wi-dp-bar">
            <div className="wi-dp-bar-fill" style={{ width: '44%', background: '#a5b4fc' }} />
          </div>
        </div>
      </div>
      <div className="flex gap-1">
        <div className="wi-dp-mini-btn" />
        <div className="wi-dp-mini-btn" />
      </div>
    </div>
  );
}

function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="wi-setting-row flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] leading-snug text-white">{title}</div>
        {hint && <div className="mt-0.5 text-[12px] leading-snug text-white/45">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Segmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (next: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="flex flex-wrap rounded-lg bg-white/[0.06] p-0.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`press rounded-md px-2.5 py-1 text-[12px] transition-colors ${
            value === opt.value
              ? 'bg-white/16 font-medium text-white shadow-sm'
              : 'text-white/55 hover:text-white/85'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

interface PreviewCardModel {
  hidden?: boolean;
  hiddenReason?: string;
  eyebrow: string;
  memberLine: string;
  details: string;
  state: string;
  coverKind: 'music' | 'focus' | 'obs' | 'agents' | 'pet' | 'custom' | 'url';
  coverUrl?: string;
  smallBadge?: string;
  timestampMode?: 'bar' | 'elapsed' | 'countdown' | 'none';
  progressPct?: number;
  timeLeft?: string;
  timeRight?: string;
  buttons: Array<{ label: string; url: string }>;
}

function buildPreviewModel(
  scene: PreviewScene,
  settings: Record<string, any>,
  status: DiscordRpcStatus | null,
  en: boolean,
): PreviewCardModel {
  const t = (ru: string, enText: string) => (en ? enText : ru);
  const cardStyle = settings.discordRpcCardStyle || 'classic';
  const tsMode = settings.discordRpcTimestampMode || 'bar';
  const headerMode = settings.discordRpcDisplayHeader || 'artist';
  const showWoodsBtn = settings.discordRpcShowWoodsButton !== false;
  const actionBtn = settings.discordRpcActionButton || 'auto';
  const pet = petName(settings.character, en);

  const mkButtons = (autoLabel?: string, autoUrl?: string) => {
    const list: Array<{ label: string; url: string }> = [];
    if (actionBtn === 'auto' && autoLabel && autoUrl) {
      list.push({ label: autoLabel, url: autoUrl });
    } else if (
      actionBtn === 'custom' &&
      (settings.discordRpcCustomButtonLabel || '').trim() &&
      isValidHttpUrl(settings.discordRpcCustomButtonUrl || '')
    ) {
      list.push({
        label: String(settings.discordRpcCustomButtonLabel).trim().slice(0, 32),
        url: String(settings.discordRpcCustomButtonUrl).trim(),
      });
    }
    if (showWoodsBtn && list.length < 2) {
      list.push({ label: 'Woods Island', url: 'https://island.woodslab.top' });
    }
    return list;
  };

  if (scene === 'live' && status?.activity) {
    const act = status.activity;
    const typeNum = Number(act.type ?? 0);
    const eyebrow =
      typeNum === 2
        ? t('СЛУШАЕТ', 'LISTENING TO')
        : typeNum === 3
          ? t('СМОТРИТ', 'WATCHING')
          : t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND');
    const details = String(act.details || 'Woods Island');
    const state = String(act.state || '');
    const memberLine =
      typeNum === 2
        ? `${t('Слушает', 'Listening to')} ${
            headerMode === 'track' ? details : headerMode === 'app' ? 'Woods Island' : state || details
          }`
        : typeNum === 3
          ? `${t('Смотрит', 'Watching')} ${details}`
          : details;
    const largeImage = typeof act.assets?.large_image === 'string' ? act.assets.large_image : '';
    const hasStart = typeof act.timestamps?.start === 'number';
    const hasEnd = typeof act.timestamps?.end === 'number';
    const btns = Array.isArray(act.buttons)
      ? act.buttons
          .filter((b: any) => b?.label && b?.url)
          .map((b: any) => ({ label: String(b.label), url: String(b.url) }))
      : [];
    return {
      eyebrow,
      memberLine,
      details,
      state,
      coverKind: largeImage.startsWith('https://') ? 'url' : 'music',
      coverUrl: largeImage.startsWith('https://') ? largeImage : undefined,
      smallBadge: act.assets?.large_text
        ? String(act.assets.large_text)
        : act.assets?.small_text
          ? String(act.assets.small_text)
          : undefined,
      timestampMode: hasStart && hasEnd ? 'bar' : hasEnd ? 'countdown' : hasStart ? 'elapsed' : 'none',
      progressPct: 38,
      timeLeft: '01:14',
      timeRight: '03:20',
      buttons: btns,
    };
  }

  const effectiveScene: PreviewScene = scene === 'live' ? 'music' : scene;

  if (effectiveScene === 'music') {
    if (settings.discordRpcMusic === false) {
      return {
        hidden: true,
        hiddenReason: t('Отображение музыки выключено', 'Music status is turned off'),
        eyebrow: t('СЛУШАЕТ', 'LISTENING TO'),
        memberLine: t('Активность скрыта', 'Activity hidden'),
        details: '',
        state: '',
        coverKind: 'music',
        buttons: [],
      };
    }
    const title = t('Ночной город', 'Midnight City');
    const artist = 'Woods FM';
    const memberTarget =
      headerMode === 'track' ? title : headerMode === 'app' ? 'Woods Island' : artist;
    return {
      eyebrow: t('СЛУШАЕТ', 'LISTENING TO'),
      memberLine: `${t('Слушает', 'Listening to')} ${memberTarget}`,
      details: title,
      state: artist,
      coverKind: 'music',
      smallBadge:
        cardStyle === 'minimal'
          ? undefined
          : cardStyle === 'pet'
            ? `${t('Питомец', 'Pet')}: ${pet}`
            : t('Яндекс Музыка', 'Yandex Music'),
      timestampMode: tsMode === 'off' ? 'none' : tsMode === 'elapsed' ? 'elapsed' : 'bar',
      progressPct: 36,
      timeLeft: '01:14',
      timeRight: '03:24',
      buttons: mkButtons(t('Найти трек', 'Find track'), 'https://music.yandex.ru'),
    };
  }

  if (effectiveScene === 'pause') {
    const pauseMode = settings.discordRpcPauseMode || 'grace';
    if (settings.discordRpcMusic === false || pauseMode === 'hide') {
      return {
        hidden: true,
        hiddenReason: t(
          'На паузе статус сразу очищается (не висит в профиле)',
          'Status clears immediately when paused',
        ),
        eyebrow: t('СЛУШАЕТ', 'LISTENING TO'),
        memberLine: t('Статус очищен', 'Activity cleared'),
        details: '',
        state: '',
        coverKind: 'music',
        buttons: [],
      };
    }
    const title = t('Ночной город', 'Midnight City');
    const artist = 'Woods FM';
    return {
      eyebrow:
        pauseMode === 'grace'
          ? t('СЛУШАЕТ · СКРОЕТСЯ ЧЕРЕЗ 15 С', 'LISTENING · HIDES IN 15S')
          : t('СЛУШАЕТ', 'LISTENING TO'),
      memberLine: `${t('Слушает', 'Listening to')} ${artist}`,
      details: title,
      state: `${artist} · ${t('На паузе', 'Paused')}`,
      coverKind: 'music',
      smallBadge:
        cardStyle === 'minimal' ? undefined : t('На паузе · Яндекс Музыка', 'Paused · Yandex Music'),
      timestampMode: 'none',
      buttons: mkButtons(t('Найти трек', 'Find track'), 'https://music.yandex.ru'),
    };
  }

  if (effectiveScene === 'focus') {
    if (settings.discordRpcFocus === false) {
      return {
        hidden: true,
        hiddenReason: t('Отображение фокуса и таймеров выключено', 'Focus & timers are turned off'),
        eyebrow: t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND'),
        memberLine: t('Активность скрыта', 'Activity hidden'),
        details: '',
        state: '',
        coverKind: 'focus',
        buttons: [],
      };
    }
    const showLabel = settings.discordRpcFocusShowLabel === true;
    const details = showLabel
      ? t('Вёрстка релиза 1.4.5', 'Release 1.4.5 polish')
      : t('В фокусе · Работа', 'Deep Focus');
    return {
      eyebrow: t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND'),
      memberLine: details,
      details,
      state: t('Помодоро · Раунд 2', 'Pomodoro · Round 2'),
      coverKind: 'focus',
      smallBadge: cardStyle === 'minimal' ? undefined : `Woods Island · ${pet}`,
      timestampMode: tsMode === 'off' ? 'none' : 'countdown',
      timeLeft: t('осталось 18:42', '18:42 left'),
      buttons: mkButtons(),
    };
  }

  if (effectiveScene === 'obs') {
    if (settings.discordRpcObs === false) {
      return {
        hidden: true,
        hiddenReason: t('Отображение OBS выключено', 'OBS status is turned off'),
        eyebrow: t('СМОТРИТ', 'WATCHING'),
        memberLine: t('Активность скрыта', 'Activity hidden'),
        details: '',
        state: '',
        coverKind: 'obs',
        buttons: [],
      };
    }
    const obsUrl = (settings.discordRpcObsUrl || '').trim();
    return {
      eyebrow: t('В ЭФИРЕ · OBS STUDIO', 'LIVE · OBS STUDIO'),
      memberLine: t('В эфире · OBS Studio', 'Live on OBS Studio'),
      details: t('В эфире · OBS Studio', 'Live on OBS Studio'),
      state: t('Прямой эфир', 'Live broadcast'),
      coverKind: 'obs',
      smallBadge: cardStyle === 'minimal' ? undefined : 'OBS Studio',
      timestampMode: tsMode === 'off' ? 'none' : 'elapsed',
      timeLeft: t('30:40 в эфире', '30:40 elapsed'),
      buttons: mkButtons(
        isValidHttpUrl(obsUrl) ? t('Смотреть стрим', 'Watch stream') : undefined,
        isValidHttpUrl(obsUrl) ? obsUrl : undefined,
      ),
    };
  }

  if (effectiveScene === 'agents') {
    if (settings.discordRpcAgents !== true) {
      return {
        hidden: true,
        hiddenReason: t(
          'Статус ИИ-агентов выключен по умолчанию ради приватности',
          'AI agents status is off by default for privacy',
        ),
        eyebrow: t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND'),
        memberLine: t('Активность скрыта', 'Activity hidden'),
        details: '',
        state: '',
        coverKind: 'agents',
        buttons: [],
      };
    }
    return {
      eyebrow: t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND'),
      memberLine: t('Кодит с Claude Code', 'Coding with Claude Code'),
      details: t('Кодит с Claude Code', 'Coding with Claude Code'),
      state: t('Активная сессия агента', 'Agent session active'),
      coverKind: 'agents',
      smallBadge: cardStyle === 'minimal' ? undefined : 'Woods Island',
      timestampMode: 'none',
      buttons: mkButtons(),
    };
  }

  // Pet / Idle scene
  const idleMode = settings.discordRpcIdleMode || 'off';
  if (idleMode === 'off') {
    return {
      hidden: true,
      hiddenReason: t(
        'В простое активность полностью очищается — не мешает играм',
        'Idle clears activity completely so it never clutters your profile',
      ),
      eyebrow: t('ПРОСТОЙ', 'IDLE'),
      memberLine: t('Профиль чист', 'Profile is clean'),
      details: '',
      state: '',
      coverKind: 'pet',
      buttons: [],
    };
  }
  if (idleMode === 'custom') {
    const details = (settings.discordRpcIdleDetails || '').trim() || 'Woods Island';
    const state = (settings.discordRpcIdleState || '').trim() || t('На связи', 'Online');
    return {
      eyebrow: t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND'),
      memberLine: details,
      details,
      state,
      coverKind: 'custom',
      timestampMode: 'none',
      buttons: mkButtons(),
    };
  }
  return {
    eyebrow: t('ИГРАЕТ В WOODS ISLAND', 'PLAYING WOODS ISLAND'),
    memberLine: `${t('Питомец', 'Pet')}: ${pet}`,
    details: t(`Чиллит с питомцем: ${pet}`, `Chilling with ${pet}`),
    state: t('Woods Island для Windows', 'Woods Island HUD'),
    coverKind: 'pet',
    timestampMode: 'none',
    buttons: mkButtons(),
  };
}

function PreviewCover({
  kind,
  url,
  badge,
}: {
  kind: PreviewCardModel['coverKind'];
  url?: string;
  badge?: string;
}) {
  const palette: Record<string, string> = {
    music: 'linear-gradient(135deg, #5865f2 0%, #9b7bff 52%, #ec4899 100%)',
    focus: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
    obs: 'linear-gradient(135deg, #ef4444 0%, #991b1b 100%)',
    agents: 'linear-gradient(135deg, #8b5cf6 0%, #3b82f6 100%)',
    pet: 'linear-gradient(135deg, #10b981 0%, #6366f1 100%)',
    custom: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)',
    url: 'linear-gradient(135deg, #1e2028 0%, #14151a 100%)',
  };

  return (
    <div className="wi-discord-cover-wrap">
      <div
        className="wi-discord-cover"
        style={{ background: palette[kind] || palette.music }}
      >
        {kind === 'url' && url ? (
          <img src={url} alt="" className="size-full object-cover" />
        ) : (
          <img
            src={woodsLogo}
            alt=""
            style={{ width: 42, height: 42, objectFit: 'contain', filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.45))' }}
          />
        )}
      </div>
      {badge && (
        <div title={badge} className="wi-discord-cover-badge">
          <img src={woodsLogo} alt="" style={{ width: 16, height: 16, borderRadius: 999, objectFit: 'contain' }} />
        </div>
      )}
    </div>
  );
}

const PRESETS = [
  {
    id: 'music',
    icon: '♪',
    ru: 'Только музыка',
    en: 'Music Only',
    descRu: 'Как Spotify, но для Яндекс Музыки и браузера',
    descEn: 'Spotify-like status for Yandex Music & browsers',
    patch: {
      discordRpcMusic: true,
      discordRpcVideoWatching: false,
      discordRpcPauseMode: 'grace',
      discordRpcMediaFilter: 'all',
      discordRpcDisplayHeader: 'artist',
      discordRpcCardStyle: 'classic',
      discordRpcTimestampMode: 'bar',
      discordRpcFocus: false,
      discordRpcObs: false,
      discordRpcAgents: false,
      discordRpcIdleMode: 'off',
      discordRpcFullscreenMode: 'music_only',
      discordRpcActionButton: 'auto',
    },
  },
  {
    id: 'focus',
    icon: '◎',
    ru: 'Фокус и работа',
    en: 'Focus & Work',
    descRu: 'Музыка + Pomodoro с обратным отсчётом',
    descEn: 'Music + Pomodoro countdown, quiet in games',
    patch: {
      discordRpcMusic: true,
      discordRpcVideoWatching: true,
      discordRpcPauseMode: 'grace',
      discordRpcMediaFilter: 'music',
      discordRpcDisplayHeader: 'artist',
      discordRpcCardStyle: 'classic',
      discordRpcTimestampMode: 'bar',
      discordRpcFocus: true,
      discordRpcFocusShowLabel: false,
      discordRpcObs: false,
      discordRpcAgents: false,
      discordRpcIdleMode: 'off',
      discordRpcFullscreenMode: 'music_only',
      discordRpcActionButton: 'auto',
    },
  },
  {
    id: 'streamer',
    icon: '●',
    ru: 'Стример',
    en: 'Streamer',
    descRu: 'Музыка + OBS прямой эфир со ссылкой',
    descEn: 'Music + live OBS broadcast & stream button',
    patch: {
      discordRpcMusic: true,
      discordRpcVideoWatching: true,
      discordRpcPauseMode: 'hide',
      discordRpcMediaFilter: 'all',
      discordRpcDisplayHeader: 'track',
      discordRpcCardStyle: 'classic',
      discordRpcTimestampMode: 'bar',
      discordRpcFocus: false,
      discordRpcObs: true,
      discordRpcAgents: false,
      discordRpcIdleMode: 'off',
      discordRpcFullscreenMode: 'keep',
      discordRpcActionButton: 'auto',
    },
  },
  {
    id: 'woods',
    icon: '✦',
    ru: 'Максимум Woods',
    en: 'Full Woods',
    descRu: 'Музыка, фокус, OBS и твой питомец в простое',
    descEn: 'Music, focus, OBS & your Woods pet when idle',
    patch: {
      discordRpcMusic: true,
      discordRpcVideoWatching: true,
      discordRpcPauseMode: 'show',
      discordRpcMediaFilter: 'all',
      discordRpcDisplayHeader: 'artist',
      discordRpcCardStyle: 'pet',
      discordRpcTimestampMode: 'bar',
      discordRpcFocus: true,
      discordRpcObs: true,
      discordRpcAgents: false,
      discordRpcIdleMode: 'pet',
      discordRpcFullscreenMode: 'music_only',
      discordRpcShowWoodsButton: true,
      discordRpcActionButton: 'auto',
    },
  },
];

export function DiscordSettings({ settings, onSave, en }: DiscordSettingsProps) {
  const t = (ru: string, enText: string) => (en ? enText : ru);
  const [status, setStatus] = React.useState<DiscordRpcStatus | null>(null);
  const [scene, setScene] = React.useState<PreviewScene>('music');
  const [obsUrlDraft, setObsUrlDraft] = React.useState<string>(
    String(settings.discordRpcObsUrl || ''),
  );
  const [idleDetailsDraft, setIdleDetailsDraft] = React.useState<string>(
    String(settings.discordRpcIdleDetails || ''),
  );
  const [idleStateDraft, setIdleStateDraft] = React.useState<string>(
    String(settings.discordRpcIdleState || ''),
  );
  const [customBtnLabel, setCustomBtnLabel] = React.useState<string>(
    String(settings.discordRpcCustomButtonLabel || ''),
  );
  const [customBtnUrl, setCustomBtnUrl] = React.useState<string>(
    String(settings.discordRpcCustomButtonUrl || ''),
  );

  React.useEffect(() => {
    setObsUrlDraft(String(settings.discordRpcObsUrl || ''));
  }, [settings.discordRpcObsUrl]);
  React.useEffect(() => {
    setIdleDetailsDraft(String(settings.discordRpcIdleDetails || ''));
  }, [settings.discordRpcIdleDetails]);
  React.useEffect(() => {
    setIdleStateDraft(String(settings.discordRpcIdleState || ''));
  }, [settings.discordRpcIdleState]);
  React.useEffect(() => {
    setCustomBtnLabel(String(settings.discordRpcCustomButtonLabel || ''));
  }, [settings.discordRpcCustomButtonLabel]);
  React.useEffect(() => {
    setCustomBtnUrl(String(settings.discordRpcCustomButtonUrl || ''));
  }, [settings.discordRpcCustomButtonUrl]);

  React.useEffect(() => {
    let active = true;
    const poll = () => {
      void api
        .discordRpcStatus()
        .then((res) => {
          if (active && res && typeof res === 'object') {
            setStatus(res as unknown as DiscordRpcStatus);
          }
        })
        .catch(() => {});
    };
    poll();
    const unlistenPromise = listen('discord:status', (event) => {
      if (active && event.payload && typeof event.payload === 'object') {
        setStatus(event.payload as unknown as DiscordRpcStatus);
      }
    });
    const interval = setInterval(poll, 6000);
    return () => {
      active = false;
      clearInterval(interval);
      void unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, []);

  const enabled = settings.discordRpc === true;
  const preview = React.useMemo(
    () => buildPreviewModel(scene, settings, status, en),
    [scene, settings, status, en],
  );

  const activePresetId = React.useMemo(() => {
    const match = PRESETS.find((preset) =>
      Object.entries(preset.patch).every(([k, v]) => (settings[k] ?? v) === v),
    );
    return match?.id ?? null;
  }, [settings]);

  const statusMeta = React.useMemo(() => {
    if (!enabled) {
      return {
        dot: 'wi-discord-dot-off',
        text: t('Выключено', 'Disabled'),
        tone: 'text-white/50',
      };
    }
    if (status?.state === 'connected') {
      const name = status.user?.displayName || status.user?.username;
      return {
        dot: 'wi-discord-dot-on',
        text: name
          ? t(`Подключено · ${name}`, `Connected · ${name}`)
          : t('Подключено к Discord', 'Connected to Discord'),
        tone: 'text-emerald-300',
      };
    }
    if (status?.state === 'error') {
      return {
        dot: 'wi-discord-dot-err',
        text: status.error || t('Ошибка подключения', 'Connection error'),
        tone: 'text-rose-300',
      };
    }
    return {
      dot: 'wi-discord-dot-wait',
      text: t('Ожидание Discord…', 'Waiting for Discord…'),
      tone: 'text-amber-200/90',
    };
  }, [enabled, status, en]);

  const scenes: Array<{ id: PreviewScene; label: string }> = [
    ...(status?.activity ? [{ id: 'live' as const, label: t('Сейчас', 'Live') }] : []),
    { id: 'music', label: t('Музыка', 'Music') },
    { id: 'pause', label: t('Пауза', 'Paused') },
    { id: 'focus', label: t('Фокус', 'Focus') },
    { id: 'obs', label: 'OBS' },
    { id: 'agents', label: t('ИИ-агенты', 'Agents') },
    { id: 'pet', label: t('Простой', 'Idle') },
  ];

  const obsUrlInvalid = obsUrlDraft.trim().length > 0 && !isValidHttpUrl(obsUrlDraft);
  const customUrlInvalid =
    customBtnUrl.trim().length > 0 && !isValidHttpUrl(customBtnUrl);

  return (
    <section id="discord" data-discord-settings className="flex flex-col gap-5">
      <SectionHeader
        title={t('Discord Rich Presence', 'Discord Rich Presence')}
        description={t(
          'Красивый статус в профиле Discord: музыка с живым прогрессом и обложкой, Pomodoro-фокус, OBS-эфир и питомец Woods Island — без токенов и лишней нагрузки.',
          'Rich Discord profile activity: live music with cover art & progress bar, Pomodoro focus, OBS broadcast, and your Woods Island pet — zero tokens, zero bloat.',
        )}
        anchors={[
          { id: 'discord-presets', label: t('Пресеты', 'Presets') },
          { id: 'discord-style', label: t('Вид карточки', 'Card style') },
          { id: 'discord-sources', label: t('Источники', 'Sources') },
          { id: 'discord-buttons', label: t('Кнопки', 'Buttons') },
          { id: 'discord-privacy', label: t('Игры и приватность', 'Games & privacy') },
        ]}
      />

      {/* Hero: Live Discord Profile Activity Preview + Master Switch */}
      <div data-discord-preview-stage className="wi-discord-stage">
        {/* Top bar: Status + Master Toggle */}
        <div className="wi-discord-topbar">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="wi-discord-badge-icon">
              <DiscordIcon size={23} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13.5px] font-semibold text-white">
                  {t('Показывать активность в Discord', 'Show activity in Discord')}
                </span>
                <span className="wi-discord-status-pill">
                  <span className={`wi-discord-dot ${statusMeta.dot}`} />
                  <span className={statusMeta.tone}>{statusMeta.text}</span>
                </span>
              </div>
              <div className="text-[11.5px] text-white/45">
                {t(
                  'Работает локально с Discord, PTB, Canary и Vesktop (arRPC)',
                  'Connects locally to Discord, PTB, Canary & Vesktop (arRPC)',
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {enabled && (
              <button
                type="button"
                onClick={() => void api.discordRpcReconnect().catch(() => {})}
                className="press rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[11.5px] text-white/75 hover:bg-white/[0.12] hover:text-white"
              >
                {t('Переподключить', 'Reconnect')}
              </button>
            )}
            <Switch
              value={enabled}
              onChange={(next) => onSave({ discordRpc: next })}
              label={t('Показывать активность в Discord', 'Show activity in Discord')}
            />
          </div>
        </div>

        {/* Interactive Discord Card Preview */}
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {scenes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-discord-scene={item.id}
                  data-active={scene === item.id ? 'true' : 'false'}
                  onClick={() => setScene(item.id)}
                  className="press wi-discord-scene-pill"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {status?.connected && scene !== 'live' && (
              <button
                type="button"
                data-discord-test-btn
                onClick={() =>
                  void api
                    .discordRpcTest(status.testMode === scene ? null : scene)
                    .catch(() => {})
                }
                className="press wi-discord-cta-btn"
              >
                {status.testMode === scene
                  ? t('Идёт тест (20 с) · Сбросить', 'Testing (20s) · Stop')
                  : t('Отправить тест в Discord', 'Send test to Discord')}
              </button>
            )}
          </div>

          {/* Authentic Discord Profile Surface */}
          <div className="wi-discord-preview-grid">
            {/* Profile Activity Card */}
            <div data-discord-card-preview className="wi-discord-card">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-[10.5px] font-bold tracking-wider text-white/55 uppercase">
                  {preview.eyebrow}
                </span>
                <span className="text-[10.5px] text-white/30">Discord Preview</span>
              </div>

              {preview.hidden ? (
                <div
                  style={{
                    minHeight: 78,
                    borderRadius: 10,
                    border: '1px dashed rgba(255,255,255,0.12)',
                    background: 'rgba(255,255,255,0.03)',
                  }}
                  className="flex items-center justify-center px-4 py-3 text-center text-[12px] text-white/45"
                >
                  {preview.hiddenReason}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <PreviewCover
                      kind={preview.coverKind}
                      url={preview.coverUrl}
                      badge={preview.smallBadge}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-white">
                        {preview.details}
                      </div>
                      {preview.state && (
                        <div className="truncate text-[12px] text-white/75">
                          {preview.state}
                        </div>
                      )}
                      {preview.smallBadge && (
                        <div className="truncate text-[11px] text-white/45">
                          {preview.smallBadge}
                        </div>
                      )}

                      {preview.timestampMode === 'bar' && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="font-mono text-[10px] text-white/55">
                            {preview.timeLeft}
                          </span>
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                            <div
                              className="h-full rounded-full bg-white"
                              style={{ width: `${preview.progressPct ?? 38}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-white/55">
                            {preview.timeRight}
                          </span>
                        </div>
                      )}
                      {(preview.timestampMode === 'elapsed' ||
                        preview.timestampMode === 'countdown') && (
                        <div className="mt-1 font-mono text-[11px] text-emerald-300/90">
                          {preview.timeLeft}
                        </div>
                      )}
                    </div>
                  </div>

                  {preview.buttons.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {preview.buttons.map((btn, idx) => (
                        <div key={`${btn.label}-${idx}`} className="wi-discord-rpc-btn">
                          {btn.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Member List Mini Preview */}
            <div className="wi-discord-member-card">
              <div>
                <div className="mb-2 text-[10px] font-bold tracking-wider text-white/40 uppercase">
                  {t('В списке участников', 'In member list')}
                </div>
                <div
                  className="flex items-center gap-2.5 rounded-lg p-2"
                  style={{ background: 'rgba(255,255,255,0.045)' }}
                >
                  <div className="relative shrink-0">
                    <div className="wi-discord-avatar">
                      {status?.user?.avatarUrl ? (
                        <img
                          src={status.user.avatarUrl}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        'W'
                      )}
                    </div>
                    <span className="wi-discord-online-dot" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12.5px] font-medium text-white">
                      {status?.user?.displayName || 'Woods'}
                    </div>
                    <div className="truncate text-[11px] text-white/55">
                      {preview.memberLine}
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 text-[11px] leading-snug text-white/40">
                {t(
                  'Музыка «Слушает» красиво отображается в Discord даже вместе с запущенной игрой.',
                  'Listening status sits cleanly alongside active games in Discord.',
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 1-Click Presets */}
      <div id="discord-presets" className="flex flex-col gap-2">
        <div className="px-1 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
          {t('Быстрые пресеты', 'Quick presets')}
        </div>
        <div className="wi-discord-preset-grid">
          {PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-discord-preset={preset.id}
                data-active={active ? 'true' : 'false'}
                onClick={() => onSave({ discordRpc: true, ...preset.patch })}
                className="press wi-discord-preset"
              >
                <PresetThumb id={preset.id} />
                <div className="flex flex-col gap-0.5 px-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[12.5px] font-semibold text-white">
                      {en ? preset.en : preset.ru}
                    </span>
                    {active && (
                      <span className="wi-preset-check" aria-hidden="true">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] leading-snug text-white/45">
                    {en ? preset.descEn : preset.descRu}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Card Style & Display */}
      <SettingGroup id="discord-style" title={t('Вид и оформление карточки', 'Card appearance')}>
        <Row
          title={t('Заголовок в списке участников', 'Member list header')}
          hint={t(
            'Меняет строку под ником в списке участников сервера (в карточке профиля Discord всегда пишет «Слушает Woods Island»)',
            'Changes the line under your name in the server member list (the profile card always shows “Listening to Woods Island”)',
          )}
        >
          <Segmented
            value={settings.discordRpcDisplayHeader || 'artist'}
            onChange={(v) => onSave({ discordRpcDisplayHeader: v })}
            options={[
              { value: 'artist', label: t('Исполнитель', 'Artist') },
              { value: 'track', label: t('Трек', 'Track') },
              { value: 'app', label: 'Woods Island' },
            ]}
          />
        </Row>
        <Row
          title={t('Третья строка и значок в углу', 'Third line & corner badge')}
          hint={t(
            'Источник — название плеера + лого; Питомец — твой персонаж; Минимализм — чистая обложка без 3-й строки и значка',
            'Source shows player + logo; Pet shows your companion; Minimal hides both the 3rd line and badge',
          )}
        >
          <Segmented
            value={settings.discordRpcCardStyle || 'classic'}
            onChange={(v) => onSave({ discordRpcCardStyle: v })}
            options={[
              { value: 'classic', label: t('Источник', 'Source') },
              { value: 'pet', label: t('Питомец', 'Pet') },
              { value: 'minimal', label: t('Минимализм', 'Minimal') },
            ]}
          />
        </Row>
        <Row
          title={t('Таймкод и прогресс-бар', 'Timestamps & progress bar')}
          hint={t(
            'Живая полоса воспроизведения синхронизируется при перемотке трека',
            'Live progress bar stays synced when you seek',
          )}
        >
          <Segmented
            value={settings.discordRpcTimestampMode || 'bar'}
            onChange={(v) => onSave({ discordRpcTimestampMode: v })}
            options={[
              { value: 'bar', label: t('Прогресс-бар', 'Progress bar') },
              { value: 'elapsed', label: t('Прошло', 'Elapsed') },
              { value: 'off', label: t('Скрыть', 'Off') },
            ]}
          />
        </Row>
      </SettingGroup>

      {/* Sources */}
      <SettingGroup id="discord-sources" title={t('Что показывать в статусе', 'Activity sources')}>
        <Row
          title={t('Музыка и медиа («Слушает»)', 'Music & media (“Listening”)')}
          hint={t(
            'Яндекс Музыка, YouTube Music, браузеры, Spotify и локальные плееры с HD-обложками',
            'Yandex Music, YouTube Music, browsers, Spotify & local players with HD artwork',
          )}
        >
          <Switch
            value={settings.discordRpcMusic !== false}
            onChange={(v) => onSave({ discordRpcMusic: v })}
          />
        </Row>
        {settings.discordRpcMusic !== false && (
          <>
            <Row
              title={t('Видео как «Смотрит»', 'Show videos as “Watching”')}
              hint={t(
                'YouTube, Twitch, Кинопоиск, VLC и MPC отображаются со статусом «Смотрит»',
                'YouTube, Twitch, VLC & video players appear as “Watching” instead of “Listening”',
              )}
            >
              <Switch
                value={settings.discordRpcVideoWatching !== false}
                onChange={(v) => onSave({ discordRpcVideoWatching: v })}
              />
            </Row>
            <Row
              title={t('Когда трек на паузе', 'When playback is paused')}
              hint={t(
                'По умолчанию статус мягко убирается через 15 секунд паузы',
                'Defaults to clearing after 15 seconds on pause',
              )}
            >
              <Segmented
                value={settings.discordRpcPauseMode || 'grace'}
                onChange={(v) => onSave({ discordRpcPauseMode: v })}
                options={[
                  { value: 'grace', label: t('15 сек', '15s grace') },
                  { value: 'hide', label: t('Сразу скрыть', 'Hide now') },
                  { value: 'show', label: t('«На паузе»', 'Show paused') },
                ]}
              />
            </Row>
            <Row
              title={t('Фильтр источников', 'Media source filter')}
              hint={t(
                'Можно исключить браузеры, чтобы случайные вкладки не попадали в Discord',
                'Exclude browsers so random tabs never leak to Discord',
              )}
            >
              <Segmented
                value={settings.discordRpcMediaFilter || 'all'}
                onChange={(v) => onSave({ discordRpcMediaFilter: v })}
                options={[
                  { value: 'all', label: t('Все плееры', 'All players') },
                  { value: 'music', label: t('Без браузеров', 'Music apps only') },
                ]}
              />
            </Row>
          </>
        )}

        <Row
          title={t('Фокус / Pomodoro и таймеры', 'Focus / Pomodoro & timers')}
          hint={t(
            'Живой обратный отсчёт в профиле, пока идёт сессия фокуса или таймер',
            'Shows a live countdown while a focus session or timer runs',
          )}
        >
          <Switch
            value={settings.discordRpcFocus !== false}
            onChange={(v) => onSave({ discordRpcFocus: v })}
          />
        </Row>
        {settings.discordRpcFocus !== false && (
          <Row
            title={t('Показывать подпись таймера', 'Show custom timer label')}
            hint={t(
              'Если выключено — в Discord уходит нейтральное «Таймер фокуса» (приватность)',
              'When off, Discord only sees a neutral “Focus Timer” label',
            )}
          >
            <Switch
              value={settings.discordRpcFocusShowLabel === true}
              onChange={(v) => onSave({ discordRpcFocusShowLabel: v })}
            />
          </Row>
        )}

        <Row
          title={t('OBS Studio — стрим и запись', 'OBS Studio — stream & recording')}
          hint={t(
            'Автоматически показывает «В эфире» или «Запись экрана» (нужен включённый OBS в «Событиях»)',
            'Automatically shows Live or Recording status (uses your OBS WebSocket connection)',
          )}
        >
          <Switch
            value={settings.discordRpcObs !== false}
            onChange={(v) => onSave({ discordRpcObs: v })}
          />
        </Row>
        {settings.discordRpcObs !== false && (
          <div className="wi-setting-row flex flex-col gap-1.5 px-4 py-3">
            <div className="text-[12.5px] text-white/80">
              {t('Ссылка на твой стрим (для кнопки «Смотреть стрим»)', 'Your stream URL (for “Watch stream” button)')}
            </div>
            <input
              type="url"
              value={obsUrlDraft}
              onChange={(e) => setObsUrlDraft(e.target.value)}
              onBlur={() => onSave({ discordRpcObsUrl: obsUrlDraft.trim() })}
              placeholder="https://twitch.tv/yourchannel"
              spellCheck={false}
              className={`h-8 rounded-lg bg-black/40 px-3 text-[12.5px] text-white outline-none placeholder:text-white/25 focus:ring-1 ${
                obsUrlInvalid
                  ? 'ring-1 ring-rose-400/70 focus:ring-rose-400'
                  : 'focus:ring-[#8ea2ff]/60'
              }`}
            />
          </div>
        )}

        <Row
          title={t('ИИ-агенты в терминале', 'Terminal AI agents')}
          hint={t(
            'Показывает «Кодит с Claude Code / Codex / OpenCode» строго без имён файлов и папок',
            'Shows “Coding with Claude Code / Codex / OpenCode” — never shares paths or files',
          )}
        >
          <Switch
            value={settings.discordRpcAgents === true}
            onChange={(v) => onSave({ discordRpcAgents: v })}
          />
        </Row>

        <Row
          title={t('Режим простоя (когда ничего не играет)', 'Idle mode (when nothing is active)')}
          hint={t(
            'По умолчанию статус очищается, чтобы не засорять профиль',
            'Clears activity by default to keep your profile clean',
          )}
        >
          <Segmented
            value={settings.discordRpcIdleMode || 'off'}
            onChange={(v) => onSave({ discordRpcIdleMode: v })}
            options={[
              { value: 'off', label: t('Скрывать', 'Clear') },
              { value: 'pet', label: t('Питомец', 'My pet') },
              { value: 'custom', label: t('Свой текст', 'Custom') },
            ]}
          />
        </Row>
        {settings.discordRpcIdleMode === 'custom' && (
          <div className="wi-setting-row grid gap-2 px-4 py-3 sm:grid-cols-2">
            <input
              type="text"
              maxLength={128}
              value={idleDetailsDraft}
              onChange={(e) => setIdleDetailsDraft(e.target.value)}
              onBlur={() => onSave({ discordRpcIdleDetails: idleDetailsDraft.trim() })}
              placeholder={t('Верхняя строка (например: Работаю)', 'Top line (e.g. Working)')}
              className="h-8 rounded-lg bg-black/40 px-3 text-[12.5px] text-white outline-none placeholder:text-white/25 focus:ring-1 focus:ring-[#8ea2ff]/60"
            />
            <input
              type="text"
              maxLength={128}
              value={idleStateDraft}
              onChange={(e) => setIdleStateDraft(e.target.value)}
              onBlur={() => onSave({ discordRpcIdleState: idleStateDraft.trim() })}
              placeholder={t('Нижняя строка (опционально)', 'Bottom line (optional)')}
              className="h-8 rounded-lg bg-black/40 px-3 text-[12.5px] text-white outline-none placeholder:text-white/25 focus:ring-1 focus:ring-[#8ea2ff]/60"
            />
          </div>
        )}
      </SettingGroup>

      {/* Buttons */}
      <SettingGroup id="discord-buttons" title={t('Кнопки под активностью', 'Activity buttons')}>
        <Row
          title={t('Кнопка действия (кнопка 1)', 'Action button (button 1)')}
          hint={t(
            '«Авто» подставит «Найти трек» для музыки или «Смотреть стрим» для OBS',
            '“Auto” adds “Find track” for music or “Watch stream” for OBS',
          )}
        >
          <Segmented
            value={settings.discordRpcActionButton || 'auto'}
            onChange={(v) => onSave({ discordRpcActionButton: v })}
            options={[
              { value: 'auto', label: t('Авто', 'Auto') },
              { value: 'custom', label: t('Своя', 'Custom') },
              { value: 'off', label: t('Нет', 'Off') },
            ]}
          />
        </Row>
        {settings.discordRpcActionButton === 'custom' && (
          <div className="wi-setting-row grid gap-2 px-4 py-3 sm:grid-cols-[180px_1fr]">
            <input
              type="text"
              maxLength={32}
              value={customBtnLabel}
              onChange={(e) => setCustomBtnLabel(e.target.value)}
              onBlur={() => onSave({ discordRpcCustomButtonLabel: customBtnLabel.trim() })}
              placeholder={t('Текст кнопки', 'Button label')}
              className="h-8 rounded-lg bg-black/40 px-3 text-[12.5px] text-white outline-none placeholder:text-white/25 focus:ring-1 focus:ring-[#8ea2ff]/60"
            />
            <input
              type="url"
              value={customBtnUrl}
              onChange={(e) => setCustomBtnUrl(e.target.value)}
              onBlur={() => onSave({ discordRpcCustomButtonUrl: customBtnUrl.trim() })}
              placeholder="https://..."
              spellCheck={false}
              className={`h-8 rounded-lg bg-black/40 px-3 text-[12.5px] text-white outline-none placeholder:text-white/25 focus:ring-1 ${
                customUrlInvalid
                  ? 'ring-1 ring-rose-400/70 focus:ring-rose-400'
                  : 'focus:ring-[#8ea2ff]/60'
              }`}
            />
          </div>
        )}
        <Row
          title={t('Кнопка «Woods Island»', '“Woods Island” button')}
          hint={t(
            'Ссылка на island.woodslab.top под карточкой. Важно: Discord показывает кнопки другим людям и скрывает их в твоём собственном профиле.',
            'Links to island.woodslab.top. Note: Discord shows buttons to others and hides them when viewing your own profile.',
          )}
        >
          <Switch
            value={settings.discordRpcShowWoodsButton !== false}
            onChange={(v) => onSave({ discordRpcShowWoodsButton: v })}
          />
        </Row>
      </SettingGroup>

      {/* Fullscreen Games & Privacy */}
      <SettingGroup
        id="discord-privacy"
        title={t('Игры и приватность', 'Games & privacy')}
      >
        <Row
          title={t('В полноэкранных играх', 'During fullscreen games')}
          hint={t(
            '«Только музыка» скроет фокус/питомца, но оставит музыку рядом с игрой',
            '“Music only” hides focus/pet while keeping music alongside your game',
          )}
        >
          <Segmented
            value={settings.discordRpcFullscreenMode || 'music_only'}
            onChange={(v) => onSave({ discordRpcFullscreenMode: v })}
            options={[
              { value: 'keep', label: t('Не скрывать', 'Keep all') },
              { value: 'music_only', label: t('Только музыка', 'Music only') },
              { value: 'hide_all', label: t('Скрыть всё', 'Hide all') },
            ]}
          />
        </Row>

        <div className="wi-setting-row px-4 py-3 text-[12px] leading-relaxed text-white/45">
          {t(
            'Woods Island подключается к Discord напрямую на твоём ПК без токенов и авторизации. Буфер обмена, заметки, чаты ИИ, скриншоты и имена файлов никогда не отправляются в Discord.',
            'Woods Island connects directly to local Discord with no tokens or sign-in. Clipboard, notes, AI chats, screenshots and filenames are never sent to Discord.',
          )}
        </div>
      </SettingGroup>
    </section>
  );
}
