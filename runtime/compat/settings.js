import { webChatProviders } from '../web-ai/providers';
import { freeLicense } from '../free';
import { MediaVisibilitySettings } from '../media/MediaSources';
import { ObsidianVaultSettings } from '../components/ObsidianVaultSettings';
import { PeripheralSettings } from '../peripherals/PeripheralSettings';
import { IndicatorSettings } from '../controls/IndicatorSettings';
import { React as WoodsReact } from '../react';
import { ConnectionSettings, UpdateSettings, UploadKeySettings } from '../components/ReliabilitySettings';
import { AboutSettings, AboutContact, ReleaseHistory } from '../components/AboutSettings';
import { HolidaysSettings } from '../holidays/HolidaysSettings';
import { WeatherTimezoneSettings, WeatherDataSources } from '../components/WeatherTimezoneSettings';
import { WeatherPlaces } from '../weather/WeatherPlaces';
import { placePatch } from '../weather/places';
import { HotkeyRecorder } from '../keyboard/HotkeyRecorder';
import { AppListPicker } from '../components/AppListPicker';
import { AiProxySettings } from '../components/AiProxySettings';
import { SitePermissions } from '../web-ai/SitePermissions';
import { shortcutBindings } from '../keyboard/shortcuts';
import { PetLibrarySettings } from '../components/PetLibrarySettings';
import {
  CharacterTintPicker,
  HotkeyConflictOwnersHint,
  SecondVpnSettings,
  CalendarFeedsSettings,
  LocalPluginsSettings,
} from '../components/V144Settings';
import { usePetLibrary } from '../characters/pet-library';
import { useGalleryPreview } from '../characters/use-gallery-preview';
import {
  Palette as WoodsPalette,
  Snowflake as WoodsSnowflake,
  SlidersHorizontal as WoodsSliders,
  Camera as WoodsCamera,
  Bell as WoodsBell,
  Link2 as WoodsLink,
} from '../components/settings-icons';
import woodsLogo from "../../src-tauri/icons/icon.png";
import {
  SettingsSearchBar,
  SettingsSearchResults,
  SectionHeader,
  SettingGroup,
  StageSceneBar,
  AppearancePresets,
  QuickResetButton,
  focusSettingGroup,
} from '../settings/SettingsChrome';
import { SECTION_META } from '../settings/search-index';
const WoodsSettingLabel = WoodsReact.createContext('');
const WoodsShortcutBindings = WoodsReact.createContext([]);
// Compatibility application source; migrate components incrementally.
import { woodsInfoIcon } from "./../components/woods-extensions.js";

import {
  B as e,
  G as t,
  H as n,
  O as r,
  R as i,
  U as a,
  i as o,
  k as s,
  n as c,
  q as l,
  r as u,
  t as d,
} from "./shared.js";
import "./image.js";
import {
  $ as f,
  A as p,
  B as m,
  F as h,
  G as g,
  H as ee,
  I as _,
  J as te,
  K as v,
  L as ne,
  M as re,
  N as ie,
  R as ae,
  U as y,
  V as b,
  W as oe,
  X as se,
  Y as ce,
  Z as le,
  _ as ue,
  a as x,
  at as de,
  bt as fe,
  ct as S,
  d as C,
  et as pe,
  f as w,
  ft as me,
  g as he,
  ht as T,
  it as E,
  l as ge,
  lt as _e,
  nt as ve,
  o as ye,
  p as D,
  pt as O,
  q as be,
  r as k,
  rt as A,
  t as xe,
  tt as j,
  u as Se,
  ut as Ce,
  z as we,
} from "./island-store.js";
var WoodsInfo = c(woodsInfoIcon);
var Te = {
  name: `clipboard`,
  size: 24,
  node: [
    [`rect`, { width: `8`, height: `4`, x: `8`, y: `2`, rx: `1`, ry: `1`, key: `tgr4d6` }],
    [
      `path`,
      { d: `M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2`, key: `116196` },
    ],
  ],
};
Te.node;
var Ee = c(Te),
  De = {
    name: `heart`,
    size: 24,
    node: [
      [
        `path`,
        {
          d: `M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5`,
          key: `mvr1a0`,
        },
      ],
    ],
  };
De.node;
var Oe = c(De),
  M = {
    name: `layout-grid`,
    size: 24,
    node: [
      [`rect`, { width: `7`, height: `7`, x: `3`, y: `3`, rx: `1`, key: `1g98yp` }],
      [`rect`, { width: `7`, height: `7`, x: `14`, y: `3`, rx: `1`, key: `6d4xhi` }],
      [`rect`, { width: `7`, height: `7`, x: `14`, y: `14`, rx: `1`, key: `nxv5o0` }],
      [`rect`, { width: `7`, height: `7`, x: `3`, y: `14`, rx: `1`, key: `1bb6yr` }],
    ],
  };
M.node;
var N = c(M),
  P = {
    name: `zap`,
    size: 24,
    node: [
      [
        `path`,
        {
          d: `M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z`,
          key: `1v7up4`,
        },
      ],
    ],
  };
P.node;
var ke = c(P),
  F = l(t(), 1),
  Ae = a(),
  je;
(function (e) {
  ((e.Nsis = `nsis`),
    (e.Msi = `msi`),
    (e.Deb = `deb`),
    (e.Rpm = `rpm`),
    (e.AppImage = `appimage`),
    (e.App = `app`));
})((je ||= {}));
async function Me() {
  return i(`plugin:app|version`);
}
function I(e, t) {
  let r = `${e.width}×${e.height}`;
  if (e.primary) return n(`Основной · ${r}`, `Main · ${r}`);
  let i = /(\d+)\s*$/.exec(e.name)?.[1] ?? String(t.indexOf(e) + 1),
    a = t.find((e) => e.primary),
    o = a ? Ne(e, a) : ``;
  return [n(`Монитор ${i}`, `Monitor ${i}`), r, o].filter(Boolean).join(` · `);
}
function Ne(e, t) {
  let r = e.left + e.width / 2 - (t.left + t.width / 2),
    i = e.top + e.height / 2 - (t.top + t.height / 2);
  return Math.abs(r) >= Math.abs(i)
    ? r < 0
      ? n(`слева`, `on the left`)
      : n(`справа`, `on the right`)
    : i < 0
      ? n(`сверху`, `above`)
      : n(`снизу`, `below`);
}
var L = `Woods Island 1.1.0`,
  Pe = `Woods Island 1.1.0`,
  Fe = `Woods Island 1.1.0`,
  Ie = `Woods Island 1.1.0`,
  R = `Woods Island 1.1.0`,
  Le = `Woods Island 1.1.0`,
  Re = `Woods Island 1.1.0`,
  ze = `Woods Island 1.1.0`,
  Be = `Woods Island 1.1.0`,
  Ve = `Woods Island 1.1.0`,
  z = `Woods Island 1.1.0`;
function B(e) {
  let t = e
    .trim()
    .split(`.`)
    .map((e) => parseInt(e, 10) || 0);
  return [t[0] ?? 0, t[1] ?? 0, t[2] ?? 0];
}
function V(e, t) {
  let [n, r] = [B(e), B(t)];
  for (let e = 0; e < 3; e++) if (n[e] !== r[e]) return n[e] > r[e];
  return !1;
}
var Ke = `1.2.4`;
function H(e, t, n = Date.now()) {
  return !t || t.from === t.version || n - t.at > 12096e5 ? !1 : V(e, t.from || Ke) && !V(e, t.version);
}
var qe = [
    {
      id: `groq`,
      name: `Groq`,
      baseUrl: `https://api.groq.com/openai/v1`,
      model: `qwen/qwen3.8-27b`,
      keyUrl: `https://console.groq.com/keys`,
      free: !0,
      note: () =>
        n(
          `Бесплатно, без карты: около 1000 запросов в день, понимает картинки (до трёх в сообщении). Тот же ключ подходит для диктовки.`,
          `Free, no card: about 1000 requests a day, reads pictures (up to three per message). The same key works for dictation.`,
        ),
    },
    {
      id: `gemini`,
      name: `Google Gemini`,
      baseUrl: `https://generativelanguage.googleapis.com/v1beta/openai`,
      model: `gemini-3.8-flash`,
      keyUrl: `https://aistudio.google.com/apikey`,
      free: !0,
      note: () =>
        n(
          `Бесплатный тариф Google AI Studio: картинки, длинные документы. Тот же ключ подходит для диктовки.`,
          `The free tier of Google AI Studio: pictures, long documents. The same key works for dictation.`,
        ),
    },
    {
      id: `openrouter`,
      name: `OpenRouter`,
      baseUrl: `https://openrouter.ai/api/v1`,
      model: `openrouter/free`,
      keyUrl: `https://openrouter.ai/keys`,
      free: !0,
      note: () =>
        n(
          `Бесплатные модели без карты: 50 запросов в день, сервис сам выбирает модель, которая понимает картинки.`,
          `Free models, no card: 50 requests a day; the service itself picks a model that reads pictures.`,
        ),
    },
    {
      id: `deepseek`,
      name: `DeepSeek`,
      baseUrl: `https://api.deepseek.com/v1`,
      model: `deepseek-flash`,
      keyUrl: `https://platform.deepseek.com/api_keys`,
      free: !1,
      note: () => n(`Платно и недорого, понимает картинки.`, `Paid and cheap, reads pictures.`),
    },
    {
      id: `polza`,
      name: `Polza.ai`,
      baseUrl: `https://api.polza.ai/api/v1`,
      model: `google/gemini-3.8-flash`,
      keyUrl: `https://polza.ai`,
      free: !1,
      note: () =>
        n(
          `Шлюз с оплатой в рублях: сотни моделей под одним ключом.`,
          `A gateway billed in roubles: hundreds of models under one key.`,
        ),
    },
    {
      id: `omniroute`,
      name: `OmniRoute`,
      baseUrl: `http://localhost:20128/v1`,
      model: `auto`,
      keyUrl: `http://localhost:20128`,
      free: !1,
      note: () =>
        n(
          `Свой шлюз OmniRoute на этом компьютере: сам выбирает модель из тех, что к нему подключены. Ключ берётся в его панели; если он там выключен, впиши любое слово.`,
          `Your own OmniRoute gateway on this computer: it picks a model itself from those connected to it. The key comes from its dashboard; if keys are off there, type any word.`,
        ),
    },
    {
      id: `apinet`,
      name: `APINET`,
      baseUrl: `https://apinet.cloud/v1`,
      model: `gemini-3.8-flash`,
      keyUrl: `https://apinet.cloud`,
      free: !1,
      note: () => n(`Платный шлюз с оплатой в рублях.`, `A paid gateway billed in roubles.`),
    },
  ],
  Je = [
    {
      id: `groq`,
      name: `Groq · Whisper`,
      baseUrl: `https://api.groq.com/openai/v1`,
      model: `whisper-large-v3-turbo`,
      keyUrl: `https://console.groq.com/keys`,
      free: !0,
      note: () =>
        n(
          `Бесплатно, без карты: до 8 часов речи в день, ответ за секунду. Хорошо понимает русский.`,
          `Free, no card: up to 8 hours of speech a day, answers within a second.`,
        ),
    },
    {
      id: `gemini`,
      name: `Google Gemini`,
      baseUrl: `https://generativelanguage.googleapis.com/v1beta/openai`,
      model: `gemini-3.8-flash`,
      keyUrl: `https://aistudio.google.com/apikey`,
      free: !0,
      note: () =>
        n(
          `Бесплатный тариф Google AI Studio: запись слушает сама модель чата.`,
          `The free tier of Google AI Studio: the chat model itself listens to the recording.`,
        ),
    },
    {
      id: `openai`,
      name: `OpenAI`,
      baseUrl: `https://api.openai.com/v1`,
      model: `gpt-4o-mini-transcribe`,
      keyUrl: `https://platform.openai.com/api-keys`,
      free: !1,
      note: () => n(`Платно, по тарифам OpenAI.`, `Paid, at OpenAI's rates.`),
    },
  ],
  Ye = (e, t) => e.trim().replace(/\/+$/, ``).toLowerCase() === t.trim().replace(/\/+$/, ``).toLowerCase();
function Xe(e, t) {
  let n = (e) =>
    e
      .trim()
      .replace(/^[a-z]+:\/\//i, ``)
      .split(`/`)[0]
      .toLowerCase();
  return n(e) !== `` && n(e) === n(t);
}
function Ze(e, t) {
  return e.find((e) => Ye(e.baseUrl, t));
}
function Qe() {
  return n(
    `Groq, Gemini и OpenRouter доступны не во всех странах: если сервис не отвечает, включи VPN или выбери другой из списка.`,
    ``,
  );
}
var U = o(),
  $e = () => [
    { value: `idle`, label: n(`Покой`, `Idle`) },
    { value: `music`, label: n(`Музыка`, `Music`) },
    { value: `think`, label: n(`ИИ думает`, `AI thinking`) },
    { value: `happy`, label: n(`Готово`, `Done`) },
    { value: `attn`, label: n(`Внимание`, `Attention`) },
    { value: `eat`, label: n(`Файл`, `File`) },
    { value: `sleep`, label: n(`Сон`, `Sleep`) },
  ],
  et = () => [
    { id: `island`, label: n(`Остров`, `Island`) },
    { id: `characters`, label: n(`Персонажи`, `Characters`) },
    { id: `creatures`, label: n(`Существа`, `Creatures`) },
    { id: `things`, label: n(`Вещи`, `Things`) },
    { id: `holiday`, label: n(`Праздничные персонажи`, `Holiday characters`) },
    { id: `codex`, label: n(`Локальные питомцы Codex`, `Local Codex pets`) },
  ];
function GalleryPreview({ item, mood, selected }) {
  const { ref, visible } = useGalleryPreview();
  const [active, setActive] = F.useState(false);
  return U.jsx('div', {
    ref, className: 'size-full', 'data-gallery-preview': item.id,
    onPointerEnter: () => setActive(true), onPointerLeave: () => setActive(false),
    children: visible ? U.jsx(tt, { c: item, mood, animate: selected || active }) : null,
  });
}
function tt({ c: e, mood: t, animate }) {
  return e.kind === `slot`
    ? (0, U.jsx)(`div`, {
        className: `grid h-full w-full place-items-center rounded-b-[22px] bg-black`,
        children: (0, U.jsx)(ue, { id: e.id, mood: t, width: 150, height: 74, still: !animate }),
      })
    : (0, U.jsx)(`div`, {
        className: `relative flex h-full w-full justify-center ${e.kind === `attach` ? `origin-top scale-[0.84]` : ``}`,
        children: (0, U.jsxs)(`div`, {
          className: `relative mt-0 h-[30px] w-[118px] ${e.kind === `liquid` ? `` : `rounded-b-[15px] bg-black`} ${e.id === `tail` ? `-translate-x-4` : ``}`,
          children: [
            e.kind === `liquid` && (0, U.jsx)(xe, { mood: t, still: !animate }),
            e.kind === `attach` && (0, U.jsx)(k, { id: e.id, mood: t, still: !animate }),
          ],
        }),
      });
}
function nt({ value: e, onChange: t, pro: r, onLocked: i, favorites = [], onToggleFav }) {
  const petLibrary = usePetLibrary();
  let [a, o] = (0, F.useState)(`idle`);
  let [cat, setCat] = (0, F.useState)(`all`);
  const favSet = new Set(Array.isArray(favorites) ? favorites : []);
  const favItems = p.filter((item) => favSet.has(item.id));
  const groups = et();
  const visibleGroups =
    cat === `favorites`
      ? []
      : cat === `all`
        ? groups
        : groups.filter((g) => g.id === cat);
  const renderCard = (item, keyPrefix = ``) => {
    let selected = e === item.id,
      s = !1,
      unavailable = item.bitmap?.source === 'codex' && !petLibrary.pets.some((pet) => pet.id === item.bitmap.file && pet.available),
      { name: c, desc: l } = re(item),
      isFav = favSet.has(item.id);
    return (0, U.jsxs)(
      `div`,
      {
        className: `wi-char-card-wrap`,
        children: [
          (0, U.jsxs)(`button`, {
            "data-character-option": keyPrefix ? void 0 : item.id,
            disabled: unavailable,
            onClick: () => (s ? i() : t(item.id)),
            title: unavailable ? l + ' · ' + item.id : l,
            "aria-pressed": selected,
            className: `group flex w-full flex-col gap-1.5 rounded-xl p-1.5 text-left transition-colors disabled:opacity-40 ${selected ? `bg-[#8ea2ff]/15 ring-1 ring-[#8ea2ff]` : `hover:bg-white/[0.05]`}`,
            children: [
              (0, U.jsxs)(`div`, {
                className: `relative h-[78px] overflow-hidden rounded-lg bg-[#1d1d20]`,
                children: [
                  (0, U.jsx)(GalleryPreview, { item, mood: a, selected }),
                  onToggleFav &&
                    (0, U.jsx)(`span`, {
                      role: `button`,
                      tabIndex: 0,
                      "data-fav": isFav ? `true` : void 0,
                      title: isFav ? n(`Убрать из избранного`, `Remove from favorites`) : n(`Добавить в избранное`, `Add to favorites`),
                      "aria-label": isFav ? n(`Убрать из избранного`, `Remove from favorites`) : n(`Добавить в избранное`, `Add to favorites`),
                      onClick: (ev) => {
                        ev.stopPropagation();
                        ev.preventDefault();
                        onToggleFav(item.id);
                      },
                      onKeyDown: (ev) => {
                        if (ev.key === `Enter` || ev.key === ` `) {
                          ev.stopPropagation();
                          ev.preventDefault();
                          onToggleFav(item.id);
                        }
                      },
                      className: `wi-fav-star`,
                      children: (0, U.jsx)(`svg`, {
                        width: 12,
                        height: 12,
                        viewBox: `0 0 24 24`,
                        fill: isFav ? `currentColor` : `none`,
                        stroke: `currentColor`,
                        strokeWidth: 2,
                        strokeLinecap: `round`,
                        strokeLinejoin: `round`,
                        "aria-hidden": !0,
                        children: (0, U.jsx)(`polygon`, {
                          points: `12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2`,
                        }),
                      }),
                    }),
                ],
              }),
              (0, U.jsxs)(`div`, {
                className: `px-1 pb-0.5`,
                children: [
                  (0, U.jsx)(`div`, {
                    className: `text-[12.5px] font-medium ${selected ? `text-white` : `text-white/85`}`,
                    children: c,
                  }),
                  (0, U.jsx)(`div`, {
                    className: `line-clamp-2 text-[11px] leading-snug text-white/40`,
                    children: l,
                  }),
                ],
              }),
            ],
          }),
        ],
      },
      `${keyPrefix}${item.id}`,
    );
  };
  return (0, U.jsxs)(`div`, {
    className: `flex flex-col gap-4 p-3.5`,
    children: [
      (0, U.jsxs)(`div`, {
        className: `flex flex-col gap-2.5`,
        children: [
          (0, U.jsxs)(`div`, {
            className: `wi-cat-bar`,
            children: [
              (0, U.jsx)(`button`, {
                type: `button`,
                "aria-pressed": cat === `all`,
                onClick: () => setCat(`all`),
                className: `wi-cat-chip`,
                children: n(`Все`, `All`),
              }),
              favItems.length > 0 &&
                (0, U.jsxs)(`button`, {
                  type: `button`,
                  "aria-pressed": cat === `favorites`,
                  onClick: () => setCat(`favorites`),
                  className: `wi-cat-chip wi-cat-chip-fav`,
                  children: [
                    (0, U.jsx)(`svg`, {
                      width: 11,
                      height: 11,
                      viewBox: `0 0 24 24`,
                      fill: `currentColor`,
                      "aria-hidden": !0,
                      children: (0, U.jsx)(`polygon`, {
                        points: `12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2`,
                      }),
                    }),
                    (0, U.jsx)(`span`, { children: n(`Избранные`, `Favorites`) }),
                    (0, U.jsx)(`span`, { className: `wi-cat-count`, children: favItems.length }),
                  ],
                }),
              groups.map((g) =>
                (0, U.jsx)(
                  `button`,
                  {
                    type: `button`,
                    "aria-pressed": cat === g.id,
                    onClick: () => setCat(g.id),
                    className: `wi-cat-chip`,
                    children: g.label,
                  },
                  g.id,
                ),
              ),
            ],
          }),
          (0, U.jsxs)(`div`, {
            className: `flex flex-wrap items-center gap-1.5`,
            children: [
              (0, U.jsx)(`span`, {
                className: `mr-1 text-[11.5px] text-white/45`,
                children: n(`Реакция в превью:`, `Preview reaction:`),
              }),
              (0, U.jsx)(`div`, {
                className: `wi-choice-group`,
                children: $e().map((e) =>
                  (0, U.jsx)(
                    `button`,
                    {
                      type: `button`,
                      "aria-pressed": a === e.value,
                      onClick: () => o(e.value),
                      className: `wi-choice-btn`,
                      children: e.label,
                    },
                    e.value,
                  ),
                ),
              }),
            ],
          }),
        ],
      }),
      (cat === `all` || cat === `favorites`) &&
        favItems.length > 0 &&
        (0, U.jsxs)(`div`, {
          className: `wi-fav-section`,
          children: [
            (0, U.jsxs)(`div`, {
              className: `wi-fav-section-head`,
              children: [
                (0, U.jsx)(`span`, {
                  className: `wi-fav-section-icon`,
                  "aria-hidden": !0,
                  children: (0, U.jsx)(`svg`, {
                    width: 12,
                    height: 12,
                    viewBox: `0 0 24 24`,
                    fill: `currentColor`,
                    children: (0, U.jsx)(`polygon`, {
                      points: `12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2`,
                    }),
                  }),
                }),
                (0, U.jsx)(`span`, {
                  className: `wi-fav-section-title`,
                  children: n(`Избранные питомцы`, `Favorite pets`),
                }),
                (0, U.jsx)(`span`, {
                  className: `wi-fav-section-count`,
                  children: favItems.length,
                }),
              ],
            }),
            (0, U.jsx)(`div`, {
              className: `grid grid-cols-3 gap-2`,
              children: favItems.map((item) => renderCard(item, `fav:`)),
            }),
          ],
        }),
      visibleGroups.map((n) =>
        (0, U.jsxs)(
          `div`,
          {
            className: `flex flex-col gap-2`,
            children: [
              (0, U.jsx)(`div`, {
                className: `px-1 text-[11px] font-semibold tracking-wider text-white/40 uppercase`,
                children: n.label,
              }),
              (0, U.jsx)(`div`, {
                className: `grid grid-cols-3 gap-2`,
                children: p.filter((e) => e.group === n.id).map((item) => renderCard(item)),
              }),
            ],
          },
          n.id,
        ),
      ),
    ],
  });
}
function W({ on: e, icon: t, label: n, note: r, onClick: i, mark: a }) {
  return (0, U.jsxs)(`button`, {
    "data-home-choice": a,
    "aria-pressed": e,
    title: r,
    onClick: i,
    className: `press wi-tile-toggle`,
    children: [(0, U.jsx)(t, { size: 14, className: `shrink-0` }), n],
  });
}
function rt({ title: e, children: t }) {
  return (0, U.jsxs)(`div`, {
    className: `w-full`,
    children: [
      (0, U.jsx)(`div`, {
        className: `mb-1.5 text-[11px] font-medium tracking-wide text-white/35 uppercase`,
        children: e,
      }),
      (0, U.jsx)(`div`, { className: `flex flex-wrap gap-1.5`, children: t }),
    ],
  });
}
function it({ s: e }) {
  let t = C(e.homeHidden, {
      media: !0,
      mediaModule: e.moduleMedia !== !1,
      launcherModule: e.moduleLauncher !== !1,
    }),
    [r, i] = w(t, { big: (e.homePlayer ?? `soft`) !== `compact`, words: !1, header: 560 }),
    a = 0.3,
    o = `rounded-[4px] bg-white/[0.09]`,
    s =
      t.cols > 0 &&
      (0, U.jsx)(`div`, {
        className: `grid h-full min-h-0 gap-[2px]`,
        style: {
          gridTemplateColumns: `repeat(${t.cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${t.rows}, minmax(0, 1fr))`,
        },
        children: t.tiles.map((e, n) =>
          (0, U.jsx)(
            `div`,
            {
              className: o,
              style: n === t.tiles.length - 1 && D(t) > 1 ? { gridColumn: `span ${D(t)}` } : void 0,
            },
            e,
          ),
        ),
      });
  return (0, U.jsx)(`div`, {
    className: `flex h-[126px] w-[208px] shrink-0 items-start justify-end`,
    "aria-hidden": !0,
    children: (0, U.jsxs)(`div`, {
      "data-home-sketch": !0,
      className: `flex flex-col gap-[3px] overflow-hidden rounded-[14px] bg-black/50 px-[5px] pt-[4px] pb-[5px] ring-1 ring-white/10 transition-[width,height] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]`,
      style: { width: Math.round(r * a), height: Math.round(i * a) },
      children: [
        (0, U.jsx)(`div`, {
          className: `flex h-[10px] shrink-0 items-center gap-[3px]`,
          children: Array.from({ length: 6 }, (e, t) =>
            (0, U.jsx)(
              `div`,
              {
                className: `h-[6px] rounded-full ${t === 0 ? `w-[22px] bg-white/30` : `w-[8px] bg-white/10`}`,
              },
              t,
            ),
          ),
        }),
        t.empty
          ? (0, U.jsx)(`div`, {
              className: `grid min-h-0 flex-1 place-items-center text-[10px] text-white/35`,
              children: n(`Пусто`, `Empty`),
            })
          : t.main
            ? (0, U.jsxs)(`div`, {
                className: `flex min-h-0 flex-1 gap-[3px]`,
                children: [
                  (0, U.jsxs)(`div`, {
                    className: `flex min-h-0 min-w-0 flex-1 flex-col gap-[2px]`,
                    children: [
                      (0, U.jsx)(`div`, {
                        className: `min-h-0 flex-1 ${o} ${t.main === `player` ? `bg-[#8ea2ff]/25` : ``}`,
                      }),
                      t.volume && (0, U.jsx)(`div`, { className: `h-[11px] shrink-0 ${o}` }),
                    ],
                  }),
                  s &&
                    (0, U.jsx)(`div`, {
                      className: `shrink-0`,
                      style: { width: Math.round((t.cols === 2 ? Se.aside2 : Se.aside1) * a) },
                      children: s,
                    }),
                ],
              })
            : (0, U.jsxs)(U.Fragment, {
                children: [
                  s && (0, U.jsx)(`div`, { className: `min-h-0 flex-1`, children: s }),
                  t.volumeRow && (0, U.jsx)(`div`, { className: `h-[11px] shrink-0 ${o}` }),
                ],
              }),
        t.launcher && (0, U.jsx)(`div`, { className: `h-[16px] shrink-0 ${o}` }),
      ],
    }),
  });
}
function at({ s: e, save: t }) {
  let r = new Set(e.homeHidden ?? []),
    i = (e) => {
      let n = new Set(r);
      (n.has(e) ? n.delete(e) : n.add(e), t({ homeHidden: [...n] }));
    },
    a = (e, t, n, a) =>
      (0, U.jsx)(W, { mark: e, on: !r.has(e), icon: t, label: n, note: a, onClick: () => i(e) }, e),
    o = e.moduleMedia === !1,
    s = e.moduleLauncher === !1;
  return (0, U.jsxs)(`div`, {
    className: `flex w-full gap-4`,
    children: [
      (0, U.jsxs)(`div`, {
        className: `flex min-w-0 flex-1 flex-col gap-3`,
        children: [
          (0, U.jsxs)(rt, {
            title: n(`Слева`, `On the left`),
            children: [
              a(
                `player`,
                te,
                n(`Плеер`, `Player`),
                o
                  ? n(`Медиаплеер выключен в «Модулях»`, `The media player is off in Modules`)
                  : n(`Пока играет музыка`, `While music plays`),
              ),
              a(
                `clips`,
                E,
                n(`Недавно скопировано`, `Recently copied`),
                n(`Когда музыка не играет или плеера нет`, `When no music plays or the player is gone`),
              ),
              a(`volume`, _, n(`Громкость`, `Volume`)),
            ],
          }),
          (0, U.jsxs)(rt, {
            title: n(`Плитки`, `Tiles`),
            children: [
              a(`area`, ae, n(`Область`, `Area`)),
              a(`screen`, ce, n(`Весь экран`, `Full screen`)),
              a(`ocr`, ee, n(`Текст с экрана`, `Screen text`)),
              a(`qr`, oe, n(`QR-код`, `QR code`)),
              a(`color`, v, n(`Пипетка`, `Color picker`)),
              a(`plain`, ve, n(`Чистый текст`, `Plain text`)),
              a(`record`, ne, n(`Запись экрана`, `Record screen`)),
              a(`command`, b, n(`Команда`, `Command`)),
            ],
          }),
          (0, U.jsx)(rt, {
            title: n(`Снизу`, `At the bottom`),
            children: a(
              `launcher`,
              N,
              n(`Ярлыки`, `Shortcuts`),
              s ? n(`Лаунчер выключен в «Модулях»`, `The launcher is off in Modules`) : void 0,
            ),
          }),
        ],
      }),
      (0, U.jsx)(it, { s: e }),
    ],
  });
}
function ot({ s: e, save: t }) {
  let r = new Set(e.tabsHidden ?? []),
    i = (e) => {
      let n = new Set(r);
      (n.has(e) ? n.delete(e) : n.add(e), t({ tabsHidden: [...n] }));
    };
  return (0, U.jsxs)(`div`, {
    className: `flex flex-wrap gap-1.5`,
    children: [
      (0, U.jsx)(W, {
        mark: `tab-clipboard`,
        on: !r.has(`clipboard`),
        icon: E,
        label: n(`Буфер`, `Clipboard`),
        onClick: () => i(`clipboard`),
      }),
      (0, U.jsx)(W, {
        mark: `tab-shelf`,
        on: e.moduleShelf !== !1,
        icon: pe,
        label: n(`Полка`, `Shelf`),
        onClick: () => t({ moduleShelf: e.moduleShelf === !1 }),
      }),
      (0, U.jsx)(W, {
        mark: `tab-text`,
        on: !r.has(`text`),
        icon: d,
        label: n(`Текст`, `Text`),
        onClick: () => i(`text`),
      }),
      (0, U.jsx)(W, {
        mark: `tab-chat`,
        on: !r.has(`chat`),
        icon: le,
        label: n(`Чат`, `Chat`),
        onClick: () => i(`chat`),
      }),
      (0, U.jsx)(W, {
        mark: `tab-note`,
        on: !r.has(`note`),
        icon: be,
        label: n(`Заметка`, `Note`),
        onClick: () => i(`note`),
      }),
      (0, U.jsx)(W, {
        mark: `tab-weather`,
        on: e.moduleWeather !== !1,
        icon: A,
        label: n(`Погода`, `Weather`),
        onClick: () => t({ moduleWeather: e.moduleWeather === !1 }),
      }),
      (0, U.jsx)(W, {
        mark: `tab-controls`,
        on: e.moduleControls !== !1,
        icon: m,
        label: n(`Управление`, `Controls`),
        onClick: () => t({ moduleControls: e.moduleControls === !1 }),
      }),
    ],
  });
}
var st = `modulepreload`,
  ct = function (e) {
    return `/` + e;
  },
  lt = {},
  ut = function (e, t, n) {
    let r = Promise.resolve();
    if (t && t.length > 0) {
      let e = document.getElementsByTagName(`link`),
        i = document.querySelector(`meta[property=csp-nonce]`),
        a = i?.nonce || i?.getAttribute(`nonce`);
      function o(e) {
        return Promise.all(
          e.map((e) =>
            Promise.resolve(e).then(
              (e) => ({ status: `fulfilled`, value: e }),
              (e) => ({ status: `rejected`, reason: e }),
            ),
          ),
        );
      }
      function s(e) {
        return import.meta.resolve ? import.meta.resolve(e) : new URL(e, import.meta.url).href;
      }
      r = o(
        t
          .map((t) => {
            if (((t = ct(t, n)), (t = s(t)), t in lt)) return;
            lt[t] = !0;
            let r = t.endsWith(`.css`);
            for (let n = e.length - 1; n >= 0; n--) {
              let i = e[n];
              if (i.href === t && (!r || i.rel === `stylesheet`)) return;
            }
            let i = document.createElement(`link`);
            if (
              ((i.rel = r ? `stylesheet` : st),
              r || (i.as = `script`),
              (i.crossOrigin = ``),
              (i.href = t),
              a && i.setAttribute(`nonce`, a),
              document.head.appendChild(i),
              r)
            )
              return new Promise((e, n) => {
                (i.addEventListener(`load`, e),
                  i.addEventListener(`error`, () => n(Error(`Unable to preload CSS for ${t}`))));
              });
          })
          .filter((e) => e !== void 0),
      );
    }
    function i(e) {
      let t = new Event(`vite:preloadError`, { cancelable: !0 });
      if (((t.payload = e), window.dispatchEvent(t), !t.defaultPrevented)) throw e;
    }
    return r.then((t) => {
      for (let e of t || []) e.status === `rejected` && i(e.reason);
      return e().catch(i);
    });
  },
  dt = (0, F.lazy)(() => import(`./stage.js`)),
  G = (0, F.createContext)({ page: `general`, go: () => {} }),
  ft = (0, F.createContext)(null);
function pt({ children: e }) {
  return (0, U.jsx)(`h2`, {
    className: `px-1 text-[20px] font-semibold tracking-tight text-white`,
    children: e,
  });
}
function K({ id: e, title: t, description: desc, anchors, onAnchor, stage: n, children: r, plain = false, grouped = false }) {
  let { page: i } = (0, F.useContext)(G);
  const meta = e ? SECTION_META[e] : null;
  const isEn = window.document?.documentElement?.lang === `en` || n_is_en();
  const resolvedDesc = desc ?? (meta ? (isEn ? meta.descEn : meta.descRu) : undefined);
  return (0, U.jsxs)(`section`, {
    id: e,
    hidden: !!e && e !== i,
    className: `flex flex-col gap-4`,
    children: [
      (0, U.jsx)(SectionHeader, { title: t, description: resolvedDesc, anchors, onAnchor }),
      (!e || e === i) && n,
      plain || grouped
        ? r
        : (0, U.jsx)(`div`, {
            className: `wi-setting-card`,
            children: r,
          }),
    ],
  });
}
function n_is_en() {
  return n(`ru`, `en`) === `en`;
}
function mt({ onScene, showBar = true, ...e }) {
  return (0, U.jsx)(`div`, {
    "data-stage-slot": !0,
    className: `sticky top-0 z-20 -mx-2 bg-[#101013]/95 px-2 pt-1 pb-2 backdrop-blur-md`,
    children: (0, U.jsxs)(`div`, {
      className: `wi-stage-wrap`,
      children: [
        (0, U.jsx)(F.Suspense, {
          fallback: (0, U.jsx)(`div`, { className: `h-[180px] rounded-2xl bg-[#1c1d22]` }),
          children: (0, U.jsx)(dt, { ...e }),
        }),
        showBar && onScene && (0, U.jsx)(StageSceneBar, { scene: e.scene, onSelect: onScene, en: n_is_en() }),
      ],
    }),
  });
}
function ht({ className: e, children: t }) {
  let { go: n } = (0, F.useContext)(G);
  return (0, U.jsx)(`button`, { onClick: () => n(`pro`), className: e, children: t });
}
var gt = (0, F.createContext)(null);
function q({ since: e, className: t = `ml-2` }) {
  let r = (0, F.useContext)(gt);
  return !e || !H(e, r)
    ? null
    : (0, U.jsx)(`span`, {
        "data-new": e,
        className: `${t} inline-block rounded-full bg-[#8ea2ff]/20 px-1.5 py-px align-[1px] text-[10.5px] leading-[1.35] font-semibold text-[#a9b8ff]`,
        children: n(`Новое`, `New`),
      });
}
function J({ title: e, hint: t, since: n, pro: r, stacked: i, preview: a, children: o }) {
  let s = (0, F.useContext)(ft);
  return (0, U.jsx)(WoodsSettingLabel.Provider, { value: e, children: (0, U.jsxs)(`div`, {
    ...(a && s
      ? {
          onPointerEnter: () => s(a),
          onPointerLeave: () => s(null),
          onFocus: () => s(a),
          onBlur: () => s(null),
        }
      : {}),
    "data-preview": a,
    className: i
      ? `wi-setting-row flex flex-col items-start gap-2.5 px-4 py-3`
      : `wi-setting-row flex min-h-14 items-center gap-4 px-4 py-2.5`,
    children: [
      (0, U.jsxs)(`div`, {
        className: i ? `w-full` : `min-w-0 flex-1`,
        children: [
          (0, U.jsxs)(`div`, {
            className: `flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] text-white`,
            children: [
              (0, U.jsx)(`span`, { children: e }),
              !1 &&
                (0, U.jsx)(`span`, {
                  "data-pro-mark": !0,
                  className: `rounded bg-[#8ea2ff]/20 px-1.5 text-[10px] leading-4 font-semibold text-[#b8c4ff]`,
                  children: `Pro`,
                }),
              (0, U.jsx)(q, { since: n, className: `` }),
            ],
          }),
          t && (0, U.jsx)(`div`, { className: `mt-0.5 text-[12px] leading-snug text-white/45`, children: t }),
        ],
      }),
      o,
    ],
  }) });
}
function Y({ value: e, onChange: t, label }) {
  const settingLabel = WoodsReact.useContext(WoodsSettingLabel);
  return (0, U.jsx)(`button`, {
    role: `switch`,
    "aria-label": label || settingLabel,
    "aria-checked": e,
    onClick: () => t(!e),
    className: `group relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${e ? `bg-[#8ea2ff]` : `bg-white/15`}`,
    children: (0, U.jsx)(`span`, {
      className: `absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.3,1.4,0.5,1)] group-active:scale-90 ${e ? `translate-x-5` : ``}`,
    }),
  });
}
function X({ value: e, options: t, onChange: n }) {
  const settingLabel = WoodsReact.useContext(WoodsSettingLabel);
  return (0, U.jsx)(`div`, {
    role: `group`,
    "aria-label": settingLabel || undefined,
    className: `wi-choice-group`,
    children: t.map((t) =>
      (0, U.jsx)(
        `button`,
        {
          onClick: () => n(t.value),
          "aria-pressed": e === t.value,
          className: `wi-choice-btn`,
          children: t.label,
        },
        t.value,
      ),
    ),
  });
}
function _t({ mark: e, title: t, value: r, usual: i, onSave: a }) {
  let [o, s] = (0, F.useState)(r),
    c = o.trim(),
    l = c !== `` && !x(c);
  return (0, U.jsxs)(`div`, {
    className: `flex flex-col gap-2 px-4 py-3`,
    children: [
      (0, U.jsx)(`div`, { className: `text-[13.5px]`, children: t }),
      (0, U.jsx)(`div`, {
        className: `text-[12px] leading-snug text-white/45`,
        children: n(
          `Полный путь к папке, например C:\\Users\\Имя\\Desktop. Пустое поле — обычная папка.`,
          `The full path of a folder, for example C:\\Users\\Name\\Desktop. Leave it empty for the usual folder.`,
        ),
      }),
      (0, U.jsx)(`input`, {
        "data-folder": e,
        value: o,
        placeholder: i,
        onChange: (e) => s(e.target.value),
        onBlur: () => !l && c !== r && a(c),
        spellCheck: !1,
        className: `h-9 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 ${l ? `ring-1 ring-[#ff6b6b]/70` : `focus:ring-white/20`}`,
      }),
      l &&
        (0, U.jsx)(`div`, {
          "data-folder-bad": !0,
          className: `text-[12px] leading-snug text-[#ff8a82]`,
          children: n(
            `Это не полный путь: начни с буквы диска, например C:\\Users\\Имя\\Desktop. Пока папка прежняя.`,
            `This is not a full path: start with the drive letter, for example C:\\Users\\Name\\Desktop. The folder stays as it was.`,
          ),
        }),
    ],
  });
}
var vt = () => [
  { value: `#1c1c22`, label: n(`Графит`, `Graphite`) },
  { value: `#13203f`, label: n(`Ночь`, `Night`) },
  { value: `#2b1d52`, label: n(`Индиго`, `Indigo`) },
  { value: `#0f2e25`, label: n(`Хвоя`, `Pine`) },
  { value: `#3a1220`, label: n(`Вино`, `Wine`) },
  { value: `#3b2a1e`, label: n(`Какао`, `Cocoa`) },
  { value: `#ece4d6`, label: n(`Песок`, `Sand`) },
  { value: `#dcefe6`, label: n(`Мята`, `Mint`) },
  { value: `#e4e0f6`, label: n(`Лаванда`, `Lavender`) },
];
function yt({ value: e, save: t }) {
  let r = e.toLowerCase(),
    i = vt(),
    a = r !== `` && !i.some((e) => e.value === r),
    o = (e) =>
      e
        ? `ring-2 ring-[#8ea2ff] ring-offset-2 ring-offset-[#101012]`
        : `ring-1 ring-white/15 hover:ring-white/40`;
  return (0, U.jsx)(J, {
    stacked: !0,
    since: `1.2.9`,
    preview: `idle`,
    title: n(`Цвет острова`, `Island colour`),
    hint: n(
      `Свой цвет вместо цвета темы. Текст на острове сам станет светлым или тёмным. Персонажи нарисованы под чёрный остров`,
      `A colour of its own instead of the theme's. The text on the island turns light or dark by itself. The characters are drawn for the black island`,
    ),
    children: (0, U.jsxs)(`div`, {
      "data-island-colors": !0,
      className: `flex flex-wrap items-center gap-2.5`,
      children: [
        (0, U.jsx)(`button`, {
          title: n(`Как в теме`, `As the theme`),
          onClick: () => t({ islandColor: `` }),
          className: `size-8 rounded-full bg-[linear-gradient(135deg,#000_50%,#f5f5f5_50%)] transition-shadow ${o(r === ``)}`,
        }),
        i.map((e) =>
          (0, U.jsx)(
            `button`,
            {
              "data-island-color": e.value,
              title: e.label,
              onClick: () => t({ islandColor: e.value }),
              className: `size-8 rounded-full transition-shadow ${o(r === e.value)}`,
              style: { background: e.value },
            },
            e.value,
          ),
        ),
        (0, U.jsx)(`label`, {
          title: n(`Свой цвет`, `Any colour`),
          className: `relative grid size-8 cursor-pointer place-items-center overflow-hidden rounded-full transition-shadow ${o(a)}`,
          style: { background: a ? r : `conic-gradient(#ff6b6b,#ffd166,#5fe0a0,#5ab0ff,#b18cff,#ff6b6b)` },
          children: (0, U.jsx)(`input`, {
            type: `color`,
            value: a ? r : `#2b1d52`,
            onChange: (e) => t({ islandColor: e.target.value }),
            className: `absolute inset-0 size-full cursor-pointer opacity-0`,
          }),
        }),
      ],
    }),
  });
}
function bt({ s: e, save: t }) {
  let [r, i] = (0, F.useState)(e.vpnCustomName ?? ``),
    [a, o] = (0, F.useState)(e.vpnCustomOn ?? ``),
    [s, c] = (0, F.useState)(e.vpnCustomOff ?? ``),
    l = (n, r, i, a, o, s = !0) =>
      (0, U.jsx)(`input`, {
        "data-vpn-custom": n,
        value: r,
        placeholder: o,
        onChange: (e) => i(e.target.value),
        onBlur: () => {
          let n = r.trim();
          (i(n), n !== (e[a] ?? ``) && t({ [a]: n }));
        },
        spellCheck: !1,
        className: `h-9 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 focus:ring-white/20 ${s ? `font-mono` : ``}`,
      });
  return (0, U.jsxs)(`div`, {
    className: `flex flex-col gap-2 px-4 py-3`,
    children: [
      (0, U.jsxs)(`div`, {
        className: `flex items-center gap-2 text-[13.5px]`,
        children: [n(`Свой VPN-клиент`, `Your own VPN client`), (0, U.jsx)(q, { since: `1.2.9` })],
      }),
      (0, U.jsx)(`div`, {
        className: `text-[12px] leading-snug text-white/45`,
        children: n(
          `Для клиента, которого остров не знает. Чем подключить и чем отключить: ссылка его схемы (client://connect) или команда с полным путём к программе. Какие они, написано у самого клиента; без них переключить его снаружи нельзя.`,
          `For a client the island does not know. What connects it and what disconnects it: a link of its own scheme (client://connect) or a command with the program's full path. The client's own help says what they are; without them it cannot be switched from outside.`,
        ),
      }),
      l(`name`, r, i, `vpnCustomName`, n(`Название, например Quattro`, `Its name, e.g. Quattro`), !1),
      l(`on`, a, o, `vpnCustomOn`, n(`Подключить: client://connect`, `Connect: client://connect`)),
      l(`off`, s, c, `vpnCustomOff`, n(`Отключить: client://disconnect`, `Disconnect: client://disconnect`)),
      (0, U.jsxs)(`div`, {
        "data-vpn-custom": `admin`,
        className: `flex items-center gap-3 pt-1`,
        children: [
          (0, U.jsxs)(`div`, {
            className: `min-w-0 flex-1`,
            children: [
              (0, U.jsxs)(`div`, {
                className: `flex items-center text-[12.5px] text-white/80`,
                children: [
                  n(`Команды — от имени администратора`, `Run the commands as administrator`),
                  (0, U.jsx)(q, { since: `1.2.10` }),
                ],
              }),
              (0, U.jsx)(`div`, {
                className: `text-[11.5px] leading-snug text-white/40`,
                children: n(
                  `Windows будет спрашивать разрешение при каждом нажатии. Так работают AmneziaWG и WireGuard: /installtunnelservice и /uninstalltunnelservice. На ссылки не влияет.`,
                  `Windows will ask for permission at every press. AmneziaWG and WireGuard work so: /installtunnelservice and /uninstalltunnelservice. Links are not affected.`,
                ),
              }),
            ],
          }),
          (0, U.jsx)(Y, { label: n(`Запускать команды VPN от администратора`, `Run VPN commands as administrator`), value: e.vpnCustomAdmin === !0, onChange: (e) => t({ vpnCustomAdmin: e }) }),
        ],
      }),
    ],
  });
}
var xt = () => [
  { id: `appearance`, label: n(`Внешний вид`, `Appearance`), icon: WoodsPalette, group: n(`Остров`, `Island`) },
  { id: `general`, label: n(`Поведение`, `Behavior`), icon: WoodsSliders },
  { id: `character`, label: n(`Персонаж`, `Character`), icon: j },
  { id: `holidays`, label: n(`Праздники`, `Holidays`), icon: WoodsSnowflake },
  { id: `modules`, label: n(`Модули`, `Modules`), icon: N },
  { id: `clipboard`, label: n(`Захват и буфер`, `Capture & Clip`), icon: WoodsCamera, group: n(`Функции`, `Features`) },
  { id: `events`, label: n(`События`, `Events`), icon: WoodsBell },
  { id: `sound`, label: n(`Звук и музыка`, `Sound & Music`), icon: _ },
  { id: `weather`, label: n(`Погода`, `Weather`), icon: A },
  { id: `ai`, label: n(`ИИ`, `AI`), icon: de },
  { id: `voice`, label: n(`Голос в текст`, `Voice to text`), icon: se },
  { id: `hotkeys`, label: n(`Клавиши`, `Hotkeys`), icon: f, group: n(`Управление`, `Controls`) },
  { id: `connections`, label: n(`Подключения`, `Connections`), icon: WoodsLink },
  { id: `updates`, label: n(`Обновления`, `Updates`), icon: y, group: n(`Система`, `System`) },
  { id: `pro`, label: n(`О приложении`, `About`), icon: WoodsInfo },
];
function St({ version: e, search, onSearch }) {
  let t = xt(),
    { page: i, go: a } = (0, F.useContext)(G),
    o = (0, F.useContext)(gt),
    [s, c] = (0, F.useState)([]);
  return (
    (0, F.useEffect)(() => {
      c(t.filter((e) => document.getElementById(e.id)?.querySelector(`[data-new]`)).map((e) => e.id));
    }, [o]),
    (0, U.jsxs)(`aside`, {
      "data-settings-nav": !0,
      className: `wi-settings-nav flex w-[212px] shrink-0 flex-col border-r border-white/[0.06]`,
      children: [
        (0, U.jsxs)(`header`, {
          className: `wi-sidebar-brand`,
          children: [
            (0, U.jsx)(`img`, {
              src: woodsLogo,
              alt: ``,
              width: 32,
              height: 32,
              className: `wi-logo-img`,
            }),
            (0, U.jsxs)(`div`, {
              className: `min-w-0`,
              children: [
                (0, U.jsx)(`h1`, {
                  className: `text-[15px] leading-tight font-semibold tracking-tight text-white`,
                  children: `Woods Island`,
                }),
                (0, U.jsx)(`p`, {
                  className: `text-[11px] text-white/40`,
                  children: e && n(`Версия ${e}`, `Version ${e}`),
                }),
              ],
            }),
          ],
        }),
        (0, U.jsx)(SettingsSearchBar, { value: search, onChange: onSearch, en: n_is_en() }),
        (0, U.jsx)(`nav`, {
          "data-settings-nav-list": true,
          className: `scroll-none flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 pb-3`,
          children: t.map((e) => {
            let Icon = e.icon,
              active = i === e.id;
            return (0, U.jsxs)(
              F.Fragment,
              {
                children: [
                  e.group && (0, U.jsx)(`div`, { className: `wi-nav-group-label`, children: e.group }),
                  (0, U.jsxs)(`button`, {
                    "data-nav": e.id,
                    "data-now": String(active),
                    onClick: () => {
                      if (search) onSearch(``);
                      a(e.id);
                    },
                    className: `wi-nav-item`,
                    children: [
                      (0, U.jsx)(Icon, {
                        size: 15,
                        className: `shrink-0 ${e.id === `pro` ? `text-[#a9b8ff]` : active ? `text-[#b4c2ff]` : `text-white/42`}`,
                      }),
                      (0, U.jsx)(`span`, { className: `min-w-0 flex-1 truncate`, children: e.label }),
                      s.includes(e.id) &&
                        (0, U.jsx)(`span`, {
                          "data-nav-new": !0,
                          className: `size-1.5 shrink-0 rounded-full bg-[#8ea2ff]`,
                        }),
                    ],
                  }),
                ],
              },
              e.id,
            );
          }),
        }),
        (0, U.jsxs)(`div`, {
          className: `border-t border-white/[0.06] p-2.5`,
          children: [
            (0, U.jsx)(`p`, {
              className: `px-2.5 pb-2 text-[11px] leading-snug text-white/35`,
              children: n(`Изменения сохраняются сразу`, `Changes are saved right away`),
            }),
            (0, U.jsxs)(`button`, {
              type: `button`,
              onClick: () => void r.quit(),
              className: `wi-quit-btn`,
              children: [
                (0, U.jsx)(g, { size: 15, className: `shrink-0` }),
                (0, U.jsx)(`span`, { children: n(`Выйти из Woods Island`, `Quit Woods Island`) }),
              ],
            }),
          ],
        }),
      ],
    })
  );
}
var Ct = () => [
  { value: ``, label: n(`Напоминание Windows`, `Windows reminder`) },
  { value: `Notification.Default`, label: n(`Уведомление`, `Notification`) },
  { value: `Notification.IM`, label: n(`Сообщение`, `Message`) },
  { value: `Notification.Mail`, label: n(`Почта`, `Mail`) },
  { value: `Notification.SMS`, label: `SMS` },
  { value: `Notification.Looping.Alarm`, label: n(`Будильник 1`, `Alarm 1`) },
  { value: `Notification.Looping.Alarm2`, label: n(`Будильник 2`, `Alarm 2`) },
  { value: `Notification.Looping.Alarm3`, label: n(`Будильник 3`, `Alarm 3`) },
  { value: `Notification.Looping.Call`, label: n(`Звонок`, `Call`) },
  { value: `none`, label: n(`Без звука`, `No sound`) },
];
function wt({ value: e, save: t }) {
  let i = e.startsWith(`file:`) ? e.slice(5) : null,
    a = async () => {
      let e = await r.pickSound().catch(() => null);
      e && (t({ alertSound: `file:${e}` }), r.chimeTry(`file:${e}`));
    };
  return (0, U.jsx)(J, {
    since: `1.2.8`,
    title: n(`Звук таймера и напоминаний`, `The sound of the timer and reminders`),
    hint: i
      ? i.split(`\\`).pop()
      : n(
          `Пока таймер или напоминание ждут ответа, остров ещё и светится`,
          `While a timer or a reminder waits for an answer, the island also glows`,
        ),
    stacked: !0,
    children: (0, U.jsxs)(`div`, {
      className: `flex flex-wrap items-center gap-2`,
      children: [
        (0, U.jsxs)(`select`, {
          "data-alert-sound": !0,
          value: i ? `file` : e,
          onChange: (e) => {
            if (e.target.value === `file`) return void a();
            (t({ alertSound: e.target.value }), r.chimeTry(e.target.value));
          },
          className: `h-9 w-[220px] shrink-0 rounded-lg bg-black/40 px-2 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
          children: [
            Ct().map((e) =>
              (0, U.jsx)(`option`, { value: e.value, children: e.label }, e.value || `default`),
            ),
            (0, U.jsx)(`option`, {
              value: `file`,
              children: i ? n(`Свой файл`, `My own file`) : n(`Свой файл WAV…`, `A WAV file of my own…`),
            }),
          ],
        }),
        (0, U.jsx)(`button`, {
          onClick: () => void r.chimeTry(e),
          className: `h-9 rounded-lg bg-white/10 px-3 text-[12.5px] text-white/85 hover:bg-white/15`,
          children: n(`Прослушать`, `Listen`),
        }),
        i &&
          (0, U.jsx)(`button`, {
            onClick: () => void a(),
            className: `h-9 rounded-lg bg-white/10 px-3 text-[12.5px] text-white/85 hover:bg-white/15`,
            children: n(`Другой файл…`, `Another file…`),
          }),
      ],
    }),
  });
}
var Tt = (e) =>
    e
      .split(
        `
`,
      )
      .map((e) => e.trim())
      .filter(Boolean),
  Z = (e) => Tt(e).length;
function Et({ mark: e, since: t, title: n, hint: r, placeholder: i, value: a, onSave: o }) {
  let [s, c] = (0, F.useState)(
    a.join(`
`),
  );
  return (0, U.jsxs)(`div`, {
    className: `flex flex-col gap-2 px-4 py-3`,
    children: [
      (0, U.jsxs)(`div`, {
        className: `flex flex-wrap items-center gap-x-2 text-[13.5px]`,
        children: [(0, U.jsx)(`span`, { children: n }), (0, U.jsx)(q, { since: t, className: `` })],
      }),
      (0, U.jsx)(`div`, { className: `text-[12px] leading-snug text-white/45`, children: r }),
      (0, U.jsx)(`textarea`, {
        "data-lines": e,
        value: s,
        onChange: (e) => c(e.target.value),
        onBlur: () =>
          o(
            s
              .split(
                `
`,
              )
              .map((e) => e.trim())
              .filter(Boolean),
          ),
        rows: 3,
        spellCheck: !1,
        placeholder: i,
        className: `resize-none rounded-lg bg-black/40 p-2.5 font-mono text-[12px] text-white/85 outline-none placeholder:text-white/25 focus:ring-1 focus:ring-white/20`,
      }),
    ],
  });
}
function Dt({ engine: e, url: t, save: r }) {
  let [i, a] = (0, F.useState)(t),
    o = i.trim(),
    s = e === `custom` && o !== `` && !ye(o);
  return (0, U.jsxs)(U.Fragment, {
    children: [
      (0, U.jsx)(J, {
        since: `1.2.8`,
        title: n(`Поиск в браузере`, `Search in the browser`),
        hint: n(
          `Куда ведёт «Искать в браузере» в командной строке`,
          `Where “Search in the browser” of the command bar goes`,
        ),
        children: (0, U.jsxs)(`select`, {
          "data-search-engine": !0,
          value: e,
          onChange: (e) => r({ searchEngine: e.target.value }),
          className: `h-9 w-[190px] shrink-0 rounded-lg bg-black/40 px-2 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
          children: [
            (0, U.jsx)(`option`, { value: `auto`, children: n(`Как язык: Яндекс`, `By language: Google`) }),
            (0, U.jsx)(`option`, { value: `google`, children: `Google` }),
            (0, U.jsx)(`option`, { value: `yandex`, children: n(`Яндекс`, `Yandex`) }),
            (0, U.jsx)(`option`, { value: `bing`, children: `Bing` }),
            (0, U.jsx)(`option`, { value: `duckduckgo`, children: `DuckDuckGo` }),
            (0, U.jsx)(`option`, { value: `custom`, children: n(`Свой адрес`, `An address of my own`) }),
          ],
        }),
      }),
      e === `custom` &&
        (0, U.jsxs)(`div`, {
          className: `flex flex-col gap-2 px-4 pb-3`,
          children: [
            (0, U.jsx)(`div`, {
              className: `text-[12px] leading-snug text-white/45`,
              children: n(
                `Адрес поиска, где %s — место для слов: https://search.brave.com/search?q=%s`,
                `A search address with %s where the words go: https://search.brave.com/search?q=%s`,
              ),
            }),
            (0, U.jsx)(`input`, {
              "data-search-url": !0,
              value: i,
              placeholder: `https://www.ecosia.org/search?q=%s`,
              onChange: (e) => a(e.target.value),
              onBlur: () => !s && o !== t && r({ searchUrl: o }),
              spellCheck: !1,
              className: `h-9 rounded-lg bg-black/40 px-2.5 font-mono text-[12px] text-white/85 outline-none placeholder:text-white/25 focus:ring-1 ${s ? `ring-1 ring-[#ff6b6b]/70` : `focus:ring-white/20`}`,
            }),
            s &&
              (0, U.jsx)(`div`, {
                "data-search-bad": !0,
                className: `text-[12px] leading-snug text-[#ff8a82]`,
                children: n(
                  `Нужен адрес, который начинается с https://. Пока поиск идёт как по языку.`,
                  `An address starting with https:// is needed. Until then the search goes by language.`,
                ),
              }),
          ],
        }),
    ],
  });
}
function Ot({ value: e, devices: t, onChange: r }) {
  let i = e !== `` && !(t ?? []).some((t) => t.id === e);
  return (0, U.jsxs)(`select`, {
    value: e,
    onChange: (e) => r(e.target.value),
    className: `h-9 w-[250px] shrink-0 rounded-lg bg-black/40 px-2 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
    children: [
      (0, U.jsx)(`option`, { value: ``, children: n(`Как в Windows`, `The same as Windows`) }),
      i &&
        (0, U.jsx)(`option`, {
          value: e,
          children:
            t === null ? `…` : n(`Не подключено: пока как в Windows`, `Not connected: as Windows for now`),
        }),
      (t ?? []).map((e) => (0, U.jsx)(`option`, { value: e.id, children: e.name }, e.id)),
    ],
  });
}
function kt({ pro: e }) {
  let [t, i] = (0, F.useState)(null),
    [a, o] = (0, F.useState)(null),
    [s, c] = (0, F.useState)(null);
  (0, F.useEffect)(() => {
    let e = () =>
      void r
        .agentsConnections()
        .then(i)
        .catch(() => {});
    return (e(), window.addEventListener(`focus`, e), () => window.removeEventListener(`focus`, e));
  }, []);
  let l = (e, t, n = !1) => {
      (c(e),
        o(null),
        r
          .agentsConnect(e, t, n)
          .then(i)
          .catch((e) => o(String(e)))
          .finally(() => c(null)));
    },
    u = (t, r, i) => {
      let a =
          i === `on`
            ? n(`подключён: остров слышит, что он делает`, `connected: the island hears what it does`)
            : i === `old` && t === `opencode`
              ? n(
                  `подключён прежней копией острова: «Обновить» перепишет плагин`,
                  `connected by an earlier copy of the island: “Update” writes the plugin anew`,
                )
              : i === `old`
                ? n(
                    `подключён старой версией: без ответов с острова`,
                    `connected by an older version: no answers from the island`,
                  )
                : i === `taken`
                  ? n(
                      `в Codex уже стоит другая программа уведомлений`,
                      `Codex already has another notify program`,
                    )
                  : i === `missing`
                    ? n(`не найден на этом компьютере`, `not found on this computer`)
                    : i === `off`
                      ? n(`не подключён`, `not connected`)
                      : `…`,
        o = `h-8 shrink-0 rounded-lg bg-white/[0.08] px-3 text-[12px] hover:bg-white/[0.12] disabled:opacity-40`;
      return (0, U.jsxs)(`div`, {
        "data-agent-connector": t,
        "data-state": i ?? ``,
        className: `flex flex-col gap-1.5`,
        children: [
          (0, U.jsxs)(`div`, {
            className: `flex items-center gap-3`,
            children: [
              (0, U.jsxs)(`span`, {
                className: `min-w-0 flex-1 text-[12.5px] text-white/80`,
                children: [
                  (0, U.jsx)(`span`, { className: `font-medium text-white/90`, children: r }),
                  ` ·`,
                  ` `,
                  (0, U.jsx)(`span`, {
                    className:
                      i === `on`
                        ? `text-emerald-300/90`
                        : i === `old` || i === `taken`
                          ? `text-amber-200/80`
                          : `text-white/45`,
                    children: a,
                  }),
                ],
              }),
              i === `old` &&
                e &&
                (0, U.jsx)(`button`, {
                  "data-agent-update": !0,
                  disabled: s !== null,
                  onClick: () => l(t, !0),
                  className: o,
                  children: n(`Обновить`, `Update`),
                }),
              i === `taken` &&
                e &&
                (0, U.jsx)(`button`, {
                  "data-agent-beside": !0,
                  disabled: s !== null,
                  onClick: () => l(t, !0, !0),
                  className: o,
                  children: n(`Подключить вместе с ней`, `Connect beside it`),
                }),
              (i === `on` || i === `old` || (i === `off` && e)) &&
                (0, U.jsx)(`button`, {
                  disabled: s !== null,
                  onClick: () => l(t, i === `off`),
                  className: o,
                  children: i === `off` ? n(`Подключить`, `Connect`) : n(`Отключить`, `Disconnect`),
                }),
            ],
          }),
          i === `taken` &&
            (0, U.jsx)(`div`, {
              "data-agent-taken-note": !0,
              className: `text-[11.5px] leading-snug text-white/45`,
              children: n(
                `Когда Codex заканчивает работу, он запускает одну программу: ту, что записана в строке notify файла ~/.codex/config.toml. Сейчас там другая программа, и остров её не трогает. «Подключить вместе с ней» — остров встанет в эту строку сам и будет запускать прежнюю программу дальше; при отключении строка вернётся как была.`,
                `When Codex finishes, it runs one program: the one in the notify line of ~/.codex/config.toml. Another program is there now, and the island leaves it alone. With “Connect beside it” the island takes the line and goes on running that program; when disconnected, the line is put back as it was.`,
              ),
            }),
        ],
      });
    };
  return (0, U.jsxs)(`div`, {
    "data-agents-settings": !0,
    className: `flex flex-col gap-2 px-4 pb-3`,
    children: [
      u(`claude`, `Claude Code`, t?.claude),
      u(`codex`, `Codex`, t?.codex),
      u(`opencode`, `opencode`, t?.opencode),
      u(`hermes`, `Hermes`, t?.hermes),
      u(`deepseek`, `DeepSeek Harness`, t?.deepseek),
      (0, U.jsx)(`div`, {
        "data-codex-hook-trust": !0,
        className: `text-[11.5px] leading-snug text-white/45`,
        children: n(
          `Новые хуки Codex нужно одобрить: в приложении — Review hooks у поля ввода или Настройки → Hooks; в терминале — /hooks.`,
          `Approve new Codex hooks: Review hooks beside the input or Settings → Hooks in the app; /hooks in the terminal.`,
        ),
      }),
      (0, U.jsx)(`div`, {
        className: `text-[11.5px] leading-snug text-white/40`,
        children: n(
          `Woods Island добавляет хуки в ~/.claude/settings.json и ~/.codex/hooks.json. Другие хуки и программа notify сохраняются. У opencode — наш плагин woods-island.js в ~/.config/opencode/plugins. Копии изменённых файлов сохраняются рядом. Действует для новых сессий.`,
          `Woods Island adds hooks to ~/.claude/settings.json and ~/.codex/hooks.json. Other hooks and the notify program are preserved. For opencode, our woods-island.js plugin lives in ~/.config/opencode/plugins. Backups stay beside the changed files. Applies to new sessions.`,
        ),
      }),
      !e &&
        (0, U.jsxs)(`div`, {
          "data-agents-pro": !0,
          className: `flex items-center gap-3 rounded-lg bg-[#8ea2ff]/10 px-3 py-2 text-[12px] text-white/75`,
          children: [
            (0, U.jsx)(`span`, {
              className: `min-w-0 flex-1`,
              children: n(
                `Статус ИИ-агентов входит в Woods Island`,
                `The status of AI agents is part of Woods Island`,
              ),
            }),
            (0, U.jsx)(ht, {
              className: `shrink-0 rounded-md bg-[#8ea2ff] px-2.5 py-1 text-[12px] font-medium text-neutral-950 hover:bg-[#a3b3ff]`,
              children: `Woods Island`,
            }),
          ],
        }),
      a && (0, U.jsx)(`div`, { className: `text-[12px] text-[#ff9b9b]`, children: a }),
    ],
  });
}
function At({ value: e, monitors: t, onChange: r }) {
  let i = e !== `` && !t.some((t) => t.name.toLowerCase() === e.toLowerCase());
  return (0, U.jsxs)(`select`, {
    "data-monitor-select": !0,
    value: e,
    onChange: (e) => r(e.target.value),
    className: `h-9 w-[250px] shrink-0 rounded-lg bg-black/40 px-2 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
    children: [
      (0, U.jsx)(`option`, { value: ``, children: n(`Основной монитор`, `The main monitor`) }),
      i &&
        (0, U.jsx)(`option`, {
          value: e,
          children: n(`Не подключён: пока на основном`, `Not connected: on the main one for now`),
        }),
      t
        .filter((e) => !e.primary)
        .map((e) => (0, U.jsx)(`option`, { value: e.name, children: I(e, t) }, e.name)),
    ],
  });
}
function Q({ value: e, min: t, max: n, step: r, onChange: i, unit: a, lazy: o }) {
  let [s, c] = (0, F.useState)(null),
    l = (0, F.useRef)(0),
    u = (t) => {
      (window.clearTimeout(l.current), c(null), t !== e && i(t));
    };
  (0, F.useEffect)(() => () => window.clearTimeout(l.current), []);
  let d = s ?? e,
    span = n - t,
    pct = span > 0 ? Math.max(0, Math.min(100, ((d - t) / span) * 100)) : 0;
  return (0, U.jsxs)(`div`, {
    className: `wi-slider-wrap`,
    children: [
      (0, U.jsx)(`input`, {
        type: `range`,
        min: t,
        max: n,
        step: r,
        value: d,
        style: { "--wi-pct": `${pct.toFixed(1)}%` },
        onChange: (e) => {
          let t = Number(e.target.value);
          if (!o) return i(t);
          (c(t), window.clearTimeout(l.current), (l.current = window.setTimeout(() => u(t), 450)));
        },
        onPointerUp: (e) => o && s !== null && u(Number(e.currentTarget.value)),
        onBlur: (e) => o && s !== null && u(Number(e.currentTarget.value)),
        className: `wi-slider outline-none`,
      }),
      (0, U.jsxs)(`span`, {
        className: `wi-slider-value`,
        children: [d, ` `, a],
      }),
    ],
  });
}
function jt({ baseUrl: e, model: t, onBaseUrl: i, onModel: a }) {
  let [o, s] = (0, F.useState)(null),
    [c, l] = (0, F.useState)(!1),
    [u, d] = (0, F.useState)(``),
    [f, p] = (0, F.useState)(``);
  (0, F.useEffect)(() => {
    (s(null), d(``));
  }, [e]);
  let m = () => {
      if (o) return s(null);
      (l(!0),
        d(``),
        r
          .aiModels()
          .then((e) => {
            (s(e), p(``));
          })
          .catch((e) => d(String(e)))
          .finally(() => l(!1)));
    },
    h = o?.filter((e) => e.toLowerCase().includes(f.trim().toLowerCase())) ?? [];
  return (0, U.jsxs)(U.Fragment, {
    children: [
      (0, U.jsxs)(`div`, {
        className: `flex gap-2`,
        children: [
          (0, U.jsx)(
            `input`,
            {
              defaultValue: e,
              onBlur: (e) => i(e.target.value.trim()),
              spellCheck: !1,
              className: `h-9 min-w-0 flex-1 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
            },
            e,
          ),
          (0, U.jsx)(
            `input`,
            {
              defaultValue: t,
              onBlur: (e) => a(e.target.value.trim()),
              spellCheck: !1,
              className: `h-9 w-44 rounded-lg bg-black/40 px-2.5 font-mono text-[12px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
            },
            t,
          ),
          (0, U.jsxs)(`button`, {
            "data-ai-models": !0,
            onClick: m,
            disabled: c,
            title: n(`Выбрать модель из списка сервиса`, `Choose a model from the service's list`),
            className: `flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12.5px] disabled:opacity-50 ${o ? `bg-[#8ea2ff]/20 text-white ring-1 ring-[#8ea2ff]/60` : `bg-white/[0.08] hover:bg-white/[0.12]`}`,
            children: [
              c ? n(`Спрашиваю…`, `Asking…`) : n(`Список`, `List`),
              (0, U.jsx)(`svg`, {
                viewBox: `0 0 12 12`,
                className: `size-3 transition-transform ${o ? `rotate-180` : ``}`,
                fill: `none`,
                stroke: `currentColor`,
                strokeWidth: `1.6`,
                children: (0, U.jsx)(`path`, {
                  d: `M3 4.5 6 7.5 9 4.5`,
                  strokeLinecap: `round`,
                  strokeLinejoin: `round`,
                }),
              }),
            ],
          }),
        ],
      }),
      u && (0, U.jsx)(`div`, { className: `text-[12px] leading-snug text-[#ff9b9b]`, children: u }),
      o &&
        (0, U.jsxs)(`div`, {
          "data-ai-model-list": !0,
          className: `rise-in overflow-hidden rounded-lg bg-black/30 ring-1 ring-white/[0.06]`,
          children: [
            o.length > 8 &&
              (0, U.jsx)(`input`, {
                value: f,
                onChange: (e) => p(e.target.value),
                placeholder: n(`Найти среди ${o.length}…`, `Find among ${o.length}…`),
                spellCheck: !1,
                autoFocus: !0,
                className: `h-9 w-full border-b border-white/[0.06] bg-transparent px-3 text-[12.5px] text-white/85 outline-none placeholder:text-white/30`,
              }),
            (0, U.jsxs)(`div`, {
              className: `max-h-56 overflow-y-auto py-1`,
              children: [
                h.map((e) =>
                  (0, U.jsxs)(
                    `button`,
                    {
                      onClick: () => {
                        (a(e), s(null));
                      },
                      className: `flex w-full items-center gap-2 px-3 py-1.5 text-left font-mono text-[12px] hover:bg-white/[0.07] ${e === t ? `text-white` : `text-white/70`}`,
                      children: [
                        (0, U.jsx)(`span`, { className: `min-w-0 flex-1 truncate`, children: e }),
                        e === t && (0, U.jsx)(`span`, { className: `text-[#8ea2ff]`, children: `✓` }),
                      ],
                    },
                    e,
                  ),
                ),
                h.length === 0 &&
                  (0, U.jsx)(`div`, {
                    className: `px-3 py-2 text-[12px] text-white/40`,
                    children: n(`Ничего не нашлось`, `Nothing found`),
                  }),
              ],
            }),
          ],
        }),
    ],
  });
}
function Mt({ list: e, baseUrl: t, onPick: i }) {
  let a = Ze(e, t),
    o = Qe();
  return (0, U.jsxs)(`div`, {
    className: `flex flex-col gap-2 px-4 py-3`,
    children: [
      (0, U.jsx)(`div`, {
        className: `flex flex-wrap gap-1.5`,
        children: e.map((e) =>
          (0, U.jsxs)(
            `button`,
            {
              onClick: () => i(e),
              className: `flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] ${a?.id === e.id ? `bg-[#8ea2ff]/20 text-white ring-1 ring-[#8ea2ff]/70` : `bg-white/[0.07] text-white/70 hover:bg-white/[0.12] hover:text-white`}`,
              children: [
                e.name,
                e.free &&
                  (0, U.jsx)(`span`, {
                    className: `rounded bg-emerald-400/15 px-1 text-[10px] font-semibold text-emerald-300`,
                    children: n(`бесплатно`, `free`),
                  }),
              ],
            },
            e.id,
          ),
        ),
      }),
      (0, U.jsxs)(`div`, {
        className: `text-[12px] leading-snug text-white/45`,
        children: [
          a
            ? a.note()
            : n(
                `Свой адрес: подойдёт любой сервис с протоколом OpenAI.`,
                `A custom address: any service that speaks the OpenAI protocol will do.`,
              ),
          ` `,
          a &&
            (0, U.jsx)(`button`, {
              onClick: () => void r.openPath(a.keyUrl),
              className: `text-[#a9b8ff] underline-offset-2 hover:underline`,
              children: n(`Получить ключ`, `Get a key`),
            }),
        ],
      }),
      o &&
        e.some((e) => e.free) &&
        (0, U.jsx)(`div`, { className: `text-[11.5px] leading-snug text-amber-200/70`, children: o }),
    ],
  });
}
function $({value,onChange,label,bindings}) {
  const rowLabel=WoodsReact.useContext(WoodsSettingLabel),all=WoodsReact.useContext(WoodsShortcutBindings);
  return (0,U.jsx)(HotkeyRecorder,{value,onChange,label:label||rowLabel||n('Сочетание клавиш','Shortcut'),bindings:bindings?[...all,...bindings]:all});
}
function WoodsSettingsProviders({settings,value,children}){return (0,U.jsx)(WoodsShortcutBindings.Provider,{value:shortcutBindings(settings,n),children:(0,U.jsx)(gt.Provider,{value,children})});}
function Pt({ service: e, save: i }) {
  let a = h(e);
  let c = (e) =>
    `flex h-8 items-center rounded-lg px-3 text-[12.5px] ${e ? `bg-[#8ea2ff]/20 text-white ring-1 ring-[#8ea2ff]/70` : `bg-white/[0.07] text-white/70 hover:bg-white/[0.12] hover:text-white`}`;
  return (0, U.jsxs)(`div`, {
    "data-upload": !0,
    className: `flex flex-col gap-2 px-4 py-3`,
    children: [
      (0, U.jsxs)(`div`, {
        className: `text-[13.5px]`,
        children: [n(`Ссылка на скриншот`, `A link to a screenshot`), (0, U.jsx)(q, { since: `1.2.5` })],
      }),
      (0, U.jsx)(`div`, {
        className: `text-[12px] leading-snug text-white/45`,
        children: n(
          `На карточке скриншота и у картинок в буфере появится кнопка: картинка загружается на выбранный сервис, а ссылка ложится в буфер. Сам остров ничего не загружает; картинка уходит на сторонний сервис только по этой кнопке и открывается каждому, у кого есть ссылка.`,
          `A button appears on the screenshot's card and at pictures in the clipboard history: the picture is uploaded to the chosen service and the link goes on the clipboard. The island uploads nothing by itself; a picture goes to the third-party service only at that button and is open to anyone who has the link.`,
        ),
      }),
      (0, U.jsxs)(`div`, {
        className: `flex flex-wrap gap-1.5`,
        children: [
          (0, U.jsx)(`button`, {
            "data-upload-pick": ``,
            onClick: () => i({ uploadService: `` }),
            className: c(a === null),
            children: n(`Не загружать`, `Off`),
          }),
          ie.map((e) =>
            (0, U.jsx)(
              `button`,
              {
                "data-upload-pick": e.id,
                onClick: () => i({ uploadService: e.id }),
                className: c(a?.id === e.id),
                children: e.name,
              },
              e.id,
            ),
          ),
        ],
      }),
      a &&
        (0, U.jsxs)(`div`, {
          "data-upload-note": !0,
          className: `text-[12px] leading-snug text-white/45`,
          children: [
            a.note(),
            ` `,
            a.keyUrl &&
              (0, U.jsx)(`button`, {
                onClick: () => void r.openPath(a.keyUrl),
                className: `text-[#a9b8ff] underline-offset-2 hover:underline`,
                children: n(`Получить`, `Get one`),
              }),
          ],
        }),
      a?.needsKey && (0, U.jsx)(UploadKeySettings, { keyName: a.keyName }),
    ],
  });
}
function Ft() {
  return (0, U.jsx)(AboutContact, {});
}
function It({ onProblems: e }) {
  let [t, i] = (0, F.useState)(null),
    [a, o] = (0, F.useState)({});
  (0, F.useEffect)(() => {
    let e = () => {
      (r
        .launcherList()
        .then(i)
        .catch(() => i([])),
        r
          .launcherHotkeysGet()
          .then((e) => o(JSON.parse(e || `{}`)))
          .catch(() => o({})));
    };
    return (e(), window.addEventListener(`focus`, e), () => window.removeEventListener(`focus`, e));
  }, []);
  let s = (t, n) => {
    let i = { ...a };
    (n ? (i[String(t)] = n) : delete i[String(t)], o(i), r.launcherHotkeysSet(JSON.stringify(i)).then(e));
  };
  return (0, U.jsxs)(`div`, {
    "data-launcher-keys": !0,
    className: `flex flex-col`,
    children: [
      (0, U.jsxs)(`div`, {
        className: `px-4 pt-3 pb-1 text-[12px] leading-snug text-white/45`,
        children: [
          n(
            `Ярлыки лаунчера: каждому можно дать свою клавишу, и он будет открываться ею из любой программы.`,
            `The launcher's shortcuts: each can have a hotkey of its own and be opened with it from any program.`,
          ),
          (0, U.jsx)(q, { since: `1.2.5` }),
        ],
      }),
      t !== null &&
        t.length === 0 &&
        (0, U.jsx)(`div`, {
          className: `px-4 pb-3 text-[12px] text-white/35`,
          children: n(
            `В лаунчере пока нет ярлыков: они добавляются на вкладке «Главная».`,
            `The launcher has no shortcuts yet: they are added on the Home tab.`,
          ),
        }),
      (t ?? []).map((e) =>
        (0, U.jsxs)(
          `div`,
          {
            "data-launcher-key": e.id,
            className: `flex min-h-12 items-center gap-3 px-4 py-1.5`,
            children: [
              e.icon
                ? (0, U.jsx)(`img`, { src: e.icon, alt: ``, className: `size-6 shrink-0` })
                : (0, U.jsx)(`span`, { className: `size-6 shrink-0 rounded-md bg-white/10` }),
              (0, U.jsx)(`div`, {
                className: `min-w-0 flex-1 truncate text-[13px]`,
                title: e.path,
                children: e.name,
              }),
              (0, U.jsx)($, { value: a[String(e.id)] ?? ``, onChange: (t) => s(e.id, t),label:e.name,bindings:(t??[]).map(item=>({value:a[String(item.id)]??``,label:item.name})) }),
            ],
          },
          e.id,
        ),
      ),
    ],
  });
}
function Lt({ version }) {
  return (0, U.jsx)(ReleaseHistory, { version });
}
function Rt({ version, onUpdates }) {
  return (0, U.jsx)(AboutSettings, { version, onUpdates });
}
// The language provider remounts its children. Keep navigation within this
// window; a newly created settings webview still honors its requested target
// even if the language provider remounts before settingsTarget() resolves.
let woodsLastSettingsPage = null;
let woodsInitialTargetPromise = null;
function getInitialSettingsTarget() {
  if (!woodsInitialTargetPromise) {
    woodsInitialTargetPromise = r.settingsTarget().catch(() => null);
  }
  return woodsInitialTargetPromise;
}
function zt() {
  const petLibrary = usePetLibrary();
  const [saveError, setSaveError] = WoodsReact.useState(``);
  const [searchQuery, setSearchQuery] = WoodsReact.useState(``);
  const priorPage = WoodsReact.useRef(woodsLastSettingsPage);
  const targetRequested = WoodsReact.useRef(false);
  let [e, t] = (0, F.useState)(null),
    i = (0, F.useRef)(null),
    a = (0, F.useRef)(0);
  (0, F.useEffect)(() => {
    let e = s(`settings:changed`, (e) => {
      a.current > 0 || ((i.current = e), t(e));
    });
    return () => void e.then((e) => e());
  }, []);
  let [o, c] = (0, F.useState)(null),
    [l, u] = (0, F.useState)(freeLicense),
    [d, f] = (0, F.useState)([]),
    [m, h] = (0, F.useState)(``),
    [g, ee] = (0, F.useState)(``),
    [_, te] = (0, F.useState)(``),
    [v, ne] = (0, F.useState)(`hide`),
    [ie, ae] = (0, F.useState)(null),
    [y, b] = (0, F.useState)(woodsLastSettingsPage ?? `appearance`),
    [oe, se] = (0, F.useState)(`idle`),
    [ce, le] = (0, F.useState)(!1),
    ue = (0, F.useCallback)((e) => {
      (e && se(e), le(e !== null));
    }, []),
    pickScene = (0, F.useCallback)((scene) => {
      se(scene);
      le(!0);
    }, []),
    jumpAnchor = (0, F.useCallback)((groupId) => focusSettingGroup(ie, groupId), [ie]),
    jumpTo = (0, F.useCallback)(
      (sectionId, groupId) => {
        setSearchQuery(``);
        b(sectionId);
        if (groupId) focusSettingGroup(ie, groupId);
      },
      [ie],
    ),
    [x, de] = (0, F.useState)(``),
    [fe, S] = (0, F.useState)(null),
    [C, pe] = (0, F.useState)(``),
    [w, me] = (0, F.useState)(!1),
    [T, E] = (0, F.useState)(null),
    [_e, ve] = (0, F.useState)(!1),
    [ye, D] = (0, F.useState)(!1),
    [O, be] = (0, F.useState)(``),
    [k, A] = (0, F.useState)(!1),
    [xe, j] = (0, F.useState)(null),
    [Se, we] = (0, F.useState)(null),
    [Te, Ee] = (0, F.useState)(null),
    [De, Oe] = (0, F.useState)(!1),
    [M, N] = (0, F.useState)(null),
    [P, ke] = (0, F.useState)([]),
    [Ae, je] = (0, F.useState)(null),
    [I, Ne] = (0, F.useState)(null),
    [L, Pe] = (0, F.useState)(``),
    [Fe, Ie] = (0, F.useState)(!1),
    [R, Le] = (0, F.useState)(null),
    [Re, ze] = (0, F.useState)(``),
    [Be, Ve] = (0, F.useState)(``),
    [z, He] = (0, F.useState)(null);
  (0, F.useEffect)(() => {
    r.obsPasswordStatus()
      .then(Ie)
      .catch(() => {});
  }, []);
  let Ue = e?.obsStatus === !0;
  ((0, F.useEffect)(() => {
    if (!Ue) return;
    let e = () =>
      void r
        .obsState()
        .then(Le)
        .catch(() => {});
    e();
    let t = setInterval(e, 2e3);
    return () => clearInterval(t);
  }, [Ue]),
    (0, F.useEffect)(() => {
      let e = () => {
        (r
          .audioDevices()
          .then(we)
          .catch(() => we([])),
          r
            .audioInputs()
            .then(Ee)
            .catch(() => Ee([])),
          r
            .prtscTaken()
            .then(Oe)
            .catch(() => Oe(!1)),
          r
            .runsAsAdmin()
            .then(N)
            .catch(() => N(null)),
          r
            .monitorsList()
            .then(ke)
            .catch(() => ke([])));
      };
      return (e(), window.addEventListener(`focus`, e), () => window.removeEventListener(`focus`, e));
    }, []),
    (0, F.useEffect)(() => {
      let cancelled = false;
      (Promise.all([r.settingsGet(), getInitialSettingsTarget()]).then(([e, target]) => {
        if (cancelled) return;
        if (!priorPage.current && !targetRequested.current) {
          const resolvedPage = xt().some((section) => section.id === target)
            ? target
            : e.onboardingCompleted === false
              ? `connections`
              : `appearance`;
          woodsLastSettingsPage = resolvedPage;
          b(resolvedPage);
        }
        ((i.current = e),
          t(e),
          h(
            e.clipExcludedApps.join(`
`),
          ),
          ee(
            (e.hideForApps ?? []).join(`
`),
          ),
          te(
            (e.keepForApps ?? []).join(`
`),
          ),
          ze(
            (e.notifyMuted ?? []).join(`
`),
          ),
          Ve(
            (e.paletteFolders ?? []).join(`
`),
          ),
          e.showNotifications &&
            r
              .notificationsAccess()
              .then(Ne)
              .catch(() => {}));
      }),
        r.hotkeysCheck().then(f),
        Me().then(de).catch(() => de(``)),
        r.aiKeyStatus().then(me),
        r.sttKeyStatus().then(A),
        r
          .newsGet()
          .then(je)
          .catch(() => je(null)));
      let e = (e) => e && ((targetRequested.current = true), He((t) => ({ id: e, n: (t?.n ?? 0) + 1 })));
      let n = s(`license:changed`, () => u(freeLicense)),
        a = s(`settings:goto`, e);
      return () => {
        cancelled = true;
        (n.then((e) => e()), a.then((e) => e()));
      };
    }, []),
    (0, F.useEffect)(() => {
      z && xt().some((e) => e.id === z.id) && b(z.id);
    }, [z]),
    (0, F.useEffect)(() => {
      if (!ie) return;
      woodsLastSettingsPage = y;
      ie.scrollTo({ top: 0 });
    }, [y, ie]));
  let B = (e) => {
      r.sttKeySet(e)
        .then((e) => {
          (A(e),
            be(``),
            j({
              ok: !0,
              text: e
                ? n(`Ключ сохранён и зашифрован`, `Key saved and encrypted`)
                : n(`Ключ удалён`, `Key removed`),
            }));
        })
        .catch((e) => j({ ok: !1, text: String(e) }));
    },
    V = () => {
      (D(!0),
        j({ ok: !0, text: n(`Проверяю…`, `Checking…`) }),
        r
          .sttTest()
          .then((e) =>
            j({ ok: !0, text: n(`Работает: ${e} принимает запись`, `Works: ${e} accepts recordings`) }),
          )
          .catch((e) => j({ ok: !1, text: String(e) }))
          .finally(() => D(!1)));
    },
    We = (e) => {
      r.aiKeySet(e)
        .then((e) => {
          (me(e),
            pe(``),
            E({
              ok: !0,
              text: e
                ? n(`Ключ сохранён и зашифрован`, `Key saved and encrypted`)
                : n(`Ключ удалён`, `Key removed`),
            }));
        })
        .catch((e) => E({ ok: !1, text: String(e) }));
    },
    Ge = () => {
      (ve(!0),
        E({ ok: !0, text: n(`Проверяю…`, `Checking…`) }),
        r
          .aiTest()
          .then((e) => E({ ok: !0, text: n(`Работает. ${e}`, `Works. ${e}`) }))
          .catch((e) => E({ ok: !1, text: String(e) }))
          .finally(() => ve(!1)));
    },
    Ke = () => {
      (S(n(`Проверяю…`, `Checking…`)),
        r
          .updateCheck()
          .then((e) =>
            S(
              e
                ? n(
                    `Доступна версия ${e.version}. Нажми «Обновить» в острове или в меню трея.`,
                    `Version ${e.version} is available. Click “Update” on the island or in the tray menu.`,
                  )
                : n(`Стоит последняя версия`, `You have the latest version`),
            ),
          )
          .catch((e) => S(n(`Не удалось проверить: ${String(e)}`, `Couldn't check: ${String(e)}`))));
    };
  if (!e || !l) return null;
  let H = (n) => {
    setSaveError(``);
    let o = { ...(i.current ?? e), ...n };
    i.current = o;
    t(o);
    a.current += 1;
    return r
        .settingsSet(n)
        .then((warnings) => { f(warnings); if (warnings?.length) setSaveError(warnings.join(`\n`)); })
        .catch((error) => { setSaveError(String(error)); void r.settingsGet().then((saved) => {i.current=saved; t(saved);}).catch(() => {}); })
        .finally(() => {
          --a.current;
          if (a.current === 0) void r.settingsGet().then((saved) => { if (a.current === 0) {i.current=saved; t(saved);} }).catch(() => {});
        });
  };
  return (0, U.jsx)(WoodsSettingsProviders, {
    settings:e,
    value: Ae,
    children: (0, U.jsx)(G.Provider, {
      value: { page: y, go: b },
      children: (0, U.jsx)(ft.Provider, {
        value: ue,
        children: (0, U.jsxs)(`div`, {
          className: `wi-settings-shell flex h-full text-white`,
          children: [
            (0, U.jsx)(St, { version: x, search: searchQuery, onSearch: setSearchQuery }),
            (0, U.jsx)(`div`, {
              ref: ae,
              "data-settings-content": true,
              className: `scroll-none min-w-0 flex-1 overflow-y-auto`,
              children: (0, U.jsxs)(`div`, {
                className: `mx-auto flex max-w-[640px] flex-col gap-5 px-6 py-6`,
                children: [
                  saveError && (0, U.jsx)(`div`, { role: `alert`, className: `rounded-xl border border-[#ff6b6b]/25 bg-[#ff6b6b]/10 px-4 py-3 text-[12px] text-[#ff9b9b]`, children: saveError }),
                  searchQuery.trim() &&
                    (0, U.jsx)(SettingsSearchResults, {
                      query: searchQuery,
                      en: n_is_en(),
                      onPick: (entry) => jumpTo(entry.section, entry.groupId),
                      onClear: () => setSearchQuery(``),
                    }),
                  (0, U.jsxs)(`div`, {
                    className: searchQuery.trim() ? `hidden` : `flex flex-col gap-5`,
                    children: [
                  y === `connections` && (0, U.jsxs)(`section`, { id: `connections`, className: `flex flex-col gap-4`, children: [
                    (0, U.jsx)(SectionHeader, {
                      title: n(`Подключения`, `Connections`),
                      description: n(SECTION_META.connections.descRu, SECTION_META.connections.descEn),
                    }),
                    (0, U.jsx)(ConnectionSettings, { Row: J, completed: e.onboardingCompleted !== false, save: H, navigate: b, hotkeyToggle: e.hotkeyToggle || ``, hotkeyPalette: e.hotkeyPalette || `` }),
                  ] }),
                  (0, U.jsxs)(`section`, {
                    id: `pro`,
                    hidden: y !== `pro`,
                    className: `flex flex-col gap-4`,
                    children: [
                      (0, U.jsx)(SectionHeader, {
                        title: n(`О приложении`, `About`),
                        description: n(SECTION_META.pro.descRu, SECTION_META.pro.descEn),
                      }),
                      (0, U.jsx)(Rt, { version: x, onUpdates: () => b(`updates`) }),
                      (0, U.jsx)(Ft, {}),
                    ],
                  }),
                  y === `character` &&
                    (0, U.jsxs)(`section`, {
                      id: `character`,
                      className: `flex flex-col gap-5`,
                      children: [
                        (0, U.jsx)(SectionHeader, {
                          title: n(`Персонаж`, `Character`),
                          description: n(SECTION_META.character.descRu, SECTION_META.character.descEn),
                          anchors: [
                            { id: `character-picker`, label: n(`Выбор персонажа`, `Pick character`) },
                            { id: `character-behavior`, label: n(`Поведение`, `Behavior`) },
                            { id: `character-codex`, label: n(`Питомцы Codex`, `Codex pets`) },
                          ],
                          onAnchor: jumpAnchor,
                        }),
                        (0, U.jsx)(mt, { scene: oe, live: ce, s: e, license: l, pausable: !1, onScene: pickScene }),
                        (0, U.jsx)(SettingGroup, {
                          id: `character-picker`,
                          title: n(`Выбор персонажа`, `Choose a character`),
                          hint: n(`Сразу видно на превью выше`, `Live preview above`),
                          children: (0, U.jsx)(nt, {
                            value: e.character || `liquid`,
                            onChange: (e) => H({ character: e }),
                            pro: l.pro,
                            onLocked: () => b(`pro`),
                            favorites: e.favoriteCharacters ?? [],
                            onToggleFav: (id) => {
                              const cur = Array.isArray(e.favoriteCharacters) ? e.favoriteCharacters : [];
                              const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur];
                              H({ favoriteCharacters: next });
                            },
                          }),
                        }),
                        (0, U.jsxs)(SettingGroup, {
                          id: `character-behavior`,
                          title: n(`Поведение персонажа`, `Character behavior`),
                          children: [
                            (0, U.jsx)(J, {
                              since: `1.2.8`,
                              preview: `music`,
                              title: n(`Пока играет музыка`, `While music plays`),
                              hint: n(
                                `Другой персонаж на время музыки: например, кот в покое, а танцует медуза. Локальный питомец Codex доступен после импорта`,
                                `Another character while music plays: a cat at rest and a dancing jellyfish, say. Local Codex pets are available after import`,
                              ),
                              children: (0, U.jsxs)(`select`, {
                                "data-character-music": !0,
                                value: e.characterMusic ?? ``,
                                onChange: (e) => H({ characterMusic: e.target.value }),
                                className: `h-9 w-[210px] shrink-0 rounded-lg bg-black/40 px-2 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                                children: [
                                  (0, U.jsx)(`option`, {
                                    value: ``,
                                    children: n(`Тот же, что всегда`, `The usual one`),
                                  }),
                                  p
                                    .filter((e) => e.id !== `none`)
                                    .map((e) =>
                                      (0, U.jsxs)(
                                        `option`,
                                        {
                                          value: e.id,
                                          disabled: e.bitmap?.source === 'codex' && !petLibrary.pets.some(pet => pet.id === e.bitmap.file && pet.available),
                                          children: re(e).name,
                                        },
                                        e.id,
                                      ),
                                    ),
                                ],
                              }),
                            }),
                            (0, U.jsx)(J, {
                              since: `1.2.10`,
                              preview: `idle`,
                              pro: !0,
                              title: n(`Жидкий остров под персонажем`, `A liquid island under the character`),
                              hint: n(
                                `Персонаж живёт на жидком острове: край тянется к курсору, танцует под музыку и глотает файлы`,
                                `The character lives on the liquid island: its edge reaches for the cursor, dances to music and swallows files`,
                              ),
                              children: (0, U.jsx)(Y, {
                                value: e.liquidWith === !0 && l.pro,
                                onChange: (e) => (l.pro ? H({ liquidWith: e }) : b(`pro`)),
                              }),
                            }),
                            (0, U.jsx)(J, {
                              since: `1.2.9`,
                              preview: `idle`,
                              title: n(`Размер в пилюле`, `Size in the pill`),
                              hint: n(
                                `Крупный персонаж живёт в пилюле повыше`,
                                `A large character lives in a taller pill`,
                              ),
                              children: (0, U.jsx)(X, {
                                value: e.characterSize === `large` ? `large` : `normal`,
                                onChange: (e) => H({ characterSize: e }),
                                options: [
                                  { value: `normal`, label: n(`Обычный`, `Usual`) },
                                  { value: `large`, label: n(`Крупный`, `Large`) },
                                ],
                              }),
                            }),
                            (0, U.jsx)(J, {
                              since: `1.4.4`,
                              preview: `idle`,
                              stacked: !0,
                              title: n(`Оттенок персонажа`, `Character tint`),
                              hint: n(
                                `Лёгкая тонировка питомца под палитру рабочего стола`,
                                `Subtle colour tint for your companion to match your wallpaper`,
                              ),
                              children: (0, U.jsx)(CharacterTintPicker, {
                                value: e.characterTint ?? ``,
                                onChange: (v) => H({ characterTint: v }),
                                ru: !n_is_en(),
                              }),
                            }),
                          ],
                        }),
                        (0, U.jsx)(`div`, {
                          id: `character-codex`,
                          className: `wi-group-wrap`,
                          children: (0, U.jsx)(PetLibrarySettings, { language: n('ru', 'en') }),
                        }),
                      ],
                    }),
                  y === `holidays` && (0, U.jsx)(K, {
                    id: `holidays`, title: n(`Праздники`, `Holidays`), plain: true,
                    children: (0, U.jsx)(HolidaysSettings, { settings: e, save: H, Row: J, Toggle: Y, Choice: X, Slider: Q }),
                  }),
                  (0, U.jsxs)(K, {
                    id: `appearance`,
                    title: n(`Внешний вид`, `Appearance`),
                    grouped: true,
                    anchors: [
                      { id: `appearance-style`, label: n(`Стиль и размер`, `Style & size`) },
                      { id: `appearance-screen`, label: n(`Экран и положение`, `Screen & position`) },
                      { id: `appearance-through`, label: n(`Сквозной режим`, `Through mode`) },
                    ],
                    onAnchor: jumpAnchor,
                    stage: (0, U.jsx)(mt, { scene: oe, live: ce, s: e, license: l, onScene: pickScene }),
                    children: [
                      (0, U.jsx)(AppearancePresets, { settings: e, onApply: H, en: n_is_en() }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `appearance-style`,
                        title: n(`Стиль, тема и масштаб`, `Style, theme & size`),
                        children: [
                          (0, U.jsx)(J, {
                            preview: `idle`,
                            title: n(`Форма острова`, `Island shape`),
                            children: (0, U.jsx)(X, {
                              value: e.style,
                              onChange: (e) => H({ style: e }),
                              options: [
                                { value: `notch`, label: n(`Вырез`, `Notch`) },
                                { value: `capsule`, label: n(`Капсула`, `Capsule`) },
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `idle`,
                            title: n(`Тема острова`, `Island theme`),
                            hint: n(
                              `Цвета самого острова. Тему Windows переключает центр управления`,
                              `The colours of the island itself. The control centre switches the theme of Windows`,
                            ),
                            children: (0, U.jsx)(X, {
                              value: e.theme || `dark`,
                              onChange: (e) => H({ theme: e }),
                              options: [
                                { value: `dark`, label: n(`Тёмная`, `Dark`) },
                                { value: `light`, label: n(`Светлая`, `Light`) },
                                { value: `auto`, label: n(`Как в Windows`, `Windows`) },
                              ],
                            }),
                          }),
                          (0, U.jsx)(yt, { value: e.islandColor ?? ``, save: H }),
                          (0, U.jsx)(J, {
                            preview: `idle`,
                            title: n(`Размер острова`, `Island size`),
                            hint: n(
                              `На 4K и больших мониторах остров можно сделать крупнее`,
                              `On 4K and large monitors the island can be scaled up`,
                            ),
                            children: (0, U.jsxs)(`div`, {
                              className: `flex items-center gap-2`,
                              children: [
                                (0, U.jsx)(QuickResetButton, {
                                  visible: (e.scale ?? 100) !== 100,
                                  label: `100%`,
                                  title: n(`Сбросить масштаб до 100%`, `Reset scale to 100%`),
                                  onClick: () => H({ scale: 100 }),
                                }),
                                (0, U.jsx)(Q, {
                                  value: e.scale ?? 100,
                                  min: 80,
                                  max: 200,
                                  step: 5,
                                  unit: `%`,
                                  lazy: !0,
                                  onChange: (e) => H({ scale: e }),
                                }),
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `idle`,
                            title: n(`Скругление углов`, `Corner roundness`),
                            hint: n(
                              `100% — мягкая капсула, меньше — более строгий прямоугольный стиль`,
                              `100% is a smooth pill; lower values give a crisper squircle shape`,
                            ),
                            children: (0, U.jsxs)(`div`, {
                              className: `flex items-center gap-2`,
                              children: [
                                (0, U.jsx)(QuickResetButton, {
                                  visible: (e.islandRadius ?? 100) !== 100,
                                  label: `100%`,
                                  title: n(`Сбросить скругление до 100%`, `Reset roundness to 100%`),
                                  onClick: () => H({ islandRadius: 100 }),
                                }),
                                (0, U.jsx)(Q, {
                                  value: e.islandRadius ?? 100,
                                  min: 40,
                                  max: 100,
                                  step: 5,
                                  unit: `%`,
                                  onChange: (v) => H({ islandRadius: v }),
                                }),
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `idle`,
                            title: n(`Прозрачность свёрнутого острова`, `Transparency of the folded island`),
                            hint: n(`Пилюля и её карточки`, `The pill and its cards`),
                            children: (0, U.jsx)(Q, {
                              value: 100 - (e.opacityRest ?? 100),
                              min: 0,
                              max: 80,
                              step: 5,
                              unit: `%`,
                              onChange: (e) => H({ opacityRest: 100 - e }),
                            }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `home`,
                            title: n(`Прозрачность раскрытого острова`, `Transparency of the open island`),
                            children: (0, U.jsx)(Q, {
                              value: 100 - (e.opacityOpen ?? 100),
                              min: 0,
                              max: 80,
                              step: 5,
                              unit: `%`,
                              onChange: (e) => H({ opacityOpen: 100 - e }),
                            }),
                          }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `appearance-screen`,
                        title: n(`Экран и положение`, `Screen & position`),
                        children: [
                          (P.length > 1 || (e.monitor ?? ``) !== ``) &&
                            (0, U.jsx)(J, {
                              since: `1.2.7`,
                              title: n(`Монитор острова`, `The island's monitor`),
                              hint: n(
                                `Отключённый монитор отдаёт остров основному, а подключённый снова — забирает обратно`,
                                `An unplugged monitor gives the island to the main one; plugged in again, it takes it back`,
                              ),
                              children: (0, U.jsx)(At, {
                                value: e.monitor ?? ``,
                                monitors: P,
                                onChange: (e) => H({ monitor: e }),
                              }),
                            }),
                          (P.length > 1 || e.fullscreenMoveToOtherMonitor === !0) &&
                            (0, U.jsx)(J, {
                              since: `1.4.4`,
                              title: n(
                                `Переносить на другой монитор в играх`,
                                `Move to another monitor in fullscreen`,
                              ),
                              hint: n(
                                `Если на экране острова открыта полноэкранная игра или видео, остров переедет на свободный монитор и вернётся после выхода`,
                                `When a fullscreen game or video opens on the island's screen, move the island to a free monitor and bring it back afterward`,
                              ),
                              children: (0, U.jsx)(Y, {
                                value: e.fullscreenMoveToOtherMonitor === !0,
                                onChange: (v) => H({ fullscreenMoveToOtherMonitor: v }),
                              }),
                            }),
                          (P.length > 1 || e.monitorFollowCursor === !0) &&
                            (0, U.jsx)(J, {
                              since: `1.4.4`,
                              title: n(
                                `Следовать за монитором с курсором`,
                                `Follow the cursor's monitor`,
                              ),
                              hint: n(
                                `Остров плавно переходит на тот монитор, где находится курсор мыши (когда пилюля свёрнута)`,
                                `Smoothly moves the island onto whichever monitor holds your cursor while folded`,
                              ),
                              children: (0, U.jsx)(Y, {
                                value: e.monitorFollowCursor === !0,
                                onChange: (v) => H({ monitorFollowCursor: v }),
                              }),
                            }),
                          (P.length > 1 || e.allMonitors === !0) &&
                            (0, U.jsx)(J, {
                              since: `1.4.4`,
                              title: n(
                                `Показывать на всех мониторах сразу`,
                                `Show on all monitors at once`,
                              ),
                              hint: n(
                                `Нативное GPU-зеркало (Windows DWM, ~1–2 МБ RAM, 0% CPU) дублирует живую пилюлю на остальные экраны и автоматически передаёт интерактивный остров туда, где курсор`,
                                `Native Windows DWM GPU mirror (~1–2 MB RAM, 0% CPU) duplicates the live pill to other displays and hands off the interactive island when your cursor moves there`,
                              ),
                              children: (0, U.jsx)(Y, {
                                value: e.allMonitors === !0,
                                onChange: (v) => H({ allMonitors: v }),
                              }),
                            }),
                          (0, U.jsx)(J, {
                            since: `1.4.4`,
                            stacked: !0,
                            title: n(`Расположение острова на экране`, `Island screen position`),
                            hint: n(
                              `Сверху (как вырез), снизу экрана, прямо у панели задач или автоматически (при автоскрытии панели задач)`,
                              `Top edge, bottom edge, anchored beside the taskbar, or auto-detecting an auto-hidden taskbar`,
                            ),
                            children: (0, U.jsx)(X, {
                              value: e.positionMode || `top`,
                              onChange: (v) => H({ positionMode: v }),
                              options: [
                                { value: `top`, label: n(`Сверху`, `Top`) },
                                { value: `bottom`, label: n(`Снизу`, `Bottom`) },
                                { value: `taskbar`, label: n(`Панель задач`, `Taskbar`) },
                                { value: `auto`, label: n(`Авто`, `Auto`) },
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            since: `1.4.4`,
                            preview: `idle`,
                            title: n(`Полоска батареи по краю острова`, `Battery edge bar`),
                            hint: n(
                              `Тонкая светящаяся полоска заряда по верхнему краю пилюли (цвет меняется при зарядке и низком заряде)`,
                              `A thin glowing battery progress bar along the top edge of the pill`,
                            ),
                            children: (0, U.jsx)(Y, {
                              value: e.batteryBar === !0,
                              onChange: (v) => H({ batteryBar: v }),
                            }),
                          }),
                          e.batteryBar === !0 &&
                            (0, U.jsx)(J, {
                              since: `1.4.4`,
                              preview: `idle`,
                              title: n(`Толщина полоски батареи`, `Battery bar height`),
                              children: (0, U.jsx)(Q, {
                                value: e.batteryBarHeight ?? 2,
                                min: 1,
                                max: 6,
                                step: 1,
                                unit: `px`,
                                onChange: (v) => H({ batteryBarHeight: v }),
                              }),
                            }),
                          (0, U.jsx)(J, {
                            since: `1.4.4`,
                            title: n(`Боковой док быстрого запуска`, `Side quick-launch dock`),
                            hint: n(
                              `Лёгкая нативная выдвижная панель у края экрана (~2 МБ RAM, без WebView2) с иконками из твоего Лаунчера. Появляется при касании края экрана мышью`,
                              `Lightweight native slide-out dock at the screen edge (~2 MB RAM, no WebView2) showing your pinned Launcher apps when your cursor touches the edge`,
                            ),
                            children: (0, U.jsx)(Y, {
                              value: e.launcherDock === !0,
                              onChange: (v) => H({ launcherDock: v }),
                            }),
                          }),
                          e.launcherDock === !0 &&
                            (0, U.jsx)(J, {
                              since: `1.4.4`,
                              title: n(`Сторона экрана для бокового дока`, `Side dock screen edge`),
                              children: (0, U.jsx)(X, {
                                value: e.launcherDockSide === `left` ? `left` : `right`,
                                onChange: (v) => H({ launcherDockSide: v }),
                                options: [
                                  { value: `left`, label: n(`Слева`, `Left`) },
                                  { value: `right`, label: n(`Справа`, `Right`) },
                                ],
                              }),
                            }),
                          (0, U.jsx)(J, {
                            since: `1.2.5`,
                            preview: `idle`,
                            title: n(`Положение вдоль верхнего края`, `Place along the top edge`),
                            hint: n(
                              `0 — посередине; минус — левее, плюс — правее`,
                              `0 is centered; negative shifts left, positive shifts right`,
                            ),
                            children: (0, U.jsxs)(`div`, {
                              className: `flex items-center gap-2`,
                              children: [
                                (0, U.jsx)(QuickResetButton, {
                                  visible: (e.offsetX ?? 0) !== 0,
                                  label: n(`Центр`, `Center`),
                                  title: n(`Вернуть в центр`, `Reset to center`),
                                  onClick: () => H({ offsetX: 0 }),
                                }),
                                (0, U.jsx)(Q, {
                                  value: e.offsetX ?? 0,
                                  min: -100,
                                  max: 100,
                                  step: 5,
                                  unit: `%`,
                                  lazy: !0,
                                  onChange: (e) => H({ offsetX: e }),
                                }),
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            since: `1.2.5`,
                            title: n(
                              `Под панелью задач, если она сверху`,
                              `Under the taskbar when it is at the top`,
                            ),
                            hint: n(
                              `Остров встаёт под панелью, а не поверх её кнопок`,
                              `The island stands under the taskbar, not over its buttons`,
                            ),
                            children: (0, U.jsx)(Y, {
                              value: e.underTaskbar !== !1,
                              onChange: (e) => H({ underTaskbar: e }),
                            }),
                          }),
                          (0, U.jsx)(J, {
                            since: `1.2.11`,
                            title: n(`Режим выреза, как на MacBook`, `Notch mode, like on a MacBook`),
                            hint: n(
                              `Полоса во всю ширину верха экрана высотой с пилюлю остаётся за островом: развёрнутые окна начинаются под ней и остров не перекрывает вкладки`,
                              `Reserves a strip across the top of the screen as tall as the pill so maximized windows begin below it`,
                            ),
                            children: (0, U.jsx)(Y, {
                              value: e.notchBar === !0,
                              onChange: (e) => H({ notchBar: e }),
                            }),
                          }),
                          e.notchBar === !0 &&
                            (0, U.jsx)(J, {
                              since: `1.2.11`,
                              title: n(`Полоса выреза`, `The notch strip`),
                              hint: n(
                                `Чёрная сливается с островом, стекло размывает фон, с обоями полосы не видно`,
                                `Black blends with the island, glass blurs behind, wallpaper hides the strip`,
                              ),
                              children: (0, U.jsx)(X, {
                                value: e.notchLook || `black`,
                                onChange: (e) => H({ notchLook: e }),
                                options: [
                                  { value: `black`, label: n(`Чёрная`, `Black`) },
                                  { value: `glass`, label: n(`Стекло`, `Glass`) },
                                  { value: `wallpaper`, label: n(`Обои`, `Wallpaper`) },
                                ],
                              }),
                            }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `appearance-through`,
                        title: n(`Сквозной режим`, `Through mode`),
                        children: [
                          (0, U.jsx)(J, {
                            since: `1.2.5`,
                            preview: `through`,
                            title: n(`Сквозной режим`, `Through mode`),
                            hint: n(
                              `Свёрнутый остров пропускает клики и не раскрывается под курсором. Открывается клавишами или командой «сквозной» в Alt+Space`,
                              `The folded island lets clicks through and opens only via hotkeys or “through” in Alt+Space`,
                            ),
                            children: (0, U.jsx)(Y, {
                              value: e.through === !0,
                              onChange: (e) => H({ through: e }),
                            }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `through`,
                            title: n(`Прозрачность в сквозном режиме`, `Transparency in through mode`),
                            children: (0, U.jsx)(Q, {
                              value: 100 - (e.opacityThrough ?? 45),
                              min: 0,
                              max: 80,
                              step: 5,
                              unit: `%`,
                              onChange: (e) => H({ opacityThrough: 100 - e }),
                            }),
                          }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `general`,
                    title: n(`Поведение и система`, `Behavior & System`),
                    grouped: true,
                    anchors: [
                      { id: `general-system`, label: n(`Система`, `System`) },
                      { id: `general-hide`, label: n(`Игры и скрытие`, `Games & hiding`) },
                      { id: `general-clock`, label: n(`Часы и наведение`, `Clock & hover`) },
                      { id: `general-media`, label: n(`Музыка и плееры`, `Music & players`) },
                    ],
                    onAnchor: jumpAnchor,
                    stage: (0, U.jsx)(mt, { scene: oe, live: ce, s: e, license: l, onScene: pickScene }),
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `general-system`,
                        title: n(`Система`, `System`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Язык`, `Language`),
                        hint: n(`По умолчанию — как в Windows`, `By default, the same as Windows`),
                        children: (0, U.jsx)(X, {
                          value: e.language || `auto`,
                          onChange: (e) => H({ language: e }),
                          options: [
                            { value: `auto`, label: n(`Как в Windows`, `Windows`) },
                            { value: `ru`, label: `Русский` },
                            { value: `en`, label: `English` },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Запускать вместе с Windows`, `Start with Windows`),
                        children: (0, U.jsx)(Y, { value: e.autostart, onChange: (e) => H({ autostart: e }) }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.5.0`,
                        title: n(`Скрыть иконку в трее`, `Hide system tray icon`),
                        hint: n(
                          `Настройки и выход останутся доступны через шестерёнку на острове и команду «настройки» в Alt+Space`,
                          `Settings and Quit remain available via the gear icon on the island and Alt+Space`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.hideTrayIcon === !0,
                          onChange: (v) => H({ hideTrayIcon: v }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.5.0`,
                        stacked: !0,
                        title: n(`Порядок зон при перетаскивании файлов`, `File drop zone priority`),
                        hint: n(
                          `Какая зона будет первой слева, когда ты тянешь файл или ярлык на остров`,
                          `Which drop target appears first on the left when dragging a file or shortcut onto the island`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.dropZoneOrder || `shelf_first`,
                          onChange: (v) => H({ dropZoneOrder: v }),
                          options: [
                            { value: `shelf_first`, label: n(`Сначала Полка`, `Shelf first`) },
                            { value: `launcher_first`, label: n(`Сначала Лаунчер`, `Launcher first`) },
                            { value: `chat_first`, label: n(`Сначала Чат ИИ`, `AI Chat first`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Движение и анимации`, `Motion and animations`),
                        hint: n(`Меньше движения сохраняет состояния и события, но убирает постоянную анимацию`, `Reduced motion keeps states and events while stopping continuous animation`),
                        children: (0, U.jsx)(X, { value: e.reducedMotion || `auto`, onChange: (value) => H({ reducedMotion: value }), options: [
                          { value: `auto`, label: n(`Как в Windows`, `Windows`) },
                          { value: `reduce`, label: n(`Меньше`, `Reduced`) },
                          { value: `full`, label: n(`Обычное`, `Full`) },
                        ] }),
                      }),
                      M &&
                        (0, U.jsxs)(`div`, {
                          "data-admin-hint": !0,
                          className: `flex items-center gap-3 bg-amber-300/10 px-4 py-3 text-[12px] leading-relaxed text-amber-100/90`,
                          children: [
                            (0, U.jsx)(`span`, {
                              className: `min-w-0 flex-1`,
                              children: n(
                                `Island запущен от имени администратора. Такие программы Windows не запускает при входе и не даёт перетаскивать на них файлы. Сними галочку «Запускать эту программу от имени администратора» на вкладке «Совместимость» в свойствах файла и запусти Island обычным способом.`,
                                `Island is running as administrator. Windows does not start such programs at sign-in and won't let files be dragged onto them. Untick “Run this program as an administrator” on the Compatibility tab of the file's properties and start Island the usual way.`,
                              ),
                            }),
                            (0, U.jsx)(`button`, {
                              onClick: () => void r.openPath(M, !0),
                              className: `shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-[12px] text-white hover:bg-white/15`,
                              children: n(`Показать файл`, `Show the file`),
                            }),
                          ],
                        }),
                      (0, U.jsx)(J, {
                        title: n(`Показывать остров на скриншотах и в записи экрана`, `Show the island in screenshots and recordings`),
                        hint: n(
                          `Обычно его там нет: ни скриншоты, ни запись, ни трансляция остров не видят. Включи, если фоновая запись NVIDIA или другой программы пишет, что Island мешает записи рабочего стола`,
                          `Normally it is not there: screenshots, recordings and streams do not see the island. Turn it on if the background recording of NVIDIA or another program says that Island prevents desktop recording`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.captureVisible === !0,
                          onChange: (e) => H({ captureVisible: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.8`,
                        title: n(`Ускорение видеокартой`, `Hardware acceleration`),
                        hint: n(
                          `Выключи, если остров зависает, мигает или тормозит рядом с тяжёлыми программами: тогда он рисуется без видеокарты. Действует после перезапуска острова`,
                          `Turn it off if the island freezes, flickers or lags beside heavy programs: it is then drawn without the video card. Works after the island is restarted`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.gpuAcceleration !== !1,
                          onChange: (t) => {
                            (o === null && c(e.gpuAcceleration !== !1), H({ gpuAcceleration: t }));
                          },
                        }),
                      }),
                      o !== null &&
                        o !== (e.gpuAcceleration !== !1) &&
                        (0, U.jsxs)(`div`, {
                          "data-gpu-restart": !0,
                          className: `flex items-center gap-3 px-4 py-3`,
                          children: [
                            (0, U.jsx)(`span`, {
                              className: `min-w-0 flex-1 text-[12.5px] text-white/60`,
                              children: n(
                                `Новый выбор начнёт действовать после перезапуска`,
                                `The new choice takes effect after a restart`,
                              ),
                            }),
                            (0, U.jsx)(`button`, {
                              onClick: () => void r.restartIsland(),
                              className: `h-8 shrink-0 rounded-lg bg-white/[0.08] px-3 text-[12.5px] hover:bg-white/[0.12]`,
                              children: n(`Перезапустить остров`, `Restart the island`),
                            }),
                          ],
                        }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `general-hide`,
                        title: n(`Игры и автоскрытие`, `Games & auto-hide`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Прятать в полноэкранных приложениях`, `Hide in full-screen apps`),
                        hint: n(
                          `Игры, видео на весь экран, презентации`,
                          `Games, full-screen video, presentations`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.hideInFullscreen,
                          onChange: (e) => H({ hideInFullscreen: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Прятать остров, пока он не нужен`, `Hide the island until it is needed`),
                        hint: n(
                          `Свёрнутый остров уходит за край экрана и не мешает нажимать то, что под ним: вкладки браузера, кнопки окна. Задержи курсор у самого верхнего края экрана над ним, и он вернётся; с карточкой, записью или диктовкой он выходит сам`,
                          `The folded island leaves the screen and stays out of the way of what is under it: browser tabs, window buttons. Rest the cursor at the very top edge of the screen above it and it comes back; with a card, a recording or a dictation it comes out by itself`,
                        ),
                        children: (0, U.jsx)(Y, { value: e.autoHide, onChange: (e) => H({ autoHide: e }) }),
                      }),
                      e.autoHide &&
                        (0,U.jsx)(J,{title:n(`Не прятать, пока играет музыка`,`Stay visible while music plays`),hint:n(`Плеер и текст песни остаются на виду. Программы из списка «Прятать» сохраняют приоритет.`,`The player and lyrics stay visible. Applications in the Hide list still take priority.`),children:(0,U.jsx)(Y,{value:e.autoHideMusic===true,onChange:value=>H({autoHideMusic:value})})}),
                      e.autoHide &&
                        e.notchBar === !0 &&
                        (0, U.jsx)(`p`, {
                          "data-notch-autohide": !0,
                          className: `px-4 pb-3 text-[12px] leading-snug text-white/45`,
                          children: n(
                            `Пока включён режим выреза, остров не прячется: место под ним и так оставлено`,
                            `While the notch mode is on the island does not hide: the room under it is kept anyway`,
                          ),
                        }),
                      (0, U.jsx)(J, {
                        since: `1.2.5`,
                        title: n(`Не прятать на рабочем столе`, `Stay in sight on the desktop`),
                        hint: n(
                          `Для автоскрытия: пока впереди сам рабочий стол, без окон программ, остров остаётся на виду`,
                          `For auto-hide: while the desktop itself is in front, with no program's window on it, the island stays in sight`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showOnDesktop === !0,
                          onChange: (e) => H({ showOnDesktop: e }),
                        }),
                      }),
                      (0,U.jsx)(J,{title:n(`Прятать, только когда окно под островом`,`Hide only while a window is under the island`),hint:n(`Окно в стороне не скрывает остров. Работает для автоскрытия и списка «Прятать».`,`A window off to the side does not hide the island. Applies to auto-hide and the Hide list.`),children:(0,U.jsx)(Y,{value:e.hideOnlyUnder===true,onChange:value=>H({hideOnlyUnder:value})})}),
                      (0,U.jsx)(J,{title:n(`Выход от верхнего края над полным экраном`,`Reveal from the top edge over fullscreen apps`),hint:n(`Включи, если хочешь возвращать остров курсором над игрой или видео.`,`Enable to reveal the island with the cursor over a game or video.`),children:(0,U.jsx)(Y,{value:e.fullscreenEdge===true,onChange:value=>H({fullscreenEdge:value})})}),
                      (0,U.jsx)(J,{title:n(`Отпускать клавиши программе на весь экран`,`Release shortcuts to fullscreen apps`),hint:n(`Клавиши инструментов и ярлыков временно освобождаются. Сочетания открытия острова и переключения скрытия остаются доступны.`,`Tool and launcher shortcuts are temporarily released. The island toggle and fullscreen visibility shortcuts remain available.`),children:(0,U.jsx)(Y,{value:e.releaseHotkeysInFullscreen===true,onChange:value=>H({releaseHotkeysInFullscreen:value})})}),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsxs)(`div`, {
                            className: `flex flex-wrap items-center justify-between gap-2`,
                            children: [
                              (0, U.jsxs)(`div`, {
                                className: `flex items-center gap-2 text-[13.5px]`,
                                children: [
                                  n(`Остров в выбранных программах`, `The island in chosen apps`),
                                  (0, U.jsx)(q, { since: `1.2.8`, className: `` }),
                                ],
                              }),
                              (0, U.jsx)(X, {
                                value: v,
                                onChange: (e) => ne(e),
                                options: [
                                  {
                                    value: `hide`,
                                    label: Z(g) ? `${n(`Прятать`, `Hide`)} · ${Z(g)}` : n(`Прятать`, `Hide`),
                                  },
                                  {
                                    value: `keep`,
                                    label: Z(_)
                                      ? `${n(`Оставлять`, `Keep`)} · ${Z(_)}`
                                      : n(`Оставлять`, `Keep`),
                                  },
                                ],
                              }),
                            ],
                          }),
                          (0, U.jsxs)(`div`, {
                            className: `text-[12px] leading-snug text-white/45`,
                            children: [
                              v === `keep`
                                ? n(
                                    `Остров остаётся на виду, даже над полным экраном. По одной программе на строку: code.exe, pycharm64.exe.`,
                                    `The island stays visible, including over fullscreen apps. One process name per line: code.exe, pycharm64.exe.`,
                                  )
                                : n(
                                    `Пока впереди окно одной из этих программ, остров уходит за край экрана, как при автоскрытии, и возвращается от верхнего края. По одной на строку, имя процесса: photoshop.exe, premiere.exe.`,
                                    `While a window of one of these apps is in front, the island leaves the screen as with auto-hide, and comes back from the top edge. One process name per line: photoshop.exe, premiere.exe.`,
                                  ),
                            ],
                          }),
                          (0, U.jsx)(
                            `textarea`,
                            {
                              "data-hide-apps": v === `hide` ? `` : void 0,
                              "data-keep-apps": v === `keep` ? `` : void 0,
                              value: v === `keep` ? _ : g,
                              onChange: (e) => (v === `keep` ? te : ee)(e.target.value),
                              onBlur: () => H(v === `keep` ? { keepForApps: Tt(_) } : { hideForApps: Tt(g) }),
                              rows: 3,
                              spellCheck: !1,
                              className: `resize-none rounded-lg bg-black/40 p-2.5 font-mono text-[12px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                            },
                            v,
                          ),
                          (0,U.jsx)(AppListPicker,{key:v,mode:v,value:Tt(v===`keep`?_:g),onChange:names=>{(v===`keep`?te:ee)(names.join(`\n`));H(v===`keep`?{keepForApps:names}:{hideForApps:names});}}),
                        ],
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `general-media`,
                        title: n(`Музыка и плееры`, `Music & players`),
                        children: [
                      (0, U.jsx)(J, {
                        since: `1.2.5`,
                        title: n(`Жидкий край по частотам`, `The liquid edge by frequency`),
                        hint: n(
                          `При музыке край показывает звук как эквалайзер: слева низкие частоты, справа высокие. Работает только с персонажем «Жидкий остров»`,
                          `With music the edge shows the sound as an equalizer does: low on the left, high on the right. Works only with the “Liquid island” character`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.liquidSpectrum === !0,
                          onChange: (e) => H({ liquidSpectrum: e }),
                        }),
                      }),
                      (0, U.jsx)(MediaVisibilitySettings, {value:e.mediaHidden || [], save:H, Row:J, Switch:Y}),
                      (0, U.jsx)(J, {
                        since: `1.2.7`,
                        stacked: !0,
                        preview: `music`,
                        title: n(`Пилюля во время музыки`, `The pill while music plays`),
                        hint: n(
                          `«С названием» — трек и полоса времени. «Мини-плеер» — обложка, полоса и кнопки; открывается щелчком, а не наведением. «С\xA0текстом» — строка песни, которая звучит (нужен «Текст песни» ниже)`,
                          `“With the name”: the track and a bar of its time. “Mini player”: the cover, the bar and the buttons; a click opens the island, not the cursor. “With the words”: the line being sung (needs “The song's words” below)`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.mediaPill || `normal`,
                          onChange: (e) => H({ mediaPill: e }),
                          options: [
                            { value: `normal`, label: n(`Обычная`, `Usual`) },
                            { value: `title`, label: n(`С названием`, `With the name`) },
                            { value: `player`, label: n(`Мини-плеер`, `Mini player`) },
                            { value: `lyrics`, label: n(`С текстом`, `With the words`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.8`,
                        stacked: !0,
                        preview: `home`,
                        title: n(`Плеер на «Главной»`, `The player on Home`),
                        hint: n(
                          `«Мягкое зеркало» — обложка по центру, по бокам её размытое отражение. «Заливка» — весь плеер в цветах обложки. «Компактный» — как раньше: обложка слева, остров ниже`,
                          `“Soft mirror”: the cover in the middle, its blurred reflection at the sides. “Fill”: the whole player in the cover's colours. “Compact”: as before, the cover at the left and the island lower`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.homePlayer || `soft`,
                          onChange: (e) => H({ homePlayer: e }),
                          options: [
                            { value: `soft`, label: n(`Мягкое зеркало`, `Soft mirror`) },
                            { value: `fill`, label: n(`Заливка`, `Fill`) },
                            { value: `compact`, label: n(`Компактный`, `Compact`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.7`,
                        preview: `music`,
                        title: n(`Текст песни`, `The song's words`),
                        hint: n(
                          `Строки в такт музыке — в мини-плеере (кнопка с кавычками) и в пилюле «С\xA0текстом». Текст берётся из открытой базы LRCLIB (lrclib.net) только для песни, которая играет`,
                          `Lines in time with the music, in the mini player (the button with the quotes) and in the pill “With the words”. The words come from the open LRCLIB base (lrclib.net), only for the song that plays`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.lyrics === !0,
                          onChange: (e) => H({ lyrics: e }),
                        }),
                      }),
                      e.lyrics === !0 &&
                        (0, U.jsx)(J, {
                          since: `1.2.8`,
                          preview: `home`,
                          title: n(`Текст в плеере на «Главной»`, `The words in the player on Home`),
                          hint: n(
                            `Строка, которая звучит, рядом с обложкой и кнопками`,
                            `The line being sung, beside the cover and the buttons`,
                          ),
                          children: (0, U.jsx)(Y, {
                            value: e.lyricsInHome !== !1,
                            onChange: (e) => H({ lyricsInHome: e }),
                          }),
                        }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `general-clock`,
                        title: n(`Часы, батарея и наведение`, `Clock, battery & hover`),
                        children: [
                      (0, U.jsx)(J, {
                        preview: `idle`,
                        title: n(`Часы в свёрнутом острове`, `The time on the folded island`),
                        hint: n(
                          `Пока на острове больше ничего не происходит`,
                          `While nothing else is happening on the island`,
                        ),
                        children: (0, U.jsx)(Y, { value: e.showClock, onChange: (e) => H({ showClock: e }) }),
                      }),
                      e.showClock &&
                        (0, U.jsx)(J, {
                          preview: `idle`,
                          since: `1.2.9`,
                          title: n(`Секунды в часах`, `Seconds on the clock`),
                          hint: n(`21:05:09 вместо 21:05`, `21:05:09 instead of 21:05`),
                          children: (0, U.jsx)(Y, {
                            value: e.clockSeconds === !0,
                            onChange: (e) => H({ clockSeconds: e }),
                          }),
                        }),
                      (0, U.jsx)(J, {
                        preview: `idle`,
                        title: n(`Формат времени`, `Time format`),
                        hint: n(
                          `Часы на острове, прогноз погоды, напоминания`,
                          `The clock on the island, the forecast, reminders`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.clockFormat || `auto`,
                          onChange: (e) => H({ clockFormat: e }),
                          options: [
                            { value: `auto`, label: n(`Авто`, `Auto`) },
                            { value: `24`, label: n(`24 часа`, `24-hour`) },
                            { value: `12`, label: n(`12 часов`, `12-hour`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        preview: `idle`,
                        title: n(
                          `Заряд батареи в свёрнутом острове`,
                          `The battery charge on the folded island`,
                        ),
                        hint: n(`На компьютере с аккумулятором`, `On a computer that has a battery`),
                        children: (0, U.jsx)(Y, {
                          value: e.showBattery,
                          onChange: (e) => H({ showBattery: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Открывать при наведении`, `Open on hover`),
                        hint: n(
                          `По умолчанию остров открывается нажатием. Наведение можно включить отдельно.`,
                          `The island opens on click by default. You can also enable opening on hover.`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.openOnHover === !0,
                          onChange: (e) => H({ openOnHover: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Задержка открытия при наведении`, `Hover open delay`),
                        hint: n(
                          `Действует, когда включено открытие при наведении`,
                          `Applies when opening on hover is enabled`,
                        ),
                        children: (0, U.jsx)(Q, {
                          value: e.hoverDelayMs,
                          min: 0,
                          max: 600,
                          step: 25,
                          unit: n(`мс`, `ms`),
                          onChange: (e) => H({ hoverDelayMs: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Задержка закрытия`, `Close delay`),
                        hint: n(
                          `Сколько ждать после того, как курсор ушёл`,
                          `How long to wait after the cursor leaves`,
                        ),
                        children: (0, U.jsx)(Q, {
                          value: e.collapseDelayMs,
                          min: 100,
                          max: 1500,
                          step: 50,
                          unit: n(`мс`, `ms`),
                          onChange: (e) => H({ collapseDelayMs: e }),
                        }),
                      }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `hotkeys`,
                    title: n(`Горячие клавиши`, `Hotkeys`),
                    grouped: true,
                    anchors: [
                      { id: `hotkeys-island`, label: n(`Остров`, `Island`) },
                      { id: `hotkeys-capture`, label: n(`Захват и буфер`, `Capture & clip`) },
                      { id: `hotkeys-modes`, label: n(`Режимы`, `Modes`) },
                      { id: `hotkeys-launcher`, label: n(`Ярлыки лаунчера`, `Launcher`) },
                    ],
                    onAnchor: jumpAnchor,
                    children: [
                      d.length > 0 &&
                        (0, U.jsxs)(`div`, {
                          "data-hotkey-conflicts": !0,
                          className: `flex flex-col gap-1.5 rounded-2xl border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-4 py-3 text-[12px] leading-relaxed text-[#ffb0b0]`,
                          children: [
                            (0, U.jsx)(`div`, {
                              className: `font-semibold text-[#ffd1d1]`,
                              children: n(
                                `Конфликт горячих клавиш (${d.length})`,
                                `Shortcut conflict (${d.length})`,
                              ),
                            }),
                            d.map((raw) => {
                              let combo = raw.split(`:`)[0]?.trim() || raw;
                              let occupied = /already|register|in use|occupied|duplicate/i.test(raw);
                              let text = occupied
                                ? n(
                                    `${combo} — занято другой программой в Windows (часто NVIDIA App, Discord, PowerToys или Punto Switcher). Нажми на поле ниже и задай другое сочетание.`,
                                    `${combo} — already taken by another Windows app (often NVIDIA App, Discord, or PowerToys). Click the field below to pick another combo.`,
                                  )
                                : raw;
                              return (0, U.jsx)(`div`, { children: text }, raw);
                            }),
                            (0, U.jsx)(HotkeyConflictOwnersHint, { ru: !n_is_en() }),
                          ],
                        }),
                      De &&
                        he([
                          e.hotkeyToggle,
                          e.hotkeyPalette,
                          e.hotkeyChat,
                          e.hotkeyDictate,
                          e.hotkeyVoiceCommand,
                          e.hotkeyRecord,
                          e.hotkeyArea,
                          e.hotkeyScreen,
                          e.hotkeyOcr,
                          e.hotkeyClipboard,
                          e.hotkeyPlainPaste,
                          e.hotkeyMic,
                          e.hotkeyColor,
                          e.hotkeyQr,
                        ]) &&
                        (0, U.jsxs)(`div`, {
                          "data-prtsc-hint": !0,
                          className: `flex items-center gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-[12px] leading-relaxed text-amber-100/90`,
                          children: [
                            (0, U.jsx)(`span`, {
                              className: `min-w-0 flex-1`,
                              children: n(
                                `Клавишу PrtSc занимает и сама Windows: она открывает по ней свои «Ножницы», и на нажатие отвечает то остров, то она. Выключи в параметрах Windows «Использовать клавишу PRINT SCREEN для открытия захвата экрана».`,
                                `Windows takes the PrtSc key as well: it opens its own Snipping Tool at it, and a press is answered now by the island, now by Windows. Turn off “Use the Print screen key to open screen capture” in Windows' settings.`,
                              ),
                            }),
                            (0, U.jsx)(`button`, {
                              onClick: () => void r.openPath(`ms-settings:easeofaccess-keyboard`),
                              className: `shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-[12px] text-white hover:bg-white/15`,
                              children: n(`Открыть параметры`, `Open settings`),
                            }),
                          ],
                        }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `hotkeys-island`,
                        title: n(`Остров и навигация`, `Island & navigation`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Открыть / закрыть остров`, `Open / close the island`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyToggle,
                          onChange: (e) => H({ hotkeyToggle: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Командная строка`, `Command bar`),
                        hint: n(
                          `Программы, калькулятор, конвертер, вопрос ИИ`,
                          `Apps, calculator, converter, a question to the AI`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyPalette,
                          onChange: (e) => H({ hotkeyPalette: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Чат с ИИ`, `AI chat`),
                        hint: n(
                          `Остров открывается на вкладке «Чат», курсор сразу в поле ввода`,
                          `The island opens on the Chat tab with the cursor in the input`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyChat,
                          onChange: (e) => H({ hotkeyChat: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Голос в текст`, `Voice to text`),
                        hint: n(
                          `Нажми, скажи, нажми ещё раз: текст окажется в буфере`,
                          `Press, speak, press again: the text lands on the clipboard`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyDictate,
                          onChange: (e) => H({ hotkeyDictate: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Голосовая команда`, `Voice command`),
                        hint: n(
                          `Нажми, скажи «открой Telegram» или «таймер 10 минут», нажми ещё раз: Woods Island найдёт и выполнит команду. Используется выбранный сервис «Голоса в текст».`,
                          `Press, say “open Telegram” or “timer 10 minutes”, press again: Woods Island finds and runs the command. Uses your selected Voice to text service.`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyVoiceCommand ?? ``,
                          onChange: (value) => H({ hotkeyVoiceCommand: value }),
                        }),
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `hotkeys-capture`,
                        title: n(`Скриншоты, запись и буфер`, `Screenshots, recording & clipboard`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Запись экрана: начать / остановить`, `Screen recording: start / stop`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyRecord,
                          onChange: (e) => H({ hotkeyRecord: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Скриншот области`, `Screenshot of an area`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyArea,
                          onChange: (e) => H({ hotkeyArea: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Скриншот всего экрана`, `Screenshot of the whole screen`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyScreen,
                          onChange: (e) => H({ hotkeyScreen: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Текст с экрана (OCR)`, `Text from the screen (OCR)`),
                        children: (0, U.jsx)($, { value: e.hotkeyOcr, onChange: (e) => H({ hotkeyOcr: e }) }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`История буфера`, `Clipboard history`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyClipboard,
                          onChange: (e) => H({ hotkeyClipboard: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Вставить без форматирования`, `Paste without formatting`),
                        hint: n(
                          `Текст из Word или с сайта без шрифтов и цветов`,
                          `Text from Word or a web page, without fonts and colours`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyPlainPaste,
                          onChange: (e) => H({ hotkeyPlainPaste: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Пипетка`, `Color picker`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyColor,
                          onChange: (e) => H({ hotkeyColor: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`QR-код с экрана`, `QR code from the screen`),
                        children: (0, U.jsx)($, { value: e.hotkeyQr, onChange: (e) => H({ hotkeyQr: e }) }),
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `hotkeys-modes`,
                        title: n(`Быстрые режимы и переключатели`, `Quick modes & toggles`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Микрофон: выключить / включить`, `Microphone: mute / unmute`),
                        children: (0, U.jsx)($, { value: e.hotkeyMic, onChange: (e) => H({ hotkeyMic: e }) }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.5`,
                        title: n(`Сквозной режим: включить / выключить`, `Through mode: on / off`),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyThrough ?? ``,
                          onChange: (e) => H({ hotkeyThrough: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.6`,
                        title: n(`VPN: включить / выключить`, `VPN: on / off`),
                        hint: n(
                          `Как переключатель VPN в центре управления: Happ, v2RayTun и другие клиенты, подключения VPN самой Windows`,
                          `As the VPN switch in the control centre: Happ, v2RayTun and other clients, Windows' own VPN connections`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyVpn ?? ``,
                          onChange: (e) => H({ hotkeyVpn: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.4.4`,
                        title: n(`Второй VPN: включить / выключить`, `Second VPN: on / off`),
                        hint: n(
                          `Переключает второй свой VPN-клиент из раздела «Модули → Центр управления»`,
                          `Toggles the second custom VPN slot configured under Modules → Control centre`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyVpn2 ?? ``,
                          onChange: (v) => H({ hotkeyVpn2: v }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.9`,
                        title: n(`Пилюля во время музыки: следующий вид`, `Music pill: the next look`),
                        hint: n(
                          `Обычная, с названием, мини-плеер, с текстом песни — по кругу`,
                          `Usual, with the name, mini player, with the words, round and round`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyMediaPill ?? ``,
                          onChange: (e) => H({ hotkeyMediaPill: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.10`,
                        pro: !0,
                        title: n(`Веб-версия ИИ`, `The web version of AI`),
                        hint: n(
                          `Окно с Gemini или DeepSeek, какое открывалось последним`,
                          `A window with Gemini or DeepSeek, whichever was open last`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyWebAi ?? ``,
                          onChange: (e) => H({ hotkeyWebAi: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.10`,
                        title: n(`Тема острова: тёмная / светлая`, `Island theme: dark / light`),
                        hint: n(
                          `Меняет тему самого острова, тема Windows остаётся как была`,
                          `Changes the island's own theme; Windows' theme stays as it was`,
                        ),
                        children: (0, U.jsx)($, {
                          value: e.hotkeyTheme ?? ``,
                          onChange: (e) => H({ hotkeyTheme: e }),
                        }),
                      }),
                      (0,U.jsx)(J,{title:n(`Скрытие над полным экраном: вкл. / выкл.`,`Toggle hiding over fullscreen apps`),children:(0,U.jsx)($,{value:e.hotkeyFullscreen??``,onChange:value=>H({hotkeyFullscreen:value})})}),
                      (0,U.jsx)(J,{title:n(`Автоскрытие: вкл. / выкл.`,`Auto-hide: on / off`),children:(0,U.jsx)($,{value:e.hotkeyAutoHide??``,onChange:value=>H({hotkeyAutoHide:value})})}),
                        ],
                      }),
                      (0, U.jsx)(SettingGroup, {
                        id: `hotkeys-launcher`,
                        title: n(`Ярлыки лаунчера`, `Launcher shortcuts`),
                        children: (0, U.jsx)(It, { onProblems: f }),
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `ai`,
                    title: n(`ИИ`, `AI`),
                    grouped: true,
                    anchors: [
                      { id: `ai-web`, label: n(`Веб-версии`, `Web chats`) },
                      { id: `ai-api`, label: n(`API-ключ`, `API key`) },
                      { id: `ai-advanced`, label: n(`Сеть и права`, `Network & permissions`) },
                    ],
                    onAnchor: jumpAnchor,
                    children: [
                      (0, U.jsx)(SettingGroup, {
                        id: `ai-web`,
                        title: n(`Веб-версии без ключа`, `Web versions (no key)`),
                        children: (0, U.jsx)(J, {
                          since: `1.2.10`,
                          pro: !0,
                          title: n(`Веб-версии без ключа`, `The web versions, no key`),
                          hint: n(
                            `ChatGPT, Gemini и DeepSeek прямо во вкладке «Чат»: вход со своим аккаунтом, без API-ключа. Открываются и из командной строки острова. Кнопка «В окне» переносит чат в отдельное окно.`,
                            `ChatGPT, Gemini and DeepSeek in the Chat tab: sign in with your account, without an API key. Also available from the island command bar. “In a window” moves the chat to a separate window.`,
                          ),
                          children: (0, U.jsx)(`div`, {
                            className: `flex shrink-0 flex-wrap gap-1.5`,
                            children: webChatProviders.map(({id:e,label}) =>
                              (0, U.jsx)(
                                `button`,
                                {
                                  "data-web-ai-open": e,
                                  onClick: () => (l.pro ? void r.webAiOpen(e) : b(`pro`)),
                                  className: `h-8 rounded-lg bg-white/10 px-3 text-[12.5px] text-white hover:bg-white/15`,
                                  children: label,
                                },
                                e,
                              ),
                            ),
                          }),
                        }),
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `ai-api`,
                        title: n(`Подключение по API-ключу`, `API key connection`),
                        children: [
                      (0, U.jsx)(Mt, {
                        list: qe,
                        baseUrl: e.aiBaseUrl,
                        onPick: (e) => H({ aiBaseUrl: e.baseUrl, aiModel: e.model }),
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: n(`Ключ API`, `API key`),
                          }),
                          (0, U.jsx)(`div`, {
                            className: `text-[12px] text-white/45`,
                            children: n(
                              `Ключ от выбранного сервиса. Хранится только на этом компьютере, зашифрован средствами Windows; в программу он не вшит и никому не передаётся.`,
                              `The key of the chosen service. Stored only on this computer, encrypted by Windows; it is not built into the app or shared with anyone.`,
                            ),
                          }),
                          (0, U.jsxs)(`div`, {
                            className: `flex gap-2`,
                            children: [
                              (0, U.jsx)(`input`, {
                                type: `password`,
                                value: C,
                                onChange: (e) => pe(e.target.value),
                                placeholder: w
                                  ? n(`•••••••• (ключ сохранён)`, `•••••••• (key saved)`)
                                  : `sk-…`,
                                autoComplete: `off`,
                                spellCheck: !1,
                                className: `h-9 min-w-0 flex-1 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 focus:ring-white/20`,
                              }),
                              (0, U.jsx)(`button`, {
                                disabled: !C.trim(),
                                onClick: () => We(C),
                                className: `h-9 rounded-lg bg-white/[0.08] px-3 text-[12.5px] hover:bg-white/[0.12] disabled:opacity-40`,
                                children: n(`Сохранить`, `Save`),
                              }),
                              w &&
                                (0, U.jsx)(`button`, {
                                  onClick: () => We(``),
                                  className: `h-9 rounded-lg px-3 text-[12.5px] text-[#ff8b8b] hover:bg-[#ff6b6b]/10`,
                                  children: n(`Удалить`, `Remove`),
                                }),
                            ],
                          }),
                        ],
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: n(`Адрес API и модель`, `API address and model`),
                          }),
                          (0, U.jsx)(`div`, {
                            className: `text-[12px] text-white/45`,
                            children: n(
                              `Кнопка сервиса выше подставляет их сама. Модель можно выбрать из списка, который даёт сервис: с сохранённым ключом в нём всё, что этот ключ может.`,
                              `A service's button above fills them in itself. The model can be chosen from the list the service gives: with the key saved, it holds all that key can use.`,
                            ),
                          }),
                          (0, U.jsx)(jt, {
                            baseUrl: e.aiBaseUrl,
                            model: e.aiModel,
                            onBaseUrl: (e) => H({ aiBaseUrl: e || `https://apinet.cloud/v1` }),
                            onModel: (e) => H({ aiModel: e || `gemini-3.8-flash` }),
                          }),
                        ],
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex items-center gap-3 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`button`, {
                            onClick: Ge,
                            disabled: !w || _e,
                            "data-ai-test": !0,
                            className: `h-8 shrink-0 rounded-lg bg-white/[0.08] px-3 text-[12.5px] hover:bg-white/[0.12] disabled:opacity-40`,
                            children: n(`Проверить`, `Test`),
                          }),
                          T &&
                            (0, U.jsx)(`span`, {
                              className: `text-[12.5px] ${T.ok ? `text-white/55` : `text-[#ff9b9b]`}`,
                              children: T.text,
                            }),
                        ],
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `ai-advanced`,
                        title: n(`Сеть и разрешения`, `Network & permissions`),
                        children: [
                          y === `ai` && (0,U.jsx)(AiProxySettings,{value:e.aiProxy||``,Row:J}),
                          y === `ai` && (0,U.jsx)(J,{title:n(`Разрешения сайтов ИИ`,`AI site permissions`),hint:n(`Микрофон, камера и уведомления. После сброса сайт спросит снова; вход в аккаунт сохраняется.`,`Microphone, camera and notifications. The site asks again after reset; you stay signed in.`),children:(0,U.jsx)(SitePermissions,{})}),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `voice`,
                    title: n(`Голос в текст`, `Voice to text`),
                    grouped: true,
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `voice-service`,
                        title: n(`Сервис распознавания и ключ`, `Recognition service & key`),
                        children: [
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-1.5 px-4 py-3 text-[12px] leading-snug text-white/45`,
                        children: [
                          (0, U.jsx)(`div`, {
                            children: n(
                              `Голос в текст (${e.hotkeyDictate || `без клавиши`}): скажи фразу и нажми снова — текст попадёт в буфер обмена. В чате есть кнопка с микрофоном.`,
                              `Voice to text (${e.hotkeyDictate || `no shortcut`}): speak and press again — the text lands on the clipboard. The chat also has a mic button.`,
                            ),
                          }),
                          (0, U.jsxs)(`div`, {
                            className: `flex flex-wrap items-center gap-x-2 gap-y-1`,
                            children: [
                              (0, U.jsx)(`span`, {
                                children: n(
                                  `Голосовая команда (${e.hotkeyVoiceCommand || `не назначено`}): выполнить команду — открыть программу, поставить таймер, переключить микрофон/VPN или настроить звук.`,
                                  `Voice command (${e.hotkeyVoiceCommand || `not set`}): run actions by voice — launch an app, set a timer, toggle mic/VPN or change volume.`,
                                ),
                              }),
                              (0, U.jsx)(`button`, {
                                type: `button`,
                                onClick: () => b(`hotkeys`),
                                className: `text-[#a9b8ff] underline-offset-2 hover:underline`,
                                children: n(`Назначить клавиши →`, `Configure hotkeys →`),
                              }),
                            ],
                          }),
                        ],
                      }),
                      (0, U.jsx)(Mt, {
                        list: Je,
                        baseUrl: e.sttBaseUrl,
                        onPick: (e) => H({ sttBaseUrl: e.baseUrl, sttModel: e.model }),
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: n(`Адрес API и модель`, `API address and model`),
                          }),
                          (0, U.jsxs)(`div`, {
                            className: `flex gap-2`,
                            children: [
                              (0, U.jsx)(
                                `input`,
                                {
                                  defaultValue: e.sttBaseUrl,
                                  onBlur: (e) =>
                                    H({
                                      sttBaseUrl: e.target.value.trim() || `https://api.groq.com/openai/v1`,
                                    }),
                                  spellCheck: !1,
                                  className: `h-9 min-w-0 flex-1 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                                },
                                e.sttBaseUrl,
                              ),
                              (0, U.jsx)(
                                `input`,
                                {
                                  defaultValue: e.sttModel,
                                  onBlur: (e) =>
                                    H({ sttModel: e.target.value.trim() || `whisper-large-v3-turbo` }),
                                  spellCheck: !1,
                                  className: `h-9 w-52 rounded-lg bg-black/40 px-2.5 font-mono text-[12px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                                },
                                e.sttModel,
                              ),
                            ],
                          }),
                        ],
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: n(`Ключ распознавания`, `Recognition key`),
                          }),
                          (0, U.jsx)(`div`, {
                            className: `text-[12px] text-white/45`,
                            children: n(
                              `Можно оставить пустым, если в разделе «ИИ» выбран тот же сервис: у Groq и Gemini один ключ подходит и для чата, и для диктовки. Ключ другого сервиса сюда не подставляется.`,
                              `Leave it empty if the AI section uses the same service: with Groq and Gemini one key serves both the chat and dictation. A key of a different service is never used here.`,
                            ),
                          }),
                          (0, U.jsxs)(`div`, {
                            className: `flex gap-2`,
                            children: [
                              (0, U.jsx)(`input`, {
                                type: `password`,
                                value: O,
                                onChange: (e) => be(e.target.value),
                                placeholder: k
                                  ? n(`•••••••• (ключ сохранён)`, `•••••••• (key saved)`)
                                  : w && Xe(e.aiBaseUrl, e.sttBaseUrl)
                                    ? n(
                                        `используется ключ из раздела «ИИ»`,
                                        `the key from the AI section is used`,
                                      )
                                    : n(`ключ этого сервиса`, `this service's key`),
                                autoComplete: `off`,
                                spellCheck: !1,
                                className: `h-9 min-w-0 flex-1 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 focus:ring-white/20`,
                              }),
                              (0, U.jsx)(`button`, {
                                disabled: !O.trim(),
                                onClick: () => B(O),
                                className: `h-9 rounded-lg bg-white/[0.08] px-3 text-[12.5px] hover:bg-white/[0.12] disabled:opacity-40`,
                                children: n(`Сохранить`, `Save`),
                              }),
                                k &&
                                  (0, U.jsx)(`button`, {
                                    onClick: () => B(``),
                                    className: `h-9 rounded-lg px-3 text-[12.5px] text-[#ff8b8b] hover:bg-[#ff6b6b]/10`,
                                    children: n(`Удалить`, `Remove`),
                                  }),
                              ],
                            }),
                          ],
                        }),
                        (0, U.jsxs)(`div`, {
                          className: `flex items-center gap-3 px-4 py-3`,
                          children: [
                            (0, U.jsx)(`button`, {
                              onClick: V,
                              disabled: ye || (!k && !(w && Xe(e.aiBaseUrl, e.sttBaseUrl))),
                              className: `h-8 shrink-0 rounded-lg bg-white/[0.08] px-3 text-[12.5px] hover:bg-white/[0.12] disabled:opacity-40`,
                              children: n(`Проверить`, `Test`),
                            }),
                            xe &&
                              (0, U.jsx)(`span`, {
                                className: `text-[12.5px] ${xe.ok ? `text-white/55` : `text-[#ff9b9b]`}`,
                                children: xe.text,
                              }),
                          ],
                        }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `voice-options`,
                        title: n(`Язык и вставка`, `Language & paste`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Язык речи`, `Spoken language`),
                        hint: n(
                          `Подсказка сервису: с ней он реже путает языки`,
                          `A hint for the service: it mixes languages up less often`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.sttLanguage || `auto`,
                          onChange: (e) => H({ sttLanguage: e === `auto` ? `` : e }),
                          options: [
                            { value: `auto`, label: n(`Сам определит`, `Detect`) },
                            { value: `ru`, label: `Русский` },
                            { value: `en`, label: `English` },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Сразу вставлять текст`, `Paste the text at once`),
                        hint: n(
                          `В окно, где стоял курсор. В буфере текст остаётся в любом случае`,
                          `Into the window where the caret was. The text stays on the clipboard either way`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.dictatePaste,
                          onChange: (e) => H({ dictatePaste: e }),
                        }),
                      }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `weather`,
                    title: n(`Погода`, `Weather`),
                    grouped: true,
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `weather-city`,
                        title: n(`Город и часовой пояс`, `City & time zone`),
                        children: [
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: e.weatherCity
                              ? n(`Город: ${e.weatherCity}`, `City: ${e.weatherCity}`)
                              : n(`Город не выбран`, `No city chosen`),
                          }),
                          (0, U.jsx)(`div`, {
                            className: `text-[12px] leading-snug text-white/45`,
                            children: n(
                              `Найди город, чтобы видеть прогноз на острове.`,
                              `Find a city to see its forecast on the island.`,
                            ),
                          }),
                          (0, U.jsx)(
                            ge,
                            {
                              onPick: (e) => H(placePatch(e)),
                            },
                            e.weatherCity,
                          ),
                        ],
                      }),
                      y === `weather` && (0, U.jsx)(`div`, {className:`px-4 pb-3`,children:(0,U.jsx)(WeatherPlaces,{settings:e,onPick:(place)=>H(placePatch(place))})}),
                      y === `weather` && (0, U.jsx)(WeatherTimezoneSettings, { Row: J, value: e.weatherTimezone || ``, save: H }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `weather-display`,
                        title: n(`Отображение и оповещения`, `Display & alerts`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Единицы`, `Units`),
                        children: (0, U.jsx)(X, {
                          value: e.weatherUnits === `imperial` ? `imperial` : `metric`,
                          onChange: (e) => H({ weatherUnits: e }),
                          options: [
                            { value: `metric`, label: n(`°C · м/с`, `°C · m/s`) },
                            { value: `imperial`, label: `°F · mph` },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Температура в свёрнутом острове`, `Temperature on the folded island`),
                        hint: n(
                          `Пока на острове больше ничего не происходит`,
                          `While nothing else is going on there`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showWeather,
                          onChange: (e) => H({ showWeather: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Предупреждать о дожде и снеге`, `Warn about rain and snow`),
                        hint: n(
                          `Карточка примерно за час до начала`,
                          `A card about an hour before it starts`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.weatherAlerts,
                          onChange: (e) => H({ weatherAlerts: e }),
                        }),
                      }),
                      (0, U.jsx)(WeatherDataSources, {}),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `sound`,
                    title: n(`Звук и музыка`, `Sound & Music`),
                    grouped: true,
                    anchors: [
                      { id: `sound-devices`, label: n(`Устройства`, `Devices`) },
                      { id: `sound-player`, label: n(`Плеер и текст`, `Player & lyrics`) },
                    ],
                    onAnchor: jumpAnchor,
                    stage: (0, U.jsx)(mt, { scene: ce ? oe : `music`, live: ce, s: e, license: l, onScene: pickScene }),
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `sound-devices`,
                        title: n(`Устройства вывода и микрофон`, `Output & microphone`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Чью громкость регулирует остров`, `Whose volume the island controls`),
                        hint: n(
                          `Звук при этом никуда не переключается: меняется только то, чью громкость показывают и меняют ползунок, колесо и карточка. Куда идёт звук, выбирается в списке рядом с громкостью на вкладке «Главная»`,
                          `The sound itself is not switched anywhere: this only changes whose volume the slider, the wheel and the card show and change. Where the sound goes is chosen in the list next to the volume on the Home tab`,
                        ),
                        children: (0, U.jsx)(Ot, {
                          value: e.audioOutput ?? ``,
                          devices: Se,
                          onChange: (e) => H({ audioOutput: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(
                          `Какой микрофон выключает и записывает остров`,
                          `Which microphone the island mutes and records`,
                        ),
                        hint: n(
                          `Пока не выбран, кнопка и сочетание «выключить микрофон» глушат все подключённые микрофоны сразу, а голос в текст пишется с микрофона Windows по умолчанию`,
                          `While none is picked, the mute button and hotkey silence every connected microphone at once, and voice to text records from the default microphone of Windows`,
                        ),
                        children: (0, U.jsx)(Ot, {
                          value: e.audioInput ?? ``,
                          devices: Te,
                          onChange: (e) => H({ audioInput: e }),
                        }),
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `sound-player`,
                        title: n(`Оформление плеера и текст песни`, `Player style & lyrics`),
                        children: [
                          (0, U.jsx)(J, {
                            stacked: !0,
                            preview: `music`,
                            title: n(`Пилюля во время музыки`, `The pill while music plays`),
                            hint: n(
                              `Обычная, с названием, мини-плеер или строка текста песни в реальном времени`,
                              `Usual, with track name, mini player or live synced lyrics`,
                            ),
                            children: (0, U.jsx)(X, {
                              value: e.mediaPill || `normal`,
                              onChange: (val) => H({ mediaPill: val }),
                              options: [
                                { value: `normal`, label: n(`Обычная`, `Usual`) },
                                { value: `title`, label: n(`С названием`, `With the name`) },
                                { value: `player`, label: n(`Мини-плеер`, `Mini player`) },
                                { value: `lyrics`, label: n(`С текстом`, `With the words`) },
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            stacked: !0,
                            preview: `home`,
                            title: n(`Плеер на «Главной»`, `The player on Home`),
                            children: (0, U.jsx)(X, {
                              value: e.homePlayer || `soft`,
                              onChange: (val) => H({ homePlayer: val }),
                              options: [
                                { value: `soft`, label: n(`Мягкое зеркало`, `Soft mirror`) },
                                { value: `fill`, label: n(`Заливка`, `Fill`) },
                                { value: `compact`, label: n(`Компактный`, `Compact`) },
                              ],
                            }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `music`,
                            title: n(`Текст песни`, `The song's words`),
                            hint: n(`Синхронные строки из открытой базы LRCLIB`, `Synced lyrics from LRCLIB`),
                            children: (0, U.jsx)(Y, { value: e.lyrics === !0, onChange: (val) => H({ lyrics: val }) }),
                          }),
                          (0, U.jsx)(J, {
                            preview: `music`,
                            title: n(`Жидкий край по частотам`, `The liquid edge by frequency`),
                            hint: n(`Работает с персонажем «Жидкий остров»`, `Works with the “Liquid island” character`),
                            children: (0, U.jsx)(Y, { value: e.liquidSpectrum === !0, onChange: (val) => H({ liquidSpectrum: val }) }),
                          }),
                          (0, U.jsx)(J, {
                            title: n(`Скрытые плееры и браузеры`, `Hidden players & browsers`),
                            hint: n(`Выбор плееров, которые остров отслеживает или игнорирует`, `Choose which players and browsers the island tracks`),
                            children: (0, U.jsx)(`button`, {
                              type: `button`,
                              onClick: () => jumpTo(`general`, `general-media`),
                              className: `h-8 shrink-0 rounded-lg bg-white/[0.08] px-3 text-[12.5px] text-white hover:bg-white/[0.14]`,
                              children: n(`Настроить`, `Configure`),
                            }),
                          }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `events`,
                    title: n(`События и уведомления`, `Events & Alerts`),
                    grouped: true,
                    anchors: [
                      { id: `events-system`, label: n(`Система`, `System`) },
                      { id: `events-downloads`, label: n(`Загрузки и Steam`, `Downloads & Steam`) },
                      { id: `events-integrations`, label: n(`OBS и ИИ-агенты`, `OBS & AI agents`) },
                      { id: `events-notifications`, label: n(`VPN и Windows`, `VPN & Windows`) },
                    ],
                    onAnchor: jumpAnchor,
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `events-system`,
                        title: n(`Системные карточки и индикаторы`, `System cards & indicators`),
                        children: [
                      (0, U.jsx)(J, {
                        since: `1.2.10`,
                        title: n(`Сколько держится карточка`, `How long a card stays`),
                        hint: n(
                          `Скопированный текст, скриншот, раскладка, VPN и прочие карточки. Напоминания, таймер и вопросы агентов ждут ответа, как раньше`,
                          `Copied text, a screenshot, the layout, the VPN and the other cards. Reminders, the timer and the questions of agents wait for an answer, as before`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.cardTime ?? `normal`,
                          onChange: (e) => H({ cardTime: e }),
                          options: [
                            { value: `short`, label: n(`Короче`, `Shorter`) },
                            { value: `normal`, label: n(`Обычно`, `Usual`) },
                            { value: `long`, label: n(`Дольше`, `Longer`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Громкость`, `Volume`),
                        hint: n(
                          `Полоска при изменении громкости, колесо мыши над островом`,
                          `A bar when the volume changes; mouse wheel over the island`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showVolume,
                          onChange: (e) => H({ showVolume: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Микрофон и камера`, `Microphone and camera`),
                        hint: n(
                          `Точки в острове, пока приложение слушает или снимает`,
                          `Dots on the island while an app listens or films`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showPrivacy,
                          onChange: (e) => H({ showPrivacy: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.4.4`,
                        title: n(`Статус активного звонка`, `Active call status`),
                        hint: n(
                          `Отображает длительность звонка Discord, Zoom, Telegram или Teams на «Главной» с быстрым мьютом микрофона`,
                          `Shows live call duration for Discord, Zoom, Telegram or Teams on Home with quick mic mute`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showCallStatus !== !1,
                          onChange: (v) => H({ showCallStatus: v }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.4.4`,
                        title: n(`Жесты тачпада (смахивание карточек)`, `Touchpad horizontal swipe`),
                        hint: n(
                          `Смах двумя пальцами по горизонтали мгновенно закрывает всплывающую карточку`,
                          `Two-finger horizontal swipe dismisses the current pop-up card`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.touchpadGestures !== !1,
                          onChange: (v) => H({ touchpadGestures: v }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.4.4`,
                        title: n(`Музыка с телефона через Sefirah`, `Phone music via Sefirah`),
                        hint: n(
                          `Принимает статус воспроизведения Android-телефона через локальный мост /sefirah`,
                          `Receives Android media playback over the local /sefirah bridge endpoint`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.sefirahBridge !== !1,
                          onChange: (v) => H({ sefirahBridge: v }),
                        }),
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `events-downloads`,
                        title: n(`Загрузки браузера, торренты и Steam`, `Downloads, torrents & Steam`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Загрузки`, `Downloads`),
                        hint: n(
                          `Прогресс и карточка с готовым файлом`,
                          `Progress and a card with the finished file`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showDownloads,
                          onChange: (e) => H({ showDownloads: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.8`,
                        title: n(`Загрузка в свёрнутом острове`, `A download in the folded island`),
                        hint: n(
                          `Пилюлей: название и скорость. Значком: маленькое кольцо рядом с часами, а пилюля остаётся как была, с музыкой, таймером и прочим`,
                          `As the pill: the name and the speed. As a badge: a small ring beside the time, and the pill stays as it was, with the music, the timer and the rest`,
                        ),
                        stacked: !0,
                        children: (0, U.jsx)(X, {
                          value: e.downloadsInPill === `badge` ? `badge` : `full`,
                          onChange: (e) => H({ downloadsInPill: e }),
                          options: [
                            { value: `full`, label: n(`Пилюлей`, `As the pill`) },
                            { value: `badge`, label: n(`Значком`, `As a badge`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(Et, {
                        mark: `downloads-ignore`,
                        since: `1.2.8`,
                        title: n(`Не показывать эти файлы`, `Do not show these files`),
                        hint: n(
                          `Маски имён, по одной на строку: *.crdownload, setup-*.exe, Thumbs.db. Рабочие файлы *.tmp остров не показывает и без этого.`,
                          `Name masks, one per line: *.crdownload, setup-*.exe, Thumbs.db. Working *.tmp files are not shown anyway.`,
                        ),
                        placeholder: `*.crdownload`,
                        value: e.downloadsIgnore ?? [],
                        onSave: (e) => H({ downloadsIgnore: e }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Торрент-загрузки`, `Torrent downloads`),
                        hint: n(
                          `Показывать файлы, которые загружают qBittorrent, µTorrent, Transmission и другие торрент-клиенты. По умолчанию они скрыты, чтобы сотни файлов не заполняли остров.`,
                          `Show files downloaded by qBittorrent, µTorrent, Transmission and other torrent clients. Hidden by default so hundreds of files do not fill the island.`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.downloadsTorrents === !0,
                          onChange: (e) => H({ downloadsTorrents: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.6`,
                        title: n(`Загрузки Steam`, `Steam downloads`),
                        hint: n(
                          `Игры и обновления, которые качает Steam: сколько осталось и скорость, а в конце карточка`,
                          `Games and updates Steam downloads: how much is left and the speed, and a card at the end`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.steamDownloads !== !1,
                          onChange: (e) => H({ steamDownloads: e }),
                        }),
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: n(`Папка загрузок`, `Downloads folder`),
                          }),
                          (0, U.jsx)(`input`, {
                            defaultValue: e.downloadsDir,
                            placeholder: n(`Системная папка «Загрузки»`, `The system Downloads folder`),
                            onBlur: (e) => H({ downloadsDir: e.target.value.trim() }),
                            spellCheck: !1,
                            className: `h-9 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 focus:ring-white/20`,
                          }),
                        ],
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `events-integrations`,
                        title: n(`OBS Studio и ИИ-агенты`, `OBS Studio & AI agents`),
                        children: [
                      (0, U.jsx)(J, {
                        since: `1.2.6`,
                        title: n(`OBS: запись и трансляция`, `OBS: recording and streaming`),
                        hint: n(
                          `Пока OBS записывает или ведёт трансляцию, в пилюле горит REC или LIVE, а сохранённая запись приходит карточкой. Нужен сервер WebSocket самого OBS: Сервис → Настройки сервера WebSocket → «Включить сервер WebSocket»`,
                          `While OBS records or streams, the pill shows REC or LIVE, and a saved recording comes as a card. OBS's own WebSocket server is needed: Tools → WebSocket Server Settings → “Enable WebSocket server”`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.obsStatus === !0,
                          onChange: (e) => H({ obsStatus: e }),
                        }),
                      }),
                      e.obsStatus === !0 &&
                        (0, U.jsxs)(`div`, {
                          "data-obs-settings": !0,
                          className: `flex flex-col gap-2 px-4 pb-3`,
                          children: [
                            (0, U.jsxs)(`div`, {
                              className: `flex gap-2`,
                              children: [
                                (0, U.jsx)(`input`, {
                                  type: `number`,
                                  min: 1,
                                  max: 65535,
                                  defaultValue: e.obsPort || 4455,
                                  title: n(
                                    `Порт сервера WebSocket в OBS`,
                                    `The port of OBS's WebSocket server`,
                                  ),
                                  onBlur: (t) => {
                                    let n = Math.round(Number(t.target.value));
                                    n >= 1 && n <= 65535 && n !== e.obsPort && H({ obsPort: n });
                                  },
                                  className: `h-9 w-24 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                                }),
                                (0, U.jsx)(`input`, {
                                  type: `password`,
                                  value: L,
                                  onChange: (e) => Pe(e.target.value),
                                  placeholder: Fe
                                    ? n(`•••••••• (пароль сохранён)`, `•••••••• (password saved)`)
                                    : n(`пароль сервера WebSocket`, `the WebSocket server's password`),
                                  autoComplete: `off`,
                                  spellCheck: !1,
                                  className: `h-9 min-w-0 flex-1 rounded-lg bg-black/40 px-2.5 text-[12.5px] text-white/85 outline-none placeholder:text-white/30 focus:ring-1 focus:ring-white/20`,
                                }),
                                (0, U.jsx)(`button`, {
                                  "data-obs-password-save": !0,
                                  disabled: !L.trim(),
                                  onClick: () =>
                                    void r.obsPasswordSet(L).then((e) => {
                                      (Ie(e), Pe(``));
                                    }),
                                  className: `h-9 rounded-lg bg-white/[0.08] px-3 text-[12.5px] hover:bg-white/[0.12] disabled:opacity-40`,
                                  children: n(`Сохранить`, `Save`),
                                }),
                              ],
                            }),
                            (0, U.jsx)(`div`, {
                              "data-obs-status": !0,
                              className: `text-[12px] leading-snug ${R?.connected ? `text-emerald-300/90` : `text-white/45`}`,
                              children: R?.connected
                                ? R.streaming
                                  ? n(`Подключено к OBS: идёт трансляция`, `Connected to OBS: streaming`)
                                  : R.recording
                                    ? n(`Подключено к OBS: идёт запись`, `Connected to OBS: recording`)
                                    : n(`Подключено к OBS`, `Connected to OBS`)
                                : R?.problem === `password`
                                  ? n(
                                      `OBS не принял пароль. Его показывает OBS: Сервис → Настройки сервера WebSocket → «Показать сведения о подключении»`,
                                      `OBS did not accept the password. OBS shows it: Tools → WebSocket Server Settings → “Show Connect Info”`,
                                    )
                                  : R?.problem === `closed`
                                    ? n(
                                        `OBS не запущен, или сервер WebSocket в нём выключен`,
                                        `OBS is not running, or its WebSocket server is off`,
                                      )
                                    : R?.problem
                                      ? n(`Не удалось подключиться к OBS`, `Couldn't connect to OBS`)
                                      : n(`Подключаюсь к OBS…`, `Connecting to OBS…`),
                            }),
                          ],
                        }),
                      (0, U.jsx)(J, {
                        since: `1.2.7`,
                        pro: !0,
                        title: n(`ИИ-агенты в терминале`, `AI agents in a terminal`),
                        hint: n(
                          `Claude Code, Codex и opencode: в пилюле видно, что агент работает, ждёт ответа или закончил, а когда он ждёт или закончил — приходит карточка`,
                          `Claude Code, Codex and opencode: the pill shows that an agent is working, waits for an answer or is done, and a card comes when it waits or is done`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.agentsStatus !== !1,
                          onChange: (e) => H({ agentsStatus: e }),
                        }),
                      }),
                      e.agentsStatus !== !1 && (0, U.jsx)(kt, { pro: l.pro }),
                      e.agentsStatus !== !1 &&
                        (0, U.jsx)(J, {
                          since: `1.4.4`,
                          title: n(`Свечение острова во время работы агента`, `Glowing aura while an agent runs`),
                          hint: n(
                            `Мягкий лавандовый контур вокруг пилюли, пока ИИ-агент выполняет задачу`,
                            `Soft lavender glow around the pill while a terminal AI agent is working`,
                          ),
                          children: (0, U.jsx)(Y, {
                            value: e.agentAura !== !1,
                            onChange: (v) => H({ agentAura: v }),
                          }),
                        }),
                      e.agentsStatus !== !1 &&
                        (0, U.jsx)(J, {
                          since: `1.2.8`,
                          pro: !0,
                          title: n(`Отвечать Claude Code с острова`, `Answer Claude Code from the island`),
                          hint: n(
                            `Команды, правки и вопросы Claude Code или Codex приходят карточкой: разрешить, запретить или выбрать ответ. Если ответа нет, агент вернётся к своему обычному запросу в терминале`,
                            `Commands, edits and questions from Claude Code or Codex arrive as a card: allow, deny or choose. If there is no answer, the agent falls back to its usual terminal prompt`,
                          ),
                          children: (0, U.jsx)(Y, {
                            value: e.agentsAsk !== !1,
                            onChange: (e) => H({ agentsAsk: e }),
                          }),
                        }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `events-notifications`,
                        title: n(`Раскладка, VPN и уведомления Windows`, `Layout, VPN & Windows notifications`),
                        children: [
                      (0, U.jsx)(wt, { value: e.alertSound ?? ``, save: H }),
                      (0, U.jsx)(J, {
                        title: n(`Смена раскладки`, `Keyboard layout switch`),
                        children: (0, U.jsx)(Y, {
                          value: e.showLayout,
                          onChange: (e) => H({ showLayout: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.9`,
                        title: n(`Раскладка в пилюле`, `The keyboard's language in the pill`),
                        hint: n(
                          `Всегда видно, на каком языке печатает окно впереди: RU, EN`,
                          `Always shows which language the window in front types in: EN, RU`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.layoutInPill === !0,
                          onChange: (e) => H({ layoutInPill: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.9`,
                        title: n(`Виртуальный рабочий стол в пилюле`, `The virtual desktop in the pill`),
                        hint: n(
                          `Номер стола или его имя, пока столов больше одного`,
                          `The desktop's number or its name, while there is more than one`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.desktopInPill === !0,
                          onChange: (e) => H({ desktopInPill: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: `Caps Lock`,
                        children: (0, U.jsx)(Y, { value: e.showCaps, onChange: (e) => H({ showCaps: e }) }),
                      }),
                      (0, U.jsx)(J, {
                        title: `VPN`,
                        hint: n(
                          `Чип с VPN в раскрытом острове, карточки о подключении, плитка в центре управления и команда в Alt+Space. Выключено — остров о VPN не говорит вовсе`,
                          `The VPN chip in the open island, the cards when it goes up or down, the tile in the control centre and the command in Alt+Space. Off, the island says nothing of a VPN at all`,
                        ),
                        children: (0, U.jsx)(Y, { value: e.showVpn, onChange: (e) => H({ showVpn: e }) }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Узнавать страну и IP`, `Look up country and IP`),
                        hint: n(
                          `Запрос к ipwho.is при смене VPN и раз в 15 минут. Выключено — на чипе написано «VPN», а не код страны`,
                          `Asks ipwho.is when the VPN changes and every 15 minutes. Off, the chip reads «VPN» instead of the country's code`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.vpnLookupIp,
                          onChange: (e) => H({ vpnLookupIp: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.6`,
                        title: n(`Уведомления Windows`, `Windows notifications`),
                        hint: n(
                          `Сообщения и уведомления других программ показываются на острове карточкой; нажатие открывает программу. Остров читает их у Windows и нигде не сохраняет. В режиме «Не беспокоить» молчит. Видно только то, что программа показывает через Windows: в Telegram включи «Использовать уведомления Windows» (Настройки → Уведомления и звуки)`,
                          `Messages and notifications of other programs are shown on the island as a card; a click opens the program. The island reads them from Windows and keeps them nowhere. It stays quiet in Do not disturb. Only what a program shows through Windows is seen: in Telegram, turn on “Use Windows notifications” (Settings → Notifications and Sounds)`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.showNotifications === !0,
                          onChange: (e) => {
                            (H({ showNotifications: e }),
                              e &&
                                r
                                  .notificationsRequest()
                                  .then(Ne)
                                  .catch(() => {}));
                          },
                        }),
                      }),
                      e.showNotifications === !0 &&
                        I !== null &&
                        I !== `allowed` &&
                        (0, U.jsxs)(`div`, {
                          "data-notify-denied": !0,
                          className: `flex items-center gap-3 px-4 py-3`,
                          children: [
                            (0, U.jsx)(`div`, {
                              className: `min-w-0 flex-1 text-[12.5px] leading-snug text-[#ffcf7a]`,
                              children:
                                I === `unavailable`
                                  ? n(
                                      `Эта Windows не даёт программам читать уведомления.`,
                                      `This Windows does not let programs read notifications.`,
                                    )
                                  : n(
                                      `Windows не даёт острову читать уведомления. Разрешение включается в параметрах: Конфиденциальность и защита → Уведомления.`,
                                      `Windows does not let the island read notifications. The permission is in its settings: Privacy & security → Notifications.`,
                                    ),
                            }),
                            I !== `unavailable` &&
                              (0, U.jsx)(`button`, {
                                onClick: () => void r.openPath(`ms-settings:privacy-notifications`),
                                className: `shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-[12px] text-white hover:bg-white/15`,
                                children: n(`Открыть`, `Open`),
                              }),
                          ],
                        }),
                      e.showNotifications === !0 &&
                        (0, U.jsxs)(`div`, {
                          className: `flex flex-col gap-2 px-4 py-3`,
                          children: [
                            (0, U.jsx)(`div`, {
                              className: `text-[13.5px]`,
                              children: n(
                                `Не показывать уведомления этих программ`,
                                `Do not show notifications of these programs`,
                              ),
                            }),
                            (0, U.jsx)(`div`, {
                              className: `text-[12px] leading-snug text-white/45`,
                              children: n(
                                `По одной на строку, как программа названа в Windows: Telegram, Discord, Почта.`,
                                `One per line, as Windows names the program: Telegram, Discord, Mail.`,
                              ),
                            }),
                            (0, U.jsx)(`textarea`, {
                              "data-notify-muted": !0,
                              value: Re,
                              onChange: (e) => ze(e.target.value),
                              onBlur: () =>
                                H({
                                  notifyMuted: Re.split(
                                    `
`,
                                  )
                                    .map((e) => e.trim())
                                    .filter(Boolean),
                                }),
                              rows: 2,
                              spellCheck: !1,
                              className: `resize-none rounded-lg bg-black/40 p-2.5 text-[12.5px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                            }),
                          ],
                        }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `clipboard`,
                    title: n(`Захват и буфер`, `Capture & Clipboard`),
                    grouped: true,
                    anchors: [
                      { id: `clip-history`, label: n(`Буфер обмена`, `Clipboard`) },
                      { id: `clip-record`, label: n(`Запись экрана`, `Screen recording`) },
                      { id: `clip-shots`, label: n(`Скриншоты и папки`, `Screenshots & folders`) },
                    ],
                    onAnchor: jumpAnchor,
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `clip-history`,
                        title: n(`Буфер обмена`, `Clipboard`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Клик по записи вставляет её`, `Clicking an item pastes it`),
                        hint: n(
                          `Иначе запись только копируется. Shift+клик всегда только копирует`,
                          `Otherwise the item is only copied. Shift+click always just copies`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.pasteOnClick,
                          onChange: (e) => H({ pasteOnClick: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Размер истории`, `History size`),
                        hint: n(`Закреплённые записи не считаются`, `Pinned items don't count`),
                        children: (0, U.jsx)(X, {
                          value: String(e.clipLimit),
                          onChange: (e) => H({ clipLimit: Number(e) }),
                          options: [`50`, `200`, `500`, `1000`].map((e) => ({ value: e, label: e })),
                        }),
                      }),
                      (0, U.jsxs)(`div`, {
                        className: `flex flex-col gap-2 px-4 py-3`,
                        children: [
                          (0, U.jsx)(`div`, {
                            className: `text-[13.5px]`,
                            children: n(
                              `Не запоминать копирование из программ`,
                              `Don't record copies from these apps`,
                            ),
                          }),
                          (0, U.jsx)(`div`, {
                            className: `text-[12px] text-white/45`,
                            children: n(
                              `По одной на строку, имя процесса. Менеджеры паролей, которые помечают копирование как приватное, пропускаются всегда.`,
                              `One process name per line. Password managers that mark their copies as private are always skipped.`,
                            ),
                          }),
                          (0, U.jsx)(`textarea`, {
                            value: m,
                            onChange: (e) => h(e.target.value),
                            onBlur: () =>
                              H({
                                clipExcludedApps: m
                                  .split(
                                    `
`,
                                  )
                                  .map((e) => e.trim())
                                  .filter(Boolean),
                              }),
                            rows: 4,
                            spellCheck: !1,
                            className: `resize-none rounded-lg bg-black/40 p-2.5 font-mono text-[12px] text-white/85 outline-none focus:ring-1 focus:ring-white/20`,
                          }),
                        ],
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `clip-record`,
                        title: n(`Запись экрана (MP4 / GIF)`, `Screen recording (MP4 / GIF)`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Формат записи экрана`, `Screen recording format`),
                        hint: n(
                          `MP4 — для длинных записей, GIF — короткие ролики в чат (до минуты)`,
                          `MP4 for long recordings, GIF for short clips to share in chats (up to a minute)`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.recordFormat,
                          onChange: (e) => H({ recordFormat: e }),
                          options: [
                            { value: `mp4`, label: `MP4` },
                            { value: `gif`, label: `GIF` },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Частота кадров записи`, `Recording frame rate`),
                        hint: n(
                          `Для MP4. 60 кадров плавнее, но файл больше и компьютеру тяжелее`,
                          `For MP4. 60 frames are smoother, the file is bigger and the computer works harder`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.recordingFps === 60 ? `60` : `30`,
                          onChange: (e) => H({ recordingFps: e === `60` ? 60 : 30 }),
                          options: [
                            { value: `30`, label: `30` },
                            { value: `60`, label: `60` },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Качество записи`, `Recording quality`),
                        hint: n(
                          `Для MP4. Высокое: быстрое движение и мелкие детали чётче, файл больше (до двух раз)`,
                          `For MP4. High: fast motion and fine detail are sharper, the file is bigger (up to twice)`,
                        ),
                        children: (0, U.jsx)(X, {
                          value: e.recordingQuality === `high` ? `high` : `normal`,
                          onChange: (e) => H({ recordingQuality: e }),
                          options: [
                            { value: `normal`, label: n(`Обычное`, `Normal`) },
                            { value: `high`, label: n(`Высокое`, `High`) },
                          ],
                        }),
                      }),
                      (0, U.jsx)(J, {
                        stacked: !0,
                        since: `1.2.9`,
                        title: n(`Звук в записи`, `Sound in the recording`),
                        hint: n(
                          `Для MP4. Звук компьютера — то, что ты слышишь: видео, игра, звонок`,
                          `For MP4. The computer's sound is what you hear: a video, a game, a call`,
                        ),
                        children: (0, U.jsx)(X, {
                          value:
                            e.recordingSound === `none` || e.recordingSound === `both`
                              ? e.recordingSound
                              : `system`,
                          onChange: (e) => H({ recordingSound: e }),
                          options: [
                            { value: `none`, label: n(`Без звука`, `No sound`) },
                            { value: `system`, label: n(`Звук компьютера`, `Computer`) },
                            { value: `both`, label: n(`Компьютер и микрофон`, `Computer and mic`) },
                          ],
                        }),
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `clip-shots`,
                        title: n(`Скриншоты, папки и отправка ссылок`, `Screenshots, folders & links`),
                        children: [
                      (0, U.jsx)(J, {
                        since: `1.2.9`,
                        title: n(
                          `Рисовать на выделении перед снимком`,
                          `Draw on the selection before the shot`,
                        ),
                        hint: n(
                          `Как в Lightshot: у выделенной области встают стрелка, рамка, карандаш, выделитель и текст, снимок — по Enter. Выключено — быстрый снимок сразу после выделения`,
                          `As in Lightshot: an arrow, a box, a pen, a highlighter and text stand by the selected area, the shot comes on Enter. Off: the quick shot right after the selection`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.shotDraw === !0,
                          onChange: (e) => H({ shotDraw: e }),
                        }),
                      }),
                      (0, U.jsx)(_t, {
                        mark: `screenshot-dir`,
                        title: n(`Папка для скриншотов`, `Screenshots folder`),
                        value: e.screenshotDir,
                        usual: n(`Изображения\\Screenshots\\Island`, `Pictures\\Screenshots\\Island`),
                        onSave: (e) => H({ screenshotDir: e }),
                      }),
                      (0, U.jsx)(_t, {
                        mark: `recording-dir`,
                        title: n(`Папка для записей экрана`, `Screen recordings folder`),
                        value: e.recordingDir ?? ``,
                        usual: n(`Видео\\Woods Island`, `Videos\\Woods Island`),
                        onSave: (e) => H({ recordingDir: e }),
                      }),
                      (0, U.jsx)(Pt, {
                        service: e.uploadService ?? ``,
                        save: H,
                      }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `modules`,
                    title: n(`Модули и Главная`, `Modules & Home`),
                    grouped: true,
                    anchors: [
                      { id: `modules-home`, label: n(`Главная и вкладки`, `Home & tabs`) },
                      { id: `modules-telemetry`, label: n(`Датчики и заряд`, `Load & batteries`) },
                      { id: `modules-search`, label: n(`Поиск и заметки`, `Search & notes`) },
                      { id: `modules-controls`, label: n(`Центр управления`, `Control centre`) },
                      { id: `modules-extensions`, label: n(`Календарь и плагины`, `Calendar & plugins`) },
                    ],
                    onAnchor: jumpAnchor,
                    stage: (0, U.jsx)(mt, { scene: ce ? oe : `home`, live: ce, s: e, license: l, onScene: pickScene }),
                    children: [
                      (0, U.jsxs)(SettingGroup, {
                        id: `modules-home`,
                        title: n(`Конструктор «Главной» и вкладки`, `Home builder & tabs`),
                        children: [
                      (0, U.jsx)(J, {
                        since: `1.2.10`,
                        preview: `home`,
                        title: n(`Что на «Главной»`, `What is on Home`),
                        hint: n(
                          `Оставь только нужное: например, один плеер или плеер и скриншот области. «Главная» перестроится сама`,
                          `Keep only what you need: the player alone, say, or the player and the area screenshot. Home lays itself out anew`,
                        ),
                        stacked: !0,
                        children: (0, U.jsx)(at, { s: e, save: H }),
                      }),
                      (0, U.jsx)(J, {
                        since: `1.2.10`,
                        preview: `home`,
                        title: n(`Вкладки острова`, `Tabs of the island`),
                        hint: n(
                          `Убранная вкладка по-прежнему открывается своей клавишей и командой`,
                          `A tab taken away still opens by its key and command`,
                        ),
                        stacked: !0,
                        children: (0, U.jsx)(ot, { s: e, save: H }),
                      }),
                      (0, U.jsx)(J, {
                        preview: `home`,
                        title: n(`Медиаплеер`, `Media player`),
                        hint: n(`Обложка, управление и эквалайзер`, `Cover art, controls and an equalizer`),
                        children: (0, U.jsx)(Y, {
                          value: e.moduleMedia,
                          onChange: (e) => H({ moduleMedia: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Полка файлов`, `File shelf`),
                        children: (0, U.jsx)(Y, {
                          value: e.moduleShelf,
                          onChange: (e) => H({ moduleShelf: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Лаунчер`, `Launcher`),
                        children: (0, U.jsx)(Y, {
                          value: e.moduleLauncher,
                          onChange: (e) => H({ moduleLauncher: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Погода`, `Weather`),
                        hint: n(
                          `Вкладка с прогнозом и температура в острове`,
                          `The forecast tab and the temperature on the island`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.moduleWeather,
                          onChange: (e) => H({ moduleWeather: e }),
                        }),
                      }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `modules-telemetry`,
                        title: n(`Датчики нагрузки и заряд устройств`, `System load & device batteries`),
                        children: [
                          (0,U.jsx)(IndicatorSettings,{settings:e,save:H,Row:J,Choice:X}),
                          (0, U.jsx)(PeripheralSettings, {
                            preferences: e, save: H, ru: n('ru', 'en') === 'ru', Row: J, Toggle: Y,
                          }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `modules-search`,
                        title: n(`Поиск и заметки Obsidian`, `Search & Obsidian notes`),
                        children: [
                          U.jsx(ObsidianVaultSettings, {}),
                      (0, U.jsx)(J, {
                        since: `1.2.6`,
                        title: n(`Поиск файлов в командной строке`, `File search in the command bar`),
                        hint: n(
                          `Alt+Space находит файлы и папки по имени: Enter открывает, Ctrl+Enter показывает в папке`,
                          `Alt+Space finds files and folders by name: Enter opens one, Ctrl+Enter shows it in its folder`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.paletteFiles !== !1,
                          onChange: (e) => H({ paletteFiles: e }),
                        }),
                      }),
                      e.paletteFiles !== !1 &&
                        (0, U.jsx)(J, {
                          since: `1.4.4`,
                          title: n(`Использовать Everything (поиск по всему ПК)`, `Use Everything (instant PC-wide search)`),
                          hint: n(
                            `Если установлен и запущен Voidtools Everything, Alt+Space мгновенно ищет по всем дискам; иначе автоматически работает встроенный поиск по папкам ниже`,
                            `When Voidtools Everything is running, Alt+Space searches all drives instantly; otherwise it automatically falls back to the folder scan below`,
                          ),
                          children: (0, U.jsx)(Y, {
                            value: e.paletteEverything !== !1,
                            onChange: (v) => H({ paletteEverything: v }),
                          }),
                        }),
                      e.paletteFiles !== !1 &&
                        (0, U.jsxs)(`div`, {
                          className: `flex flex-col gap-2 px-4 py-3`,
                          children: [
                            (0, U.jsx)(`div`, {
                              className: `text-[13.5px]`,
                              children: n(`Где искать файлы`, `Where to look for files`),
                            }),
                            (0, U.jsx)(`div`, {
                              className: `text-[12px] leading-snug text-white/45`,
                              children: n(
                                `Полные пути папок, по одному на строку. Пусто — рабочий стол, документы, загрузки, изображения, музыка и видео. Остров сам просматривает эти папки, когда открывается командная строка, и держит имена только в памяти.`,
                                `Whole paths of folders, one per line. Empty: the desktop, documents, downloads, pictures, music and videos. The island looks through these folders itself when the command bar opens, and keeps the names in memory only.`,
                              ),
                            }),
                            (0, U.jsx)(`textarea`, {
                              "data-files-folders": !0,
                              value: Be,
                              onChange: (e) => Ve(e.target.value),
                              onBlur: () =>
                                H({
                                  paletteFolders: Be.split(
                                    `
`,
                                  )
                                    .map((e) => e.trim())
                                    .filter(Boolean),
                                }),
                              rows: 3,
                              spellCheck: !1,
                              placeholder: `D:\\Work`,
                              className: `resize-none rounded-lg bg-black/40 p-2.5 font-mono text-[12px] text-white/85 outline-none placeholder:text-white/25 focus:ring-1 focus:ring-white/20`,
                            }),
                          ],
                        }),
                      (0, U.jsx)(Dt, { engine: e.searchEngine ?? `auto`, url: e.searchUrl ?? ``, save: H }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `modules-controls`,
                        title: n(`Центр управления и сеть`, `Control centre & network`),
                        children: [
                      (0, U.jsx)(J, {
                        title: n(`Центр управления`, `Control centre`),
                        hint: n(
                          `Вкладка с Wi-Fi, Bluetooth, тёмной темой и кнопками питания`,
                          `A tab with Wi-Fi, Bluetooth, the dark theme and the power buttons`,
                        ),
                        children: (0, U.jsx)(Y, {
                          value: e.moduleControls,
                          onChange: (e) => H({ moduleControls: e }),
                        }),
                      }),
                      (0, U.jsx)(J, {
                        title: n(`Сеть в центре управления`, `Network in the control centre`),
                        hint: n(
                          `Сам: Wi-Fi, а где его нет — проводная сеть. Проводную сеть Windows даёт переключать только с разрешения администратора`,
                          `Auto: Wi-Fi, and the wired network where there is none. Windows lets the wired network be switched only with administrator permission`,
                        ),
                        children: (0, U.jsx)(X, {
                          value:
                            e.controlsNet === `wifi` || e.controlsNet === `ethernet` ? e.controlsNet : `auto`,
                          onChange: (e) => H({ controlsNet: e }),
                          options: [
                            { value: `auto`, label: n(`Сам`, `Auto`) },
                            { value: `wifi`, label: `Wi-Fi` },
                            { value: `ethernet`, label: `Ethernet` },
                          ],
                        }),
                      }),
                      (0, U.jsx)(bt, { s: e, save: H }),
                      (0, U.jsx)(SecondVpnSettings, { s: e, save: H, ru: !n_is_en(), Toggle: Y }),
                        ],
                      }),
                      (0, U.jsxs)(SettingGroup, {
                        id: `modules-extensions`,
                        title: n(`Календарь ICS и локальные плагины`, `ICS Calendar & local plugins`),
                        children: [
                          (0, U.jsx)(CalendarFeedsSettings, {
                            feeds: Array.isArray(e.calendarFeeds) ? e.calendarFeeds : [],
                            save: H,
                            ru: !n_is_en(),
                          }),
                          (0, U.jsx)(LocalPluginsSettings, { ru: !n_is_en(), Toggle: Y }),
                        ],
                      }),
                    ],
                  }),
                  (0, U.jsxs)(K, {
                    id: `updates`,
                    title: n(`Обновления`, `Updates`),
                    children: [
                      y === `updates` && (0, U.jsx)(UpdateSettings, { Row: J, Switch: Y, version: x, checkUpdates: e.checkUpdates !== false, autoDownload: e.autoDownloadUpdates !== false, save: H }),
                      (0, U.jsx)(Lt, { version: x }),
                    ],
                  }),
                    ],
                  }),
                ],
              }),
            }),
          ],
        }),
      }),
    }),
  });
}
(0, Ae.createRoot)(document.getElementById(`root`)).render(
  (0, U.jsx)(F.StrictMode, { children: (0, U.jsx)(u, { children: (0, U.jsx)(zt, {}) }) }),
);
