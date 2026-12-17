import React from 'react';
import { Lang, PAYPAL_EMAIL, PLAN_PRICES, billingNote, CurrencySelector, formatPrice, paypalUrl, pick, useLang } from '../i18n';

interface TrialLimitNoticeProps {
  type: 'jobs' | 'resumes' | 'daily';
}

const STR_PT_BR = {
  jobsTitle: 'Seu teste gratuito de geração de vagas terminou',
  jobsDescription:
    'Você utilizou as 3 gerações de vagas (descrição + post) disponíveis no modo de teste. Entre em contato conosco para conhecer os planos e continuar usando todos os recursos sem interrupções. Você ainda pode navegar normalmente pelas outras abas e consultar seu histórico.',
  resumesTitle: 'Seu teste gratuito de análise de currículos terminou',
  resumesDescription:
    'Você utilizou as 5 análises de currículos disponíveis no modo de teste. Entre em contato conosco para conhecer os planos e continuar avaliando candidatos. Você ainda pode consultar o Ranking atual, preparar entrevistas e acessar seu histórico.',
  dailyTitle: 'Limite diário de demonstração atingido',
  dailyDescription:
    'O teto diário de usos de teste foi atingido hoje para preservar a estabilidade da plataforma. Tente novamente amanhã ou entre em contato conosco para conhecer os planos com ambiente dedicado.',
  plansTitle: 'Planos, sem letra miúda:',
  planPayAsYouGo: 'Avulso: {single} por vaga, até 30 análises de currículo.',
  planEssential: 'Essencial: {essential}/mês, 5 vagas e 100 análises por mês.',
  planProfessional: 'Profissional: {professional}/mês, 15 vagas, 300 análises e roteiros de entrevista.',
  planFounder: 'Cliente fundador paga metade nos 3 primeiros meses.',
  payMethods: 'Pagamento sem cartão: Pix (Brasil), PayPal (dólar/euro) ou USDT a combinar. Escolha o plano, pague e avise a gente: confirmamos e liberamos o acesso.',
  paypalTo: 'PayPal: {email}',
  payBtn: 'Pagar {plan} com PayPal — {price}',
  payBtnPix: 'Assinar {plan} via Pix — {price}',
  planNames: { single: 'GeneratorJob Avulso', essential: 'GeneratorJob Essencial (mensal)', professional: 'GeneratorJob Profissional (mensal)' },
  planShort: { single: 'Avulso', essential: 'Essencial', professional: 'Profissional' },
  whatsappCta: 'Conhecer planos no WhatsApp',
  linkedinCta: 'Contato via LinkedIn',
};
type Str = typeof STR_PT_BR;
const STR: Record<Lang, Str> = {
  'pt-BR': STR_PT_BR,
  'pt-PT': {
    jobsTitle: 'O seu teste gratuito de geração de vagas terminou',
    jobsDescription:
      'Utilizou as 3 gerações de vagas (descrição + publicação) disponíveis no modo de teste. Entre em contacto connosco para conhecer os planos e continuar a usar todas as funcionalidades sem interrupções. Pode continuar a navegar normalmente pelos outros separadores e consultar o seu histórico.',
    resumesTitle: 'O seu teste gratuito de análise de currículos terminou',
    resumesDescription:
      'Utilizou as 5 análises de currículos disponíveis no modo de teste. Entre em contacto connosco para conhecer os planos e continuar a avaliar candidatos. Pode continuar a consultar o Ranking atual, preparar entrevistas e aceder ao seu histórico.',
    dailyTitle: 'Limite diário de demonstração atingido',
    dailyDescription:
      'O limite diário de utilizações de teste foi atingido hoje para preservar a estabilidade da plataforma. Tente novamente amanhã ou entre em contacto connosco para conhecer os planos com ambiente dedicado.',
    plansTitle: 'Planos, sem letras pequenas:',
    planPayAsYouGo: 'Avulso: {single} por vaga, até 30 análises de currículo.',
    planEssential: 'Essencial: {essential}/mês, 5 vagas e 100 análises por mês.',
    planProfessional: 'Profissional: {professional}/mês, 15 vagas, 300 análises e guiões de entrevista.',
    planFounder: 'Cliente fundador paga metade nos 3 primeiros meses.',
    payMethods: 'Pagamento sem cartão: Pix (Brasil), PayPal (dólares/euros) ou USDT a combinar. Escolha o plano, pague e avise-nos: confirmamos e libertamos o acesso.',
    paypalTo: 'PayPal: {email}',
    payBtn: 'Pagar {plan} com PayPal — {price}',
    payBtnPix: 'Assinar {plan} via Pix — {price}',
    planNames: { single: 'GeneratorJob Pontual', essential: 'GeneratorJob Essencial (mensal)', professional: 'GeneratorJob Profissional (mensal)' },
    planShort: { single: 'Pontual', essential: 'Essencial', professional: 'Profissional' },
    whatsappCta: 'Conhecer planos no WhatsApp',
    linkedinCta: 'Contacto via LinkedIn',
  },
  en: {
    jobsTitle: 'Your free job-generation trial has ended',
    jobsDescription:
      'You have used the 3 job generations (description + post) available in trial mode. Get in touch to see the plans and keep using every feature without interruptions. You can still browse the other tabs and check your history as usual.',
    resumesTitle: 'Your free résumé-analysis trial has ended',
    resumesDescription:
      'You have used the 5 résumé analyses available in trial mode. Get in touch to see the plans and keep evaluating candidates. You can still check the current Ranking, prepare interviews and access your history.',
    dailyTitle: 'Daily demo limit reached',
    dailyDescription:
      "Today's daily trial-use cap has been reached to keep the platform stable. Try again tomorrow or get in touch to see the plans with a dedicated environment.",
    plansTitle: 'Plans, no fine print:',
    planPayAsYouGo: 'Pay-as-you-go: {single} per job, up to 30 résumé analyses.',
    planEssential: 'Essential: {essential}/month, 5 jobs and 100 analyses per month.',
    planProfessional: 'Professional: {professional}/month, 15 jobs, 300 analyses and interview scripts.',
    planFounder: 'Founding clients pay half for the first 3 months.',
    payMethods: 'Pay without a card: Pix (Brazil), PayPal (USD/EUR) or USDT by arrangement. Pick a plan, pay, and let us know: we confirm and activate your access.',
    paypalTo: 'PayPal: {email}',
    payBtn: 'Pay {plan} with PayPal — {price}',
    payBtnPix: 'Subscribe to {plan} via Pix — {price}',
    planNames: { single: 'GeneratorJob One-off', essential: 'GeneratorJob Essential (monthly)', professional: 'GeneratorJob Professional (monthly)' },
    planShort: { single: 'One-off', essential: 'Essential', professional: 'Professional' },
    whatsappCta: 'See plans on WhatsApp',
    linkedinCta: 'Contact via LinkedIn',
  },
  es: {
    jobsTitle: 'Tu prueba gratuita de generación de vacantes terminó',
    jobsDescription:
      'Usaste las 3 generaciones de vacantes (descripción + publicación) disponibles en el modo de prueba. Contáctanos para conocer los planes y seguir usando todas las funciones sin interrupciones. Aún puedes navegar normalmente por las demás pestañas y consultar tu historial.',
    resumesTitle: 'Tu prueba gratuita de análisis de currículums terminó',
    resumesDescription:
      'Usaste los 5 análisis de currículum disponibles en el modo de prueba. Contáctanos para conocer los planes y seguir evaluando candidatos. Aún puedes consultar el Ranking actual, preparar entrevistas y acceder a tu historial.',
    dailyTitle: 'Límite diario de demostración alcanzado',
    dailyDescription:
      'Hoy se alcanzó el tope diario de usos de prueba para preservar la estabilidad de la plataforma. Inténtalo de nuevo mañana o contáctanos para conocer los planes con ambiente dedicado.',
    plansTitle: 'Planes, sin letra pequeña:',
    planPayAsYouGo: 'Por vacante: {single} por vacante, hasta 30 análisis de currículum.',
    planEssential: 'Esencial: {essential}/mes, 5 vacantes y 100 análisis por mes.',
    planProfessional: 'Profesional: {professional}/mes, 15 vacantes, 300 análisis y guiones de entrevista.',
    planFounder: 'El cliente fundador paga la mitad durante los 3 primeros meses.',
    payMethods: 'Pago sin tarjeta: Pix (Brasil), PayPal (dólares/euros) o USDT a acordar. Elige el plan, paga y avísanos: confirmamos y activamos tu acceso.',
    paypalTo: 'PayPal: {email}',
    payBtn: 'Pagar {plan} con PayPal — {price}',
    payBtnPix: 'Contratar {plan} vía Pix — {price}',
    planNames: { single: 'GeneratorJob Puntual', essential: 'GeneratorJob Esencial (mensual)', professional: 'GeneratorJob Profesional (mensual)' },
    planShort: { single: 'Puntual', essential: 'Esencial', professional: 'Profesional' },
    whatsappCta: 'Conocer planes en WhatsApp',
    linkedinCta: 'Contacto por LinkedIn',
  },
};

const TrialLimitNotice: React.FC<TrialLimitNoticeProps> = ({ type }) => {
  const { lang, currency } = useLang();
  const prices = PLAN_PRICES[currency];
  const fill = (tpl: string) =>
    tpl
      .replace('{single}', formatPrice(prices.single, currency, lang))
      .replace('{essential}', formatPrice(prices.essential, currency, lang))
      .replace('{professional}', formatPrice(prices.professional, currency, lang));
  const s = pick(STR, lang);
  const copy =
    type === 'jobs'
      ? { title: s.jobsTitle, description: s.jobsDescription }
      : type === 'resumes'
      ? { title: s.resumesTitle, description: s.resumesDescription }
      : { title: s.dailyTitle, description: s.dailyDescription };

  return (
    <div className="rounded-3xl border border-orange-500/30 bg-orange-500/5 dark:bg-orange-500/10 p-6 sm:p-8 space-y-5 text-left animate-fade-in no-print">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/20">
          <i className="fas fa-hourglass-end text-lg"></i>
        </div>
        <div className="space-y-1.5">
          <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
            {copy.title}
          </h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
            {copy.description}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white/60 dark:bg-white/5 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-600 dark:text-slate-300 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-black text-slate-900 dark:text-white">{s.plansTitle}</p>
          <CurrencySelector compact />
        </div>
        <p>{fill(s.planPayAsYouGo)}</p>
        <p>{fill(s.planEssential)}</p>
        <p>{fill(s.planProfessional)}</p>
        <p>{s.planFounder}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{billingNote(lang, currency)}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{s.payMethods}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          {(['single', 'essential', 'professional'] as const).map((plan) => {
            const price = formatPrice(prices[plan], currency, lang);
            const isPix = currency === 'BRL';
            const href = isPix
              ? `https://wa.me/5532991404161?text=${encodeURIComponent(`${s.planNames[plan]} — ${price} (Pix)`)}`
              : paypalUrl(s.planNames[plan], prices[plan], currency);
            const label = (isPix ? s.payBtnPix : s.payBtn)
              .replace('{plan}', s.planShort[plan])
              .replace('{price}', price);
            return (
              <a
                key={plan}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-3 py-2 rounded-lg text-white text-[11px] font-black uppercase tracking-wider transition-all inline-flex items-center gap-1.5 ${isPix ? 'bg-green-600 hover:bg-green-500' : 'bg-[#0070ba] hover:bg-[#005ea6]'}`}
              >
                <i className={isPix ? 'fab fa-whatsapp' : 'fab fa-paypal'}></i>
                <span>{label}</span>
              </a>
            );
          })}
        </div>
        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
          {s.paypalTo.replace('{email}', PAYPAL_EMAIL)}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <a
          href="https://wa.me/5532991404161"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black uppercase tracking-wider transition-all inline-flex items-center gap-2 shadow-md"
        >
          <i className="fab fa-whatsapp text-sm"></i>
          <span>{s.whatsappCta}</span>
        </a>
        <a
          href="https://www.linkedin.com/in/nicolasgoncalves223004"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-orange-600 hover:text-orange-600 text-xs font-black uppercase tracking-wider transition-all inline-flex items-center gap-2"
        >
          <i className="fab fa-linkedin text-sm"></i>
          <span>{s.linkedinCta}</span>
        </a>
      </div>
    </div>
  );
};

export default TrialLimitNotice;
