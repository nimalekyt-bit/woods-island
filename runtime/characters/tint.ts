export interface CharacterTintPreset {
  id: string;
  ru: string;
  en: string;
  swatch: string;
  filter: string;
}

export const CHARACTER_TINTS: readonly CharacterTintPreset[] = [
  { id: '', ru: 'Оригинал', en: 'Original', swatch: 'linear-gradient(135deg,#ffffff,#8ea2ff)', filter: 'none' },
  { id: 'lavender', ru: 'Лаванда', en: 'Lavender', swatch: '#8ea2ff', filter: 'hue-rotate(220deg) saturate(1.18) brightness(1.06)' },
  { id: 'emerald', ru: 'Мята', en: 'Mint', swatch: '#5fe0a0', filter: 'hue-rotate(115deg) saturate(1.12) brightness(1.04)' },
  { id: 'amber', ru: 'Янтарь', en: 'Amber', swatch: '#ff9f0a', filter: 'hue-rotate(18deg) saturate(1.25) brightness(1.05)' },
  { id: 'rose', ru: 'Роза', en: 'Rose', swatch: '#ff6b9d', filter: 'hue-rotate(310deg) saturate(1.18) brightness(1.04)' },
  { id: 'cyan', ru: 'Неон', en: 'Cyan', swatch: '#56d7f5', filter: 'hue-rotate(165deg) saturate(1.15) brightness(1.06)' },
  { id: 'mono', ru: 'Моно', en: 'Mono', swatch: '#a1a1aa', filter: 'grayscale(1) contrast(1.08) brightness(1.08)' },
];

export function characterTintFilter(tint: string | null | undefined): string {
  return CHARACTER_TINTS.find((t) => t.id !== '' && t.id === tint)?.filter ?? 'brightness(1)';
}
