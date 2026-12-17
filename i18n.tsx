import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'pt-BR' | 'pt-PT' | 'en' | 'es';
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'pt-BR', label: 'Português (Brasil)', short: 'PT-BR' },
  { code: 'pt-PT', label: 'Português (Portugal)', short: 'PT-PT' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'es', label: 'Español', short: 'ES' },
];
export const LANG_KEY = 'generatorjob_lang';

export type Currency = 'BRL' | 'USD' | 'EUR';
export const CURRENCIES: { code: Currency; label: string; symbol: string }[] = [
  { code: 'BRL', label: 'BRL (R$)', symbol: 'R$' },
  { code: 'USD', label: 'USD ($)', symbol: '$' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€' },
];
export const CURRENCY_KEY = 'generatorjob_currency';

/** Preços dos planos por moeda (valores redondos, sem conversão cambial). */
export const PLAN_PRICES: Record<Currency, { single: number; essential: number; professional: number }> = {
  BRL: { single: 29, essential: 49, professional: 99 },
  USD: { single: 9, essential: 15, professional: 29 },
  EUR: { single: 8, essential: 14, professional: 27 },
};

/** Moeda padrão por idioma: PT-BR -> BRL, PT-PT/ES -> EUR, EN -> USD. */
export function defaultCurrencyForLang(lang: Lang): Currency {
  if (lang === 'pt-PT' || lang === 'es') return 'EUR';
  if (lang === 'en') return 'USD';
  return 'BRL';
}

export function savedCurrency(): Currency | null {
  try {
    const saved = localStorage.getItem(CURRENCY_KEY);
    if (saved === 'BRL' || saved === 'USD' || saved === 'EUR') return saved;
  } catch { /* ignore */ }
  return null;
}

/** Formata um preço na moeda/idioma escolhidos (ex.: R$ 29, $9, 8 €). */
export function formatPrice(amount: number, currency: Currency, lang: Lang): string {
  if (currency === 'BRL') return `R$ ${amount}`;
  if (currency === 'USD') return lang === 'en' ? `$${amount}` : `US$ ${amount}`;
  return lang === 'en' ? `€${amount}` : `${amount} €`;
}

/** Nota honesta de cobrança manual, por idioma e moeda. */
export function billingNote(lang: Lang, currency: Currency): string {
  const notes: Record<Lang, Record<Currency, string>> = {
    'pt-BR': {
      BRL: 'Cobrança inicial manual, via Pix. Sem checkout automático por enquanto.',
      USD: 'Cobrança inicial manual: para valores em dólar, o pagamento é combinado diretamente conosco. Sem checkout automático por enquanto.',
      EUR: 'Cobrança inicial manual: para valores em euro, o pagamento é combinado diretamente conosco. Sem checkout automático por enquanto.',
    },
    'pt-PT': {
      BRL: 'Cobrança inicial manual, via Pix (Brasil). Sem checkout automático por enquanto.',
      USD: 'Cobrança inicial manual: para valores em dólares, o pagamento é combinado diretamente connosco. Sem checkout automático por enquanto.',
      EUR: 'Cobrança inicial manual: para valores em euros, o pagamento é combinado diretamente connosco. Sem checkout automático por enquanto.',
    },
    en: {
      BRL: 'Billing starts manually, via Pix (Brazil). No automatic checkout for now.',
      USD: 'Billing starts manually: for prices in US dollars, payment is arranged directly with us. No automatic checkout for now.',
      EUR: 'Billing starts manually: for prices in euros, payment is arranged directly with us. No automatic checkout for now.',
    },
    es: {
      BRL: 'La facturación inicial es manual, mediante Pix (Brasil). Sin pago automático por ahora.',
      USD: 'La facturación inicial es manual: para precios en dólares, el pago se acuerda directamente con nosotros. Sin pago automático por ahora.',
      EUR: 'La facturación inicial es manual: para precios en euros, el pago se acuerda directamente con nosotros. Sin pago automático por ahora.',
    },
  };
  return notes[lang][currency];
}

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

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
}
const Ctx = createContext<LangCtx>({
  lang: 'pt-BR',
  setLang: () => {},
  currency: 'BRL',
  setCurrency: () => {},
});
export const useLang = () => useContext(Ctx);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => detectLang());
  // Moeda: escolha salva do usuário ou padrão do idioma detectado.
  const [currency, setCurrencyState] = useState<Currency>(
    () => savedCurrency() ?? defaultCurrencyForLang(detectLang()),
  );
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
    document.cookie = `${LANG_KEY}=${lang};path=/;max-age=31536000;samesite=lax`;
  }, [lang]);

  const setLang = (l: Lang) => {
    setLangState(l);
    // Sem escolha explícita de moeda, ela acompanha o idioma.
    if (!savedCurrency()) setCurrencyState(defaultCurrencyForLang(l));
  };
  const setCurrency = (c: Currency) => {
    setCurrencyState(c);
    try { localStorage.setItem(CURRENCY_KEY, c); } catch { /* ignore */ }
    document.cookie = `${CURRENCY_KEY}=${c};path=/;max-age=31536000;samesite=lax`;
  };
  return (
    <Ctx.Provider value={{ lang, setLang, currency, setCurrency }}>{children}</Ctx.Provider>
  );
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

export const CurrencySelector: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { currency, setCurrency } = useLang();
  return (
    <label className="relative inline-flex items-center" title="Moeda / Currency / Moneda">
      <i className="fas fa-coins absolute left-3 text-slate-400 text-sm pointer-events-none"></i>
      <select
        aria-label="Moeda / Currency / Moneda"
        value={currency}
        onChange={(e) => setCurrency(e.target.value as Currency)}
        className={`${compact ? 'h-10' : 'h-12'} appearance-none rounded-2xl bg-slate-100 dark:bg-white/5 border border-transparent dark:border-white/10 pl-9 pr-7 text-xs font-bold text-slate-600 dark:text-slate-200 cursor-pointer outline-none`}
      >
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>{compact ? c.code : c.label}</option>
        ))}
      </select>
      <i className="fas fa-chevron-down absolute right-2.5 text-[10px] text-slate-400 pointer-events-none"></i>
    </label>
  );
};
