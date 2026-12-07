/**
 * UI language: English or Ukrainian. Chosen once at start-up (a saved choice, else the
 * browser's language) and fixed for the session; switching saves the choice and reloads
 * (the track is autosaved, so nothing is lost).
 */
export type Lang = 'en' | 'uk';
export const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: 'en', short: 'EN', name: 'English' },
  { id: 'uk', short: 'УКР', name: 'Українська' },
];

const KEY = 'gymkhana.lang';

function detect(): Lang {
  // Build scripts (the manual's figures) set the language explicitly.
  const forced = (globalThis as { GYMKHANA_LANG?: unknown }).GYMKHANA_LANG;
  if (forced === 'en' || forced === 'uk') return forced;
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (saved === 'en' || saved === 'uk') return saved;
  } catch {
    // Storage disabled: fall through to the browser language.
  }
  const nav = typeof navigator !== 'undefined' ? [...(navigator.languages ?? []), navigator.language] : [];
  return nav.some((l) => /^uk\b/i.test(l ?? '')) ? 'uk' : 'en';
}

export const LANG: Lang = detect();

export function setLang(lang: Lang) {
  if (lang === LANG) return;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    return;
  }
  location.reload();
}

/** Ukrainian plural form: 1 → one, 2–4 → few, else many (11–14 are many). */
export function ukPlural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a >= 11 && a <= 14) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
