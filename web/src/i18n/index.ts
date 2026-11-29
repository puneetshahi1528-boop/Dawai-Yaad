import hi from './hi.json';
import en from './en.json';

const translations: Record<string, Record<string, string>> = { hi, en };

export function t(key: string, lang: string = 'hi', params?: Record<string, string>): string {
  const str = translations[lang]?.[key] || translations['hi']?.[key] || key;
  if (!params) return str;
  return Object.entries(params).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), str);
}

export function useTranslation(lang: string = 'hi') {
  return {
    t: (key: string, params?: Record<string, string>) => t(key, lang, params),
    lang
  };
}
