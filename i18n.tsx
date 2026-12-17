import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'pt-BR' | 'pt-PT' | 'en' | 'es';
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'pt-BR', label: 'Português (Brasil)', short: 'PT-BR' },
  { code: 'pt-PT', label: 'Português (Portugal)', short: 'PT-PT' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'es', label: 'Español', short: 'ES' },
];
export const LANG_KEY = 'generatorjob_lang';

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'pt-BR' || saved === 'pt-PT' || saved === 'en' || saved === 'es') return saved;
  } catch { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'pt-BR').toLowerCase();
  if (nav.startsWith('pt-pt')) return 'pt-PT';
  if (nav.startsWith('pt')) return 'pt-BR';
  if (nav.startsWith('es')) return 'es';
  if (nav.startsWith('en')) return 'en';
  return 'pt-BR';
}

export function currentLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'pt-BR' || saved === 'pt-PT' || saved === 'en' || saved === 'es') return saved;
  } catch { /* ignore */ }
  return detectLang();
}

/** Pick a string from a per-language dictionary, falling back to pt-BR. */
export function pick<T>(dict: Record<Lang, T>, lang: Lang): T {
  return dict[lang] ?? dict['pt-BR'];
}

interface LangCtx { lang: Lang; setLang: (l: Lang) => void; }
const Ctx = createContext<LangCtx>({ lang: 'pt-BR', setLang: () => {} });
export const useLang = () => useContext(Ctx);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => detectLang());
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
    document.cookie = `${LANG_KEY}=${lang};path=/;max-age=31536000;samesite=lax`;
  }, [lang]);
  return <Ctx.Provider value={{ lang, setLang: setLangState }}>{children}</Ctx.Provider>;
};

export const LanguageSelector: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { lang, setLang } = useLang();
  return (
    <label className="relative inline-flex items-center" title="Idioma / Language / Idioma">
      <i className="fas fa-globe absolute left-3 text-slate-400 text-sm pointer-events-none"></i>
      <select
        aria-label="Idioma / Language"
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className={`${compact ? 'h-10' : 'h-12'} appearance-none rounded-2xl bg-slate-100 dark:bg-white/5 border border-transparent dark:border-white/10 pl-9 pr-7 text-xs font-bold text-slate-600 dark:text-slate-200 cursor-pointer outline-none`}
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>{compact ? l.short : l.label}</option>
        ))}
      </select>
      <i className="fas fa-chevron-down absolute right-2.5 text-[10px] text-slate-400 pointer-events-none"></i>
    </label>
  );
};
