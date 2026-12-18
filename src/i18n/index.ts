import type { Lang } from '../data';
import { en } from './en';
import { zh } from './zh';

export type Strings = typeof zh;
export const strings: Record<Lang, Strings> = { en, zh };

export function browserLang(): Lang {
  return (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}
