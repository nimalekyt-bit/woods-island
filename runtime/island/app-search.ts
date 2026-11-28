import { scoreVoiceSearch } from '../keyboard/voice-command';

const latin = `\`qwertyuiop[]asdfghjkl;'zxcvbnm,./~QWERTYUIOP{}ASDFGHJKL:"ZXCVBNM<>?@#$^&`;
const cyrillic = `ёйцукенгшщзхъфывапролджэячсмитьбю.ЁЙЦУКЕНГШЩЗХЪФЫВАПРОЛДЖЭЯЧСМИТЬБЮ,"№;:?`;
const toCyrillic = new Map<string, string>();
const toLatin = new Map<string, string>();
for (let index = 0; index < latin.length; index++) {
  toCyrillic.set(latin[index], cyrillic[index]);
  toLatin.set(cyrillic[index], latin[index]);
}

export function swapKeyboardLayout(value: string) {
  const latinCount = value.match(/[a-z]/gi)?.length ?? 0;
  const cyrillicCount = value.match(/[а-яё]/gi)?.length ?? 0;
  const map = latinCount >= cyrillicCount ? toCyrillic : toLatin;
  return Array.from(value, character => map.get(character) ?? character).join('');
}

function scoreName(name: string, query: string) {
  const text = name.toLowerCase();
  const term = query.toLowerCase().trim();
  if (!term) return 0;
  if (text === term) return 100;
  if (text.startsWith(term)) return 80 - Math.min(20, text.length - term.length);
  const words = text.split(/[\s\-_.()]+/).filter(Boolean);
  if (words.some(word => word.startsWith(term))) return 60;
  if (term.length >= 2 && words.map(word => word[0]).join('').startsWith(term)) return 50;
  return term.length >= 3 && text.includes(term) ? 40 : 0;
}

export function scoreAppSearch(name: string, query: string) {
  return Math.max(scoreName(name, query), scoreName(name, swapKeyboardLayout(query)) - 5, scoreVoiceSearch(name, query));
}
