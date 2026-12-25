import { jf, Nf, Ff, Lf, zf, Vf, Uf, Gf, qf, Yf, Zf, $f, tp, rp, ap, sp, lp, dp, pp, hp, _p, yp, xp, Cp, Tp } from "./home-icons.js";
import { AudioGlyph } from '../components/AudioGlyph';
import { CallStatusPill } from '../components/CallStatusPill';
import { AgentPillBadge, ActiveAgentsStrip } from '../agents/brand';
import { TrackArtwork } from '../components/TrackArtwork';
import { AudioMixer } from '../controls/AudioMixer';
import { CompactIndicators } from '../controls/CompactIndicators';
import { compactIndicatorWidth } from '../controls/indicator-model';
import { emptyTimer as bd, startTimer as Cd, readTimer as kd, timerLabel, parseTimerCommand } from '../timer/model';
import { useMultiTimerStore, timerRemainingMs, formatClockMs } from '../timer/multi';
import { MediaSourcePicker } from '../media/MediaSources';
import { invoke as typedInvoke } from '../ipc/client';
import { CollapsedTrack, MediaTitle, PauseBadge } from '../components/CollapsedTrack';
import { SideTrackIdentity } from '../components/SideTrackIdentity';
import { PeripheralPanel } from '../peripherals/PeripheralPanel';
import { LauncherAppPicker } from '../components/LauncherAppPicker';
import { focusInputAfterActivation } from '../island/input-focus';
import { handleLauncherPaste, launcherWebsiteUrl, pasteLauncherText } from '../island/launcher-input';
import '../components/home-scroll.css';
import { weatherDate } from '../weather/date';
import { placePatch } from '../weather/places';
import { NormalMediaPill } from '../components/NormalMediaPill';
import { LyricsMediaPill } from '../components/LyricsMediaPill';
import { replaceSpokenNumbers } from '../keyboard/voice-command';
// Compatibility application source; migrate components incrementally.
import {
  O as ReactRuntime,
  D as jsxRuntime,
  ml,
  od,
  Me,
  Fi,
  Kn,
  xa,
  Gi,
  Qi,
  Pr,
  N,
  Mn,
  vr,
  j,
  st,
  _r,
  ei,
  Ir,
  Pi,
  Lr,
  Ne,
  Jn,
  Ca,
  W,
  H,
  Un,
  P,
  Le,
  Ve,
  Pe,
  eo,
  Ta,
  ke,
  Ho,
  pc,
  ui,
  Ni,
  rl,
  Xe,
  Oe,
  Pa,
  aa,
  wa,
  Ea,
  qn,
} from "../vendor/motion.js";
import { validWeatherForecast } from "./../components/woods-extensions.js";
import {
  B as e,
  E as t,
  G as n,
  H as r,
  O as i,
  T as a,
  V as o,
  a as s,
  c,
  d as l,
  i as u,
  l as d,
  m as f,
  n as p,
  o as m,
  q as h,
  t as g,
  u as _,
  z as v,
} from "./shared.js";
import {
  F as y,
  H as b,
  I as x,
  J as S,
  K as C,
  L as ee,
  P as te,
  R as w,
  S as ne,
  T as re,
  V as ie,
  W as ae,
  X as oe,
  Y as se,
  _t as T,
  d as ce,
  dt as le,
  et as ue,
  gt as de,
  h as fe,
  it as pe,
  m as me,
  nt as he,
  ot as useIslandStore,
  p as ge,
  st as _e,
  u as ve,
  v as ye,
  w as be,
  xt as xe,
  yt as Se,
  z as Ce,
} from "./island-store.js";
import { n as we, t as Te } from "./check.js";
import { t as Ee } from "./close.js";
function sd(e) {
  return e && /^#[0-9a-f]{6}$/i.test(e) ? e.toLowerCase() : null;
}
function cd(e) {
  let t = (t) => {
    let n = parseInt(e.slice(t, t + 2), 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * t(1) + 0.7152 * t(3) + 0.0722 * t(5);
}
function ld(e) {
  let t = cd(e);
  return (t + 0.05) / 0.05 > 1.05 / (t + 0.05);
}
function ud(e, t, n) {
  let r = sd(t);
  return r ? { theme: ld(r) ? `light` : `dark`, color: r } : { theme: dd(e, n), color: null };
}
function dd(e, t) {
  return e === `light` || (e === `auto` && t) ? `light` : `dark`;
}
var fd = {
  dark: { y: 12, blur: 34, spread: -10, alpha: 0.55 },
  light: { y: 12, blur: 32, spread: -10, alpha: 0.14 },
};
function pd(e, t) {
  let n = fd[e];
  return `0 ${n.y}px ${n.blur}px ${n.spread}px rgb(0 0 0 / ${t ? n.alpha : 0})`;
}
var Z = 1e3,
  md = 60 * Z,
  hd = 60 * md,
  gd = 5 * md,
  _d = 24 * hd,
  vd = [5, 10, 15, 25, 45],
  yd = (e) => Math.min(_d, Math.max(Z, Math.round(e)));

function xd(e) {
  return e.doneAt === null ? (e.endsAt === null ? (e.left === null ? `idle` : `paused`) : `running`) : `done`;
}
function Sd(e, t) {
  return e.doneAt === null ? (e.endsAt === null ? (e.left ?? e.total) : Math.max(0, e.endsAt - t)) : 0;
}

function wd(e, t) {
  return xd(e) === `running` ? { ...e, endsAt: null, left: Sd(e, t) } : e;
}
function Td(e, t) {
  return xd(e) === `paused` ? { ...e, endsAt: t + (e.left ?? 0), left: null } : e;
}
function Ed(e, t, n) {
  let r = xd(e);
  if (r !== `running` && r !== `paused`) return e;
  let i = Sd(e, t),
    a = Math.min(_d, Math.max(Z, i + n)),
    o = Math.max(a, e.total + (a - i));
  return r === `running` ? { ...e, total: o, endsAt: t + a } : { ...e, total: o, left: a };
}
function Dd(e, t) {
  return e.endsAt !== null && t >= e.endsAt ? { ...e, endsAt: null, left: null, doneAt: e.endsAt } : e;
}
function Od(e, t) {
  return Math.ceil(Sd(e, t) / Z) * Z;
}

var Ad = [
  [/^(с|сек|секунд[аыу]?|s|sec|secs|seconds?)$/, Z],
  [/^(м|мин|минут[аыу]?|m|min|mins|minutes?)$/, md],
  [/^(ч|час|часа|часов|h|hr|hrs|hours?)$/, hd],
];
function jd(e) {
  let t = replaceSpokenNumbers(e.toLowerCase().replace(/ё/g, `е`).replace(/\s+/g, ` `).trim());
  if (!t) return null;
  let n = (e) => (e >= Z && e <= 864e5 ? Math.round(e) : null);
  if (/^(полчаса|half an hour)$/.test(t)) return 30 * md;
  if (/^(час|an hour|hour)$/.test(t)) return hd;
  if (/^(минута|минуту|a minute|minute)$/.test(t)) return md;
  if (/^(секунда|секунду|a second|second)$/.test(t)) return Z;
  let r = /^(\d{1,3}):(\d{2})(?::(\d{2}))?$/.exec(t);
  if (r) {
    let [e, t, i] = [Number(r[1]), Number(r[2]), r[3] === void 0 ? null : Number(r[3])];
    return t > 59 || (i !== null && i > 59) ? null : n(i === null ? e * md + t * Z : e * hd + t * md + i * Z);
  }
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return n(parseFloat(t.replace(`,`, `.`)) * md);
  let i = /(\d+(?:[.,]\d+)?)\s*([a-zа-я]+)\.?\s*/gy,
    a = 0,
    o = 0;
  for (let e = i.exec(t); e; e = i.exec(t)) {
    let t = Ad.find(([t]) => t.test(e[2]))?.[1];
    if (!t) return null;
    ((a += parseFloat(e[1].replace(`,`, `.`)) * t), (o = i.lastIndex));
  }
  return o === t.length && o > 0 ? n(a) : null;
}
function Md(e) {
  let t = Math.max(0, Math.round(e / Z)),
    [n, i, a] = [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60],
    o = [
      n > 0 && r(`${n} ч`, `${n} h`),
      i > 0 && r(`${i} мин`, `${i} min`),
      a > 0 && (n === 0 || i === 0) && r(`${a} с`, `${a} s`),
    ].filter(Boolean);
  return o.length ? o.join(` `) : r(`0 с`, `0 s`);
}
function Nd(e,t){return parseTimerCommand(e,t,jd);}
var Pd = 216e5,
  Fd = 3,
  Id = 2400,
  Ld,
  Rd;
function zd(e) {
  (Hd.setState({ timer: e }), i.timerSet(JSON.stringify(e)).catch(() => {}), Bd(), Ud());
}
function Bd() {
  clearTimeout(Rd);
  let e = useIslandStore.getState();
  e.peek?.kind === `timer` && e.nextPeek();
}
function Vd(e) {
  (i.chime(),
    clearTimeout(Rd),
    e > 1 && (Rd = setTimeout(() => xd(Hd.getState().timer) === `done` && Vd(e - 1), Id)));
}
var Hd = _e((e, t) => ({
  loaded: !1,
  timer: bd(),
  load: async () => {
    if (t().loaded) return;
    let n = bd();
    try {
      n = kd(await i.timerGet());
    } catch {}
    let r = n.doneAt ?? (n.endsAt !== null && n.endsAt <= Date.now() ? n.endsAt : null);
    (r !== null && Date.now() - r > Pd && (n = bd(n.base,n.label)), e({ loaded: !0, timer: n }), Ud());
  },
  start: (e,label) => zd(Cd(t().timer, Date.now(), e,label)),
  setLabel: label => { const timer={...t().timer,label:timerLabel(label)}; e({timer}); i.timerSet(JSON.stringify(timer)).catch(error=>useIslandStore.getState().pushPeek({kind:"error",message:String(error)})); },
  pause: () => zd(wd(t().timer, Date.now())),
  resume: () => zd(Td(t().timer, Date.now())),
  add: (e) => zd(Ed(t().timer, Date.now(), e)),
  reset: (e) => zd(bd(e ?? t().timer.base,t().timer.label)),
  dismiss: () => zd(bd(t().timer.base,t().timer.label)),
}));
function Ud() {
  let { loaded: e, timer: t } = Hd.getState();
  if (!e) return;
  clearTimeout(Ld);
  let n = Date.now(),
    r = Dd(t, n);
  if (
    (r !== t && (Hd.setState({ timer: r }), i.timerSet(JSON.stringify(r)).catch(() => {}), Vd(Fd)),
    r.endsAt !== null && (Ld = setTimeout(Ud, Math.min(r.endsAt - n + 15, 6e4))),
    r.doneAt === null)
  )
    return;
  Ld = setTimeout(Ud, 1e3);
  let a = useIslandStore.getState();
  a.expanded ||
    a.palette ||
    a.peek?.kind === `timer` ||
    a.pushPeek({ kind: `timer`, length: r.base, at: r.doneAt, label:r.label.trim() });
}
function Wd() {
  let unlistenPromise = null;
  if (typeof window !== `undefined` && window.__TAURI_INTERNALS__) {
    import(`./shared.js`).then(({ k: listen }) => {
      unlistenPromise = listen(`timer:remote`, (raw) => {
        try {
          let next = kd(typeof raw === `string` ? raw : JSON.stringify(raw));
          Hd.setState({ loaded: !0, timer: next });
          Bd();
          Ud();
        } catch {}
      });
    }).catch(() => {});
  }
  return (
    Hd.getState().load().then(Ud),
    () => {
      (clearTimeout(Ld), clearTimeout(Rd), unlistenPromise?.then((fn) => fn?.()));
    }
  );
}
function Gd() {
  let e = Hd((e) => e.timer),
    t = xd(e),
    n = () => (t === `running` || t === `paused` ? T(Od(e, Date.now())).length : 0),
    [r, i] = (0, ReactRuntime.useState)(n);
  return (
    (0, ReactRuntime.useEffect)(() => {
      if ((i(n()), t !== `running`)) return;
      let e = setInterval(() => i(n()), 500);
      return () => clearInterval(e);
    }, [e]),
    r
  );
}
function Kd(e) {
  return e === 0 || e === 1
    ? `clear`
    : e === 2
      ? `partly`
      : e === 3
        ? `cloudy`
        : e === 45 || e === 48
          ? `fog`
          : e >= 51 && e <= 55
            ? `drizzle`
            : e === 56 || e === 57 || e === 66 || e === 67 || e === 68 || e === 69 || e === 83 || e === 84
              ? `sleet`
              : (e >= 61 && e <= 65) || (e >= 80 && e <= 82)
                ? `rain`
                : (e >= 71 && e <= 77) || e === 85 || e === 86
                  ? `snow`
                  : e >= 95
                    ? `storm`
                    : `cloudy`;
}
function qd(e) {
  switch (e) {
    case 0:
      return r(`Ясно`, `Clear`);
    case 1:
      return r(`Малооблачно`, `Mostly clear`);
    case 2:
      return r(`Переменная облачность`, `Partly cloudy`);
    case 3:
      return r(`Пасмурно`, `Overcast`);
    case 45:
    case 48:
      return r(`Туман`, `Fog`);
    case 51:
    case 53:
    case 55:
      return r(`Морось`, `Drizzle`);
    case 56:
    case 57:
      return r(`Ледяная морось`, `Freezing drizzle`);
    case 61:
      return r(`Небольшой дождь`, `Light rain`);
    case 63:
      return r(`Дождь`, `Rain`);
    case 65:
      return r(`Сильный дождь`, `Heavy rain`);
    case 66:
    case 67:
      return r(`Ледяной дождь`, `Freezing rain`);
    case 68:
    case 69:
      return r(`Дождь со снегом`, `Sleet`);
    case 83:
    case 84:
      return r(`Ливень со снегом`, `Sleet showers`);
    case 71:
      return r(`Небольшой снег`, `Light snow`);
    case 73:
      return r(`Снег`, `Snow`);
    case 75:
      return r(`Сильный снег`, `Heavy snow`);
    case 77:
      return r(`Снежная крупа`, `Snow grains`);
    case 80:
      return r(`Небольшой ливень`, `Light showers`);
    case 81:
      return r(`Ливень`, `Showers`);
    case 82:
      return r(`Сильный ливень`, `Heavy showers`);
    case 85:
    case 86:
      return r(`Снегопад`, `Snow showers`);
    case 95:
      return r(`Гроза`, `Thunderstorm`);
    case 96:
    case 99:
      return r(`Гроза с градом`, `Thunderstorm with hail`);
    default:
      return r(`Облачно`, `Cloudy`);
  }
}
function Jd(e) {
  let t = Math.round(e);
  return `${t < 0 ? `−` : ``}${Math.abs(t)}°`;
}
function Yd(e, t, n = !1) {
  let i = t === `imperial`;
  if (e < 0.1) return n ? (i ? `0 in` : r(`0 мм`, `0 mm`)) : ``;
  if (i) return `${(e / 25.4).toFixed(2)} in`;
  let a = e >= 10 ? String(Math.round(e)) : e.toFixed(1);
  return r(`${a.replace(`.`, `,`)} мм`, `${a} mm`);
}
function Xd(e, t) {
  return weatherDate(e, t);
}
function Zd(e, t) {
  return s(Xd(e, t).getUTCHours());
}
function Qd(e, t) {
  let n = Xd(e, t);
  return m(n.getUTCHours(), n.getUTCMinutes());
}
function $d(e, t, n) {
  if (n === 0) return r(`Сегодня`, `Today`);
  let i = Xd(e, t).toLocaleDateString(o(), { weekday: `short`, timeZone: `UTC` });
  return i.charAt(0).toUpperCase() + i.slice(1).replace(/\.$/, ``);
}
var ef = [`drizzle`, `rain`, `sleet`, `snow`, `storm`];
function tf(e, t) {
  if (e.now.precip > 0.05 || ef.includes(Kd(e.now.code))) return null;
  for (let n of e.hours) {
    let e = Math.round((n.time * 1e3 - t) / 6e4);
    if (e <= 0) continue;
    if (e > 90) break;
    let r = Kd(n.code);
    if (ef.includes(r) && n.precip >= 0.3) return { sky: r, at: n.time, minutes: e, temp: n.temp };
  }
  return null;
}
function nf(e) {
  let t =
    e.sky === `snow`
      ? r(`снег`, `snow`)
      : e.sky === `storm`
        ? r(`гроза`, `a thunderstorm`)
        : e.sky === `sleet`
          ? r(`дождь со снегом`, `sleet`)
          : r(`дождь`, `rain`);
  if (e.minutes <= 20) return r(`Скоро ${t}`, `${t.charAt(0).toUpperCase()}${t.slice(1)} soon`);
  if (e.minutes >= 50) return r(`Через час ${t}`, `${t.charAt(0).toUpperCase()}${t.slice(1)} in an hour`);
  let n = Math.round(e.minutes / 10) * 10;
  return r(`Через ${n} минут ${t}`, `${t.charAt(0).toUpperCase()}${t.slice(1)} in ${n} minutes`);
}
function rf(t) {
  return (
    e() === `ru`
      ? [
          `Северный`,
          `Северо-восточный`,
          `Восточный`,
          `Юго-восточный`,
          `Южный`,
          `Юго-западный`,
          `Западный`,
          `Северо-западный`,
        ]
      : [`North`, `Northeast`, `East`, `Southeast`, `South`, `Southwest`, `West`, `Northwest`]
  )[Math.round((((t % 360) + 360) % 360) / 45) % 8];
}
function af(t, n) {
  return t
    ? n === `imperial`
      ? [(t * 0.02953).toFixed(2), `inHg`]
      : e() === `ru`
        ? [String(Math.round(t * 0.750062)), `мм рт. ст.`]
        : [String(Math.round(t)), `hPa`]
    : [`—`, ``];
}
function of(e) {
  let t = e ?? 0;
  return Math.abs(t) < 1
    ? r(`→ держится`, `→ steady`)
    : t < 0
      ? r(`↓ падает`, `↓ falling`)
      : r(`↑ растёт`, `↑ rising`);
}
function sf(e) {
  let t = Math.round(e);
  return t < 3
    ? r(`низкий`, `low`)
    : t < 6
      ? r(`умеренный`, `moderate`)
      : t < 8
        ? r(`высокий`, `high`)
        : t < 11
          ? r(`очень высокий`, `very high`)
          : r(`экстремальный`, `extreme`);
}
function cf(e) {
  return e === `snow`
    ? [r(`Снег`, `Snow`), r(`снег`, `snow`)]
    : e === `sleet`
      ? [r(`Дождь со снегом`, `Sleet`), r(`дождь со снегом`, `sleet`)]
      : e === `storm`
        ? [r(`Гроза`, `The storm`), r(`гроза`, `a thunderstorm`)]
        : [r(`Дождь`, `The rain`), r(`дождь`, `rain`)];
}
function lf(e) {
  return e.precip >= 0.1 || (ef.includes(Kd(e.code)) && e.precip > 0);
}
function uf(e) {
  let t = e.hours,
    n = (n) => Zd(t[n].time, e.timezone || e.utcOffset),
    i = Kd(e.now.code),
    a = e.now.precip >= 0.1 || ef.includes(i),
    o;
  if (a) {
    let [e] = cf(ef.includes(i) ? i : Kd(t.find(lf)?.code ?? 61)),
      a = t.findIndex((e, t) => t > 0 && !lf(e));
    o =
      a === -1
        ? r(`${e} — все ближайшие сутки`, `${e} goes on for the next day`)
        : r(`${e} закончится к ${n(a)}`, `${e} ends by ${n(a)}`);
  } else {
    let e = t.findIndex((e, t) => t > 0 && lf(e));
    if (e === -1) o = r(`Сутки без осадков`, `Dry for the next day`);
    else {
      let [i, a] = cf(Kd(t[e].code));
      o = r(`Около ${n(e)} начнётся ${a}`, `${i} from about ${n(e)}`);
    }
  }
  let s = Xd(Math.floor(e.fetchedAt / 1e3), e.timezone || e.utcOffset).getUTCHours(),
    c = (t) => Xd(t.time, e.timezone || e.utcOffset).getUTCHours(),
    l = s >= 15 || s < 5,
    u = t.filter((e) => (l ? c(e) <= 6 : c(e) >= 12 && c(e) <= 17)).map((e) => e.temp);
  if (!u.length) return o;
  let d = l
    ? r(`ночью до ${Jd(Math.min(...u))}`, `down to ${Jd(Math.min(...u))} at night`)
    : r(`днём до ${Jd(Math.max(...u))}`, `up to ${Jd(Math.max(...u))} this afternoon`);
  return `${o}, ${d}`;
}
function df(e) {
  if (!e) return !1;
  let t = Kd(e.now.code);
  return t === `rain` || t === `drizzle` || t === `storm`;
}
var ff = 0,
  pf = _e((e) => ({
    data: null,
    loading: !1,
    error: null,
    refresh: () => {
      (e({ loading: !0, error: null }),
        i
          .weatherRefresh()
          .then((t) => pf.getState().received(t))
          .catch((t) => e({ loading: !1, error: String(t) })));
    },
    setPlace: (t) => {
      const previous = pf.getState().data;
      e({ loading: !0, error: null, data: null });
      return i.settingsSet(placePatch(t))
        .then(warnings => {if(warnings?.length) throw new Error(warnings.join(`\n`));})
        .catch((error) => { e({ loading: !1, error: String(error), data: previous }); throw error; });
    },
    received: (t) => {
      if (!validWeatherForecast(t))
        return e({
          data: null,
          loading: !1,
          error: r(
            `Некорректные данные прогноза. Обновите погоду.`,
            `Invalid forecast data. Refresh the weather.`,
          ),
        });
      (e({ data: t, loading: !1, error: null }), mf());
    },
    failed: (t) => e((e) => ({ loading: !1, error: e.data ? null : t })),
  }));
function mf() {
  let e = useIslandStore.getState(),
    t = pf.getState().data;
  if (!t || e.settings?.weatherAlerts === !1 || e.settings?.moduleWeather === !1) return;
  let n = tf(t, Date.now());
  n &&
    n.at !== ff &&
    (e.expanded ||
      e.palette ||
      ((ff = n.at),
      e.pushPeek({
        kind: `weather`,
        sky: n.sky,
        title: nf(n),
        sub: r(`с ${Qd(n.at, t.timezone || t.utcOffset)} · ${Jd(n.temp)}`, `from ${Qd(n.at, t.timezone || t.utcOffset)} · ${Jd(n.temp)}`),
      })));
}
function hf() {
  i.weatherGet()
    .then((e) => {
      e && pf.getState().received(e);
    })
    .catch((e) => pf.getState().failed(String(e)));
  let e = setInterval(mf, 6e4);
  return () => clearInterval(e);
}
function gf() {
  let e = useIslandStore((e) => e.settings?.moduleWeather !== !1 && e.settings?.showWeather !== !1),
    t = pf((e) => e.data?.now ?? null);
  return !e || !t ? null : { sky: Kd(t.code), night: !t.isDay, temp: Jd(t.temp) };
}
function _f(e, t = Date.now()) {
  let n = e.playing ? t - e.updatedAt : 0;
  (n < 0 || n > 216e5) && (n = 0);
  let r = e.positionMs + n;
  return e.durationMs > 0 ? Math.min(r, e.durationMs) : r;
}
var vf = 2e3,
  yf = 2500;
function bf(e) {
  return { playing: e.playing, positionMs: e.positionMs, updatedAt: e.updatedAt };
}
function xf(e, t = null, n = Date.now()) {
  let r = { ...e, playing: !e.playing, positionMs: _f(e, n), updatedAt: n },
    i = t !== null && t.key === e.key && t.sought && n < t.until;
  return { media: r, wish: { key: e.key, until: n + vf, playing: r.playing, sought: i, shown: bf(r) } };
}
function Sf(e, t, n = null, r = Date.now()) {
  let i = Math.round(Math.min(Math.max(0, t), e.durationMs > 0 ? e.durationMs : t)),
    a = { ...e, positionMs: i, updatedAt: r },
    o = n !== null && n.key === e.key && r < n.until ? n.playing : void 0;
  return { media: a, wish: { key: e.key, until: r + vf, playing: o, sought: !0, shown: bf(a) } };
}
function Cf(e, t, n = Date.now()) {
  if (!e || n >= e.until || t.key !== e.key) return { media: t, wish: null };
  let r = { ...t, ...e.shown };
  return (e.playing === void 0 || t.playing === e.playing) &&
    (!e.sought || Math.abs(_f(t, n) - _f(r, n)) < yf)
    ? { media: t, wish: null }
    : { media: { ...r, playing: e.playing ?? t.playing }, wish: e };
}
function wf(e, t, n) {
  return n > 0 ? Math.min(1, Math.max(0, (e - t) / n)) : 0;
}
var Tf = null;
function Ef(e) {
  ((Tf = null), e && useIslandStore.getState().media?.key === e.key && useIslandStore.setState({ media: e }));
}
function togglePlayback() {
  let e = useIslandStore.getState().media,
    t;
  if (e) {
    let n = xf(e, Tf);
    ((Tf = n.wish),
      (t = n.media.playing),
      useIslandStore.setState(n.media.playing ? { media: n.media, mediaLive: !0 } : { media: n.media }));
  }
  i.mediaControl(`toggle`, t).catch(() => Ef(e));
}
function seekPlayback(e) {
  let t = useIslandStore.getState().media;
  if (!t || t.durationMs <= 0 || t.canSeek === false) return;
  let n = Sf(t, e, Tf);
  ((Tf = n.wish),
    useIslandStore.setState({ media: n.media }),
    i.mediaSeek(n.media.positionMs).catch(() => Ef(t)));
}
function kf(e) {
  let t = Cf(Tf, e);
  return ((Tf = t.wish), t.media);
}
function Ep(e) {
  let t = Math.max(e.lastIndexOf(`\\`), e.lastIndexOf(`/`));
  return t < 0 ? e : e.slice(t + 1);
}
function Dp(e) {
  return e.kind === `video` ? e.preview || null : e.kind === `image` ? e.imagePath : null;
}
function Op({ children: e, active: t, className: n = ``, ...r }) {
  return (0, jsxRuntime.jsx)(`button`, {
    ...r,
    className: `press grid size-8 place-items-center rounded-full text-ink-2 hover:bg-tile-hover hover:text-ink ${t ? `bg-tile-hover text-ink` : ``} ${n}`,
    children: e,
  });
}
function kp({ size: e, radius: t, className: n = ``, showSpectrum = true }) {
  const cover=useIslandStore(state=>state.cover),media=useIslandStore(state=>state.media),accent=useIslandStore(state=>state.accent);
  return jsxRuntime.jsx(TrackArtwork,{cover,trackKey:media?.key??'',playing:media?.playing===true,size:e,radius:t,className:n,readBands:readMeasuredBands,accent,showSpectrum});
}
function readMeasuredBands(){
  const state=useIslandStore.getState();
  if(state.bands?.length&&performance.now()-state.bandsAt<700)return state.bands;
  return Array(24).fill(Math.max(0,Math.min(1,state.level??0)));
}
function jp({ height: e = 16 }) {
  const playing=useIslandStore(state=>state.media?.playing===true),accent=useIslandStore(state=>state.accent);
  return jsxRuntime.jsx(AudioGlyph,{playing,readBands:readMeasuredBands,accent,height:e,width:21});
}
function Mp(e, t = 500) {
  let [, n] = (0, ReactRuntime.useState)(0);
  (0, ReactRuntime.useEffect)(() => {
    if (!e) return;
    let r = setInterval(() => n((e) => e + 1), t);
    return () => clearInterval(r);
  }, [e, t]);
}
function Np({ icon: e, title: t, hint: n }) {
  return (0, jsxRuntime.jsx)(`div`, {
    className: `grid h-full place-items-center rounded-2xl border border-dashed border-white/12 text-center`,
    children: (0, jsxRuntime.jsxs)(`div`, {
      className: `flex max-w-[320px] flex-col items-center gap-1.5 px-6`,
      children: [
        (0, jsxRuntime.jsx)(`div`, { className: `text-ink-3`, children: e }),
        (0, jsxRuntime.jsx)(`div`, { className: `text-[13px] font-semibold text-ink`, children: t }),
        (0, jsxRuntime.jsx)(`div`, { className: `text-[12px] leading-snug text-ink-3`, children: n }),
      ],
    }),
  });
}
var Pp = `island:clips-changed`;
function Fp(e, t = !1) {
  let n = Dp(e);
  if (!n) return;
  let r = useIslandStore.getState();
  (r.close(), i.openPath(n, t).catch((e) => r.pushPeek({ kind: `error`, message: String(e) })));
}
function Ip(e) {
  let t = useIslandStore.getState();
  (t.pushPeek({ kind: `done`, label: r(`Загружаю картинку…`, `Uploading the picture…`) }),
    i.uploadImage(e).then(
      (e) => {
        let [n, i] = e.split(`
`);
        t.pushPeek({
          kind: `done`,
          label: r(`Ссылка в буфере · ${n} · ${te(i ?? ``)}`, `Link copied · ${n} · ${te(i ?? ``)}`),
        });
      },
      (e) => t.pushPeek({ kind: `error`, message: String(e) }),
    ));
}
function Lp(e, t) {
  let n = useIslandStore.getState();
  (n.close(),
    i.clipPaste(e.id, t).then(
      () => {
        t || n.pushPeek({ kind: `done`, label: r(`Скопировано в буфер`, `Copied`) });
      },
      (e) => n.pushPeek({ kind: `error`, message: String(e) }),
    ));
}
function Rp({ clip: e, className: t }) {
  return e.kind === `text` || !e.thumb
    ? (0, jsxRuntime.jsx)(`span`, {
        className: `grid shrink-0 place-items-center bg-white/6 text-ink-3 ${t}`,
        children:
          e.kind === `video` ? (0, jsxRuntime.jsx)(zf, { size: 15 }) : (0, jsxRuntime.jsx)(g, { size: 15 }),
      })
    : (0, jsxRuntime.jsxs)(`span`, {
        className: `relative shrink-0 overflow-hidden ring-1 ring-white/10 ${t}`,
        children: [
          (0, jsxRuntime.jsx)(`img`, {
            src: e.thumb,
            alt: ``,
            draggable: !1,
            className: `size-full object-cover`,
          }),
          e.kind === `video` &&
            (0, jsxRuntime.jsx)(`span`, {
              className: `absolute inset-0 grid place-items-center`,
              children: (0, jsxRuntime.jsx)(`span`, {
                className: `on-dark grid size-4 place-items-center rounded-full bg-black/60`,
                children: (0, jsxRuntime.jsx)(lp, { size: 8, fill: `white`, className: `ml-px text-white` }),
              }),
            }),
        ],
      });
}
function zp(e) {
  return e.kind === `image`
    ? r(`Изображение ${e.width}×${e.height}`, `Image ${e.width}×${e.height}`)
    : e.kind === `video`
      ? Ep(e.preview)
      : e.preview;
}
function Bp({ clip: e, selected: t, onActivate: n, onChanged: a }) {
  let o = useIslandStore((e) => e.sendToText),
    s = useIslandStore((e) => y(e.settings?.uploadService)),
    c = (0, ReactRuntime.useRef)(null);
  (0, ReactRuntime.useEffect)(() => {
    t && c.current?.scrollIntoView({ block: `nearest` });
  }, [t]);
  let l = [
    e.kind === `video` ? r(`запись экрана`, `screen recording`) : e.source?.replace(/\.exe$/i, ``),
    xe(e.createdAt),
  ];
  e.kind === `text` && e.length > 80 && l.push(r(`${e.length} симв.`, `${e.length} chars`));
  let u = Dp(e);
  return (0, jsxRuntime.jsxs)(`div`, {
    ref: c,
    onClick: (t) => n(e, t),
    className: `group relative flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 ${t ? `bg-tile-hover` : `hover:bg-tile`}`,
    children: [
      (0, jsxRuntime.jsx)(Rp, {
        clip: e,
        className: e.kind !== `text` && e.thumb ? `h-10 w-14 rounded-md` : `size-8 rounded-lg`,
      }),
      (0, jsxRuntime.jsxs)(`div`, {
        className: `min-w-0 flex-1`,
        children: [
          (0, jsxRuntime.jsx)(`div`, {
            className: `line-clamp-2 text-[12.5px] leading-snug break-words text-ink`,
            children: zp(e),
          }),
          (0, jsxRuntime.jsxs)(`div`, {
            className: `mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-ink-3`,
            children: [
              e.pinned &&
                (0, jsxRuntime.jsx)(sp, {
                  size: 10,
                  className: `shrink-0 text-accent`,
                  fill: `currentColor`,
                }),
              l.filter(Boolean).join(` · `),
            ],
          }),
        ],
      }),
      (0, jsxRuntime.jsxs)(`div`, {
        className: `hidden shrink-0 items-center gap-0.5 group-hover:flex`,
        onClick: (e) => e.stopPropagation(),
        children: [
          e.kind === `text` &&
            (0, jsxRuntime.jsx)(`button`, {
              title: r(`В текст-тулзы`, `Open in text tools`),
              className: `press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-ink`,
              onClick: () => void typedInvoke('clip_text',{id:e.id}).then(text=>o(text)),
              children: (0, jsxRuntime.jsx)(g, { size: 14 }),
            }),
          e.kind === `text` && (0,jsxRuntime.jsx)(`button`,{
            'data-clip-qr':true,title:r(`QR-код этого текста`,`QR code of this text`),
            className:`press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-ink`,
            onClick:()=>void typedInvoke('clip_text',{id:e.id}).then(text=>o(text,'qr')).catch(error=>useIslandStore.getState().pushPeek({kind:'error',message:String(error)})),
            children:(0,jsxRuntime.jsx)(g,{size:14}),
          }),
          u &&
            (0, jsxRuntime.jsx)(`button`, {
              "data-clip-open": !0,
              title:
                e.kind === `video`
                  ? r(`Открыть запись`, `Open the recording`)
                  : r(`Открыть картинку`, `Open the picture`),
              className: `press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-ink`,
              onClick: () => Fp(e),
              children: (0, jsxRuntime.jsx)($f, { size: 14 }),
            }),
          e.kind === `image` &&
            u &&
            s &&
            (0, jsxRuntime.jsx)(`button`, {
              "data-clip-upload": !0,
              title: r(
                `Загрузить на ${s.name} и скопировать ссылку`,
                `Upload to ${s.name} and copy the link`,
              ),
              className: `press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-ink`,
              onClick: () => Ip(u),
              children: (0, jsxRuntime.jsx)(Gf, { size: 14 }),
            }),
          e.kind === `video` &&
            u &&
            (0, jsxRuntime.jsx)(`button`, {
              "data-clip-folder": !0,
              title: r(`Показать в папке`, `Show in folder`),
              className: `press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-ink`,
              onClick: () => Fp(e, !0),
              children: (0, jsxRuntime.jsx)(Vf, { size: 14 }),
            }),
          (0, jsxRuntime.jsx)(`button`, {
            title: e.pinned ? r(`Открепить`, `Unpin`) : r(`Закрепить`, `Pin`),
            className: `press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-ink`,
            onClick: () => void i.clipPin(e.id, !e.pinned).then(a),
            children: e.pinned
              ? (0, jsxRuntime.jsx)(ap, { size: 14 })
              : (0, jsxRuntime.jsx)(sp, { size: 14 }),
          }),
          (0, jsxRuntime.jsx)(`button`, {
            title:
              e.kind === `video`
                ? r(
                    `Убрать из истории (сам файл останется)`,
                    `Remove from the history (the file itself stays)`,
                  )
                : r(`Удалить`, `Delete`),
            className: `press grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-white/10 hover:text-danger`,
            onClick: () => void i.clipDelete(e.id).then(a),
            children: (0, jsxRuntime.jsx)(Ee, { size: 14 }),
          }),
        ],
      }),
    ],
  });
}
function Vp() {
  let e = useIslandStore((e) => e.settings),
    t = useIslandStore((e) => e.openedBy),
    [n, a] = (0, ReactRuntime.useState)(``),
    [o, s] = (0, ReactRuntime.useState)(null),
    [c, l] = (0, ReactRuntime.useState)(0),
    u = (0, ReactRuntime.useRef)(null),
    d = (0, ReactRuntime.useCallback)(() => {
      i.clipList(n).then((e) => {
        (s(e), l((t) => Math.min(t, Math.max(0, e.length - 1))));
      });
    }, [n]);
  ((0, ReactRuntime.useEffect)(d, [d]),
    (0, ReactRuntime.useEffect)(
      () => (window.addEventListener(Pp, d), () => window.removeEventListener(Pp, d)),
      [d],
    ),
    (0, ReactRuntime.useEffect)(() => {
      t === `hotkey` && u.current?.focus();
    }, [t]));
  let f = (t, n) => Lp(t, (e?.pasteOnClick ?? !0) && !n.shiftKey);
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex h-full flex-col gap-2`,
    children: [
      (0, jsxRuntime.jsxs)(`div`, {
        className: `flex items-center gap-2`,
        children: [
          (0, jsxRuntime.jsxs)(`label`, {
            className: `flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl bg-tile px-3 focus-within:bg-tile-hover focus-within:ring-1 focus-within:ring-inset focus-within:ring-line`,
            children: [
              (0, jsxRuntime.jsx)(ie, { size: 15, className: `text-ink-3` }),
              (0, jsxRuntime.jsx)(`input`, {
                ref: u,
                value: n,
                onChange: (e) => {
                  (a(e.target.value), l(0));
                },
                onMouseDown: () => void i.takeFocus(),
                onKeyDown: (e) => {
                  o?.length &&
                    (e.key === `ArrowDown`
                      ? (e.preventDefault(), l((e) => Math.min(o.length - 1, e + 1)))
                      : e.key === `ArrowUp`
                        ? (e.preventDefault(), l((e) => Math.max(0, e - 1)))
                        : e.key === `Enter` && (e.preventDefault(), f(o[c], e)));
                },
                placeholder: r(`Поиск по истории`, `Search history`),
                spellCheck: !1,
                className: `min-w-0 flex-1 rounded-md border-0 bg-transparent p-0 text-[13px] text-ink outline-none ring-0 focus:outline-none focus:ring-0 placeholder:text-ink-3 selection:bg-white/15 selection:text-ink`,
              }),
            ],
          }),
          (0, jsxRuntime.jsx)(`button`, {
            title: r(`Очистить историю (закреплённое останется)`, `Clear history (pinned items stay)`),
            className: `press grid size-9 place-items-center rounded-xl bg-tile text-ink-3 hover:bg-tile-hover hover:text-danger`,
            onClick: () => void i.clipClear().then(d),
            children: (0, jsxRuntime.jsx)(yp, { size: 15 }),
          }),
        ],
      }),
      o && o.length === 0
        ? (0, jsxRuntime.jsx)(Np, {
            icon: (0, jsxRuntime.jsx)(pe, { size: 22 }),
            title: n ? r(`Ничего не найдено`, `Nothing found`) : r(`История пуста`, `History is empty`),
            hint: n
              ? r(`Попробуй другой запрос`, `Try another search`)
              : r(
                  `Скопируй текст или картинку — они появятся здесь`,
                  `Copy text or an image and it shows up here`,
                ),
          })
        : (0, jsxRuntime.jsx)(`div`, {
            className: `scroll-thin -mr-2 min-h-0 flex-1 overflow-y-auto pr-1.5`,
            children: o?.map((e, t) =>
              (0, jsxRuntime.jsx)(
                `div`,
                {
                  className: `rise-in`,
                  style: { animationDelay: `${Math.min(t, 8) * 18}ms` },
                  children: (0, jsxRuntime.jsx)(Bp, {
                    clip: e,
                    selected: t === c,
                    onActivate: f,
                    onChanged: d,
                  }),
                },
                e.id,
              ),
            ),
          }),
      (0, jsxRuntime.jsxs)(`div`, {
        className: `flex justify-between px-1 text-[10.5px] text-ink-3`,
        children: [
          (0, jsxRuntime.jsx)(`span`, {
            children:
              e?.pasteOnClick === !1
                ? r(`Клик — копировать`, `Click to copy`)
                : r(
                    `Клик — вставить · Shift+клик — только копировать`,
                    `Click to paste · Shift+click to copy only`,
                  ),
          }),
          (0, jsxRuntime.jsx)(`span`, { children: `↑↓ Enter` }),
        ],
      }),
    ],
  });
}
var Hp = `M14 35h20.5a8.2 8.2 0 0 0 1.3-16.3A11.2 11.2 0 0 0 14.6 21.6 6.8 6.8 0 0 0 14 35z`;
function Up({ still: e }) {
  return (0, jsxRuntime.jsxs)(`g`, {
    children: [
      (0, jsxRuntime.jsx)(`g`, {
        className: e ? void 0 : `wx-spin`,
        stroke: `#FFC857`,
        strokeWidth: `2.6`,
        strokeLinecap: `round`,
        children: [0, 45, 90, 135, 180, 225, 270, 315].map((e) =>
          (0, jsxRuntime.jsx)(
            `line`,
            { x1: `24`, y1: `6.5`, x2: `24`, y2: `10.5`, transform: `rotate(${e} 24 24)` },
            e,
          ),
        ),
      }),
      (0, jsxRuntime.jsx)(`circle`, { cx: `24`, cy: `24`, r: `9`, fill: `#FFC857` }),
    ],
  });
}
function Wp({ still: e }) {
  return (0, jsxRuntime.jsxs)(`g`, {
    children: [
      (0, jsxRuntime.jsx)(`path`, {
        d: `M31.5 30.6A12.5 12.5 0 0 1 18.4 13a12.6 12.6 0 1 0 13.1 17.6z`,
        fill: `var(--wx-moon, #D6DEFF)`,
      }),
      (0, jsxRuntime.jsx)(`circle`, {
        cx: `33`,
        cy: `13`,
        r: `1.3`,
        fill: `var(--wx-moon, #D6DEFF)`,
        className: e ? void 0 : `wx-twinkle`,
      }),
      (0, jsxRuntime.jsx)(`circle`, {
        cx: `38`,
        cy: `21`,
        r: `0.9`,
        fill: `var(--wx-moon, #D6DEFF)`,
        className: e ? void 0 : `wx-twinkle`,
        style: { animationDelay: `0.9s` },
      }),
    ],
  });
}
function Gp({ dark: e = !1, still: t, y: n = 0 }) {
  return (0, jsxRuntime.jsx)(`g`, {
    transform: `translate(0 ${n})`,
    children: (0, jsxRuntime.jsx)(`path`, {
      d: Hp,
      fill: e ? `var(--wx-cloud-dark, #8E9AB3)` : `var(--wx-cloud, #E3E9F5)`,
      className: t ? void 0 : `wx-drift`,
    }),
  });
}
function Kp({ xs: e, still: t }) {
  return (0, jsxRuntime.jsx)(`g`, {
    stroke: `#6CB4F5`,
    strokeWidth: `2.4`,
    strokeLinecap: `round`,
    children: e.map((e, n) =>
      (0, jsxRuntime.jsx)(
        `line`,
        {
          x1: e,
          y1: `34`,
          x2: e - 2,
          y2: `39.5`,
          className: t ? void 0 : `wx-drop`,
          style: { animationDelay: `${n * 0.28}s` },
        },
        e,
      ),
    ),
  });
}
function qp({ xs: e, still: t }) {
  return (0, jsxRuntime.jsx)(`g`, {
    fill: `var(--wx-flake, #F4F7FF)`,
    children: e.map((e, n) =>
      (0, jsxRuntime.jsx)(
        `circle`,
        {
          cx: e,
          cy: `37`,
          r: `1.9`,
          className: t ? void 0 : `wx-flake`,
          style: { animationDelay: `${n * 0.45}s` },
        },
        e,
      ),
    ),
  });
}
function Jp({ sky: e, night: t = !1, size: n, still: r = !1, className: i = `` }) {
  let a = t ? (0, jsxRuntime.jsx)(Wp, { still: r }) : (0, jsxRuntime.jsx)(Up, { still: r }),
    o;
  switch (e) {
    case `clear`:
      o = a;
      break;
    case `partly`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(`g`, { transform: `translate(9 -7) scale(0.72)`, children: a }),
          (0, jsxRuntime.jsx)(Gp, { still: r, y: 3 }),
        ],
      });
      break;
    case `cloudy`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(`g`, {
            transform: `translate(13 -9) scale(0.62)`,
            opacity: `0.75`,
            children: (0, jsxRuntime.jsx)(`path`, { d: Hp, fill: `var(--wx-cloud-far, #AEB9CE)` }),
          }),
          (0, jsxRuntime.jsx)(Gp, { still: r, y: 2 }),
        ],
      });
      break;
    case `fog`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(Gp, { still: r, y: -8 }),
          (0, jsxRuntime.jsxs)(`g`, {
            stroke: `var(--wx-fog, #C5CDDB)`,
            strokeWidth: `2.6`,
            strokeLinecap: `round`,
            className: r ? void 0 : `wx-fog`,
            children: [
              (0, jsxRuntime.jsx)(`line`, { x1: `11`, y1: `32`, x2: `37`, y2: `32` }),
              (0, jsxRuntime.jsx)(`line`, { x1: `15`, y1: `37.5`, x2: `33`, y2: `37.5` }),
              (0, jsxRuntime.jsx)(`line`, { x1: `12`, y1: `43`, x2: `30`, y2: `43` }),
            ],
          }),
        ],
      });
      break;
    case `drizzle`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(Gp, { still: r, y: -6 }),
          (0, jsxRuntime.jsx)(Kp, { xs: [20, 30], still: r }),
        ],
      });
      break;
    case `rain`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(Gp, { dark: !0, still: r, y: -6 }),
          (0, jsxRuntime.jsx)(Kp, { xs: [17, 25, 33], still: r }),
        ],
      });
      break;
    case `sleet`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(Gp, { dark: !0, still: r, y: -6 }),
          (0, jsxRuntime.jsx)(Kp, { xs: [18], still: r }),
          (0, jsxRuntime.jsx)(qp, { xs: [26, 33], still: r }),
        ],
      });
      break;
    case `snow`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(Gp, { still: r, y: -6 }),
          (0, jsxRuntime.jsx)(qp, { xs: [17, 25, 33], still: r }),
        ],
      });
      break;
    case `storm`:
      o = (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          (0, jsxRuntime.jsx)(Gp, { dark: !0, still: r, y: -7 }),
          (0, jsxRuntime.jsx)(`path`, {
            d: `M25.5 27l-6 8.5h4.6l-2 7.5 7.4-10h-4.6l2-6z`,
            fill: `#FFD166`,
            className: r ? void 0 : `wx-flash`,
          }),
          (0, jsxRuntime.jsx)(Kp, { xs: [14, 36], still: r }),
        ],
      });
  }
  return (0, jsxRuntime.jsx)(`svg`, {
    width: n,
    height: n,
    viewBox: `0 0 48 48`,
    className: `shrink-0 ${i}`,
    "aria-hidden": !0,
    children: o,
  });
}
var Yp = {
    clear: [
      `linear-gradient(165deg, #2b7bd6 0%, #5aa9ee 58%, #f0b56a 118%)`,
      `linear-gradient(165deg, #070b24 0%, #18224f 62%, #3a3f7a 120%)`,
    ],
    partly: [
      `linear-gradient(165deg, #3a7fc8 0%, #7fb2e6 62%, #c2cfe0 115%)`,
      `linear-gradient(165deg, #0b1030 0%, #232c55 62%, #4a5078 120%)`,
    ],
    cloudy: [
      `linear-gradient(165deg, #445167 0%, #6c7c94 100%)`,
      `linear-gradient(165deg, #141a29 0%, #2b3447 100%)`,
    ],
    fog: [
      `linear-gradient(165deg, #56606d 0%, #8a94a2 100%)`,
      `linear-gradient(165deg, #1b2028 0%, #3a424e 100%)`,
    ],
    drizzle: [
      `linear-gradient(165deg, #33475f 0%, #557091 100%)`,
      `linear-gradient(165deg, #121b2b 0%, #283a52 100%)`,
    ],
    rain: [
      `linear-gradient(165deg, #263850 0%, #45607f 100%)`,
      `linear-gradient(165deg, #0f1726 0%, #24364e 100%)`,
    ],
    sleet: [
      `linear-gradient(165deg, #33435c 0%, #647a99 100%)`,
      `linear-gradient(165deg, #131b2c 0%, #2e3f5a 100%)`,
    ],
    snow: [
      `linear-gradient(165deg, #51627f 0%, #93a6c3 100%)`,
      `linear-gradient(165deg, #1a2338 0%, #3c4c6c 100%)`,
    ],
    storm: [
      `linear-gradient(165deg, #171b2b 0%, #353052 100%)`,
      `linear-gradient(165deg, #0d0f1b 0%, #2a2644 100%)`,
    ],
  },
  Q = (e, t) => {
    let n = Math.sin(e * 12.9898 + t * 78.233) * 43758.5453;
    return n - Math.floor(n);
  };
function Xp({ sky: e, night: t }) {
  let n = t && (e === `clear` || e === `partly`),
    r = e === `rain` || e === `drizzle` || e === `storm` || e === `sleet`,
    i = e === `snow` || e === `sleet`;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `on-dark pointer-events-none absolute inset-0 overflow-hidden`,
    style: { background: Yp[e][+!!t] },
    "aria-hidden": !0,
    children: [
      n &&
        Array.from({ length: 16 }, (e, t) =>
          (0, jsxRuntime.jsx)(
            `span`,
            {
              className: `wx-twinkle absolute rounded-full bg-white`,
              style: {
                left: `${6 + Q(t, 1) * 88}%`,
                top: `${4 + Q(t, 2) * 52}%`,
                width: 1.5 + Q(t, 3) * 1.5,
                height: 1.5 + Q(t, 3) * 1.5,
                animationDelay: `${Q(t, 4) * 3}s`,
              },
            },
            t,
          ),
        ),
      r &&
        Array.from({ length: e === `drizzle` ? 10 : 18 }, (e, t) =>
          (0, jsxRuntime.jsx)(
            `span`,
            {
              className: `wx-rain absolute w-px rounded-full bg-white/45`,
              style: {
                left: `${Q(t, 5) * 115}%`,
                top: -24,
                height: 14 + Q(t, 6) * 12,
                animationDelay: `${-Q(t, 7) * 1.1}s`,
                animationDuration: `${0.75 + Q(t, 8) * 0.5}s`,
              },
            },
            t,
          ),
        ),
      i &&
        Array.from({ length: 16 }, (e, t) =>
          (0, jsxRuntime.jsx)(
            `span`,
            {
              className: `wx-snow absolute rounded-full bg-white/80`,
              style: {
                left: `${Q(t, 9) * 100}%`,
                top: -10,
                width: 2.5 + Q(t, 10) * 2.5,
                height: 2.5 + Q(t, 10) * 2.5,
                animationDelay: `${-Q(t, 11) * 6}s`,
                animationDuration: `${5 + Q(t, 12) * 4}s`,
              },
            },
            t,
          ),
        ),
      e === `storm` && (0, jsxRuntime.jsx)(`span`, { className: `wx-lightning absolute inset-0 bg-white` }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `absolute inset-0`,
        style: { background: `linear-gradient(180deg, rgb(0 0 0 / 0.10) 0%, rgb(0 0 0 / 0.32) 100%)` },
      }),
    ],
  });
}
function Zp() {
  let e = useIslandStore((e) => e.recording),
    t = useIslandStore((e) => e.settings?.hotkeyRecord);
  Mp(!0, 500);
  let n = e ? Date.now() - e.startedAt : 0;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex h-full items-center gap-2.5 pr-1 pl-3.5`,
    children: [
      (0, jsxRuntime.jsx)(`span`, {
        className: `size-2.5 animate-pulse rounded-full bg-[#ff453a] shadow-[0_0_8px_rgb(255_69_58/0.9)]`,
      }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `tabular flex-1 text-[12.5px] font-semibold text-ink`,
        children: T(n),
      }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `text-[10.5px] font-semibold text-ink-3 uppercase`,
        children: e?.format,
      }),
      (0, jsxRuntime.jsx)(`button`, {
        "data-record-shot": !0,
        title: r(
          `Скриншот области (запись идёт дальше). Нажми на пилюлю — пипетка, QR-код и остальное`,
          `Screenshot of an area (the recording goes on). Press the pill for the colour picker, the QR code and the rest`,
        ),
        onClick: (e) => {
          (e.stopPropagation(), i.captureStart(`area`));
        },
        className: `press grid size-6 place-items-center rounded-full text-ink-2 hover:bg-white/10 hover:text-ink`,
        children: (0, jsxRuntime.jsx)(w, { size: 13 }),
      }),
      (0, jsxRuntime.jsxs)(`button`, {
        "data-stop-recording": !0,
        title: t
          ? r(`Остановить запись · ${t}`, `Stop recording · ${t}`)
          : r(`Остановить запись`, `Stop recording`),
        onClick: (e) => {
          (e.stopPropagation(), i.recordStop());
        },
        className: `press flex h-6 items-center gap-1.5 rounded-full bg-[#ff453a]/20 pr-2.5 pl-2 text-[11.5px] font-semibold text-stop-ink hover:bg-[#ff453a]/30`,
        children: [
          (0, jsxRuntime.jsx)(`span`, { className: `size-2 rounded-[2px] bg-[#ff453a]` }),
          r(`Стоп`, `Stop`),
        ],
      }),
    ],
  });
}
function Qp(e) {
  let [t, n] = (0, ReactRuntime.useState)(() => new Date());
  return (
    (0, ReactRuntime.useEffect)(() => {
      let t,
        r = e ? 1e3 : 6e4,
        i = () => r - (Date.now() % r) + 40,
        a = () => {
          (n(new Date()), (t = setTimeout(a, i())));
        };
      return (n(new Date()), (t = setTimeout(a, i())), () => clearTimeout(t));
    }, [e]),
    t
  );
}
function $p() {
  let e = useIslandStore((e) => e.settings?.clockSeconds === !0),
    t = Qp(e),
    n = c();
  return (0, jsxRuntime.jsx)(`span`, {
    "data-pill-clock": !0,
    className: `tabular shrink-0 text-[12.5px] font-semibold text-ink`,
    children: a(t, n, e),
  });
}
function em({ battery: e }) {
  let t = e.percent <= 20 && !e.plugged,
    n = e.plugged ? `#34d399` : t ? `#ff453a` : e.saver ? `#fbbf24` : `var(--color-ink)`,
    i = e.plugged
      ? r(`от сети`, `on mains`)
      : e.saver
        ? r(`экономия заряда`, `battery saver`)
        : r(`от батареи`, `on battery`);
  return (0, jsxRuntime.jsxs)(`span`, {
    "data-pill-battery": !0,
    className: `flex shrink-0 items-center gap-1`,
    title: r(`Заряд ${e.percent}% · ${i}`, `Charge ${e.percent}% · ${i}`),
    children: [
      (0, jsxRuntime.jsxs)(`svg`, {
        width: `22`,
        height: `11`,
        viewBox: `0 0 22 11`,
        "aria-hidden": !0,
        children: [
          (0, jsxRuntime.jsx)(`rect`, {
            x: `0.5`,
            y: `0.5`,
            width: `18`,
            height: `10`,
            rx: `3`,
            fill: `none`,
            stroke: `color-mix(in srgb, var(--color-ink) 45%, transparent)`,
          }),
          (0, jsxRuntime.jsx)(`rect`, {
            x: `19.6`,
            y: `3.5`,
            width: `1.9`,
            height: `4`,
            rx: `0.95`,
            fill: `color-mix(in srgb, var(--color-ink) 45%, transparent)`,
          }),
          (0, jsxRuntime.jsx)(`rect`, {
            x: `2`,
            y: `2`,
            width: Math.max(1.5, (15 * e.percent) / 100),
            height: `7`,
            rx: `1.6`,
            fill: n,
          }),
          e.plugged &&
            (0, jsxRuntime.jsx)(`path`, {
              d: `M10.6 1.4 6.9 6.1h2.3l-.8 3.5 3.7-4.7H9.8z`,
              fill: `var(--color-ink)`,
              stroke: `var(--color-island)`,
              strokeWidth: `0.7`,
              strokeLinejoin: `round`,
            }),
        ],
      }),
      (0, jsxRuntime.jsxs)(`span`, {
        className: `tabular text-[11.5px] font-semibold ${t ? `text-stop-ink` : `text-ink`}`,
        children: [e.percent, `%`],
      }),
    ],
  });
}
function tm() {
  let e = useIslandStore((e) => e.dictation),
    t = useIslandStore((e) => e.voice);
  if ((Mp(e?.state === `recording`, 250), !e)) return null;
  if (e.state === `transcribing`)
    return (0, jsxRuntime.jsxs)(`div`, {
      className: `flex h-full items-center justify-center gap-2 px-3.5 text-[12px] font-medium text-ink-2`,
      children: [
        (0, jsxRuntime.jsx)(Yf, { size: 14, className: `animate-spin text-accent` }),
        r(`Распознаю…`, `Recognising…`),
      ],
    });
  let n = [0.45, 0.75, 1, 0.75, 0.45],
    a = Math.min(1, t ** 0.55 * 1.5);
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex h-full items-center gap-2 pr-1.5 pl-3`,
    children: [
      (0, jsxRuntime.jsx)(oe, { size: 14, className: `shrink-0 text-[#ff453a]` }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `flex h-4 items-center gap-[3px]`,
        children: n.map((e, t) =>
          (0, jsxRuntime.jsx)(
            `span`,
            {
              className: `w-[3px] rounded-full bg-[#ff453a] transition-[height] duration-75`,
              style: { height: `${Math.round(3 + 13 * a * e)}px` },
            },
            t,
          ),
        ),
      }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `tabular flex-1 text-[12.5px] font-semibold text-ink`,
        children: T(Date.now() - e.startedAt),
      }),
      (0, jsxRuntime.jsx)(`button`, {
        title: r(`Отменить`, `Cancel`),
        onClick: (e) => {
          (e.stopPropagation(), i.dictateCancel());
        },
        className: `press grid size-6 place-items-center rounded-full text-ink-3 hover:bg-white/12 hover:text-ink`,
        children: (0, jsxRuntime.jsx)(Ee, { size: 13 }),
      }),
      (0, jsxRuntime.jsx)(`button`, {
        title: r(`Готово: распознать`, `Done: recognise`),
        onClick: (t) => {
          (t.stopPropagation(), i.dictateToggle(e.target));
        },
        className: `press grid size-6 place-items-center rounded-full bg-white/12 hover:bg-white/20`,
        children: (0, jsxRuntime.jsx)(`span`, { className: `size-2 rounded-[2px] bg-[#ff453a]` }),
      }),
    ],
  });
}
function nm() {
  let e = useIslandStore((e) => (e.settings?.obsStatus === !0 ? e.obs : null));
  if (!e || (!e.recording && !e.streaming)) return null;
  let t = e.paused && !e.streaming;
  return (0, jsxRuntime.jsxs)(`span`, {
    "data-obs-badge": !0,
    title: e.streaming
      ? r(`OBS ведёт трансляцию`, `OBS is streaming`)
      : t
        ? r(`Запись OBS на паузе`, `OBS recording paused`)
        : r(`OBS записывает`, `OBS is recording`),
    className: `flex items-center gap-1`,
    children: [
      (0, jsxRuntime.jsx)(`span`, {
        className: `size-[6px] rounded-full ${t ? `bg-white/40` : `animate-pulse bg-[#ff453a] shadow-[0_0_6px_rgb(255_69_58/0.8)]`}`,
      }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `text-[10px] font-bold tracking-wide text-rec-ink`,
        children: e.streaming ? `LIVE` : `REC`,
      }),
    ],
  });
}
function im() {
  return useIslandStore((e) => e.settings?.agentsStatus !== !1 && e.license.pro && Array.isArray(e.agents) && e.agents.length > 0);
}
function am() {
  let e = useIslandStore((e) => e.agents);
  if (!Array.isArray(e) || e.length === 0) return null;
  return (0, jsxRuntime.jsx)(AgentPillBadge, { agents: e, en: r(`ru`, `en`) === `en` });
}
function om() {
  let e = useIslandStore((e) => e.downloads);
  if (e.length === 0) return null;
  let t = e[0],
    n = t.total ? Math.min(1, t.size / t.total) : null,
    circumference = 2 * Math.PI * 6,
    i = e.map((e) => `${e.phase==='staging'?r('Подготовка: ','Preparing: '):''}${e.name}${e.total ? ` · ${Math.round((100 * e.size) / e.total)}%` : ``}`).join(`
`);
  return (0, jsxRuntime.jsxs)(`span`, {
    "data-download-badge": !0,
    title: i,
    className: `pop-in relative grid size-4 shrink-0 place-items-center`,
    children: [
      (0, jsxRuntime.jsxs)(`svg`, {
        className: `absolute inset-0 ${n === null ? `animate-spin [animation-duration:1.4s]` : ``}`,
        viewBox: `0 0 16 16`,
        "aria-hidden": !0,
        children: [
          (0, jsxRuntime.jsx)(`circle`, {
            cx: `8`,
            cy: `8`,
            r: `6`,
            fill: `none`,
            stroke: `color-mix(in srgb, var(--color-ink) 18%, transparent)`,
            strokeWidth: `2`,
          }),
          n === null
            ? (0, jsxRuntime.jsx)(`path`, {
                d: `M8 2 A6 6 0 0 1 14 8`,
                fill: `none`,
                stroke: `var(--color-accent-ink, #8ea2ff)`,
                strokeWidth: `2`,
                strokeLinecap: `round`,
              })
            : (0, jsxRuntime.jsx)(`circle`, {
                cx: `8`,
                cy: `8`,
                r: `6`,
                fill: `none`,
                stroke: `var(--color-accent-ink, #8ea2ff)`,
                strokeWidth: `2`,
                strokeLinecap: `round`,
                strokeDasharray: circumference,
                strokeDashoffset: circumference * (1 - n),
                transform: `rotate(-90 8 8)`,
                style: { transition: `stroke-dashoffset 0.6s ease-out` },
              }),
        ],
      }),
      (0, jsxRuntime.jsx)(Nf, { size: 8, strokeWidth: 3, className: `text-ink-2` }),
    ],
  });
}
function sm() {
  let e = useIslandStore((e) => e.settings?.showPrivacy !== !1),
    t = useIslandStore((t) => e && (t.privacy?.mic?.length ?? 0) > 0),
    n = useIslandStore((e) => e.audio?.micMuted === !0),
    r = useIslandStore((t) => e && (t.privacy?.cam?.length ?? 0) > 0),
    i = useIslandStore(
      (e) => e.settings?.obsStatus === !0 && !!e.obs && (e.obs.recording || e.obs.streaming),
    ),
    a = im(),
    extra = useIslandStore(e => compactIndicatorWidth(e.settings,e.peripherals)),
    o = useIslandStore((e) => (Array.isArray(e.downloads) ? e.downloads.length : 0) > 0 && e.settings?.downloadsInPill === `badge`);
  return !t && !r && !i && !a && !o && !extra
    ? null
    : (0, jsxRuntime.jsxs)(`span`, {
        className: `flex items-center gap-1`,
        children: [
          (0,jsxRuntime.jsx)(CompactIndicators,{}),
          o && (0, jsxRuntime.jsx)(om, {}),
          a && (0, jsxRuntime.jsx)(am, {}),
          i && (0, jsxRuntime.jsx)(nm, {}),
          r &&
            (0, jsxRuntime.jsx)(`span`, {
              className: `size-[7px] rounded-full bg-emerald-400 shadow-[0_0_6px_rgb(52_211_153/0.8)]`,
            }),
          t &&
            (0, jsxRuntime.jsx)(`span`, {
              className: `size-[7px] rounded-full ${n ? `bg-danger` : `bg-orange-400 shadow-[0_0_6px_rgb(251_146_60/0.8)]`}`,
            }),
        ],
      });
}
function cm() {
  let e = Hd((e) => e.timer),
    extras = useMultiTimerStore((s) => s.extras),
    pomodoro = useMultiTimerStore((s) => s.pomodoro),
    n = xd(e),
    primaryActive = n === `running` || n === `paused`,
    activeExtras = extras.filter((x) => x.endsAt !== null || x.left !== null),
    pomActive = pomodoro.active,
    anyRunning = n === `running` || activeExtras.some((x) => x.endsAt !== null) || (pomActive && pomodoro.endsAt !== null);
  if ((Mp(anyRunning, 250), !primaryActive && activeExtras.length === 0 && !pomActive)) return null;
  let r = Date.now();
  let extraCount = (primaryActive ? 1 : 0) + activeExtras.length + (pomActive ? 1 : 0) - 1;
  let displayLabel = primaryActive
    ? e.label?.trim() || ``
    : pomActive
      ? (pomodoro.phase === `work` ? `Фокус` : `Перерыв`)
      : activeExtras[0]?.label?.trim() || ``;
  let i = primaryActive
    ? T(Od(e, r))
    : pomActive
      ? formatClockMs(timerRemainingMs(pomodoro, r))
      : formatClockMs(timerRemainingMs(activeExtras[0], r));
  let a = primaryActive
    ? (e.total > 0 ? Math.min(1, Sd(e, r) / e.total) : 0)
    : pomActive
      ? (() => {
          let tot = pomodoro.phase === `work` ? pomodoro.workMs : pomodoro.breakMs;
          return tot > 0 ? Math.min(1, timerRemainingMs(pomodoro, r) / tot) : 0;
        })()
      : (activeExtras[0].total > 0 ? Math.min(1, timerRemainingMs(activeExtras[0], r) / activeExtras[0].total) : 0);
  let paused = primaryActive ? n === `paused` : pomActive ? pomodoro.endsAt === null : activeExtras[0].endsAt === null;
  let ringColor = !primaryActive && pomActive ? (pomodoro.phase === `work` ? `#8ea2ff` : `#6be2a8`) : `var(--color-timer)`;
  let o = 2 * Math.PI * 5.4;
  return (0, jsxRuntime.jsxs)(`span`, {
    "data-pill-timer": !0,
    className: `pop-in flex shrink-0 items-center gap-[5px] transition-opacity ${paused ? `opacity-55` : ``}`,
    children: [
      displayLabel && (0,jsxRuntime.jsx)(`span`,{"data-pill-timer-label":true,title:displayLabel,className:`truncate text-[12px] font-medium text-timer/75`,style:{maxWidth:96},children:displayLabel}),
      (0, jsxRuntime.jsxs)(`svg`, {
        width: `14`,
        height: `14`,
        viewBox: `0 0 14 14`,
        "aria-hidden": !0,
        children: [
          (0, jsxRuntime.jsx)(`circle`, {
            cx: `7`,
            cy: `7`,
            r: `5.4`,
            fill: `none`,
            stroke: `color-mix(in srgb, ${ringColor} 28%, transparent)`,
            strokeWidth: `2.4`,
          }),
          (0, jsxRuntime.jsx)(`circle`, {
            cx: `7`,
            cy: `7`,
            r: `5.4`,
            fill: `none`,
            stroke: ringColor,
            strokeWidth: `2.4`,
            strokeLinecap: `round`,
            strokeDasharray: o,
            strokeDashoffset: o * (1 - a),
            transform: `rotate(-90 7 7)`,
          }),
        ],
      }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `tabular text-[12.5px] font-semibold text-timer`,
        style: { width: t(i.length), color: !primaryActive && pomActive ? ringColor : void 0 },
        children: i,
      }),
      extraCount > 0 &&
        (0, jsxRuntime.jsx)(`span`, {
          "data-pill-timer-extra": `+${extraCount}`,
          className: `rounded-full bg-white/14 px-1.5 text-[10px] leading-4 font-semibold text-ink`,
          children: `+${extraCount}`,
        }),
    ],
  });
}
function lm() {
  let primary = Hd((e) => {
    let t = xd(e.timer);
    return t === `running` || t === `paused`;
  });
  let multi = useMultiTimerStore((s) => s.pomodoro.active || s.extras.some((x) => x.endsAt !== null || x.left !== null));
  return primary || multi;
}
var um = (e) => (e.settings?.desktopInPill === !0 && e.vdesk && e.vdesk.count > 1 ? l(e.vdesk) : ``);
function dm() {
  let e = useIslandStore((e) => e.caps && e.settings?.showCaps !== !1),
    t = useIslandStore((e) => (e.settings?.layoutInPill === !0 ? e.layoutCode : ``)),
    n = useIslandStore(um);
  return !e && !t && !n
    ? null
    : (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [
          n &&
            (0, jsxRuntime.jsxs)(`span`, {
              "data-pill-desk": !0,
              className: `flex items-center gap-1 rounded-[5px] bg-white/12 px-1 text-[10px] leading-4 font-bold text-ink`,
              title: r(`Виртуальный рабочий стол`, `Virtual desktop`),
              children: [
                (0, jsxRuntime.jsx)(`span`, {
                  className: `size-1.5 rounded-[2px] border border-current opacity-70`,
                }),
                (0, jsxRuntime.jsx)(`span`, { className: `max-w-[80px] truncate`, children: n }),
              ],
            }),
          t &&
            (0, jsxRuntime.jsx)(`span`, {
              "data-pill-layout": !0,
              className: `rounded-[5px] bg-white/12 px-1 text-[10px] leading-4 font-bold tracking-wide text-ink`,
              children: t.slice(0, 3),
            }),
          e &&
            (0, jsxRuntime.jsx)(`span`, {
              className: `rounded-[5px] bg-amber-300 px-1 text-[10px] leading-4 font-bold text-neutral-950`,
              children: `⇪`,
            }),
        ],
      });
}
function LiveCharacter(props) {
  const level = useIslandStore((e) => e.level);
  return (0, jsxRuntime.jsx)(ye, { ...props, level });
}
function fm() {
  let shelfCount = useIslandStore((e) => (e.settings?.moduleShelf === !1 ? 0 : e.shelf.length)),
    hasCharacter = be(),
    characterHasFace = ne().face === !0,
    accent = useIslandStore((e) => e.accent),
    streaming = re((e) => e.streaming),
    playing = useIslandStore((e) => e.media?.playing === !0),
    clock = useIslandStore((e) => e.settings?.showClock !== !1) && (0, jsxRuntime.jsx)($p, {}),
    battery = useIslandStore((e) => (e.settings?.showBattery === !1 ? null : e.battery)),
    charge = battery && (0, jsxRuntime.jsx)(em, { battery }),
    weather = gf(),
    weatherWidget = weather && (0, jsxRuntime.jsxs)(`span`, {
      className: `flex shrink-0 items-center gap-1`,
      children: [
        (0, jsxRuntime.jsx)(Jp, { sky: weather.sky, night: weather.night, size: 19, still: !0 }),
        (0, jsxRuntime.jsx)(`span`, {
          className: `tabular text-[12.5px] font-semibold text-ink`,
          children: weather.temp,
        }),
      ],
    });
  return (0, jsxRuntime.jsx)(NormalMediaPill, {
    playing,
    hasCharacter,
    characterHasFace,
    cover: (0, jsxRuntime.jsx)(kp, { size: 22, radius: 6, showSpectrum: hasCharacter }),
    clock,
    battery: charge,
    weather: weatherWidget,
    inputIndicators: (0, jsxRuntime.jsx)(cm, {}),
    status: (0, jsxRuntime.jsxs)(ReactRuntime.Fragment, {
      children: [
        (0, jsxRuntime.jsx)(dm, {}),
        (0, jsxRuntime.jsx)(sm, {}),
        shelfCount > 0 && (0, jsxRuntime.jsx)(gm, { count: shelfCount }),
      ],
    }),
    character: hasCharacter
      ? (0, jsxRuntime.jsx)(LiveCharacter, {
          mood: streaming ? `think` : playing ? `music` : void 0,
          accent: streaming ? null : accent,
          width: 52,
          height: 32,
        })
      : (0, jsxRuntime.jsx)(jp, { height: 15 }),
  });
}
const EMPTY_API_PILLS = [];
function pm() {
  let e = be(),
    t = ne(),
    n = useIslandStore((e) => e.settings?.characterSize === `large`),
    r = t.face === !0,
    i = re((e) => e.streaming),
    a = gf(),
    o = useIslandStore((e) => e.settings?.showClock !== !1),
    s = useIslandStore((e) => (e.settings?.showBattery === !1 ? null : e.battery)),
    c = useIslandStore(
      (e) =>
        (e.caps && e.settings?.showCaps !== !1) ||
        (e.settings?.layoutInPill === !0 && e.layoutCode !== ``) ||
        um(e) !== ``,
    ),
    l = useIslandStore(
      (e) =>
        (e.settings?.showPrivacy !== !1 && ((e.privacy?.mic?.length ?? 0) > 0 || (e.privacy?.cam?.length ?? 0) > 0)) ||
        (e.settings?.obsStatus === !0 && !!e.obs && (e.obs.recording || e.obs.streaming)) ||
        (e.settings?.agentsStatus !== !1 && (Array.isArray(e.agents) ? e.agents.length : 0) > 0) ||
        ((Array.isArray(e.downloads) ? e.downloads.length : 0) > 0 && e.settings?.downloadsInPill === `badge`) || compactIndicatorWidth(e.settings,e.peripherals)>0,
    ),
    hasCompact = useIslandStore((e) => compactIndicatorWidth(e.settings, e.peripherals) > 0),
    u = useIslandStore((e) => (e.settings?.moduleShelf === !1 ? 0 : Array.isArray(e.shelf) ? e.shelf.length : 0)),
    apiPills = useIslandStore((e) => (Array.isArray(e.apiPills) ? e.apiPills : EMPTY_API_PILLS)),
    apiBadge =
      apiPills.length > 0 &&
      (0, jsxRuntime.jsx)(`span`, {
        "data-api-pills": !0,
        title: apiPills.map((item) => item.tooltip || item.text).join(` · `),
        style: { maxWidth: 112 },
        className: `truncate rounded-full bg-white/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-ink`,
        children: apiPills[0].text,
      }),
    p = lm() && (0, jsxRuntime.jsx)(cm, {}),
    m = o && (0, jsxRuntime.jsx)($p, {}),
    h = s && (0, jsxRuntime.jsx)(em, { battery: s }),
    g =
      (c || u > 0) &&
      (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [c && (0, jsxRuntime.jsx)(dm, {}), u > 0 && (0, jsxRuntime.jsx)(gm, { count: u })],
      }),
    v =
      (l || apiBadge) &&
      (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
        children: [l && (0, jsxRuntime.jsx)(sm, {}), apiBadge],
      }),
    y =
      a &&
      (0, jsxRuntime.jsxs)(`span`, {
        className: `flex shrink-0 items-center gap-1`,
        children: [
          (0, jsxRuntime.jsx)(Jp, { sky: a.sky, night: a.night, size: 19, still: !0 }),
          (0, jsxRuntime.jsx)(`span`, {
            className: `tabular text-[12.5px] font-semibold text-ink`,
            children: a.temp,
          }),
        ],
      });
  if (!e) {
    if (!a && !m && !h && !g && !v && !p) return null;
    if (r && (m || h || g || v || p)) {
      let e = f({ clock: !!m, battery: !!h, weather: !!a }),
        t = (e) =>
          (0, jsxRuntime.jsx)(
            ReactRuntime.Fragment,
            { children: e === `clock` ? m : e === `battery` ? h : y },
            e,
          );
      return (0, jsxRuntime.jsxs)(`div`, {
        className: `grid h-full grid-cols-[1fr_auto_1fr] items-center px-[13px]`,
        children: [
          (0, jsxRuntime.jsxs)(`span`, {
            className: `flex items-center gap-2 justify-self-start`,
            children: [e.left.map(t), p, g],
          }),
          (0, jsxRuntime.jsx)(`span`, { style: { width: 40 } }),
          (0, jsxRuntime.jsxs)(`span`, {
            className: `flex items-center gap-2 justify-self-end`,
            children: [v, e.right.map(t)],
          }),
        ],
      });
    }
    if (hasCompact) {
      return (0, jsxRuntime.jsxs)(`div`, {
        className: `flex h-full items-center justify-center gap-2.5 pr-3.5 pl-3`,
        children: [
          (a || g) &&
            (0, jsxRuntime.jsxs)(`span`, {
              className: `flex shrink-0 items-center gap-2`,
              children: [a && (0, jsxRuntime.jsx)(Jp, { sky: a.sky, night: a.night, size: 20, still: !0 }), g],
            }),
          (p || m || h) &&
            (0, jsxRuntime.jsxs)(`span`, {
              className: `flex shrink-0 items-center gap-2`,
              children: [p, m, h],
            }),
          (v || a) &&
            (0, jsxRuntime.jsxs)(`span`, {
              className: `flex shrink-0 items-center gap-2`,
              children: [
                v,
                a &&
                  (0, jsxRuntime.jsx)(`span`, {
                    className: `tabular text-[12.5px] font-semibold text-ink`,
                    children: a.temp,
                  }),
              ],
            }),
        ],
      });
    }
    return (0, jsxRuntime.jsxs)(`div`, {
      className: `grid h-full grid-cols-[1fr_auto_1fr] items-center pr-3.5 pl-3`,
      children: [
        (0, jsxRuntime.jsxs)(`span`, {
          className: `flex items-center gap-2 justify-self-start`,
          children: [a && (0, jsxRuntime.jsx)(Jp, { sky: a.sky, night: a.night, size: 20, still: !0 }), g],
        }),
        (0, jsxRuntime.jsxs)(`span`, { className: `flex items-center gap-2`, children: [p, m, h] }),
        (0, jsxRuntime.jsxs)(`span`, {
          className: `flex items-center gap-2 justify-self-end`,
          children: [
            v,
            a &&
              (0, jsxRuntime.jsx)(`span`, {
                className: `tabular text-[12.5px] font-semibold text-ink`,
                children: a.temp,
              }),
          ],
        }),
      ],
    });
  }
  let b =
      (m || h || y || g || v || p) &&
      (0, jsxRuntime.jsxs)(`span`, {
        className: `flex shrink-0 items-center gap-2`,
        children: [g, v, p, m, h, y],
      }),
    x = n ? 44 : 34;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex h-full items-center ${b ? `gap-2 pr-3 pl-2` : `justify-center`}`,
    children: [
      (0, jsxRuntime.jsx)(ye, { mood: i ? `think` : void 0, width: b ? _(t.box, x) : d(n), height: x }),
      b,
    ],
  });
}
function mm() {
  let e = useIslandStore((e) => e.downloads),
    t = e.reduce((e, t) => e + t.size, 0),
    n = e.reduce((e, t) => e + t.speed, 0),
    i = (e.every(item=>item.phase==='staging')?r('Подготовка: ','Preparing: '):'')+(e.length > 1 ? v(e.length, [`файл`, `файла`, `файлов`], [`file`, `files`]) : (e[0]?.name ?? ``)),
    a = e.length > 0 && e.every((e) => (e.total ?? 0) > 0) ? e.reduce((e, t) => e + (t.total ?? 0), 0) : 0,
    o = a > 0 ? Math.min(1, t / a) : null,
    s = 2 * Math.PI * 9.5;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex h-full items-center gap-2.5 px-3`,
    children: [
      (0, jsxRuntime.jsxs)(`span`, {
        className: `relative grid size-[22px] shrink-0 place-items-center`,
        children: [
          o === null
            ? (0, jsxRuntime.jsxs)(`svg`, {
                className: `absolute inset-0 animate-spin [animation-duration:1.4s]`,
                viewBox: `0 0 22 22`,
                children: [
                  (0, jsxRuntime.jsx)(`circle`, {
                    cx: `11`,
                    cy: `11`,
                    r: `9.5`,
                    fill: `none`,
                    stroke: `color-mix(in srgb, var(--color-ink) 15%, transparent)`,
                    strokeWidth: `2`,
                  }),
                  (0, jsxRuntime.jsx)(`path`, {
                    d: `M11 1.5 A9.5 9.5 0 0 1 20.5 11`,
                    fill: `none`,
                    stroke: `#8ea2ff`,
                    strokeWidth: `2`,
                    strokeLinecap: `round`,
                  }),
                ],
              })
            : (0, jsxRuntime.jsxs)(`svg`, {
                "data-download-share": !0,
                className: `absolute inset-0 -rotate-90`,
                viewBox: `0 0 22 22`,
                children: [
                  (0, jsxRuntime.jsx)(`circle`, {
                    cx: `11`,
                    cy: `11`,
                    r: `9.5`,
                    fill: `none`,
                    stroke: `color-mix(in srgb, var(--color-ink) 15%, transparent)`,
                    strokeWidth: `2`,
                  }),
                  (0, jsxRuntime.jsx)(`circle`, {
                    cx: `11`,
                    cy: `11`,
                    r: `9.5`,
                    fill: `none`,
                    stroke: `#8ea2ff`,
                    strokeWidth: `2`,
                    strokeLinecap: `round`,
                    strokeDasharray: `${s * o} ${s}`,
                    className: `transition-[stroke-dasharray] duration-500`,
                  }),
                ],
              }),
          (0, jsxRuntime.jsx)(jf, { size: 11, className: `text-ink` }),
        ],
      }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `min-w-0 flex-1 truncate text-[11.5px] font-medium text-ink`,
        children: i,
      }),
      (0, jsxRuntime.jsxs)(`span`, {
        className: `tabular shrink-0 text-[11px] text-ink-3`,
        children: [o === null ? Se(t) : `${Math.floor(o * 100)} %`, n > 0 && ` · ${Se(n)}${r(`/с`, `/s`)}`],
      }),
    ],
  });
}
function hm() {
  let e = useIslandStore((e) => e.updating),
    t = e?.total ? Math.min(1, e.downloaded / e.total) : null;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex h-full items-center gap-2.5 px-3.5`,
    children: [
      (0, jsxRuntime.jsx)(Ce, { size: 14, className: `shrink-0 text-accent` }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `shrink-0 text-[11.5px] font-medium text-ink`,
        children: r(`Обновление`, `Update`),
      }),
      (0, jsxRuntime.jsx)(`div`, {
        className: `h-1 flex-1 overflow-hidden rounded-full bg-white/15`,
        children: (0, jsxRuntime.jsx)(`div`, {
          className: `h-full rounded-full bg-accent transition-[width] duration-200`,
          style: { width: t === null ? `30%` : `${t * 100}%` },
        }),
      }),
    ],
  });
}
function gm({ count: e }) {
  return (0, jsxRuntime.jsxs)(
    `span`,
    {
      className: `pop-in tabular flex h-[18px] min-w-[18px] items-center justify-center gap-0.5 rounded-full bg-white/12 px-1.5 text-[10.5px] font-semibold text-ink`,
      children: [(0, jsxRuntime.jsx)(ue, { size: 10 }), e],
    },
    e,
  );
}
var _m = 2;
function isLauncherItemId(id) {
  return Number.isInteger(id) || (typeof id === `string` && id.trim().length > 0);
}
function sameLauncherId(a, b) {
  return String(a) === String(b);
}
function vm(e) {
  if (!e) return [];
  try {
    let t = JSON.parse(e);
    if (!Array.isArray(t)) return [];
    let n = new Set(),
      r = [];
    for (let e of t) {
      if (!e || typeof e.id != `string` || !Array.isArray(e.items)) continue;
      let items = [];
      for (let rawId of e.items) {
        if (!isLauncherItemId(rawId)) continue;
        let key = String(rawId);
        if (n.has(key)) continue;
        n.add(key);
        items.push(rawId);
      }
      items.length >= _m &&
        r.push({ id: e.id, name: bm(typeof e.name == `string` ? e.name : ``), items });
    }
    return r;
  } catch {
    return [];
  }
}
function ym(e) {
  return JSON.stringify(e);
}
function bm(e) {
  return e.replace(/\s+/g, ` `).trim().slice(0, 24);
}
function xm(e, t) {
  let n = new Set(t.map((e) => String(e.id)));
  return e
    .map((e) => ({ ...e, items: e.items.filter((id) => n.has(String(id))) }))
    .filter((e) => e.items.length >= _m);
}
function Sm(e, t) {
  let n = xm(t, e),
    r = new Map(e.map((e) => [String(e.id), e])),
    i = new Map();
  n.forEach((e) => e.items.forEach((t) => i.set(String(t), e)));
  let a = new Set(),
    o = [];
  for (let t of e) {
    let e = i.get(String(t.id));
    e
      ? a.has(e.id) || (a.add(e.id), o.push({ kind: `group`, group: e, items: e.items.map((id) => r.get(String(id))).filter(Boolean) }))
      : o.push({ kind: `item`, item: t });
  }
  return o;
}
function Cm(e, t) {
  return e.map((e) =>
    e.items.some((id) => sameLauncherId(id, t))
      ? { ...e, items: e.items.filter((id) => !sameLauncherId(id, t)) }
      : e,
  );
}
function wm(e, t, n, r, i) {
  if (sameLauncherId(t, n)) return e;
  let a = e.find((e) => e.items.some((id) => sameLauncherId(id, n)));
  return a
    ? Tm(e, a.id, t)
    : [...Cm(e, t), { id: i, name: bm(r), items: [n, t] }].filter((e) => e.items.length >= _m);
}
function Tm(e, t, n) {
  return e.some((e) => e.id === t)
    ? Cm(e, n)
        .map((e) => (e.id === t ? { ...e, items: [...e.items, n] } : e))
        .filter((e) => e.items.length >= _m)
    : e;
}
function Em(e, t) {
  return Cm(e, t).filter((e) => e.items.length >= _m);
}
function Dm(e, t) {
  return e.filter((e) => e.id !== t);
}
function Om(e, t, n) {
  let r = bm(n);
  return r ? e.map((e) => (e.id === t ? { ...e, name: r } : e)) : e;
}
function usePlaybackPosition(e) {
  let [t, n] = (0, ReactRuntime.useState)(null),
    r = (0, ReactRuntime.useRef)(!1),
    durationMs = e?.durationMs ?? 0;
  Mp(Boolean(e?.playing) && t === null, 500);
  let i = !e ? 0 : t === null ? _f(e) : t * durationMs,
    a = durationMs > 0 ? Math.min(1, Math.max(0, i / durationMs)) : 0,
    o = (e) => {
      let t = e.currentTarget.getBoundingClientRect();
      return wf(e.clientX, t.left, t.width);
    },
    s = (e) => {
      ((r.current = e), useIslandStore.getState().setHoldOpen(e));
    };
  return (
    (0, ReactRuntime.useEffect)(
      () => () => {
        r.current && useIslandStore.getState().setHoldOpen(!1);
      },
      [],
    ),
    {
      seekable: e?.canSeek !== false && durationMs > 0,
      pos: i,
      frac: a,
      held: t,
      handlers: {
        onPointerDown: (t) => {
          if (!(t.button !== 0 || durationMs <= 0 || e?.canSeek === false)) {
            t.stopPropagation();
            try {
              t.currentTarget.setPointerCapture(t.pointerId);
            } catch {}
            (s(!0), n(o(t)));
          }
        },
        onPointerMove: (e) => {
          t !== null && n(o(e));
        },
        onPointerUp: (r) => {
          if (t === null) return;
          let i = o(r);
          (n(null), s(!1), seekPlayback(i * durationMs));
        },
        onPointerCancel: () => {
          t !== null && (n(null), s(!1));
        },
      },
    }
  );
}
function Am({ seek: e, tint: t, className: n = `` }) {
  let { frac: r, held: i, handlers: a, seekable } = e;
  return (0, jsxRuntime.jsxs)(`div`, {
    "data-media-bar": !0,
    "data-seekable": String(seekable),
    "data-held": String(i !== null),
    className: `group relative h-3 ${seekable ? 'cursor-pointer touch-none' : 'cursor-default'} py-1 ${n}`,
    onClick: (e) => e.stopPropagation(),
    ...(seekable ? a : {}),
    children: [
      (0, jsxRuntime.jsx)(`div`, {
        className: `overflow-hidden rounded-full bg-white/15 transition-[height] ${!seekable ? 'h-1' : i === null ? `h-1 group-hover:h-1.5` : `h-1.5`}`,
        children: (0, jsxRuntime.jsx)(`div`, {
          className: `h-full rounded-full`,
          style: { width: `${r * 100}%`, background: t },
        }),
      }),
      seekable && (0, jsxRuntime.jsx)(`div`, {
        "data-media-handle": !0,
        className: `pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow transition-[opacity,transform] duration-150 ${i === null ? `scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100` : `scale-125 opacity-100`}`,
        style: { left: `${r * 100}%` },
      }),
    ],
  });
}
var jm = 6,
  Mm = 650,
  Nm = 2e3;
function Pm(e) {
  let t = useIslandStore.getState();
  if (t.settings?.captureVisible !== !0) {
    setTimeout(e, 120);
    return;
  }
  let n =
      (t.settings?.character ?? `liquid`) === `liquid` || (t.settings?.liquidWith === !0 && t.license.pro),
    r = performance.now(),
    i = ``,
    a = 0,
    o = () => {
      let t = document.querySelector(`[data-island]`)?.getBoundingClientRect(),
        s = t ? `${Math.round(t.width)}x${Math.round(t.height)}` : ``;
      ((a = s === i ? a + 1 : 0), (i = s));
      let c = !useIslandStore.getState().expanded && !!t && t.height < 70 && a >= jm;
      if (c || performance.now() - r > Nm) {
        setTimeout(e, c && n ? Mm : 120);
        return;
      }
      requestAnimationFrame(o);
    };
  requestAnimationFrame(o);
}
function Fm(e, t) {
  let n = 0,
    r = e.length - 1,
    i = -1,
    a = t + 250;
  for (; n <= r; ) {
    let t = (n + r) >> 1;
    e[t].ms <= a ? ((i = t), (n = t + 1)) : (r = t - 1);
  }
  return i;
}
function lyricsRequestKey(media) {
  return JSON.stringify([
    media.key,
    media.artist.trim().toLowerCase(),
    media.title.trim().toLowerCase(),
    (media.album ?? '').trim().toLowerCase(),
    Math.floor(media.durationMs / 1000),
  ]);
}
var $ = _e(() => ({ key: null, status: `idle`, lyrics: null, widths: [], lineW: 0, wrap: !1 }));
function Lm(e) {
  if (!e || e.synced.length === 0) return [];
  try {
    let t = document.createElement(`canvas`).getContext(`2d`);
    return t
      ? ((t.font = `600 12.5px ${getComputedStyle(document.body).fontFamily}`),
        e.synced.map((e) => Math.ceil(t.measureText(e.text).width)))
      : [];
  } catch {
    return [];
  }
}
function Rm() {
  let timer;
  let generation = 0;
  let activeKey = null;
  const update = () => {
    const { media, settings } = useIslandStore.getState();
    const key = settings?.lyrics && media?.title.trim() ? lyricsRequestKey(media) : null;
    if (key === activeKey && key === $.getState().key) return;

    activeKey = key;
    const request = ++generation;
    clearTimeout(timer);
    $.setState({ key, status: key ? 'loading' : 'idle', lyrics: null, widths: [], lineW: 0 });
    if (!key) return;

    const load = async (attempt) => {
      try {
        const lyrics = await i.lyricsGet(media.artist, media.title, media.album ?? '', media.durationMs);
        if (request !== generation) return;
        const found = lyrics?.found && (lyrics.instrumental || lyrics.synced.length || lyrics.plain.trim());
        $.setState({ status: found ? 'ready' : 'none', lyrics: found ? lyrics : null, widths: found ? Lm(lyrics) : [] });
      } catch {
        if (request !== generation) return;
        if (attempt < 5) timer = setTimeout(() => void load(attempt + 1), 2000);
        else $.setState({ status: 'error' });
      }
    };
    timer = setTimeout(() => void load(1), 700);
  };
  update();
  const unsubscribe = useIslandStore.subscribe((next, previous) => {
    if (next.media !== previous.media || next.settings?.lyrics !== previous.settings?.lyrics) update();
  });
  return () => {
    generation += 1;
    clearTimeout(timer);
    unsubscribe();
  };
}
const emptyLyricLines = [];
function zm() {
  const media = useIslandStore(state => state.media);
  const enabled = useIslandStore(state => state.settings?.lyrics === true);
  const { key, status, lyrics, widths } = $();
  const current = enabled && media && key === lyricsRequestKey(media);
  const lines = current && status === 'ready' && !lyrics?.instrumental ? lyrics?.synced ?? emptyLyricLines : emptyLyricLines;
  const synced = lines.length > 0 && media.durationMs > 0;
  Mp(synced && media.playing, 120);
  return {
    status: current ? status : 'idle',
    lyrics: current ? lyrics : null,
    lines,
    widths: current ? widths : emptyLyricLines,
    index: synced ? Fm(lines, _f(media)) : -1,
    synced,
  };
}
const Bm = MediaTitle;
function Vm() {
  let e = useIslandStore((e) => (e.settings?.moduleShelf === !1 ? 0 : Array.isArray(e.shelf) ? e.shelf.length : 0)),
    t = useIslandStore((e) => e.settings?.showClock !== !1),
    n = useIslandStore((e) => (e.settings?.showBattery === !1 ? null : e.battery)),
    r = gf(),
    i =
      r &&
      (0, jsxRuntime.jsxs)(`span`, {
        className: `flex shrink-0 items-center gap-1`,
        children: [
          (0, jsxRuntime.jsx)(Jp, { sky: r.sky, night: r.night, size: 19, still: !0 }),
          (0, jsxRuntime.jsx)(`span`, {
            className: `tabular text-[12.5px] font-semibold text-ink`,
            children: r.temp,
          }),
        ],
      });
  return {
    shelf: e,
    time: t && (0, jsxRuntime.jsx)($p, {}),
    charge: n && (0, jsxRuntime.jsx)(em, { battery: n }),
    now: i,
  };
}
export function SidePill({ mode, mediaPill, side, reduced, width, minHeight, reportHeight }) {
  const container = ReactRuntime.useRef(null);
  ReactRuntime.useLayoutEffect(() => {
    const node = container.current;
    const measure = () => reportHeight(node.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [reportHeight]);
  const activity = { liveDownloads: mm, liveUpdating: hm, liveRecording: Zp, liveDictation: tm }[mode];
  return jsxRuntime.jsx('div', {
    ref: container,
    className: 'wi-side-pill',
    style: { width, minHeight },
    'data-side-activity': activity ? mode : undefined,
    children: activity ? jsxRuntime.jsx(activity, {}) : jsxRuntime.jsx(SidePillWidgets, {
      mediaPill: mode === 'liveMedia' ? mediaPill : null, side, reduced,
    }),
  });
}

function SidePillWidgets({ mediaPill, side, reduced }) {
  const hasCharacter = be();
  const definition = ne();
  const streaming = re(state => state.streaming);
  const accent = useIslandStore(state => state.accent);
  const large = useIslandStore(state => state.settings?.characterSize === 'large');
  const media = useIslandStore(state => state.media);
  const { shelf, time, charge, now } = Vm();
  return jsxRuntime.jsxs(ReactRuntime.Fragment, {
    children: [
      hasCharacter
        ? jsxRuntime.jsx(LiveCharacter, { mood: streaming ? 'think' : mediaPill && media?.playing ? 'music' : undefined,
          accent: streaming ? null : accent, width: 43, height: large ? 42 : 32 })
        : definition.face && (!mediaPill || mediaPill === 'normal') &&
          jsxRuntime.jsx('span', { 'data-attached-face-slot': true, className: 'wi-side-face-space', 'aria-hidden': true }),
      mediaPill && media && jsxRuntime.jsx(SidePillMedia, { kind: mediaPill, media, accent, side, reduced }),
      time,
      jsxRuntime.jsxs('div', { className: 'wi-side-weather', children: [charge, now] }),
      jsxRuntime.jsx(cm, {}),
      jsxRuntime.jsxs('div', { className: 'wi-side-status', children: [
        jsxRuntime.jsx(dm, {}), jsxRuntime.jsx(sm, {}), shelf > 0 && jsxRuntime.jsx(gm, { count: shelf }),
      ] }),
    ],
  });
}

function setSideTrackHover(id, hovered) {
  const previous = useIslandStore.getState().sideTrackHover;
  if (hovered && previous !== id) useIslandStore.setState({ sideTrackHover: id });
  if (!hovered && previous === id) useIslandStore.setState({ sideTrackHover: null });
}

function SidePillMedia({ kind, media, accent, side, reduced }) {
  const lyric = useIslandStore(state => kind === 'lyrics' ||
    (kind === 'player' && state.settings?.lyrics === true && state.settings?.lyricsInPlayer !== false));
  const enabled = useIslandStore(state => state.placedLayout?.mode === side && !state.expanded && !state.palette &&
    !state.peek && !state.dragOver && !state.placementPressing && !state.placementDragging && state.settings?.through !== true);
  const details = {
    title: media.title || r('Без названия', 'Untitled'), artist: media.artist, side, reduced, enabled,
    showCaption: kind !== 'normal', onHoverChange: setSideTrackHover,
    artwork: jsxRuntime.jsxs('span', { className: 'relative flex', children: [
      jsxRuntime.jsx(kp, { size: 29, radius: 7, showSpectrum: false }),
      jsxRuntime.jsx(PauseBadge, { playing: media.playing }),
    ] }),
    largeArtwork: jsxRuntime.jsx(kp, { size: 36, radius: 8, showSpectrum: false }),
  };
  return jsxRuntime.jsxs('div', {
    className: 'wi-side-track',
    'data-media-pill': kind,
    children: [
      lyric ? jsxRuntime.jsx(SidePillLyric, details) : jsxRuntime.jsx(SideTrackIdentity, details),
      kind === 'player' && jsxRuntime.jsx(SidePillTransport, { media, accent }),
    ],
  });
}

function SidePillLyric(details) {
  const { lines, index } = zm();
  return jsxRuntime.jsx(SideTrackIdentity, { ...details, lyric: lines[index]?.text });
}

function SidePillTransport({ media, accent }) {
  const seek = usePlaybackPosition(media);
  const button = (action, title, Icon, handler) => jsxRuntime.jsx('button', {
    type: 'button', [`data-pill-${action}`]: true, title, 'aria-label': title,
    onClick: Hm(handler), children: jsxRuntime.jsx(Icon, { size: 13, fill: 'currentColor' }),
  });
  return jsxRuntime.jsxs(ReactRuntime.Fragment, { children: [
    media.durationMs > 0 && jsxRuntime.jsx(Am, { seek, tint: accent ?? 'var(--color-ink)', className: 'wi-side-seek' }),
    jsxRuntime.jsxs('div', { className: 'wi-side-transport', children: [
      button('prev', r('Предыдущий трек', 'Previous track'), pp, () => void i.mediaControl('prev')),
      button('toggle', media.playing ? r('Пауза', 'Pause') : r('Играть', 'Play'), media.playing ? rp : lp, togglePlayback),
      button('next', r('Следующий трек', 'Next track'), hp, () => void i.mediaControl('next')),
    ] }),
  ] });
}

var Hm = (e) => (t) => {
  (t.stopPropagation(), e());
};
// Store adapter; the compact media markup is maintained in typed CollapsedTrack.tsx.
function Um() {
  const media = useIslandStore(state => state.media);
  const accent = useIslandStore(state => state.accent);
  const thinking = re(state => state.streaming);
  const hasCharacter = be();
  const { shelf, time, charge, now } = Vm();
  Mp(media?.playing === true && media.durationMs > 0, 1000);
  if (!media) return null;
  return jsxRuntime.jsx(CollapsedTrack, {
    media, accent, positionMs: _f(media),
    cover: jsxRuntime.jsx(kp, { size: 28, radius: 7, showSpectrum: hasCharacter }),
    extras: jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [jsxRuntime.jsx(cm, {}), time, charge, now, jsxRuntime.jsx(dm, {}), jsxRuntime.jsx(sm, {}), shelf > 0 && jsxRuntime.jsx(gm, { count: shelf })] }),
    character: hasCharacter ? jsxRuntime.jsx(LiveCharacter, { mood: thinking ? 'think' : media.playing ? 'music' : undefined, accent: thinking ? null : accent, width: 52, height: 32 }) : jsxRuntime.jsx(jp, { height: 15 })
  });
}
function Wm() {
  return useIslandStore((e) => e.media) ? (0, jsxRuntime.jsx)(Gm, {}) : null;
}
function Gm() {
  let e = useIslandStore((e) => e.media),
    t = useIslandStore((e) => e.settings?.lyrics === !0),
    n = useIslandStore((e) => e.settings?.lyrics === !0 && e.settings.lyricsInPlayer !== !1),
    a = useIslandStore((e) => e.accent),
    s = re((e) => e.streaming),
    c = useIslandStore((e) => e.media?.playing === !0),
    l = be(),
    u = ne().kind,
    d = useIslandStore((e) => le(u, e.settings?.liquidWith, e.license.pro)),
    { shelf: f, time: p, charge: m, now: h } = Vm(),
    g = usePlaybackPosition(e),
    _ = a ?? `var(--color-ink)`;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `relative flex h-full`,
    children: [
      n &&
        a &&
        !d &&
        (0, jsxRuntime.jsx)(`span`, {
          className: `pointer-events-none absolute inset-0`,
          style: {
            background: `linear-gradient(to bottom, transparent 35%, color-mix(in srgb, ${a} 30%, transparent))`,
          },
        }),
      (0, jsxRuntime.jsxs)(`div`, {
        "data-media-pill": `player`,
        className: `relative flex h-full min-w-0 flex-1 flex-col px-3.5 pt-3 pb-3`,
        children: [
          (0, jsxRuntime.jsxs)(`div`, {
            className: `flex h-[52px] items-center gap-3`,
            children: [
              (0, jsxRuntime.jsx)(kp, { size: 52, radius: 10, showSpectrum: l, className: `shadow-md shadow-neutral-950/40` }),
              (0, jsxRuntime.jsx)(`div`, {
                className: `flex min-w-0 flex-1 flex-col justify-center leading-snug`,
                children: (0, jsxRuntime.jsx)(ml, {
                  initial: !1,
                  mode: `popLayout`,
                  children: (0, jsxRuntime.jsxs)(
                    od.div,
                    {
                      className: `min-w-0`,
                      initial: { opacity: 0, y: 6 },
                      animate: { opacity: 1, y: 0 },
                      exit: { opacity: 0, y: -6 },
                      transition: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] },
                      children: [
                        (0, jsxRuntime.jsx)(`div`, {
                          className: `truncate text-[13px] font-semibold text-ink`,
                          children: e.title || r(`Без названия`, `Untitled`),
                        }),
                        e.artist &&
                          (0, jsxRuntime.jsx)(`div`, {
                            className: `truncate text-[12px] text-ink-2`,
                            children: e.artist,
                          }),
                        e.album &&
                          (0, jsxRuntime.jsx)(`div`, {
                            className: `truncate text-[11px] text-ink-3`,
                            children: e.album,
                          }),
                      ],
                    },
                    e.key,
                  ),
                }),
              }),
              (0, jsxRuntime.jsxs)(`div`, {
                className: `flex h-full shrink-0 flex-col items-end justify-center gap-[3px]`,
                children: [
                  (0, jsxRuntime.jsxs)(`span`, {
                    className: `flex h-4 items-center gap-2`,
                    children: [
                      (0, jsxRuntime.jsx)(dm, {}),
                      (0, jsxRuntime.jsx)(sm, {}),
                      f > 0 && (0, jsxRuntime.jsx)(gm, { count: f }),
                      !l && (0, jsxRuntime.jsx)(jp, { height: 14 }),
                    ],
                  }),
                  (0, jsxRuntime.jsxs)(`span`, {
                    className: `flex h-4 items-center gap-2`,
                    children: [(0, jsxRuntime.jsx)(cm, {}), p],
                  }),
                  (0, jsxRuntime.jsxs)(`span`, {
                    className: `flex h-4 items-center gap-2`,
                    children: [h, m],
                  }),
                ],
              }),
            ],
          }),
          e.durationMs > 0 &&
            (0, jsxRuntime.jsxs)(`div`, {
              className: `tabular mt-2.5 flex h-[14px] items-center gap-2 text-[10.5px] text-ink-3`,
              children: [
                (0, jsxRuntime.jsx)(`span`, { className: `w-8 shrink-0`, children: T(g.pos) }),
                (0, jsxRuntime.jsx)(Am, { seek: g, tint: _, className: `flex-1` }),
                (0, jsxRuntime.jsxs)(`span`, {
                  className: `w-8 shrink-0 text-right`,
                  children: [`-`, T(e.durationMs - g.pos)],
                }),
              ],
            }),
          (0, jsxRuntime.jsxs)(`div`, {
            className: `relative mt-auto flex h-8 items-center justify-center gap-6`,
            children: [
              t &&
                (0, jsxRuntime.jsx)(`button`, {
                  "data-pill-lyrics": !0,
                  title: n
                    ? r(`Скрыть текст песни`, `Hide the words`)
                    : r(`Показать текст песни`, `Show the words`),
                  className: `press absolute left-0 grid size-8 place-items-center rounded-full hover:bg-white/8 ${n ? `text-ink` : `text-ink-3 hover:text-ink`}`,
                  onClick: Hm(() => {
                    let e = useIslandStore.getState().settings;
                    e && i.settingsSet({ ...e, lyricsInPlayer: !n });
                  }),
                  children: (0, jsxRuntime.jsx)(tp, { size: 16 }),
                }),
              (0, jsxRuntime.jsx)(`button`, {
                "data-pill-prev": !0,
                title: r(`Предыдущий трек`, `Previous track`),
                className: `press grid size-8 place-items-center rounded-full text-ink-2 hover:bg-white/8 hover:text-ink`,
                onClick: Hm(() => void i.mediaControl(`prev`)),
                children: (0, jsxRuntime.jsx)(pp, { size: 16, fill: `currentColor` }),
              }),
              (0, jsxRuntime.jsx)(`button`, {
                "data-pill-toggle": !0,
                title: e.playing ? r(`Пауза`, `Pause`) : r(`Играть`, `Play`),
                className: `press grid size-8 place-items-center rounded-full bg-white text-black`,
                onClick: Hm(togglePlayback),
                children: (0, jsxRuntime.jsx)(ml, {
                  initial: !1,
                  mode: `popLayout`,
                  children: (0, jsxRuntime.jsx)(
                    od.span,
                    {
                      className: `grid place-items-center`,
                      initial: { opacity: 0, scale: 0.6, rotate: -45 },
                      animate: { opacity: 1, scale: 1, rotate: 0 },
                      exit: { opacity: 0, scale: 0.6, rotate: 45 },
                      transition: { duration: 0.16 },
                      children: e.playing
                        ? (0, jsxRuntime.jsx)(rp, { size: 16, fill: `currentColor` })
                        : (0, jsxRuntime.jsx)(lp, { size: 16, fill: `currentColor`, className: `ml-0.5` }),
                    },
                    e.playing ? `pause` : `play`,
                  ),
                }),
              }),
              (0, jsxRuntime.jsx)(`button`, {
                "data-pill-next": !0,
                title: r(`Следующий трек`, `Next track`),
                className: `press grid size-8 place-items-center rounded-full text-ink-2 hover:bg-white/8 hover:text-ink`,
                onClick: Hm(() => void i.mediaControl(`next`)),
                children: (0, jsxRuntime.jsx)(hp, { size: 16, fill: `currentColor` }),
              }),
              l &&
                (0, jsxRuntime.jsx)(`span`, {
                  className: `absolute right-0 bottom-0`,
                  children: (0, jsxRuntime.jsx)(LiveCharacter, {
                    mood: s ? `think` : c ? `music` : void 0,
                    accent: s ? null : a,
                    width: 52,
                    height: 32,
                  }),
                }),
            ],
          }),
        ],
      }),
      n &&
        (0, jsxRuntime.jsx)(`div`, {
          "data-lyrics-column": !0,
          className: `relative w-[256px] shrink-0 py-3 pr-4 pl-1`,
          children: (0, jsxRuntime.jsx)(LyricsPanel, {}),
        }),
    ],
  });
}
function Km({ children: e }) {
  return (0, jsxRuntime.jsx)(`div`, {
    className: `grid h-full place-items-center text-center text-[12px] leading-snug text-ink-3`,
    children: e,
  });
}
function qm() {
  return (0, jsxRuntime.jsx)(`button`, {
    "data-lyrics-credit": !0,
    title: `lrclib.net`,
    onClick: Hm(() => void i.openPath(`https://lrclib.net/`)),
    className: `absolute right-0 bottom-0 h-3 text-[9px] leading-3 font-medium tracking-wide text-ink-3/70 hover:text-ink-2`,
    children: `LRCLIB`,
  });
}
function LyricsPanel() {
  let { status: e, lyrics: t, lines: n, index: i, synced: a } = zm(),
    o = (0, ReactRuntime.useRef)(null),
    s = (0, ReactRuntime.useRef)(null),
    [c, l] = (0, ReactRuntime.useState)(0),
    u = Math.max(0, i);
  return (
    (0, ReactRuntime.useLayoutEffect)(() => {
      let e = o.current,
        t = s.current?.children[u];
      e && t && l(Math.round(e.clientHeight * 0.45 - (t.offsetTop + t.offsetHeight / 2)));
    }, [u, n]),
    e === `loading` || e === `idle`
      ? (0, jsxRuntime.jsx)(Km, { children: r(`Ищу текст песни…`, `Looking for the words…`) })
      : e === `error`
        ? (0, jsxRuntime.jsx)(Km, { children: r(`LRCLIB сейчас не отвечает`, `LRCLIB doesn't answer now`) })
        : e !== `ready` || !t
          ? (0, jsxRuntime.jsx)(Km, { children: r(`Текста для этой песни нет`, `No words for this song`) })
          : t.instrumental
            ? (0, jsxRuntime.jsx)(Km, { children: r(`Песня без слов`, `No words: an instrumental`) })
            : a
              ? (0, jsxRuntime.jsxs)(`div`, {
                  className: `relative h-full`,
                  children: [
                    (0, jsxRuntime.jsx)(`div`, {
                      ref: o,
                      className: `relative h-[calc(100%-14px)] overflow-hidden [mask-image:linear-gradient(transparent,black_24%,black_76%,transparent)]`,
                      children: (0, jsxRuntime.jsx)(`div`, {
                        ref: s,
                        className: `transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none`,
                        style: { transform: `translateY(${c}px)` },
                        children: n.map((e, t) =>
                          (0, jsxRuntime.jsx)(
                            `div`,
                            {
                              "data-lyrics-now": t === i ? `` : void 0,
                              className: `origin-left py-[3px] text-[13px] leading-snug transition-[opacity,transform,color] duration-300 ${t === i ? `font-semibold text-ink` : `scale-[0.94] text-ink-3 opacity-55`}`,
                              children: e.text || `♪`,
                            },
                            t,
                          ),
                        ),
                      }),
                    }),
                    (0, jsxRuntime.jsx)(qm, {}),
                  ],
                })
              : (0, jsxRuntime.jsxs)(`div`, {
                  className: `relative h-full`,
                  children: [
                    (0, jsxRuntime.jsx)(`div`, {
                      "data-lyrics-static": !0,
                      tabIndex: 0,
                      className: `scroll-none h-[calc(100%-14px)] overflow-y-auto pr-1 text-[12px] leading-snug text-ink-2`,
                      onClick: (e) => e.stopPropagation(),
                      children: [
                        jsxRuntime.jsx('div', {
                          className: 'mb-1 font-medium text-ink-3',
                          children: t.synced.length
                            ? r('Время трека недоступно', 'Track timing unavailable')
                            : r('Текст без синхронизации', 'Unsynced lyrics'),
                        }, 'status'),
                        jsxRuntime.jsx('div', {
                          className: 'whitespace-pre-line [overflow-wrap:anywhere]',
                          children: t.plain || t.synced.map(line => line.text).join('\n'),
                        }, 'text'),
                      ],
                    }),
                    (0, jsxRuntime.jsx)(qm, {}),
                  ],
                })
  );
}
function publishLyricsLineWidth(lineW) {
  $.setState({ lineW });
}
function Ym() {
  let media = useIslandStore((e) => e.media),
    accent = useIslandStore((e) => e.accent),
    streaming = re((e) => e.streaming),
    playing = useIslandStore((e) => e.media?.playing === !0),
    hasCharacter = be(),
    { shelf, time, charge, now } = Vm(),
    { lines, index, status, widths } = zm();
  if (!media) return null;
  return (0, jsxRuntime.jsx)(LyricsMediaPill, {
    media,
    activeIndex: index,
    loading: status === 'loading' || status === 'idle',
    text: index >= 0 ? (lines[index]?.text ?? ``) : ``,
    widths,
    publishLineWidth: publishLyricsLineWidth,
    cover: (0, jsxRuntime.jsx)(kp, { size: 28, radius: 7, showSpectrum: false }),
    lineIcon: (0,jsxRuntime.jsx)(AudioGlyph,{playing:media.playing,readBands:readMeasuredBands,accent}),
    extras: (0, jsxRuntime.jsxs)(ReactRuntime.Fragment, {
      children: [
        (0, jsxRuntime.jsx)(cm, {}), time, charge, now,
        (0, jsxRuntime.jsx)(dm, {}),
        (0, jsxRuntime.jsx)(sm, {}),
        shelf > 0 && (0, jsxRuntime.jsx)(gm, { count: shelf }),
      ],
    }),
    character: hasCharacter
      ? (0, jsxRuntime.jsx)(LiveCharacter, {
          mood: streaming ? `think` : playing ? `music` : void 0,
          accent: streaming ? null : accent,
          width: 52,
          height: 32,
        })
      : null,
  });
}
function Xm(e) {
  let [t, n] = (0, ReactRuntime.useState)(void 0),
    r = useIslandStore((e) => e.media?.app ?? ``);
  return (
    (0, ReactRuntime.useEffect)(() => {
      if (!e) return n(void 0);
      let t = !0,
        r = () =>
          void i
            .playerVolume()
            .then((e) => t && n(e))
            .catch(() => t && n(null));
      r();
      let a = setInterval(r, 2e3);
      return () => {
        ((t = !1), clearInterval(a));
      };
    }, [e, r]),
    [t, n]
  );
}
function Zm() {
  let e = useIslandStore((e) => e.audio),
    t = useIslandStore((e) => e.media !== null),
    [n, a] = (0, ReactRuntime.useState)(`system`),
    o = t && n === `player`,
    [s, c] = Xm(o),
    [l, u] = (0, ReactRuntime.useState)(null),
    [d, f] = (0, ReactRuntime.useState)(null),
    p = (0, ReactRuntime.useRef)(0);
  (0, ReactRuntime.useEffect)(() => u(null), [e?.level, o]);
  let m = o && s === null,
    h = l ?? (o ? s?.level : e?.level) ?? 0,
    g = (o ? s?.muted : e?.muted) ?? !1,
    _ = g || h === 0 ? Tp : h < 0.5 ? Cp : x,
    v = (e) => {
      if (!o) return void i.volumeSet(e);
      i.playerVolumeSet(e).then((t) => c(t ? { level: e, muted: e > 0 ? !1 : (s?.muted ?? !1) } : null));
    },
    y = (e, t = !1) => {
      if (m) return;
      let n = e.currentTarget.getBoundingClientRect(),
        r = Math.min(1, Math.max(0, (e.clientX - n.left) / n.width));
      u(r);
      let i = performance.now();
      (t || i - p.current > (o ? 80 : 30)) && ((p.current = i), v(r));
    },
    b = () => {
      if (!o) return void i.volumeMuteToggle();
      s && (c({ ...s, muted: !s.muted }), i.playerVolumeSet(null, !s.muted));
    },
    C = (e) => {
      if (!o) return void i.volumeStep(e);
      if (!s) return;
      let t = Math.min(1, Math.max(0, s.level + e));
      (c({ ...s, level: t }), i.playerVolumeSet(t));
    };
  return (0, jsxRuntime.jsxs)(`div`, {
    "data-volume-strip": o ? `player` : `system`,
    className: `relative flex h-[38px] shrink-0 items-center gap-2 rounded-xl bg-tile pr-1.5 pl-1`,
    children: [
      (0,jsxRuntime.jsx)(AudioMixer,{}),
      t &&
        (0, jsxRuntime.jsxs)(`div`, {
          className: `flex shrink-0 rounded-lg bg-white/6 p-0.5`,
          role: `group`,
          "aria-label": r(`Чью громкость менять`, `Whose volume to change`),
          children: [
            (0, jsxRuntime.jsx)(`button`, {
              "data-volume-target": `system`,
              title: r(`Громкость компьютера`, `The computer's volume`),
              "aria-pressed": !o,
              onClick: () => a(`system`),
              className: `grid size-6 place-items-center rounded-md ${o ? `text-ink-3 hover:text-ink` : `bg-white/15 text-ink`}`,
              children: (0, jsxRuntime.jsx)(_p, { size: 13 }),
            }),
            (0, jsxRuntime.jsx)(`button`, {
              "data-volume-target": `player`,
              title: r(
                `Громкость самого плеера. У браузера — громкость всего браузера`,
                `The player's own volume. For a browser, that of the whole browser`,
              ),
              "aria-pressed": o,
              onClick: () => a(`player`),
              className: `grid size-6 place-items-center rounded-md ${o ? `bg-white/15 text-ink` : `text-ink-3 hover:text-ink`}`,
              children: (0, jsxRuntime.jsx)(S, { size: 13 }),
            }),
          ],
        }),
      (0, jsxRuntime.jsx)(`button`, {
        title: g ? r(`Включить звук`, `Unmute`) : r(`Выключить звук`, `Mute`),
        disabled: m,
        className: `press grid size-8 shrink-0 place-items-center rounded-lg text-ink-2 hover:text-ink disabled:opacity-40`,
        onClick: b,
        children: (0, jsxRuntime.jsx)(_, { size: 16 }),
      }),
      m
        ? (0, jsxRuntime.jsx)(`span`, {
            "data-volume-lost": !0,
            className: `min-w-0 flex-1 truncate text-[11.5px] text-ink-3`,
            children: r(
              `Звук плеера не найден: он сейчас не играет`,
              `The player's sound isn't found: it plays nothing now`,
            ),
          })
        : (0, jsxRuntime.jsx)(`div`, {
            className: `group relative h-6 min-w-0 flex-1 cursor-pointer py-2.5`,
            onWheel: (e) => C(e.deltaY < 0 ? 0.02 : -0.02),
            onPointerDown: (e) => {
              (e.currentTarget.setPointerCapture(e.pointerId), y(e));
            },
            onPointerMove: (e) => e.buttons & 1 && y(e),
            onPointerUp: (e) => y(e, !0),
            children: (0, jsxRuntime.jsx)(`div`, {
              className: `h-1 overflow-hidden rounded-full bg-white/15 transition-[height] group-hover:h-1.5`,
              children: (0, jsxRuntime.jsx)(`div`, {
                className: `h-full rounded-full ${g ? `bg-white/35` : `bg-white`}`,
                style: { width: `${Math.round(h * 100)}%` },
              }),
            }),
          }),
      !m &&
        (0, jsxRuntime.jsx)(`span`, {
          className: `tabular w-7 shrink-0 text-right text-[11px] text-ink-3`,
          children: o && s === void 0 ? `` : Math.round(h * 100),
        }),
      !o &&
        (0, jsxRuntime.jsxs)(`button`, {
          title: e?.chosen
            ? r(
                `Остров работает с этим устройством: оно выбрано в настройках`,
                `The island works with this device: it is picked in the settings`,
              )
            : r(`Куда идёт звук`, `Output device`),
          onClick: () => {
            if (d) return f(null);
            i.audioDevices().then(f);
          },
          className: `press flex h-7 max-w-[132px] shrink-0 items-center gap-1 rounded-lg bg-white/6 px-2 text-[11px] text-ink-2 hover:bg-white/10 hover:text-ink`,
          children: [
            e?.chosen
              ? (0, jsxRuntime.jsx)(sp, { size: 12, className: `shrink-0` })
              : (0, jsxRuntime.jsx)(_p, { size: 12, className: `shrink-0` }),
            (0, jsxRuntime.jsx)(`span`, {
              className: `truncate`,
              children: e?.device || r(`Устройство`, `Device`),
            }),
            (0, jsxRuntime.jsx)(Ff, { size: 12, className: `shrink-0` }),
          ],
        }),
      (0, jsxRuntime.jsx)(ml, {
        children:
          d &&
          (0, jsxRuntime.jsxs)(od.div, {
            initial: { opacity: 0, y: 6, scale: 0.98 },
            animate: { opacity: 1, y: 0, scale: 1 },
            exit: { opacity: 0, y: 6, scale: 0.98 },
            transition: { duration: 0.14 },
            className: `scroll-thin absolute right-0 bottom-[calc(100%+6px)] z-10 max-h-[172px] w-[260px] overflow-y-auto rounded-xl bg-sheet p-1 shadow-2xl ring-1 ring-white/10`,
            children: [
              e?.chosen &&
                (0, jsxRuntime.jsx)(`div`, {
                  "data-device-note": !0,
                  className: `px-2.5 pt-1.5 pb-1 text-[11px] leading-snug text-ink-3`,
                  children: r(
                    `Громкость острова — у устройства из настроек. Этот список меняет, куда идёт звук в Windows.`,
                    `The island's volume belongs to the device picked in the settings. This list changes where Windows sends sound.`,
                  ),
                }),
              d.map((e) =>
                (0, jsxRuntime.jsxs)(
                  `button`,
                  {
                    className: `flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink hover:bg-white/8`,
                    onClick: () => {
                      (f(null), i.audioSetDefault(e.id));
                    },
                    children: [
                      (0, jsxRuntime.jsx)(`span`, {
                        className: `grid size-4 shrink-0 place-items-center`,
                        children:
                          e.default && (0, jsxRuntime.jsx)(we, { size: 13, className: `text-accent` }),
                      }),
                      (0, jsxRuntime.jsx)(`span`, { className: `min-w-0 flex-1 truncate`, children: e.name }),
                      e.chosen && (0, jsxRuntime.jsx)(sp, { size: 12, className: `shrink-0 text-ink-3` }),
                    ],
                  },
                  e.id,
                ),
              ),
              d.length === 0 &&
                (0, jsxRuntime.jsx)(`div`, {
                  className: `px-2.5 py-2 text-[12px] text-ink-3`,
                  children: r(`Устройства не найдены`, `No devices found`),
                }),
            ],
          }),
      }),
    ],
  });
}
function Qm() {
  let [e, t] = (0, ReactRuntime.useState)([]),
    n = useIslandStore((e) => e.setTab),
    a = useIslandStore((e) => e.settings?.pasteOnClick ?? !0);
  (0, ReactRuntime.useEffect)(() => {
    let e = () => void i.clipList(``).then((e) => t(e.slice(0, 3)));
    return (e(), window.addEventListener(Pp, e), () => window.removeEventListener(Pp, e));
  }, []);
  let o = (e, t) => Lp(e, a && !t.shiftKey);
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl bg-tile p-2`,
    children: [
      (0, jsxRuntime.jsxs)(`button`, {
        onClick: () => n(`clipboard`),
        className: `flex items-center justify-between px-1.5 pt-0.5 pb-1.5 text-[11px] font-semibold tracking-wider text-ink-3 uppercase hover:text-ink-2`,
        children: [r(`Недавно скопировано`, `Recently copied`), (0, jsxRuntime.jsx)(Lf, { size: 14 })],
      }),
      e.length === 0 &&
        (0, jsxRuntime.jsx)(`div`, {
          className: `grid flex-1 place-items-center px-6 text-center text-[12px] text-ink-3`,
          children: r(
            `Скопируй что-нибудь — здесь появятся последние записи, а сверху будет плеер, когда включишь музыку`,
            `Copy something and your latest items show up here; the player appears above once music is playing`,
          ),
        }),
      e.map((e) =>
        (0, jsxRuntime.jsxs)(
          `div`,
          {
            role: `button`,
            onClick: (t) => o(e, t),
            className: `press group flex h-[42px] cursor-pointer items-center gap-2.5 rounded-xl px-2 text-left hover:bg-tile-hover`,
            children: [
              (0, jsxRuntime.jsx)(Rp, { clip: e, className: `h-7 w-10 rounded-md` }),
              (0, jsxRuntime.jsx)(`span`, {
                className: `min-w-0 flex-1 truncate text-[12.5px] text-ink`,
                children: zp(e).replace(/\s+/g, ` `),
              }),
              (0, jsxRuntime.jsx)(`span`, {
                className: `shrink-0 text-[10.5px] text-ink-3 ${Dp(e) ? `group-hover:hidden` : ``}`,
                children: xe(e.createdAt),
              }),
              Dp(e) &&
                (0, jsxRuntime.jsx)(`button`, {
                  "data-clip-open": !0,
                  title:
                    e.kind === `video`
                      ? r(`Открыть запись`, `Open the recording`)
                      : r(`Открыть картинку`, `Open the picture`),
                  onClick: (t) => {
                    (t.stopPropagation(), Fp(e));
                  },
                  className: `press hidden size-7 shrink-0 place-items-center rounded-lg text-ink-3 group-hover:grid hover:bg-white/10 hover:text-ink`,
                  children: (0, jsxRuntime.jsx)($f, { size: 14 }),
                }),
            ],
          },
          e.id,
        ),
      ),
    ],
  });
}
function $m({ appId: e, name: t }) {
  let [n, a] = (0, ReactRuntime.useState)(!1),
    [o, s] = (0, ReactRuntime.useState)(t);
  if (!n)
    return (0, jsxRuntime.jsx)(`button`, {
      title: r(`Переименовать плеер`, `Rename the player`),
      onClick: () => {
        (s(t), a(!0), i.takeFocus());
      },
      className: `max-w-full truncate text-left text-[10.5px] font-semibold tracking-wider text-ink-3 uppercase hover:text-ink-2`,
      children: t,
    });
  let c = () => {
    (a(!1), o.trim() !== t && i.mediaRename(e, o.trim()));
  };
  return (0, jsxRuntime.jsx)(`input`, {
    autoFocus: !0,
    value: o,
    onChange: (e) => s(e.target.value),
    onBlur: c,
    onKeyDown: (e) => {
      (e.key === `Enter` && c(), e.key === `Escape` && a(!1));
    },
    placeholder: r(`Название плеера`, `Player name`),
    className: `h-5 w-full rounded bg-white/10 px-1.5 text-[11px] font-semibold text-ink outline-none`,
  });
}
function eh({onClose}) { return (0, jsxRuntime.jsx)(MediaSourcePicker, {onClose}); }

function th() {
  let e = useIslandStore((e) => e.settings?.homePlayer ?? `soft`);
  return e === `compact` ? (0, jsxRuntime.jsx)(HomePlayer, {}) : (0, jsxRuntime.jsx)(rh, { look: e });
}
function nh({ cover: e, narrow: t }) {
  let n = `radial-gradient(closest-side, #000 22%, rgba(0,0,0,0.6) 50%, transparent 86%)`,
    [r, i, a] = t ? [360, 92, 104] : [560, 112, 124],
    o = (t) =>
      (0, jsxRuntime.jsx)(`img`, {
        src: e,
        alt: ``,
        draggable: !1,
        className: `absolute top-1/2 left-1/2 max-w-none -scale-x-100 object-cover`,
        style: {
          width: a,
          height: a,
          translate: `calc(-50% + ${t}px) -50%`,
          filter: `blur(20px) saturate(1.6) brightness(1.1)`,
        },
      });
  return (0, jsxRuntime.jsxs)(`div`, {
    "data-home-mirror": !0,
    className: `pointer-events-none absolute -top-[25px] left-1/2 -z-10 h-[170px] -translate-x-1/2`,
    style: { width: r, maskImage: n, WebkitMaskImage: n, transform: `translateZ(0)`, contain: `strict` },
    children: [o(-i), o(i)],
  });
}
function rh({ look: e }) {
  let t = useIslandStore((e) => e.media),
    n = useIslandStore((e) => e.cover),
    i = useIslandStore((e) => e.accent),
    [a, o] = (0, ReactRuntime.useState)(!1),
    s = usePlaybackPosition(t),
    { pos: c } = s,
    l = i ?? `var(--color-ink)`,
    u = useIslandStore((e) => e.settings?.lyrics === !0 && e.settings.lyricsInHome !== !1),
    d = $((e) => e.status === `ready` && !!e.lyrics && !e.lyrics.instrumental),
    f = u,
    p = e === `fill` && !!n,
    m = e === `soft` && !!n,
    h =
      m && i
        ? `0 8px 30px color-mix(in srgb, ${i} 55%, transparent)`
        : `0 14px 34px rgba(0,0,0,0.5), 0 3px 10px rgba(0,0,0,0.3)`;
  return (0, jsxRuntime.jsxs)(`div`, {
    "data-home-player": e,
    className: `relative flex min-h-0 flex-1 overflow-hidden rounded-2xl bg-tile`,
    children: [
      p
        ? (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
            children: [
              (0, jsxRuntime.jsx)(`img`, {
                src: n,
                alt: ``,
                draggable: !1,
                className: `pointer-events-none absolute -inset-10 size-[calc(100%+80px)] max-w-none object-cover opacity-85 blur-2xl saturate-150`,
              }),
              (0, jsxRuntime.jsx)(`div`, {
                className: `pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 to-black/55`,
              }),
            ],
          })
        : m
          ? null
          : (0, jsxRuntime.jsx)(`div`, {
              className: `pointer-events-none absolute -top-16 -left-10 size-56 rounded-full opacity-30 blur-3xl transition-colors duration-700`,
              style: { background: l },
            }),
      (0, jsxRuntime.jsxs)(`div`, {
        className: `relative isolate flex min-w-0 flex-1 flex-col px-3.5 pt-3 pb-2.5`,
        children: [
          m && (0, jsxRuntime.jsx)(nh, { cover: n, narrow: f }),
          t.sources > 1 &&
            !a &&
            (0, jsxRuntime.jsxs)(`button`, {
              "data-media-choose": !0,
              title: r(
                `Играет не один плеер: выбрать, какой показывать`,
                `More than one player: choose which to show`,
              ),
              onClick: () => o(!0),
              className: `press tabular absolute top-2 right-2 z-10 flex h-6 items-center gap-1 rounded-full bg-white/10 px-2 text-[10.5px] font-semibold text-ink-2 hover:bg-white/16 hover:text-ink`,
              children: [(0, jsxRuntime.jsx)(qf, { size: 12 }), t.sources],
            }),
          (0, jsxRuntime.jsx)(`div`, {
            className: `relative flex h-[96px] shrink-0 items-center justify-center`,
            children: (0, jsxRuntime.jsx)(`div`, {
              className: `relative rounded-[14px]`,
              style: { boxShadow: h },
              children: (0, jsxRuntime.jsx)(kp, { size: 96, radius: 14 }),
            }),
          }),
          (0, jsxRuntime.jsx)(`div`, {
            className: `mt-2 truncate text-center text-[15px] leading-tight font-semibold text-ink`,
            children: t.title || r(`Без названия`, `Untitled`),
          }),
          (0, jsxRuntime.jsx)(`div`, {
            className: `truncate text-center text-[12.5px] text-ink-2`,
            children: t.artist,
          }),
          (0, jsxRuntime.jsxs)(`div`, {
            className: `mt-auto`,
            children: [
              t.durationMs > 0 && (0, jsxRuntime.jsx)(Am, { seek: s, tint: p ? `var(--color-ink)` : l }),
              (0, jsxRuntime.jsxs)(`div`, {
                className: `flex items-center`,
                children: [
                  (0, jsxRuntime.jsx)(`span`, {
                    className: `tabular w-10 text-[10.5px] text-ink-3`,
                    children: t.durationMs > 0 ? T(c) : ``,
                  }),
                  (0, jsxRuntime.jsx)(`div`, {
                    className: `flex flex-1 items-center justify-center gap-5`,
                    children: (0, jsxRuntime.jsx)(ih, { playing: t.playing }),
                  }),
                  (0, jsxRuntime.jsx)(`span`, {
                    className: `tabular w-10 text-right text-[10.5px] text-ink-3`,
                    children: t.durationMs > 0 ? T(t.durationMs) : ``,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      f &&
        (0, jsxRuntime.jsx)(`div`, {
          "data-home-lyrics": !0,
          className: `rise-in relative my-2 w-[150px] shrink-0 border-l border-white/[0.08] pr-2 pl-3`,
          children: (0, jsxRuntime.jsx)(LyricsPanel, {}),
        }),
      a && (0, jsxRuntime.jsx)(eh, { onClose: () => o(!1) }),
    ],
  });
}
function ih({ playing: e }) {
  return (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
    children: [
      (0, jsxRuntime.jsx)(`button`, {
        className: `press text-ink-2 hover:text-ink`,
        onClick: () => void i.mediaControl(`prev`),
        children: (0, jsxRuntime.jsx)(pp, { size: 18, fill: `currentColor` }),
      }),
      (0, jsxRuntime.jsx)(`button`, {
        "data-media-toggle": !0,
        className: `press grid size-9 place-items-center rounded-full bg-white text-black`,
        onClick: togglePlayback,
        children: e
          ? (0, jsxRuntime.jsx)(rp, { size: 18, fill: `currentColor` })
          : (0, jsxRuntime.jsx)(lp, { size: 18, fill: `currentColor`, className: `ml-0.5` }),
      }),
      (0, jsxRuntime.jsx)(`button`, {
        className: `press text-ink-2 hover:text-ink`,
        onClick: () => void i.mediaControl(`next`),
        children: (0, jsxRuntime.jsx)(hp, { size: 18, fill: `currentColor` }),
      }),
    ],
  });
}
function HomePlayer() {
  let e = useIslandStore((e) => e.media),
    t = useIslandStore((e) => e.accent),
    [n, a] = (0, ReactRuntime.useState)(!1),
    o = usePlaybackPosition(e),
    { pos: s } = o,
    c = t ?? `var(--color-ink)`,
    l = useIslandStore((e) => e.settings?.lyrics === !0 && e.settings.lyricsInHome !== !1),
    u = $((e) => e.status === `ready` && !!e.lyrics && !e.lyrics.instrumental),
    d = l;
  return (0, jsxRuntime.jsxs)(`div`, {
    className: `relative flex min-h-0 flex-1 gap-3.5 overflow-hidden rounded-2xl bg-tile p-3`,
    children: [
      (0, jsxRuntime.jsx)(`div`, {
        className: `pointer-events-none absolute -top-16 -left-10 size-56 rounded-full opacity-30 blur-3xl transition-colors duration-700`,
        style: { background: c },
      }),
      n && (0, jsxRuntime.jsx)(eh, { onClose: () => a(!1) }),
      (0, jsxRuntime.jsx)(kp, {
        size: d ? 64 : 88,
        radius: d ? 12 : 14,
        className: `relative shadow-lg shadow-neutral-950/40`,
      }),
      (0, jsxRuntime.jsxs)(`div`, {
        className: `relative flex min-w-0 flex-1 flex-col`,
        children: [
          (0, jsxRuntime.jsxs)(`div`, {
            className: `flex min-w-0 items-center gap-1`,
            children: [
              (0, jsxRuntime.jsx)(`div`, {
                className: `min-w-0 flex-1`,
                children: (0, jsxRuntime.jsx)($m, { appId: e.app, name: e.appName || de(e.app) }),
              }),
              e.sources > 1 &&
                (0, jsxRuntime.jsxs)(`button`, {
                  "data-media-choose": !0,
                  title: r(
                    `Играет не один плеер: выбрать, какой показывать`,
                    `More than one player: choose which to show`,
                  ),
                  onClick: () => a(!0),
                  className: `press tabular -mt-1 -mr-1 flex h-6 shrink-0 items-center gap-1 rounded-full bg-white/8 px-2 text-[10.5px] font-semibold text-ink-2 hover:bg-white/14 hover:text-ink`,
                  children: [(0, jsxRuntime.jsx)(qf, { size: 12 }), e.sources],
                }),
            ],
          }),
          (0, jsxRuntime.jsx)(`div`, {
            className: `truncate text-[15px] leading-tight font-semibold text-ink`,
            children: e.title || r(`Без названия`, `Untitled`),
          }),
          (0, jsxRuntime.jsx)(`div`, { className: `truncate text-[12.5px] text-ink-2`, children: e.artist }),
          (0, jsxRuntime.jsxs)(`div`, {
            className: `mt-auto`,
            children: [
              e.durationMs > 0 &&
                (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
                  children: [
                    (0, jsxRuntime.jsx)(Am, { seek: o, tint: c }),
                    (0, jsxRuntime.jsxs)(`div`, {
                      className: `tabular flex justify-between text-[10.5px] text-ink-3`,
                      children: [
                        (0, jsxRuntime.jsx)(`span`, { children: T(s) }),
                        (0, jsxRuntime.jsxs)(`span`, { children: [`-`, T(e.durationMs - s)] }),
                      ],
                    }),
                  ],
                }),
              (0, jsxRuntime.jsxs)(`div`, {
                className: `mt-0.5 flex items-center justify-center gap-5`,
                children: [
                  (0, jsxRuntime.jsx)(`button`, {
                    className: `press text-ink-2 hover:text-ink`,
                    onClick: () => void i.mediaControl(`prev`),
                    children: (0, jsxRuntime.jsx)(pp, { size: 18, fill: `currentColor` }),
                  }),
                  (0, jsxRuntime.jsx)(`button`, {
                    "data-media-toggle": !0,
                    className: `press grid size-9 place-items-center rounded-full bg-white text-black`,
                    onClick: togglePlayback,
                    children: e.playing
                      ? (0, jsxRuntime.jsx)(rp, { size: 18, fill: `currentColor` })
                      : (0, jsxRuntime.jsx)(lp, { size: 18, fill: `currentColor`, className: `ml-0.5` }),
                  }),
                  (0, jsxRuntime.jsx)(`button`, {
                    className: `press text-ink-2 hover:text-ink`,
                    onClick: () => void i.mediaControl(`next`),
                    children: (0, jsxRuntime.jsx)(hp, { size: 18, fill: `currentColor` }),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      d &&
        (0, jsxRuntime.jsx)(`div`, {
          "data-home-lyrics": !0,
          className: `rise-in relative -my-1 w-[150px] shrink-0 border-l border-white/[0.08] pl-3`,
          children: (0, jsxRuntime.jsx)(LyricsPanel, {}),
        }),
    ],
  });
}
function oh({
  icon: e,
  label: t,
  accel: n,
  onClick: r,
  pro: a = !1,
  folder: o,
  tall: s = !1,
  mark: c,
  span: l = 1,
}) {
  let u = useIslandStore((e) => a && !e.license.pro);
  return (0, jsxRuntime.jsxs)(`button`, {
    "data-home-tile": c,
    style: l > 1 ? { gridColumn: `span ${l}` } : void 0,
    onClick: r,
    title: n ? `${t} · ${n}` : t,
    className: `press group relative flex min-h-0 rounded-xl bg-tile hover:bg-tile-hover ${s ? `flex-col items-center justify-center gap-2 px-2.5 py-2 text-center` : `items-center gap-2 px-3 py-1.5 text-left`}`,
    children: [
      o &&
        !u &&
        (0, jsxRuntime.jsx)(`span`, {
          role: `button`,
          title: o.title,
          onClick: (e) => {
            (e.stopPropagation(), useIslandStore.getState().close(), i.openCaptures(o.kind));
          },
          className: `press absolute top-1.5 right-1.5 z-10 grid size-5 place-items-center rounded-md bg-white/10 text-ink-2 opacity-0 transition-all group-hover:opacity-100 hover:bg-white/20 hover:text-ink`,
          children: (0, jsxRuntime.jsx)(Vf, { size: 11 }),
        }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `shrink-0 text-ink-2 ${s ? `[&>svg]:size-[22px]` : ``}`,
        children: e,
      }),
      (0, jsxRuntime.jsx)(`span`, {
        "data-home-tile-label": !0,
        className: `line-clamp-2 min-w-0 leading-tight font-medium text-ink ${s ? `text-[12.5px]` : `flex-1 text-[11.5px]`}`,
        children: t,
      }),
      u &&
        (0, jsxRuntime.jsx)(`span`, {
          className: `absolute top-1 right-1.5 rounded bg-[#8ea2ff]/20 px-1 text-[9px] leading-[13px] font-semibold text-accent-ink`,
          children: `Pro`,
        }),
    ],
  });
}
function sh({ tall: e = !1, span: t = 1 }) {
  let n = useIslandStore((e) => e.settings?.hotkeyRecord),
    a = useIslandStore((e) => e.recording);
  if ((Mp(a !== null, 500), !a))
    return (0, jsxRuntime.jsx)(oh, {
      mark: `record`,
      tall: e,
      span: t,
      icon: (0, jsxRuntime.jsx)(ee, { size: 17 }),
      label: r(`Запись экрана`, `Record screen`),
      accel: n,
      pro: !0,
      folder: { title: r(`Папка с записями экрана`, `Screen recordings folder`), kind: `recordings` },
      onClick: () => {
        (useIslandStore.getState().close(), Pm(() => void i.recordStart()));
      },
    });
  let o = r(`Остановить запись`, `Stop recording`);
  return (0, jsxRuntime.jsxs)(`button`, {
    "data-record-stop": !0,
    onClick: () => {
      (useIslandStore.getState().close(), i.recordStop());
    },
    title: n ? `${o} · ${n}` : o,
    style: t > 1 ? { gridColumn: `span ${t}` } : void 0,
    className: `press relative flex min-h-0 items-center gap-2 rounded-xl bg-[#ff453a]/20 px-3 py-1.5 text-left hover:bg-[#ff453a]/30 ${e ? `justify-center` : ``}`,
    children: [
      (0, jsxRuntime.jsx)(`span`, {
        className: `shrink-0 text-[#ff453a]`,
        children: (0, jsxRuntime.jsx)(Te, { size: 15, fill: `currentColor` }),
      }),
      (0, jsxRuntime.jsxs)(`span`, {
        className: `text-[11.5px] leading-tight font-medium text-ink`,
        children: [
          r(`Стоп`, `Stop`),
          (0, jsxRuntime.jsx)(`span`, {
            className: `tabular block text-[10.5px] text-rec-ink`,
            children: T(Date.now() - a.startedAt),
          }),
        ],
      }),
    ],
  });
}
function ch() {
  let e = useIslandStore.getState();
  (i.clipCurrentText().then((t) => {
    if (!t)
      return e.pushPeek({
        kind: `error`,
        message: r(`В буфере нет текста`, `There's no text on the clipboard`),
      });
    i.clipSetText(t).then(() =>
      e.pushPeek({
        kind: `done`,
        label: r(`Оформление убрано, в буфере чистый текст`, `Formatting removed, plain text copied`),
      }),
    );
  }),
    e.close());
}
function lh({ item: e, small: t = !1 }) {
  let [broken, setBroken] = (0, ReactRuntime.useState)(!1);
  (0, ReactRuntime.useEffect)(() => {
    setBroken(!1);
  }, [e.icon]);
  return e.icon && !broken
    ? (0, jsxRuntime.jsx)(`img`, {
        src: e.icon,
        alt: ``,
        draggable: !1,
        onError: () => setBroken(!0),
        className: `wi-launcher-icon ${t ? `size-[15px]` : `size-8`}`,
      })
    : fe(e.path)
      ? (0, jsxRuntime.jsx)(Uf, { size: t ? 11 : 20, className: `text-accent-ink` })
      : (0, jsxRuntime.jsx)(`span`, {
          className: `font-semibold text-ink-2 ${t ? `text-[9px]` : `text-[15px]`}`,
          children: e.name.slice(0, 1),
        });
}
function uh(e, t, event) {
  (i
    .launcherLaunch(e.id, Boolean(event?.shiftKey))
    .catch((e) => useIslandStore.getState().pushPeek({ kind: `error`, message: String(e) })),
    t && !matchMedia(`(prefers-reduced-motion: reduce)`).matches
      ? (t.animate(
          [
            { transform: `scale(1)` },
            { transform: `scale(0.84)` },
            { transform: `scale(1.07)` },
            { transform: `scale(1)` },
          ],
          { duration: 300, easing: `cubic-bezier(0.3, 1.4, 0.5, 1)` },
        ),
        setTimeout(() => useIslandStore.getState().close(), 170))
      : useIslandStore.getState().close());
}
function dh(e) {
  if (!fe(e)) return !1;
  let t = /^https?:\/\/([^/?#:@]+)/i.exec(e);
  return t ? t[1] === `localhost` || /\.[\p{L}]{2,}$/u.test(t[1]) : !/^https?:/i.test(e);
}
var fh = 6;
function Launcher() {
  let e = useIslandStore((e) => e.launcher),
    [t, n] = (0, ReactRuntime.useState)([]),
    [a, o] = (0, ReactRuntime.useState)(null),
    [s, c] = (0, ReactRuntime.useState)(null),
    [l, u] = (0, ReactRuntime.useState)(null),
    [d, f] = (0, ReactRuntime.useState)(null),
    [p, m] = (0, ReactRuntime.useState)(null),
    [addPickerOpen, setAddPickerOpen] = (0, ReactRuntime.useState)(false),
    [ctxMenu, setCtxMenu] = (0, ReactRuntime.useState)(null),
    [renamingItem, setRenamingItem] = (0, ReactRuntime.useState)(null),
    [renameDraft, setRenameDraft] = (0, ReactRuntime.useState)(``),
    h = (0, ReactRuntime.useRef)(null),
    g = (0, ReactRuntime.useRef)(!1),
    _ = (0, ReactRuntime.useRef)(!1),
    v = (0, ReactRuntime.useRef)(null),
    rowRef = (0, ReactRuntime.useRef)(null),
    y = (0, ReactRuntime.useRef)(null),
    b = (0, ReactRuntime.useRef)(null),
    linkInput = (0, ReactRuntime.useRef)(null),
    x = () => {
      let e = v.current;
      if (!e) return;
      let t = (t, n) => {
          if (!t || !n) return;
          let [r, i] = [e.getBoundingClientRect(), n.getBoundingClientRect()],
            a = Math.min(
              Math.max(i.left + i.width / 2 - r.left - t.offsetWidth / 2, 0),
              Math.max(r.width - t.offsetWidth, 0),
            );
          t.style.left = `${Math.round(a)}px`;
        },
        n = y.current;
      n &&
        t(
          n,
          [...e.querySelectorAll(`[data-launcher-slot]`)].find(
            (e) => e.dataset.launcherSlot === `group:${n.dataset.launcherGroup}`,
          ),
        );
      let r = b.current?.dataset.launcherEdit;
      t(
        b.current,
        (r && e.querySelector(`[data-launcher-slot="item:${r}"]`)) || e.querySelector(`[data-launcher-plus]`),
      );
    };
  (0, ReactRuntime.useLayoutEffect)(x);
  const openLinkId = p ? p.id : undefined;
  ReactRuntime.useEffect(() => {
    if (openLinkId === undefined) return;
    return focusInputAfterActivation(() => {
      const active = document.activeElement;
      return active instanceof HTMLElement && b.current?.contains(active) ? active : linkInput.current;
    }, () => i.takeFocus());
  }, [openLinkId]);
  let S = p?.auto ? launcherWebsiteUrl(p.link) : null;
  ((0, ReactRuntime.useEffect)(() => {
    if (!S || !dh(S)) {
      m((e) => (e?.looking ? { ...e, looking: !1 } : e));
      return;
    }
    let e = !1;
    m((e) => e && { ...e, looking: !0 });
    let t = setTimeout(() => {
      i.launcherLinkIcon(S)
        .catch(() => null)
        .then((t) => {
          e || m((e) => (e && e.auto && launcherWebsiteUrl(e.link) === S ? { ...e, picture: t, looking: !1 } : e));
        });
    }, 700);
    return () => {
      ((e = !0), clearTimeout(t));
    };
  }, [S]),
    (0, ReactRuntime.useEffect)(
      () => (
        i
          .launcherGroupsGet()
          .then((e) => n(vm(e)))
          .catch(() => {})
          .finally(() => {
            _.current = !0;
          }),
        () => useIslandStore.getState().setHoldOpen(!1)
      ),
      [],
    ));
  let C = (e) => {
      if (!_.current) return;
      let t = xm(e, useIslandStore.getState().launcher);
      (n(t), i.launcherGroupsSet(ym(t)).catch(() => {}));
    },
    ee = Sm(e, t),
    te = a === null ? null : ee.find((e) => e.kind === `group` && e.group.id === a),
    w = te && te.kind === `group` ? te : null,
    ne = (clientX, clientY, draggedId) => {
      let rowEl = rowRef.current;
      if (rowEl) {
        let rowBox = rowEl.getBoundingClientRect();
        if (clientY >= rowBox.top - 24 && clientY <= rowBox.bottom + 24 && clientX >= rowBox.left - 24 && clientX <= rowBox.right + 24) {
          let slots = [...rowEl.querySelectorAll(`[data-launcher-slot]`)];
          let items = [];
          for (let el of slots) {
            let slot = el.dataset.launcherSlot;
            if (!slot || slot === `row:` || slot === `item:${draggedId}`) continue;
            let box = el.getBoundingClientRect();
            if (slot.startsWith(`group:`)) {
              if (clientX >= box.left && clientX <= box.right && clientY >= box.top - 10 && clientY <= box.bottom + 10) {
                return slot;
              }
            } else if (slot.startsWith(`item:`)) {
              items.push({ slot, box });
            }
          }
          // Check center drop onto another item first (creates a group)
          for (let it of items) {
            let ratio = it.box.width > 0 ? (clientX - it.box.left) / it.box.width : 0.5;
            if (ratio >= 0.24 && ratio <= 0.76 && clientY >= it.box.top - 12 && clientY <= it.box.bottom + 12) {
              return it.slot;
            }
          }
          // Otherwise always snap cleanly to the nearest reorder boundary (even in gaps or row edges!)
          if (items.length > 0) {
            let best = null;
            let bestDist = Infinity;
            for (let it of items) {
              let cx = it.box.left + it.box.width / 2;
              let dist = Math.abs(clientX - cx);
              if (dist < bestDist) {
                bestDist = dist;
                best = it;
              }
            }
            if (best) {
              let cx = best.box.left + best.box.width / 2;
              return clientX < cx ? `${best.slot}:before` : `${best.slot}:after`;
            }
          }
        }
      }
      for (let r of document.elementsFromPoint(clientX, clientY)) {
        let slot = r.dataset?.launcherSlot;
        if (slot && slot !== `item:${draggedId}`) return slot;
      }
      return null;
    },
    moveItemOrder = (itemId, delta) => {
      let current = useIslandStore.getState().launcher;
      let idx = current.findIndex((x) => String(x.id) === String(itemId));
      if (idx < 0) return;
      let nextIdx = Math.max(0, Math.min(current.length - 1, idx + delta));
      if (nextIdx === idx) return;
      let copy = [...current];
      let [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      useIslandStore.setState({ launcher: copy });
      void i.launcherReorder(copy.map((x) => String(x.id))).catch(() => {});
    },
    re = (e, t) => {
      if (e.button === 0) {
        ((g.current = !1), (h.current = { item: t, x: e.clientX, y: e.clientY }));
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      }
    },
    ie = (e) => {
      let t = h.current;
      if (t) {
        if (!g.current) {
          if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < fh) return;
          ((g.current = !0), useIslandStore.getState().setHoldOpen(!0));
        }
        c({ item: t.item, x: e.clientX, y: e.clientY, over: ne(e.clientX, e.clientY, t.item.id) });
      }
    },
    ae = (e) => {
      let n = h.current;
      if (((h.current = null), !n || !g.current)) return;
      (useIslandStore.getState().setHoldOpen(!1), c(null));
      let hit = ne(e.clientX, e.clientY, n.item.id);
      if (!hit) return;
      let parts = hit.split(`:`);
      let a = parts[0],
        o = parts[1],
        edge = parts[2];
      if (a === `item` && (edge === `before` || edge === `after`)) {
        let current = useIslandStore.getState().launcher;
        let draggedId = String(n.item.id);
        let without = current.filter((x) => String(x.id) !== draggedId);
        let targetIdx = without.findIndex((x) => String(x.id) === String(o));
        if (targetIdx >= 0) {
          let insertAt = edge === `after` ? targetIdx + 1 : targetIdx;
          without.splice(insertAt, 0, n.item);
          useIslandStore.setState({ launcher: without });
          void i.launcherReorder(without.map((x) => String(x.id))).catch(() => {});
        }
        return;
      }
      a === `group`
        ? C(Tm(t, o, n.item.id))
        : a === `item`
          ? (() => {
              let targetItem = useIslandStore.getState().launcher.find((x) => sameLauncherId(x.id, o));
              targetItem &&
                C(wm(t, n.item.id, targetItem.id, r(`Группа`, `Group`), `g${Date.now().toString(36)}`));
            })()
          : a === `row` && C(Em(t, n.item.id));
    },
    oe = () => {
      ((h.current = null), g.current && useIslandStore.getState().setHoldOpen(!1), c(null));
    },
    se = (e, t, ev) => {
      g.current || uh(e, t, ev);
    },
    T = (e) => ({
      onPointerDown: (t) => re(t, e),
      onPointerMove: ie,
      onPointerUp: ae,
      onPointerCancel: oe,
      onClick: (t) => se(e, t.currentTarget),
    }),
    ce = () => {
      setAddPickerOpen(false);
      m(null);
      useIslandStore.getState().setHoldOpen(false);
    },
    closeAddPicker = () => {
      ce();
      v.current?.querySelector('[data-launcher-plus]')?.focus({ preventScroll: true });
    },
    le = () => {
      if (!p || !p.link.trim() || p.saving) return;
      const link = launcherWebsiteUrl(p.link);
      if (!link) {
        m({ ...p, bad: r('Введи адрес сайта, например example.com.', 'Enter a website address, for example example.com.') });
        linkInput.current?.focus({ preventScroll: true });
        return;
      }
      let e = p,
        t = e.auto
          ? { kind: `auto` }
          : e.picture === null
            ? { kind: `plain` }
            : e.picture === e.had
              ? { kind: `keep` }
              : { kind: `picture`, data: e.picture };
      (m({ ...e, saving: !0, bad: null }),
        (e.id === null ? i.launcherAddLink(link, e.name, t) : i.launcherEditLink(e.id, link, e.name, t))
          .then((e) => {
            (useIslandStore.setState({ launcher: e }), ce());
          })
          .catch((e) => m((t) => t && { ...t, saving: !1, bad: String(e) })));
    },
    ue = (link = '') => ({
      id: null,
      link,
      name: ``,
      bad: null,
      auto: !0,
      picture: null,
      had: null,
      looking: !1,
      saving: !1,
    }),
    de = (ev, item) => {
      ev.preventDefault();
      ev.stopPropagation();
      o(null);
      if (p || addPickerOpen) ce();
      let wrapBox = v.current?.getBoundingClientRect();
      let menuW = 192;
      let maxLeft = wrapBox ? Math.max(4, wrapBox.width - menuW - 4) : 8;
      let left = wrapBox ? Math.max(4, Math.min(maxLeft, ev.clientX - wrapBox.left - 80)) : 8;
      setCtxMenu({ item, left });
    },
    openLinkEditor = (item) => {
      if (!fe(item.path)) return;
      useIslandStore.getState().setHoldOpen(!0);
      o(null);
      setCtxMenu(null);
      setAddPickerOpen(false);
      m({
        id: item.id,
        link: item.path,
        name: item.name,
        bad: null,
        auto: !1,
        picture: item.icon,
        had: item.icon,
        looking: !1,
        saving: !1,
      });
    },
    pe = () => {
      (useIslandStore.setState({ asking: !0 }),
        i
          .launcherPickIcon()
          .then((e) => {
            e && m((t) => t && { ...t, auto: !1, picture: e, bad: null });
          })
          .catch((e) => m((t) => t && { ...t, bad: String(e) }))
          .finally(() => useIslandStore.setState({ asking: !1 })));
    },
    me = (e) => {
      if (e.nativeEvent.isComposing || handleLauncherPaste(e, e.currentTarget)) return;
      (e.key === `Enter` && le(), e.key === `Escape` && (e.stopPropagation(), ce()));
    },
    he = `h-8 rounded-lg bg-white/[0.07] px-2.5 text-[12px] text-ink outline-none placeholder:text-ink-3 focus:bg-white/[0.11]`,
    ge = `press grid size-[46px] shrink-0 touch-none place-items-center rounded-xl hover:bg-tile-hover`,
    _e = `bg-white/16 ring-1 ring-white/40`;
  return (0, jsxRuntime.jsxs)(`div`, {
    ref: v,
    "data-launcher": !0,
    className: `relative col-span-2`,
    children: [
      w &&
        (0, jsxRuntime.jsxs)(`div`, {
          ref: y,
          "data-launcher-group": w.group.id,
          className: `absolute bottom-[calc(100%+6px)] z-10 max-w-full rounded-2xl bg-sheet p-2 shadow-2xl ring-1 ring-white/10`,
          children: [
            (0, jsxRuntime.jsxs)(`div`, {
              className: `flex items-center gap-1 pb-1 pl-1.5`,
              children: [
                d === w.group.id
                  ? (0, jsxRuntime.jsx)(`input`, {
                      autoFocus: !0,
                      defaultValue: w.group.name,
                      maxLength: 24,
                      spellCheck: !1,
                      onBlur: (e) => {
                        (C(Om(t, w.group.id, e.target.value)), f(null));
                      },
                      onKeyDown: (e) => {
                        (e.key === `Enter` || e.key === `Escape`) &&
                          (e.stopPropagation(), e.currentTarget.blur());
                      },
                      className: `h-6 min-w-0 flex-1 rounded-md bg-white/[0.08] px-1.5 text-[12px] font-semibold text-ink outline-none`,
                    })
                  : (0, jsxRuntime.jsx)(`button`, {
                      title: r(`Переименовать группу`, `Rename the group`),
                      onClick: () => {
                        (i.takeFocus(), f(w.group.id));
                      },
                      className: `min-w-0 flex-1 truncate rounded-md px-0 text-left text-[12px] font-semibold text-ink-2 hover:text-ink`,
                      children: w.group.name || r(`Группа`, `Group`),
                    }),
                (0, jsxRuntime.jsx)(`button`, {
                  title: r(
                    `Разгруппировать: ярлыки вернутся в ряд`,
                    `Ungroup: the shortcuts go back into the row`,
                  ),
                  onClick: () => {
                    (C(Dm(t, w.group.id)), o(null));
                  },
                  className: `press grid size-6 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-white/8 hover:text-ink`,
                  children: (0, jsxRuntime.jsx)(xp, { size: 13 }),
                }),
                (0, jsxRuntime.jsx)(`button`, {
                  title: r(`Закрыть`, `Close`),
                  onClick: () => o(null),
                  className: `press grid size-6 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-white/8 hover:text-ink`,
                  children: (0, jsxRuntime.jsx)(Ee, { size: 13 }),
                }),
              ],
            }),
            (0, jsxRuntime.jsx)(`div`, {
              className: `scroll-thin flex max-h-[154px] max-w-[420px] flex-wrap gap-1 overflow-y-auto pt-1 pr-1`,
              children: w.items.map((e) =>
                (0, jsxRuntime.jsxs)(
                  `div`,
                  {
                    className: `relative`,
                    onMouseEnter: () => u(e.id),
                    onMouseLeave: () => u(null),
                    children: [
                      (0, jsxRuntime.jsx)(`button`, {
                        title: e.name,
                        className: ge,
                        onClick: (t) => uh(e, t.currentTarget, t),
                        onContextMenu: (t) => de(t, e),
                        children: (0, jsxRuntime.jsx)(lh, { item: e }),
                      }),
                      l === e.id &&
                        (0, jsxRuntime.jsx)(`button`, {
                          title: r(`Вынуть из группы`, `Take out of the group`),
                          className: `press absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-neutral-700 text-[#fff] hover:bg-danger`,
                          onClick: () => C(Em(t, e.id)),
                          children: (0, jsxRuntime.jsx)(Zf, { size: 9, strokeWidth: 3 }),
                        }),
                    ],
                  },
                  e.id,
                ),
              ),
            }),
          ],
        }),
      addPickerOpen &&
        (0, jsxRuntime.jsx)(LauncherAppPicker, {
          panelRef: b,
          items: e,
          ru: r(`ru`, `en`) === `ru`,
          onClose: closeAddPicker,
          onLink: (url) => {
            setAddPickerOpen(false);
            m(ue(url));
          },
          onSaved: (items) => {
            useIslandStore.setState({ launcher: items });
            closeAddPicker();
          },
          setAsking: (asking) => useIslandStore.setState({ asking }),
        }),
      p &&
        (0, jsxRuntime.jsxs)(`div`, {
          ref: b,
          "data-launcher-add": !0,
          "data-launcher-edit": p.id ?? void 0,
          className: `absolute bottom-[calc(100%+6px)] left-0 z-10 flex w-[300px] max-w-full flex-col gap-1.5 rounded-2xl bg-sheet p-2.5 shadow-2xl ring-1 ring-white/10`,
          children: [
            (0, jsxRuntime.jsx)(`div`, {
              className: `px-0.5 text-[12px] font-semibold text-ink-2`,
              children:
                p.id === null
                  ? r(`Ссылка в лаунчер`, `A link for the launcher`)
                  : r(`Изменить ссылку`, `Change the link`),
            }),
            (0, jsxRuntime.jsxs)(`div`, {
              className: `flex gap-1.5`,
              children: [
                (0, jsxRuntime.jsx)(`input`, {
                  ref: linkInput,
                  autoFocus: !0,
                  "data-launcher-url": !0,
                  "aria-label": r('Адрес сайта', 'Website address'),
                  inputMode: 'url',
                  value: p.link,
                  onChange: (e) =>
                    m({ ...p, link: e.target.value, bad: null, picture: p.auto ? null : p.picture }),
                  onKeyDown: me,
                  spellCheck: !1,
                  placeholder: `example.com`,
                  className: `${he} min-w-0 flex-1 ${p.bad ? `ring-1 ring-danger/70` : ``}`,
                }),
                (0, jsxRuntime.jsx)(`button`, {
                  type: 'button',
                  "data-launcher-paste-url": !0,
                  onMouseDown: (event) => event.preventDefault(),
                  onClick: () => {
                    const input = linkInput.current;
                    if (!input) return;
                    input.focus({ preventScroll: true });
                    void pasteLauncherText(input);
                  },
                  className: `press h-8 shrink-0 rounded-lg bg-tile px-2.5 text-[11.5px] text-ink-2 hover:bg-tile-hover hover:text-ink`,
                  children: r('Вставить', 'Paste'),
                }),
              ],
            }),
            (0, jsxRuntime.jsx)(`input`, {
              "data-launcher-link-name": !0,
              "aria-label": r('Название ярлыка', 'Shortcut name'),
              value: p.name,
              maxLength: 40,
              onChange: (e) => m({ ...p, name: e.target.value }),
              onKeyDown: me,
              placeholder: r(`Название (необязательно)`, `Name (optional)`),
              className: he,
            }),
            (0, jsxRuntime.jsxs)(`div`, {
              className: `flex items-center gap-2 pt-0.5`,
              children: [
                (0, jsxRuntime.jsx)(`span`, {
                  "data-launcher-add-icon": !0,
                  className: `grid size-9 shrink-0 place-items-center rounded-lg bg-white/[0.07]`,
                  children: p.looking
                    ? (0, jsxRuntime.jsx)(Yf, { size: 15, className: `animate-spin text-ink-3` })
                    : p.picture
                      ? (0, jsxRuntime.jsx)(`img`, {
                          src: p.picture,
                          alt: ``,
                          draggable: !1,
                          className: `size-7`,
                        })
                      : (0, jsxRuntime.jsx)(Uf, { size: 17, className: `text-accent-ink` }),
                }),
                (0, jsxRuntime.jsxs)(`div`, {
                  className: `flex min-w-0 flex-1 flex-col gap-1`,
                  children: [
                    (0, jsxRuntime.jsxs)(`button`, {
                      role: `switch`,
                      "aria-checked": p.auto,
                      "data-launcher-add-auto": !0,
                      onClick: () => m({ ...p, auto: !p.auto, picture: p.auto ? p.had : null, bad: null }),
                      className: `flex items-center justify-between gap-2 text-left text-[11.5px] text-ink-2 hover:text-ink`,
                      children: [
                        r(`Значок сам: сайта или программы`, `The icon by itself: the site's or the app's`),
                        (0, jsxRuntime.jsx)(`span`, {
                          className: `relative h-[16px] w-[28px] shrink-0 rounded-full transition-colors ${p.auto ? `bg-accent` : `bg-white/20`}`,
                          children: (0, jsxRuntime.jsx)(`span`, {
                            className: `absolute top-[2px] size-3 rounded-full bg-[#fff] transition-[left] ${p.auto ? `left-[14px]` : `left-[2px]`}`,
                          }),
                        }),
                      ],
                    }),
                    (0, jsxRuntime.jsxs)(`div`, {
                      className: `flex items-center gap-1 ${p.auto ? `pointer-events-none opacity-40` : ``}`,
                      children: [
                        (0, jsxRuntime.jsx)(`button`, {
                          "data-launcher-add-pick": !0,
                          disabled: p.auto,
                          onClick: pe,
                          className: `press h-6 min-w-0 flex-1 truncate rounded-md bg-white/[0.07] px-2 text-left text-[11px] text-ink-2 hover:bg-white/[0.11] hover:text-ink`,
                          children: r(`Выбрать картинку или программу…`, `Choose a picture or an app…`),
                        }),
                        !p.auto &&
                          p.picture &&
                          (0, jsxRuntime.jsx)(`button`, {
                            title: r(`Без значка`, `No icon`),
                            onClick: () => m({ ...p, picture: null }),
                            className: `press grid size-6 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-white/8 hover:text-ink`,
                            children: (0, jsxRuntime.jsx)(Ee, { size: 12 }),
                          }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            (0, jsxRuntime.jsx)(`span`, {
              "data-launcher-add-note": !0,
              className: `px-0.5 text-[10.5px] leading-snug ${p.bad ? `text-danger` : `text-ink-3`}`,
              children:
                p.bad ?? r(`Ссылка на сайт по HTTP или HTTPS`, `An HTTP or HTTPS link to a website`),
            }),
            (0, jsxRuntime.jsxs)(`div`, {
              className: `flex items-center justify-end gap-1.5`,
              children: [
                (0, jsxRuntime.jsx)(`button`, {
                  onClick: p.id === null ? () => {
                    m(null);
                    setAddPickerOpen(true);
                  } : ce,
                  className: `press h-7 shrink-0 rounded-full px-2.5 text-[11.5px] font-medium text-ink-2 hover:bg-white/8 hover:text-ink`,
                  children: p.id === null ? r(`Назад`, `Back`) : r(`Отмена`, `Cancel`),
                }),
                (0, jsxRuntime.jsx)(`button`, {
                  "data-launcher-add-ok": !0,
                  onClick: le,
                  disabled: p.saving,
                  className: `press h-7 shrink-0 rounded-full bg-white px-3 text-[11.5px] font-semibold text-black ${p.saving ? `opacity-60` : ``}`,
                  children: p.saving
                    ? r(`Сохраняю…`, `Saving…`)
                    : p.id === null
                      ? r(`Добавить`, `Add`)
                      : r(`Сохранить`, `Save`),
                }),
              ],
            }),
          ],
        }),
      renamingItem &&
        (0, jsxRuntime.jsxs)(`form`, {
          "data-launcher-rename-bar": !0,
          onSubmit: (ev) => {
            ev.preventDefault();
            let trimmed = renameDraft.trim();
            if (!trimmed) return setRenamingItem(null);
            let targetId = renamingItem.id;
            setRenamingItem(null);
            useIslandStore.getState().setHoldOpen(!1);
            void i
              .launcherEditItem(targetId, trimmed, null)
              .then((list) => useIslandStore.setState({ launcher: list }))
              .catch((err) => useIslandStore.getState().pushPeek({ kind: `error`, message: String(err) }));
          },
          style: {
            position: `absolute`,
            bottom: `calc(100% + 6px)`,
            left: 4,
            right: 4,
            zIndex: 46,
            padding: 8,
            borderRadius: 14,
            background: `var(--color-sheet)`,
            border: `1px solid var(--color-line)`,
            boxShadow: `0 14px 34px rgba(0, 0, 0, 0.45)`,
            display: `flex`,
            alignItems: `center`,
            gap: 6,
          },
          children: [
            (0, jsxRuntime.jsx)(`input`, {
              autoFocus: !0,
              value: renameDraft,
              maxLength: 64,
              spellCheck: !1,
              onChange: (ev) => setRenameDraft(ev.target.value),
              onKeyDown: (ev) => {
                if (ev.key === `Escape`) {
                  ev.stopPropagation();
                  setRenamingItem(null);
                  useIslandStore.getState().setHoldOpen(!1);
                }
              },
              placeholder: r(`Название ярлыка`, `Shortcut name`),
              className: `h-7 min-w-0 flex-1 rounded-lg bg-white/[0.08] px-2 text-[12px] text-ink outline-none focus:ring-1 focus:ring-white/25`,
            }),
            (0, jsxRuntime.jsx)(`button`, {
              type: `submit`,
              className: `press h-7 shrink-0 rounded-full bg-white px-2.5 text-[11.5px] font-semibold text-black`,
              children: r(`Ок`, `OK`),
            }),
            (0, jsxRuntime.jsx)(`button`, {
              type: `button`,
              onClick: () => {
                setRenamingItem(null);
                useIslandStore.getState().setHoldOpen(!1);
              },
              className: `press grid size-7 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-white/10 hover:text-ink`,
              children: (0, jsxRuntime.jsx)(Ee, { size: 12 }),
            }),
          ],
        }),
      ctxMenu &&
        (0, jsxRuntime.jsxs)(`div`, {
          "data-launcher-ctx-menu": !0,
          tabIndex: -1,
          onKeyDown: (ev) => {
            if (ev.key === `Escape`) {
              ev.stopPropagation();
              setCtxMenu(null);
            }
          },
          onMouseLeave: () => setCtxMenu(null),
          style: {
            position: `absolute`,
            bottom: `calc(100% + 6px)`,
            left: ctxMenu.left,
            zIndex: 45,
            width: 192,
            padding: 5,
            borderRadius: 14,
            background: `var(--color-sheet)`,
            border: `1px solid var(--color-line)`,
            boxShadow: `0 14px 34px rgba(0, 0, 0, 0.45)`,
            display: `flex`,
            flexDirection: `column`,
            gap: 2,
          },
          children: [
            (0, jsxRuntime.jsx)(`div`, {
              className: `truncate px-2 py-1 text-[10.5px] font-semibold text-ink-3`,
              children: ctxMenu.item.name,
            }),
            !fe(ctxMenu.item.path) &&
              (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
                children: [
                  (0, jsxRuntime.jsx)(`button`, {
                    type: `button`,
                    "data-launcher-ctx-new": !0,
                    onClick: () => {
                      let id = ctxMenu.item.id;
                      setCtxMenu(null);
                      void i
                        .launcherLaunch(id, !0)
                        .catch((err) => useIslandStore.getState().pushPeek({ kind: `error`, message: String(err) }));
                    },
                    className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                    children: r(`Открыть новое окно`, `Open new window`),
                  }),
                  (0, jsxRuntime.jsx)(`button`, {
                    type: `button`,
                    "data-launcher-ctx-admin": !0,
                    onClick: () => {
                      let id = ctxMenu.item.id;
                      setCtxMenu(null);
                      void i
                        .launcherLaunchAdmin(id)
                        .catch((err) => useIslandStore.getState().pushPeek({ kind: `error`, message: String(err) }));
                    },
                    className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                    children: r(`Запустить от администратора`, `Run as administrator`),
                  }),
                  (0, jsxRuntime.jsx)(`button`, {
                    type: `button`,
                    "data-launcher-ctx-reveal": !0,
                    onClick: () => {
                      let targetPath = ctxMenu.item.path;
                      setCtxMenu(null);
                      void i
                        .openPath(targetPath, !0)
                        .catch((err) => useIslandStore.getState().pushPeek({ kind: `error`, message: String(err) }));
                    },
                    className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                    children: r(`Показать в папке`, `Show in folder`),
                  }),
                  (0, jsxRuntime.jsx)(`button`, {
                    type: `button`,
                    "data-launcher-ctx-rename": !0,
                    onClick: () => {
                      let target = ctxMenu.item;
                      setCtxMenu(null);
                      setRenameDraft(target.name || ``);
                      setRenamingItem(target);
                      useIslandStore.getState().setHoldOpen(!0);
                      i.takeFocus();
                    },
                    className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                    children: r(`Переименовать`, `Rename`),
                  }),
                  (0, jsxRuntime.jsx)(`button`, {
                    type: `button`,
                    "data-launcher-ctx-icon": !0,
                    onClick: () => {
                      let targetId = ctxMenu.item.id;
                      setCtxMenu(null);
                      useIslandStore.setState({ asking: !0 });
                      void i
                        .launcherPickIcon()
                        .then((img) => {
                          if (!img) return null;
                          return i.launcherEditItem(targetId, null, { kind: `image`, value: img });
                        })
                        .then((list) => {
                          if (list) useIslandStore.setState({ launcher: list });
                        })
                        .catch((err) => useIslandStore.getState().pushPeek({ kind: `error`, message: String(err) }))
                        .finally(() => useIslandStore.setState({ asking: !1 }));
                    },
                    className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                    children: r(`Сменить иконку`, `Change icon`),
                  }),
                ],
              }),
            (() => {
              let idx = e.findIndex((x) => String(x.id) === String(ctxMenu.item.id));
              return (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
                children: [
                  idx > 0 &&
                    (0, jsxRuntime.jsx)(`button`, {
                      type: `button`,
                      onClick: () => {
                        moveItemOrder(ctxMenu.item.id, -1);
                        setCtxMenu(null);
                      },
                      className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                      children: r(`← Сдвинуть влево`, `← Move left`),
                    }),
                  idx >= 0 &&
                    idx < e.length - 1 &&
                    (0, jsxRuntime.jsx)(`button`, {
                      type: `button`,
                      onClick: () => {
                        moveItemOrder(ctxMenu.item.id, 1);
                        setCtxMenu(null);
                      },
                      className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                      children: r(`→ Сдвинуть вправо`, `→ Move right`),
                    }),
                ],
              });
            })(),
            fe(ctxMenu.item.path) &&
              (0, jsxRuntime.jsx)(`button`, {
                type: `button`,
                onClick: () => openLinkEditor(ctxMenu.item),
                className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-ink hover:bg-white/10`,
                children: r(`Изменить ссылку`, `Edit link`),
              }),
            (0, jsxRuntime.jsx)(`button`, {
              type: `button`,
              onClick: () => {
                let id = ctxMenu.item.id;
                setCtxMenu(null);
                void i.launcherRemove(id).then((list) => {
                  (useIslandStore.setState({ launcher: list }), C(t));
                });
              },
              className: `press flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-danger hover:bg-white/10`,
              children: r(`Убрать из лаунчера`, `Remove`),
            }),
          ],
        }),
      (0, jsxRuntime.jsxs)(`div`, {
        ref: rowRef,
        "data-launcher-slot": `row:`,
        onScroll: x,
        onClick: () => ctxMenu && setCtxMenu(null),
        className: `scroll-thin flex h-[54px] items-center gap-1 overflow-x-auto rounded-2xl bg-tile px-1.5`,
        children: [
          ee.map((e) =>
            e.kind === `group`
              ? (0, jsxRuntime.jsx)(
                  `button`,
                  {
                    "data-launcher-slot": `group:${e.group.id}`,
                    title: `${e.group.name || r(`Группа`, `Group`)}: ${e.items.map((e) => e.name).join(`, `)}`,
                    onClick: () => o(a === e.group.id ? null : e.group.id),
                    className: `${ge} ${a === e.group.id ? `bg-tile-hover` : ``} ${s?.over === `group:${e.group.id}` ? _e : ``}`,
                    children: (0, jsxRuntime.jsx)(`span`, {
                      className: `grid size-9 grid-cols-2 place-items-center gap-0.5 rounded-[10px] bg-white/10 p-1`,
                      children: e.items
                        .slice(0, 4)
                        .map((e) => (0, jsxRuntime.jsx)(lh, { item: e, small: !0 }, e.id)),
                    }),
                  },
                  `g:${e.group.id}`,
                )
              : (0, jsxRuntime.jsxs)(
                  `div`,
                  {
                    className: `relative shrink-0`,
                    onMouseEnter: () => u(e.item.id),
                    onMouseLeave: () => u(null),
                    children: [
                      s?.over === `item:${e.item.id}:before` &&
                        (0, jsxRuntime.jsx)(`span`, {
                          "data-launcher-drop-indicator": `before`,
                          style: {
                            pointerEvents: `none`,
                            position: `absolute`,
                            top: 5,
                            bottom: 5,
                            left: -3,
                            zIndex: 15,
                            width: 3,
                            borderRadius: 999,
                            background: `var(--color-ink)`,
                          },
                        }),
                      s?.over === `item:${e.item.id}:after` &&
                        (0, jsxRuntime.jsx)(`span`, {
                          "data-launcher-drop-indicator": `after`,
                          style: {
                            pointerEvents: `none`,
                            position: `absolute`,
                            top: 5,
                            bottom: 5,
                            right: -3,
                            zIndex: 15,
                            width: 3,
                            borderRadius: 999,
                            background: `var(--color-ink)`,
                          },
                        }),
                      (0, jsxRuntime.jsx)(`button`, {
                        "data-launcher-slot": `item:${e.item.id}`,
                        title: `${e.item.name} · ${r(`Потяни, чтобы переставить · ПКМ — меню`, `Drag to reorder · Right-click for menu`)}`,
                        className: `${ge} ${s?.item.id === e.item.id ? `opacity-35` : ``} ${s?.over === `item:${e.item.id}` ? _e : ``}`,
                        style: { cursor: s ? `grabbing` : `grab` },
                        ...T(e.item),
                        onContextMenu: (t) => de(t, e.item),
                        children: (0, jsxRuntime.jsx)(lh, { item: e.item }),
                      }),
                      l === e.item.id &&
                        !s &&
                        (0, jsxRuntime.jsx)(`button`, {
                          title: r(`Убрать из лаунчера`, `Remove from the launcher`),
                          className: `press absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-neutral-700 text-[#fff] hover:bg-danger`,
                          onClick: () =>
                            void i.launcherRemove(e.item.id).then((e) => {
                              (useIslandStore.setState({ launcher: e }), C(t));
                            }),
                          children: (0, jsxRuntime.jsx)(Ee, { size: 10, strokeWidth: 3 }),
                        }),
                    ],
                  },
                  e.item.id,
                ),
          ),
          (0, jsxRuntime.jsx)(`button`, {
            "data-launcher-plus": !0,
            "aria-expanded": addPickerOpen || !!p,
            title: r(
              `Добавить в лаунчер`,
              `Add to launcher`,
            ),
            onClick: () => {
              if (p || addPickerOpen) return ce();
              setCtxMenu(null);
              useIslandStore.getState().setHoldOpen(true);
              o(null);
              setAddPickerOpen(true);
            },
            className: `press grid size-[46px] shrink-0 place-items-center rounded-xl border border-dashed border-line text-ink-3 hover:bg-tile-hover hover:text-ink-2 ${p || addPickerOpen ? `bg-tile-hover text-ink-2` : ``}`,
            children: (0, jsxRuntime.jsx)(dp, { size: 18 }),
          }),
          e.length >= 2 &&
            !s &&
            (0, jsxRuntime.jsx)(`span`, {
              title: r(
                `Ярлыки можно перетаскивать, чтобы менять порядок, или сдвигать через правый клик`,
                `Drag shortcuts to reorder, or right-click to move`,
              ),
              style: {
                marginLeft: `auto`,
                paddingRight: 6,
                fontSize: 10.5,
                color: `var(--color-ink-3)`,
                whiteSpace: `nowrap`,
                userSelect: `none`,
                flexShrink: 0,
              },
              children: r(`⇄ потяни или ПКМ`, `⇄ drag or right-click`),
            }),
          e.length === 0 &&
            (0, jsxRuntime.jsx)(`span`, {
              className: `pl-2 text-[12px] text-ink-3`,
              children: r(
                `Перетащи сюда ярлыки программ, папки или файлы`,
                `Drop app shortcuts, folders or files here`,
              ),
            }),
        ],
      }),
      s &&
        (0, jsxRuntime.jsxs)(`div`, {
          "data-launcher-ghost": !0,
          style: {
            pointerEvents: `none`,
            position: `fixed`,
            zIndex: 55,
            left: s.x,
            top: s.y,
            transform: `translate(-50%, -50%)`,
            display: `flex`,
            flexDirection: `column`,
            alignItems: `center`,
            gap: 4,
          },
          children: [
            (0, jsxRuntime.jsx)(`div`, {
              style: {
                display: `grid`,
                width: 46,
                height: 46,
                placeItems: `center`,
                borderRadius: 12,
                background: `var(--color-sheet)`,
                border: `1px solid var(--color-line)`,
                boxShadow: `0 10px 26px rgba(0, 0, 0, 0.45)`,
              },
              children: (0, jsxRuntime.jsx)(lh, { item: s.item }),
            }),
            s.over &&
              (0, jsxRuntime.jsx)(`span`, {
                style: {
                  padding: `2px 8px`,
                  borderRadius: 999,
                  background: s.over.endsWith(`:before`) || s.over.endsWith(`:after`) ? `var(--color-ink)` : `var(--color-sheet)`,
                  color: s.over.endsWith(`:before`) || s.over.endsWith(`:after`) ? `var(--color-island)` : `var(--color-ink)`,
                  border: `1px solid var(--color-line)`,
                  fontSize: 10,
                  fontWeight: 600,
                  whiteSpace: `nowrap`,
                  boxShadow: `0 4px 12px rgba(0,0,0,0.35)`,
                },
                children:
                  s.over.endsWith(`:before`) || s.over.endsWith(`:after`)
                    ? r(`Переместить сюда`, `Move here`)
                    : s.over.startsWith(`group:`)
                      ? r(`Добавить в группу`, `Add to group`)
                      : r(`Создать группу`, `Create group`),
              }),
          ],
        }),
    ],
  });
}
function mh(e) {
  (useIslandStore.getState().close(), Pm(() => void i.captureStart(e)));
}
function hh() {
  return (0, jsxRuntime.jsxs)(`div`, {
    "data-home-quiet": !0,
    className: `flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-2xl bg-tile text-ink-3`,
    children: [
      (0, jsxRuntime.jsx)(S, { size: 22 }),
      (0, jsxRuntime.jsx)(`span`, {
        className: `text-[12px]`,
        children: r(`Сейчас ничего не играет`, `Nothing plays right now`),
      }),
    ],
  });
}
function gh({ id: e, tall: t, span: n }) {
  let i = useIslandStore((e) => e.settings),
    a = { mark: e, tall: t, span: n };
  switch (e) {
    case `area`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(w, { size: 17 }),
        label: r(`Область`, `Area`),
        accel: i?.hotkeyArea,
        onClick: () => mh(`area`),
      });
    case `screen`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(se, { size: 17 }),
        label: r(`Весь экран`, `Full screen`),
        accel: i?.hotkeyScreen,
        onClick: () => mh(`screen`),
        folder: { title: r(`Папка со скриншотами`, `Screenshots folder`), kind: `screenshots` },
      });
    case `ocr`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(b, { size: 17 }),
        label: r(`Текст с экрана`, `Screen text`),
        accel: i?.hotkeyOcr,
        onClick: () => mh(`ocr`),
        pro: !0,
      });
    case `qr`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(ae, { size: 17 }),
        label: r(`QR-код`, `QR code`),
        accel: i?.hotkeyQr,
        onClick: () => mh(`qr`),
      });
    case `color`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(C, { size: 17 }),
        label: r(`Пипетка`, `Color picker`),
        accel: i?.hotkeyColor,
        onClick: () => mh(`color`),
      });
    case `plain`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(he, { size: 17 }),
        label: r(`Чистый текст`, `Plain text`),
        accel: i?.hotkeyPlainPaste,
        onClick: ch,
      });
    case `record`:
      return (0, jsxRuntime.jsx)(sh, { tall: t, span: n });
    case `command`:
      return (0, jsxRuntime.jsx)(oh, {
        ...a,
        icon: (0, jsxRuntime.jsx)(ie, { size: 17 }),
        label: r(`Команда`, `Command`),
        accel: i?.hotkeyPalette,
        onClick: () => useIslandStore.getState().openPalette(),
      });
  }
}
function HomePeripherals() {
  const snapshot = useIslandStore(s => s.peripherals);
  const preferences = useIslandStore(s => s.settings);
  const expanded = useIslandStore(s => s.peripheralCardOpen);
  const listHeight = useIslandStore(s => s.peripheralListHeight);
  const onHeight = ReactRuntime.useCallback(height => {
    if (useIslandStore.getState().peripheralPanelHeight !== height) useIslandStore.setState({peripheralPanelHeight: height});
  }, []);
  const onToggle = ReactRuntime.useCallback(() => useIslandStore.setState({peripheralCardOpen: !useIslandStore.getState().peripheralCardOpen}), []);
  const onSave = ReactRuntime.useCallback(patch => i.settingsSet(patch), []);
  if (preferences?.showPeripherals === false || preferences?.homeHidden?.includes('peripherals')) return null;
  return jsxRuntime.jsx(PeripheralPanel, {snapshot, preferences: preferences ?? {}, expanded, listHeight, ru: r('ru','en') === 'ru', onHeight, onToggle, onSave});
}
function Home() {
  let e = useIslandStore((e) => e.settings),
    t = useIslandStore((e) => e.media !== null),
    activeCall = useIslandStore((s) => s.activeCall ?? null),
    ru = r(`ru`, `en`) === `ru`,
    n = ce(e?.homeHidden, {
      media: t,
      mediaModule: e?.moduleMedia !== !1,
      launcherModule: e?.moduleLauncher !== !1,
    });
  if (n.empty && (e?.showPeripherals === false || e?.homeHidden?.includes('peripherals')))
    return (0, jsxRuntime.jsxs)(`div`, {
      "data-home-empty": !0,
      className: `flex h-full flex-col items-center justify-center gap-3 text-center text-[12.5px] text-ink-3`,
      children: [
        r(`На «Главной» ничего не оставлено`, `Nothing is kept on Home`),
        (0, jsxRuntime.jsx)(`button`, {
          className: `press rounded-lg bg-white/10 px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-white/15`,
          onClick: () => void i.openSettings(`modules`),
          children: r(`Выбрать в настройках`, `Choose in the settings`),
        }),
      ],
    });
  let a = me(n, (e?.homePlayer ?? `soft`) !== `compact`),
    o = ge(n),
    s =
      n.cols > 0 &&
      (0, jsxRuntime.jsx)(`div`, {
        "data-home-tiles": !0,
        className: `grid h-full min-h-0 gap-1.5`,
        style: {
          gridTemplateColumns: `repeat(${n.cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${n.rows}, minmax(0, 1fr))`,
        },
        children: n.tiles.map((e, t) =>
          (0, jsxRuntime.jsx)(gh, { id: e, tall: a, span: t === n.tiles.length - 1 ? o : 1 }, e),
        ),
      }),
    c =
      n.main === `player`
        ? (0, jsxRuntime.jsx)(th, {})
        : n.main === `clips`
          ? (0, jsxRuntime.jsx)(Qm, {})
          : n.main === `quiet`
            ? (0, jsxRuntime.jsx)(hh, {})
            : null;
  return (0, jsxRuntime.jsxs)(`div`, {
    "data-home": n.main ? (n.aside ? `aside` : `main`) : `tiles`,
    className: `home-scroll flex h-full min-h-0 flex-col gap-2.5`,
    children: [
      activeCall?.active && (0, jsxRuntime.jsx)(CallStatusPill, { call: activeCall, ru }),
      (0, jsxRuntime.jsx)(ActiveAgentsStrip, {}),
      n.main
        ? (0, jsxRuntime.jsxs)(`div`, {
            className: `flex min-h-0 flex-1 gap-2.5`,
            style: {minHeight: Math.max((n.main === 'player' && (e?.homePlayer ?? 'soft') !== 'compact' ? ve.playerBig : ve.card) + (n.volume ? ve.volumeGap + ve.volume : 0), n.rows * ve.tileMin + Math.max(0,n.rows - 1) * ve.tileGap)},
            children: [
              (0, jsxRuntime.jsxs)(`div`, {
                className: `flex min-h-0 min-w-0 flex-1 flex-col gap-2`,
                children: [c, n.volume && (0, jsxRuntime.jsx)(Zm, {})],
              }),
              s &&
                (0, jsxRuntime.jsx)(`div`, {
                  className: `min-h-0 shrink-0 transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none`,
                  style: { width: n.cols === 2 ? ve.aside2 : ve.aside1 },
                  children: s,
                }),
            ],
          })
        : (0, jsxRuntime.jsxs)(jsxRuntime.Fragment, {
            children: [
              s && (0, jsxRuntime.jsx)(`div`, { className: `min-h-0 flex-1`, style:{minHeight:n.rows === 1 ? ve.tileOne : n.rows * ve.tile + (n.rows - 1) * ve.tileGap}, children: s }),
              n.volumeRow && (0, jsxRuntime.jsx)(Zm, {}),
            ],
          }),
      (0, jsxRuntime.jsx)(HomePeripherals, {}),
      n.launcher && (0, jsxRuntime.jsx)(Launcher, {}),
    ],
  });
}
export {
  rf as $,
  Me as $t,
  sp as A,
  Fi as At,
  hf as B,
  Kn as Bt,
  Op as C,
  xa as Ct,
  yp as D,
  Gi as Dt,
  Cp as E,
  Qi as Et,
  Vf as F,
  Pr as Ft,
  Zd as G,
  N as Gt,
  qd as H,
  Mn as Ht,
  jf as I,
  vr as It,
  of as J,
  j as Jt,
  Yd as K,
  st as Kt,
  kf as L,
  _r as Lt,
  $f as M,
  ei as Mt,
  Yf as N,
  Ir as Nt,
  dp as O,
  Pi as Ot,
  Gf as P,
  Lr as Pt,
  sf as Q,
  Ne as Qt,
  gf as R,
  Jn as Rt,
  Np as S,
  Ca as St,
  Tp as T,
  W as Tt,
  $d as U,
  H as Ut,
  Qd as V,
  Un as Vt,
  Jd as W,
  P as Wt,
  Kd as X,
  Le as Xt,
  df as Y,
  Ve as Yt,
  uf as Z,
  Pe as Zt,
  Xp as _,
  eo as _t,
  Um as a,
  Md as at,
  Vp as b,
  Ta as bt,
  Rm as c,
  Od as ct,
  tm as d,
  ud as dt,
  ke as en,
  Hd as et,
  mm as f,
  od as ft,
  hm as g,
  Ho as gt,
  Zp as h,
  pc as ht,
  Wm as i,
  Sd as it,
  rp as j,
  ui as jt,
  lp as k,
  Ni as kt,
  Pm as l,
  Nd as lt,
  fm as m,
  rl as mt,
  th as n,
  Wd as nt,
  Lm as o,
  jd as ot,
  pm as p,
  ml as pt,
  af as q,
  Xe as qt,
  Ym as r,
  vd as rt,
  $ as s,
  xd as st,
  Home as t,
  Oe as tn,
  Gd as tt,
  em as u,
  pd as ut,
  Jp as v,
  Pa as vt,
  Mp as w,
  aa as wt,
  Ip as x,
  wa as xt,
  Pp as y,
  Ea as yt,
  pf as z,
  qn as zt,
};

export function useTimerLabelCharacters(){return Hd(state => {const phase=xd(state.timer); return phase==="running"||phase==="paused"?Array.from(state.timer.label?.trim()??"").length:0;});}
