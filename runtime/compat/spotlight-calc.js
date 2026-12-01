// Spotlight math expression evaluator, unit converter, and currency converter (extracted from compat/island.js).
import { B as t, V as h } from "./shared.js";

var MA = {
    sqrt: Math.sqrt,
    корень: Math.sqrt,
    sin: (e) => Math.sin(e),
    cos: (e) => Math.cos(e),
    tan: (e) => Math.tan(e),
    ln: Math.log,
    log: Math.log10,
    abs: Math.abs,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
  },
  NA = { pi: Math.PI, пи: Math.PI, e: Math.E };
function PA(e) {
  let t = e
      .replace(/×|х(?=\s*\d)/g, `*`)
      .replace(/÷|:/g, `/`)
      .replace(/−/g, `-`),
    n = [],
    r = 0;
  for (; r < t.length; ) {
    let e = t[r];
    if (e === ` ` || e === `\xA0`) {
      r++;
      continue;
    }
    let i = /^\d+(?:[  ]\d{3})*(?:[.,]\d+)?/.exec(t.slice(r));
    if (i) {
      (n.push({ t: `num`, v: parseFloat(i[0].replace(/[  ]/g, ``).replace(`,`, `.`)) }), (r += i[0].length));
      continue;
    }
    if (`+-*/^%()`.includes(e)) {
      (n.push({ t: `op`, v: e }), r++);
      continue;
    }
    let a = /^[a-zа-яё]+/i.exec(t.slice(r));
    if (a) {
      (n.push({ t: `id`, v: a[0].toLowerCase() }), (r += a[0].length));
      continue;
    }
    return null;
  }
  return n;
}
function FA(e) {
  let t = PA(e);
  if (!t || t.length === 0) return null;
  let n = t;
  if (!n.some((e) => e.t === `op` || (e.t === `id` && (e.v in MA || e.v in NA)))) return null;
  let r = 0,
    i = () => n[r],
    a = (e) => {
      let t = n[r];
      return t && t.t === `op` && t.v === e ? (r++, !0) : !1;
    };
  function o() {
    let e = n[r++];
    if (!e) throw Error(`end`);
    if (e.t === `num`) return e.v;
    if (e.t === `op` && e.v === `(`) {
      let e = u();
      if (!a(`)`)) throw Error(`)`);
      return e;
    }
    if (e.t === `op` && e.v === `-`) return -c();
    if (e.t === `op` && e.v === `+`) return c();
    if (e.t === `id`) {
      if (e.v in NA) return NA[e.v];
      if (e.v in MA) return MA[e.v](c());
    }
    throw Error(`token`);
  }
  function s() {
    let e = o();
    for (; a(`%`); ) e /= 100;
    return e;
  }
  function c() {
    let e = s();
    return a(`^`) ? e ** +c() : e;
  }
  function l() {
    let e = c();
    for (;;)
      if (a(`*`)) e *= c();
      else if (a(`/`)) e /= c();
      else {
        let t = i();
        if (t && ((t.t === `op` && t.v === `(`) || t.t === `id`)) e *= c();
        else return e;
      }
  }
  function u() {
    let e = l();
    for (;;)
      if (a(`+`)) e += l();
      else if (a(`-`)) e -= l();
      else return e;
  }
  try {
    let e = u();
    return r !== n.length || !Number.isFinite(e) ? null : e;
  } catch {
    return null;
  }
}
function IA(e) {
  let n = Math.abs(e);
  return n !== 0 && (n >= 0x38d7ea4c68000 || n < 1e-6)
    ? t() === `ru`
      ? e.toExponential(6).replace(`.`, `,`)
      : e.toExponential(6)
    : e.toLocaleString(h(), { maximumFractionDigits: n < 1 ? 8 : 6 });
}
var LA = [
  {
    id: `mm`,
    kind: `len`,
    k: 0.001,
    label: `мм`,
    en: `mm`,
    exact: [`мм`, `mm`],
    stems: [`миллиметр`, `millimet`],
  },
  {
    id: `cm`,
    kind: `len`,
    k: 0.01,
    label: `см`,
    en: `cm`,
    exact: [`см`, `cm`],
    stems: [`сантиметр`, `centimet`],
  },
  { id: `m`, kind: `len`, k: 1, label: `м`, en: `m`, exact: [`м`, `m`], stems: [`метр`, `meter`, `metre`] },
  {
    id: `km`,
    kind: `len`,
    k: 1e3,
    label: `км`,
    en: `km`,
    exact: [`км`, `km`],
    stems: [`километр`, `kilomet`],
  },
  { id: `in`, kind: `len`, k: 0.0254, label: `дюйм`, en: `in`, exact: [`in`, `"`], stems: [`дюйм`, `inch`] },
  { id: `ft`, kind: `len`, k: 0.3048, label: `фут`, en: `ft`, exact: [`ft`], stems: [`фут`, `feet`, `foot`] },
  { id: `yd`, kind: `len`, k: 0.9144, label: `ярд`, en: `yd`, exact: [`yd`], stems: [`ярд`, `yard`] },
  { id: `mi`, kind: `len`, k: 1609.344, label: `миль`, en: `mi`, exact: [`mi`], stems: [`мил`, `mile`] },
  {
    id: `mg`,
    kind: `mass`,
    k: 1e-6,
    label: `мг`,
    en: `mg`,
    exact: [`мг`, `mg`],
    stems: [`миллиграм`, `milligram`],
  },
  { id: `g`, kind: `mass`, k: 0.001, label: `г`, en: `g`, exact: [`г`, `гр`, `g`], stems: [`грамм`, `gram`] },
  {
    id: `kg`,
    kind: `mass`,
    k: 1,
    label: `кг`,
    en: `kg`,
    exact: [`кг`, `kg`],
    stems: [`килограмм`, `kilogram`],
  },
  { id: `t`, kind: `mass`, k: 1e3, label: `т`, en: `t`, exact: [`т`, `t`], stems: [`тонн`, `ton`] },
  {
    id: `lb`,
    kind: `mass`,
    k: 0.45359237,
    label: `фунт`,
    en: `lb`,
    exact: [`lb`, `lbs`],
    stems: [`фунт`, `pound`],
  },
  {
    id: `oz`,
    kind: `mass`,
    k: 0.028349523125,
    label: `унц`,
    en: `oz`,
    exact: [`oz`],
    stems: [`унци`, `ounce`],
  },
  {
    id: `ml`,
    kind: `vol`,
    k: 0.001,
    label: `мл`,
    en: `ml`,
    exact: [`мл`, `ml`],
    stems: [`миллилитр`, `millilit`],
  },
  { id: `l`, kind: `vol`, k: 1, label: `л`, en: `L`, exact: [`л`, `l`], stems: [`литр`, `liter`, `litre`] },
  {
    id: `gal`,
    kind: `vol`,
    k: 3.785411784,
    label: `галлон`,
    en: `gal`,
    exact: [`gal`],
    stems: [`галлон`, `gallon`],
  },
  { id: `b`, kind: `data`, k: 1, label: `Б`, en: `B`, exact: [`б`, `b`], stems: [`байт`, `byte`] },
  {
    id: `kb`,
    kind: `data`,
    k: 1024,
    label: `КБ`,
    en: `KB`,
    exact: [`кб`, `kb`],
    stems: [`килобайт`, `kilobyte`],
  },
  {
    id: `mb`,
    kind: `data`,
    k: 1024 ** 2,
    label: `МБ`,
    en: `MB`,
    exact: [`мб`, `mb`],
    stems: [`мегабайт`, `megabyte`],
  },
  {
    id: `gb`,
    kind: `data`,
    k: 1024 ** 3,
    label: `ГБ`,
    en: `GB`,
    exact: [`гб`, `gb`],
    stems: [`гигабайт`, `gigabyte`],
  },
  {
    id: `tb`,
    kind: `data`,
    k: 1024 ** 4,
    label: `ТБ`,
    en: `TB`,
    exact: [`тб`, `tb`],
    stems: [`терабайт`, `terabyte`],
  },
  {
    id: `s`,
    kind: `time`,
    k: 1,
    label: `с`,
    en: `s`,
    exact: [`с`, `сек`, `s`, `sec`],
    stems: [`секунд`, `second`],
  },
  {
    id: `min`,
    kind: `time`,
    k: 60,
    label: `мин`,
    en: `min`,
    exact: [`мин`, `min`],
    stems: [`минут`, `minute`],
  },
  { id: `h`, kind: `time`, k: 3600, label: `ч`, en: `h`, exact: [`ч`, `h`], stems: [`час`, `hour`] },
  {
    id: `d`,
    kind: `time`,
    k: 86400,
    label: `дн`,
    en: `d`,
    exact: [`д`, `дн`, `d`],
    stems: [`дн`, `ден`, `сут`, `day`],
  },
  { id: `wk`, kind: `time`, k: 604800, label: `нед`, en: `wk`, exact: [`нед`], stems: [`недел`, `week`] },
  {
    id: `kmh`,
    kind: `speed`,
    k: 1 / 3.6,
    label: `км/ч`,
    en: `km/h`,
    exact: [`км/ч`, `kmh`, `km/h`],
    stems: [],
  },
  { id: `ms`, kind: `speed`, k: 1, label: `м/с`, en: `m/s`, exact: [`м/с`, `m/s`], stems: [] },
  { id: `mph`, kind: `speed`, k: 0.44704, label: `mph`, en: `mph`, exact: [`mph`], stems: [] },
  {
    id: `c`,
    kind: `temp`,
    k: 1,
    label: `°C`,
    en: `°C`,
    exact: [`c`, `°c`, `с°`, `°с`],
    stems: [`цельс`, `celsius`],
  },
  {
    id: `f`,
    kind: `temp`,
    k: 1,
    label: `°F`,
    en: `°F`,
    exact: [`f`, `°f`],
    stems: [`фаренгейт`, `fahrenheit`],
  },
  { id: `k`, kind: `temp`, k: 1, label: `K`, en: `K`, exact: [`k`, `к`], stems: [`кельвин`, `kelvin`] },
];
function RA(e) {
  let t = e.toLowerCase().replace(/\.$/, ``),
    n = LA.find((e) => e.exact.includes(t));
  if (n) return n;
  let r = null,
    i = 0;
  for (let e of LA) for (let n of e.stems) t.startsWith(n) && n.length > i && ((r = e), (i = n.length));
  return r;
}
var zA = (e, t) => (t === `c` ? e + 273.15 : t === `f` ? (e - 32) * (5 / 9) + 273.15 : e),
  BA = (e, t) => (t === `c` ? e - 273.15 : t === `f` ? (e - 273.15) * (9 / 5) + 32 : e),
  VA = /^\s*(-?\d+(?:[.,]\d+)?)\s*([^\s\d]+(?:\s+[^\s\d]+)?)\s+(?:в|во|to|in|->|=)\s+(.+?)\s*$/i;
function HA(e) {
  let n = VA.exec(e);
  if (!n) return null;
  let r = parseFloat(n[1].replace(`,`, `.`)),
    i = RA(n[2].trim()) ?? RA(n[2].trim().split(/\s+/)[0]),
    a = RA(n[3].trim()) ?? RA(n[3].trim().split(/\s+/)[0]);
  if (!i || !a || i.kind !== a.kind || i.id === a.id) return null;
  let o = i.kind === `temp` ? BA(zA(r, i.id), a.id) : (r * i.k) / a.k;
  return { value: o, text: `${IA(o)} ${t() === `ru` ? a.label : a.en}` };
}
var UA = [
  { code: `RUB`, symbol: `₽`, words: [`руб`, `rub`, `roubl`, `₽`, `р`] },
  { code: `USD`, symbol: `$`, words: [`usd`, `$`, `доллар`, `долл`, `бакс`, `dollar`] },
  { code: `EUR`, symbol: `€`, words: [`eur`, `€`, `евро`, `euro`] },
  { code: `CNY`, symbol: `¥`, words: [`cny`, `юан`, `yuan`] },
  { code: `GBP`, symbol: `£`, words: [`gbp`, `£`, `стерлинг`] },
  { code: `KZT`, symbol: `₸`, words: [`kzt`, `тенге`, `tenge`] },
  { code: `BYN`, symbol: `Br`, words: [`byn`, `белорусск`] },
  { code: `UAH`, symbol: `₴`, words: [`uah`, `гривн`] },
  { code: `TRY`, symbol: `₺`, words: [`try`, `лир`, `lira`] },
  { code: `JPY`, symbol: `¥`, words: [`jpy`, `иен`, `йен`, `yen`] },
];
function WA(e) {
  let t = e.toLowerCase(),
    n = null,
    r = 0;
  for (let e of UA)
    for (let i of e.words)
      (i.length <= 1 ? t === i : t.startsWith(i)) && i.length > r && ((n = e.code), (r = i.length));
  return n;
}
var GA =
  /^\s*([$€£₽¥₸₴₺]?)\s*(\d+(?:[  ]\d{3})*(?:[.,]\d+)?)\s*([$€£₽¥₸₴₺]|[^\s\d]+)?\s+(?:в|во|to|in|->|=)\s+(\S+)\s*$/i;
function KA(e, t) {
  if (!t) return null;
  let n = GA.exec(e);
  if (!n) return null;
  let r = parseFloat(n[2].replace(/[  ]/g, ``).replace(`,`, `.`)),
    i = WA(n[1] || n[3] || ``),
    a = WA(n[4]);
  if (!i || !a || i === a || !t[i] || !t[a]) return null;
  let o = (r * t[i]) / t[a],
    s = UA.find((e) => e.code === a)?.symbol ?? a;
  return {
    value: o,
    text: `${o.toLocaleString(h(), { maximumFractionDigits: 2, minimumFractionDigits: o < 100 ? 2 : 0 })} ${s}`,
  };
}

export { FA as evaluateMath, IA as formatCalcNumber, HA as convertUnits, KA as convertCurrency };
