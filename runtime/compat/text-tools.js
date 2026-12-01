// Text transformation utilities for clipboard & quick tools (extracted from compat/island.js).
import { H as o } from "./shared.js";
import { swapKeyboardLayout as Yk } from "../island/app-search";

var Xk = (e) => e.toLocaleUpperCase(`ru`),
  Zk = (e) => e.toLocaleLowerCase(`ru`);
function Qk(e) {
  return e
    .toLocaleLowerCase(`ru`)
    .replace(/(^|[\s\-«"(])(\p{L})/gu, (e, t, n) => t + n.toLocaleUpperCase(`ru`));
}
function $k(e) {
  return e
    .toLocaleLowerCase(`ru`)
    .replace(/(^\s*|[.!?…]\s+)(\p{L})/gu, (e, t, n) => t + n.toLocaleUpperCase(`ru`));
}
var eA = {
  а: `a`,
  б: `b`,
  в: `v`,
  г: `g`,
  д: `d`,
  е: `e`,
  ё: `yo`,
  ж: `zh`,
  з: `z`,
  и: `i`,
  й: `y`,
  к: `k`,
  л: `l`,
  м: `m`,
  н: `n`,
  о: `o`,
  п: `p`,
  р: `r`,
  с: `s`,
  т: `t`,
  у: `u`,
  ф: `f`,
  х: `kh`,
  ц: `ts`,
  ч: `ch`,
  ш: `sh`,
  щ: `shch`,
  ъ: ``,
  ы: `y`,
  ь: ``,
  э: `e`,
  ю: `yu`,
  я: `ya`,
};
function tA(e) {
  return Array.from(e, (e) => {
    let t = e.toLowerCase(),
      n = eA[t];
    return n === void 0 ? e : e === t || n === `` ? n : n[0].toUpperCase() + n.slice(1);
  }).join(``);
}
function nA(e) {
  return e
    .replace(
      /\r\n?/g,
      `
`,
    )
    .split(/\n{2,}/)
    .map((e) =>
      e
        .replace(/-\n(?=\p{Ll})/gu, ``)
        .replace(/\s*\n\s*/g, ` `)
        .trim(),
    )
    .filter(Boolean).join(`

`);
}
function rA(e) {
  return e
    .replace(
      /\r\n?/g,
      `
`,
    )
    .split(
      `
`,
    )
    .map((e) => e.replace(/[ \t ]+/g, ` `).trim())
    .join(
      `
`,
    )
    .replace(
      /\n{3,}/g,
      `

`,
    )
    .trim();
}
function iA(e) {
  return JSON.stringify(JSON.parse(e), null, 2);
}
function aA(e) {
  return JSON.stringify(JSON.parse(e));
}
function oA(e) {
  let t = new TextEncoder().encode(e),
    n = ``;
  for (let e of t) n += String.fromCharCode(e);
  return btoa(n);
}
function sA(e) {
  let t = e.trim().replace(/-/g, `+`).replace(/_/g, `/`).replace(/\s+/g, ``),
    n = atob(t),
    r = Uint8Array.from(n, (e) => e.charCodeAt(0));
  return new TextDecoder(`utf-8`, { fatal: !0 }).decode(r);
}
var cA = (e) => encodeURIComponent(e),
  lA = (e) => decodeURIComponent(e.replace(/\+/g, ` `));
function uA(e) {
  return {
    chars: Array.from(e).length,
    charsNoSpaces: Array.from(e.replace(/\s/g, ``)).length,
    words: (e.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length,
    lines: e.length === 0 ? 0 : e.split(/\r\n|\r|\n/).length,
  };
}
var dA = [
  {
    id: `layout`,
    get label() {
      return o(`Раскладка`, `Layout`);
    },
    run: Yk,
  },
  {
    id: `upper`,
    get label() {
      return o(`ВЕРХНИЙ`, `UPPER`);
    },
    run: Xk,
  },
  {
    id: `lower`,
    get label() {
      return o(`нижний`, `lower`);
    },
    run: Zk,
  },
  {
    id: `title`,
    get label() {
      return o(`Каждое Слово`, `Title Case`);
    },
    run: Qk,
  },
  {
    id: `sentence`,
    get label() {
      return o(`Предложение`, `Sentence`);
    },
    run: $k,
  },
  {
    id: `translit`,
    get label() {
      return o(`Транслит`, `Translit`);
    },
    run: tA,
  },
  {
    id: `unwrap`,
    get label() {
      return o(`Убрать переносы`, `Join lines`);
    },
    run: nA,
  },
  {
    id: `spaces`,
    get label() {
      return o(`Лишние пробелы`, `Extra spaces`);
    },
    run: rA,
  },
  {
    id: `json`,
    get label() {
      return o(`JSON красиво`, `JSON pretty`);
    },
    run: iA,
  },
  {
    id: `jsonmin`,
    get label() {
      return o(`JSON в строку`, `JSON minify`);
    },
    run: aA,
  },
  { id: `b64e`, label: `→ Base64`, run: oA },
  { id: `b64d`, label: `Base64 →`, run: sA },
  { id: `urle`, label: `→ URL`, run: cA },
  { id: `urld`, label: `URL →`, run: lA },
];

export { uA as countTextStats, dA as textTransforms };
