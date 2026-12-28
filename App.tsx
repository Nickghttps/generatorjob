
import React, { useState, useEffect, useCallback } from 'react';
import { AppView, AuthCompany, InterviewPrefill, MyJob, UsageStatus } from './types';
import { fetchUsageStatus } from './services/geminiService';
import JobGenerator from './components/JobGenerator';
import ResumeAnalyzer from './components/ResumeAnalyzer';
import InterviewPrep from './components/InterviewPrep';
import HistoryView from './components/HistoryView';
import PublicApplicationPage from './components/PublicApplicationPage';
import AuthBar from './components/AuthBar';
import { useLang, pick, LanguageSelector, CurrencySelector, Lang } from './i18n';

const STR: Record<Lang, any> = {
 'pt-BR': { jobs:'Vagas', ranking:'Ranking', interviews:'Entrevistas', history:'Histórico', themeLight:'Mudar para tema claro', themeDark:'Mudar para tema escuro', themeToggle:'Alternar tema', closeMenu:'Fechar menu de navegação', openMenu:'Abrir menu de navegação', options:'Opções', language:'Idioma', currency:'Moeda', theme:'Tema', account:'Conta da empresa', navigation:'Navegação', light:'Claro', dark:'Escuro', trial:'Modo teste', trialTitle:'Limites disponíveis neste período de teste gratuito', jobsLeft:'Vagas restantes:', analysesLeft:'Análises restantes:', heroA:'Chega de ler currículo', heroB:'no escuro.', heroSub:'Monte a vaga, divulgue o link e receba os candidatos já em ranking, com nota e o porquê de cada uma.', footer:'IA para recrutadores que não perdem tempo com triagens manuais.', loadingApp:'Carregando sua conta...', usageErr:'Erro ao carregar limites de teste:' },
 'pt-PT': { jobs:'Vagas', ranking:'Ranking', interviews:'Entrevistas', history:'Histórico', themeLight:'Mudar para tema claro', themeDark:'Mudar para tema escuro', themeToggle:'Alternar tema', closeMenu:'Fechar menu de navegação', openMenu:'Abrir menu de navegação', options:'Opções', language:'Idioma', currency:'Moeda', theme:'Tema', account:'Conta da empresa', navigation:'Navegação', light:'Claro', dark:'Escuro', trial:'Modo de teste', trialTitle:'Limites disponíveis neste período de teste gratuito', jobsLeft:'Vagas restantes:', analysesLeft:'Análises restantes:', heroA:'Chega de ler currículos', heroB:'no escuro.', heroSub:'Crie a vaga, divulgue a ligação e receba os candidatos já classificados, com pontuação e o porquê de cada uma.', footer:'IA para recrutadores que não perdem tempo com triagens manuais.', loadingApp:'Carregando sua conta...', usageErr:'Erro ao carregar limites de teste:' },
 en: { jobs:'Jobs', ranking:'Ranking', interviews:'Interviews', history:'History', themeLight:'Switch to light theme', themeDark:'Switch to dark theme', themeToggle:'Toggle theme', closeMenu:'Close navigation menu', openMenu:'Open navigation menu', options:'Options', language:'Language', currency:'Currency', theme:'Theme', account:'Company account', navigation:'Navigation', light:'Light', dark:'Dark', trial:'Trial mode', trialTitle:'Limits available in this free trial', jobsLeft:'Jobs left:', analysesLeft:'Analyses left:', heroA:'Stop reading résumés', heroB:'in the dark.', heroSub:'Build the job post, share the link, and get candidates already ranked, with a score and the reasoning behind each one.', footer:'AI for recruiters who do not waste time on manual screening.', loadingApp:'Loading your account...', usageErr:'Error loading trial limits:' },
 es: { jobs:'Vacantes', ranking:'Ranking', interviews:'Entrevistas', history:'Historial', themeLight:'Cambiar a tema claro', themeDark:'Cambiar a tema oscuro', themeToggle:'Alternar tema', closeMenu:'Cerrar menú de navegación', openMenu:'Abrir menú de navegación', options:'Opciones', language:'Idioma', currency:'Moneda', theme:'Tema', account:'Cuenta de la empresa', navigation:'Navegación', light:'Claro', dark:'Oscuro', trial:'Modo de prueba', trialTitle:'Límites disponibles en esta prueba gratuita', jobsLeft:'Vacantes restantes:', analysesLeft:'Análisis restantes:', heroA:'Deja de leer currículums', heroB:'a ciegas.', heroSub:'Crea la vacante, comparte el enlace y recibe a los candidatos ya clasificados, con puntuación y el porqué de cada una.', footer:'IA para reclutadores que no pierden tiempo en selecciones manuales.', loadingApp:'Cargando tu cuenta...', usageErr:'Error al cargar los límites de prueba:' },
};

const getPublicApplicationId = (): string | null => {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/candidatura\/([A-Za-z0-9_-]{8,64})\/?$/);
  return match ? match[1] : null;
};

const App: React.FC = () => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const [publicApplyId] = useState<string | null>(() => getPublicApplicationId());
  const [currentView, setCurrentView] = useState<AppView>('generator');
  const [preSelectedJob, setPreSelectedJob] = useState<MyJob | null>(null);
  const [company, setCompany] = useState<AuthCompany | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [rankingSelection, setRankingSelection] = useState<InterviewPrefill | null>(null);
  const [preSelectedInterview, setPreSelectedInterview] = useState<InterviewPrefill | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('generatorjob_theme');
    return saved !== 'light'; // Default to dark
  });

  const refreshUsage = useCallback(async () => {
    if (publicApplyId) return;
    try {
      const latest = await fetchUsageStatus();
      setUsage(latest);
    } catch (err) {
      console.error(s.usageErr, err);
    }
  }, [publicApplyId]);

  useEffect(() => {
    if (publicApplyId) return;
    let cancelled = false;
    // Não mostra histórico/candidatos nem estado da conta antes de
    // confirmar a sessão: tela limpa de carregamento até resolver.
    Promise.allSettled([
      fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => { if (!cancelled) setCompany(d.company || null); }),
      refreshUsage(),
    ]).finally(() => { if (!cancelled) setAuthReady(true); });
    return () => { cancelled = true; };
  }, [publicApplyId, refreshUsage]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('generatorjob_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('generatorjob_theme', 'light');
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  if (publicApplyId) {
    return (
      <PublicApplicationPage
        publicId={publicApplyId}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const navigateToAnalyst = (job: MyJob | null) => {
    setPreSelectedJob(job);
    setCurrentView('analyst');
    setIsMobileMenuOpen(false);
  };

  const navigateToInterview = (prefill: InterviewPrefill) => {
    setRankingSelection(prefill);
    setPreSelectedInterview({ ...prefill });
    setCurrentView('interview');
    setIsMobileMenuOpen(false);
  };

  const navItems: { id: AppView; label: string; icon: string }[] = [
    { id: 'generator', label: s.jobs, icon: 'fa-briefcase' },
    { id: 'analyst', label: s.ranking, icon: 'fa-chart-simple' },
    { id: 'interview', label: s.interviews, icon: 'fa-comments' },
    { id: 'history', label: s.history, icon: 'fa-box-archive' }
  ];

  const handleSelectView = (view: AppView) => {
    if (view === 'interview' && currentView === 'analyst' && rankingSelection) {
      setPreSelectedInterview({ ...rankingSelection });
    }
    setCurrentView(view);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#FFF6EC] dark:bg-[#14100C] transition-colors duration-500 text-[#14100C] dark:text-[#FFF6EC]">
      {/* Navigation Header */}
      <header className="bg-[#FF5A00] border-b-[3px] border-[#14100C] sticky top-0 z-50 no-print text-[#14100C]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center gap-2 h-16 sm:h-20 min-w-0">
            <div
              className="flex items-center gap-2 sm:gap-3 cursor-pointer group min-w-0 shrink"
              onClick={() => { setCurrentView('generator'); setPreSelectedJob(null); setIsMobileMenuOpen(false); }}
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 bg-[#14100C] rounded-2xl border-2 border-[#14100C] flex items-center justify-center text-[#FFD23F] text-xl sm:text-2xl shadow-[4px_4px_0_rgba(20,16,12,.35)] group-hover:rotate-6 transition-all duration-300">
                <i className="fas fa-bolt-lightning"></i>
              </div>
              <span className="text-lg sm:text-2xl font-black tracking-tighter uppercase truncate">
                <span className="text-[#14100C]">Generator</span>
                <span className="bg-[#14100C] text-[#FFD23F] px-1.5">Job</span>
              </span>
            </div>

            <nav className="flex items-center gap-2 shrink-0">
              <div className="hidden lg:flex items-center gap-1 bg-[#FFF6EC] border-2 border-[#14100C] p-1.5 rounded-full shadow-[3px_3px_0_#14100C]">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectView(item.id)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                      currentView === item.id
                      ? 'bg-[#14100C] text-[#FFD23F]'
                      : 'text-[#14100C] hover:bg-[#FFD23F]'
                    }`}
                  >
                    <i className={`fas ${item.icon}`}></i>
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="hidden sm:block">
                <AuthBar company={company} onCompanyChange={setCompany} />
              </div>
              {/* Caixa única de opções: idioma, moeda, tema, conta e navegação */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                aria-label={isMobileMenuOpen ? s.closeMenu : s.openMenu}
                aria-expanded={isMobileMenuOpen}
                className="h-11 sm:h-12 px-3 sm:px-4 rounded-full bg-[#FFF6EC] text-[#14100C] transition-all border-2 border-[#14100C] shadow-[3px_3px_0_#14100C] flex items-center gap-2 text-xs font-black uppercase tracking-widest"
              >
                <i className={`fas ${isMobileMenuOpen ? 'fa-xmark' : 'fa-sliders'} text-base sm:text-lg`}></i>
                <span>{s.options}</span>
              </button>
            </nav>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-black/95 backdrop-blur-xl animate-fade-in">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4">
              <div className="mx-auto w-full max-w-md lg:max-w-none lg:ml-auto lg:w-[420px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-4">
                <div className="lg:hidden">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">{s.navigation}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {navItems.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleSelectView(item.id)}
                        className={`px-3 py-3 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                          currentView === item.id
                            ? 'bg-[#14100C] text-[#FFD23F]'
                            : 'text-slate-600 dark:text-slate-300 hover:text-orange-500 bg-slate-50 dark:bg-white/5'
                        }`}
                      >
                        <i className={`fas ${item.icon}`}></i>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1.5">{s.language}</span>
                    <span className="[&>label]:w-full [&_select]:w-full"><LanguageSelector /></span>
                  </label>
                  <label className="block">
                    <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1.5">{s.currency}</span>
                    <span className="[&>label]:w-full [&_select]:w-full"><CurrencySelector /></span>
                  </label>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{s.theme}</span>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={s.themeToggle}
                    title={isDarkMode ? s.themeLight : s.themeDark}
                    className="h-11 px-4 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-orange-500 hover:text-orange-500 transition-all border border-transparent dark:border-white/10 flex items-center gap-2 text-xs font-black uppercase tracking-widest"
                  >
                    <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'}`}></i>
                    {isDarkMode ? s.light : s.dark}
                  </button>
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1.5">{s.account}</p>
                  <AuthBar fullWidth company={company} onCompanyChange={setCompany} />
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {!authReady ? (
        <main className="flex-1 flex items-center justify-center px-6 py-24" aria-busy="true">
          <div className="text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-orange-500/30">
              <i className="fas fa-bolt-lightning"></i>
            </div>
            <div className="w-10 h-10 mx-auto border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin"></div>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">{s.loadingApp}</p>
          </div>
        </main>
      ) : (
      <>
      {/* Main Content Area */}
      <main className="flex-1 py-8 sm:py-12 px-3 sm:px-6 lg:px-8 min-w-0">
        <div className="max-w-7xl mx-auto">
          {usage && (
            <div className="flex justify-end mb-6 no-print">
              <div
                className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 rounded-xl bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400"
                title={s.trialTitle}
              >
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <i className="fas fa-vial text-orange-500 text-[11px]"></i>
                  {s.trial}
                </span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span>
                  {s.jobsLeft}{' '}
                  <strong className={usage.jobsRemaining === 0 ? 'text-orange-500' : 'text-slate-800 dark:text-slate-200'}>
                    {usage.jobsRemaining}/{usage.jobsLimit}
                  </strong>
                </span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span>
                  {s.analysesLeft}{' '}
                  <strong className={usage.resumesRemaining === 0 ? 'text-orange-500' : 'text-slate-800 dark:text-slate-200'}>
                    {usage.resumesRemaining}/{usage.resumesLimit}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {currentView === 'generator' && (
            <div className="space-y-4">
              <div className="text-center mb-16 no-print">
                <h1 className="text-4xl sm:text-6xl font-black mb-4 dark:text-white tracking-tighter break-words">
                  {s.heroA} <span className="gradient-text">{s.heroB}</span>
                </h1>
                <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto text-base sm:text-xl font-medium">
                  {s.heroSub}
                </p>
              </div>
              <JobGenerator
                company={company}
                onAnalyzeClick={navigateToAnalyst}
                usage={usage}
                onUsageUpdate={setUsage}
                onRefreshUsage={refreshUsage}
              />
            </div>
          )}

          {currentView === 'analyst' && (
            <ResumeAnalyzer
              company={company}
              onCompanyChange={setCompany}
              preSelectedJob={preSelectedJob}
              onCandidateSelect={setRankingSelection}
              onInterviewClick={navigateToInterview}
              usage={usage}
              onUsageUpdate={setUsage}
              onRefreshUsage={refreshUsage}
            />
          )}

          {currentView === 'interview' && (
            <InterviewPrep
              preFilledInterview={preSelectedInterview}
              onUsageUpdate={setUsage}
            />
          )}

          {currentView === 'history' && (
            <HistoryView company={company} onCompanyChange={setCompany} onInterviewClick={navigateToInterview} />
          )}
        </div>
      </main>
      </>
      )}

      {/* Footer */}
      <footer className="bg-[#14100C] text-[#FFF6EC] border-t-[3px] border-[#14100C] py-16 no-print">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex flex-col items-center gap-2 mb-6 max-w-full">
            <div className="flex justify-center items-center gap-3 max-w-full">
              <div className="w-10 h-10 shrink-0 bg-[#FF5A00] border-2 border-[#FFD23F] rounded-xl flex items-center justify-center text-white rotate-3">
                <i className="fas fa-bolt-lightning text-lg"></i>
              </div>
              <span className="text-xl sm:text-2xl font-black text-[#FFF6EC] tracking-tighter uppercase whitespace-nowrap">Generator<span className="bg-[#FFD23F] text-[#14100C] px-1.5">Job</span></span>
            </div>
            <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFD23F] text-center">BusinessUtilitiesIA</span>
          </div>
          <p className="text-slate-400 dark:text-slate-500 text-sm font-bold uppercase tracking-widest max-w-md mx-auto leading-relaxed">
            {s.footer}
          </p>
          <div className="mt-10 flex justify-center gap-8">
            <a 
              href="https://github.com/Nickghttps" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-[#FF5A00] hover:text-[#FFD23F] transition-colors text-2xl"
              title="GitHub"
            >
              <i className="fab fa-github"></i>
            </a>
            <a 
              href="https://www.linkedin.com/in/nicolasgoncalves223004" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-[#FF5A00] hover:text-[#FFD23F] transition-colors text-2xl"
              title="LinkedIn"
            >
              <i className="fab fa-linkedin"></i>
            </a>
            <a 
              href="https://wa.me/5532991404161" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-[#FF5A00] hover:text-[#FFD23F] transition-colors text-2xl"
              title="WhatsApp"
            >
              <i className="fab fa-whatsapp"></i>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
