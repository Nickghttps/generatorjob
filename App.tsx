
import React, { useState, useEffect, useCallback } from 'react';
import { AppView, InterviewPrefill, UsageStatus } from './types';
import { fetchUsageStatus } from './services/geminiService';
import JobGenerator from './components/JobGenerator';
import ResumeAnalyzer from './components/ResumeAnalyzer';
import InterviewPrep from './components/InterviewPrep';
import HistoryView from './components/HistoryView';
import PublicApplicationPage from './components/PublicApplicationPage';
import AuthBar from './components/AuthBar';

const getPublicApplicationId = (): string | null => {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/candidatura\/([A-Za-z0-9_-]{8,64})\/?$/);
  return match ? match[1] : null;
};

const App: React.FC = () => {
  const [publicApplyId] = useState<string | null>(() => getPublicApplicationId());
  const [currentView, setCurrentView] = useState<AppView>('generator');
  const [preSelectedJob, setPreSelectedJob] = useState<string>('');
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
      console.error('Erro ao carregar limites de teste:', err);
    }
  }, [publicApplyId]);

  useEffect(() => {
    if (!publicApplyId) {
      refreshUsage();
    }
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

  const navigateToAnalyst = (jobText: string) => {
    setPreSelectedJob(jobText);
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
    { id: 'generator', label: 'Vagas', icon: 'fa-briefcase' },
    { id: 'analyst', label: 'Ranking', icon: 'fa-chart-simple' },
    { id: 'interview', label: 'Entrevistas', icon: 'fa-comments' },
    { id: 'history', label: 'Histórico', icon: 'fa-box-archive' }
  ];

  const handleSelectView = (view: AppView) => {
    if (view === 'interview' && currentView === 'analyst' && rankingSelection) {
      setPreSelectedInterview({ ...rankingSelection });
    }
    setCurrentView(view);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 transition-colors duration-500 text-slate-900 dark:text-slate-100">
      {/* Navigation Header */}
      <header className="bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div 
              className="flex items-center gap-3 cursor-pointer group" 
              onClick={() => { setCurrentView('generator'); setPreSelectedJob(''); setIsMobileMenuOpen(false); }}
            >
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-purple-700 rounded-2xl flex items-center justify-center text-white text-2xl shadow-lg shadow-orange-500/30 group-hover:rotate-6 transition-all duration-300">
                <i className="fas fa-bolt-lightning"></i>
              </div>
              <span className="text-2xl font-black tracking-tighter uppercase">
                <span className="text-slate-900 dark:text-white">Generator</span>
                <span className="text-orange-500">Job</span>
              </span>
            </div>
            
            <nav className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1.5 rounded-2xl">
                {navItems.map((item) => (
                  <button 
                    key={item.id}
                    onClick={() => handleSelectView(item.id)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                      currentView === item.id 
                      ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/40' 
                      : 'text-slate-500 hover:text-orange-500 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    <i className={`fas ${item.icon}`}></i>
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="w-px h-8 bg-slate-200 dark:bg-slate-800 mx-2 hidden sm:block"></div>

              <AuthBar />

              <button 
                onClick={toggleTheme}
                aria-label="Alternar tema"
                title={isDarkMode ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
                className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-orange-500 hover:scale-110 transition-all border border-transparent dark:border-white/10 flex items-center justify-center"
              >
                <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} text-xl`}></i>
              </button>

              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                aria-label={isMobileMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
                title={isMobileMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
                aria-expanded={isMobileMenuOpen}
                className="md:hidden w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-200 hover:text-orange-500 transition-all border border-transparent dark:border-white/10 flex items-center justify-center"
              >
                <i className={`fas ${isMobileMenuOpen ? 'fa-xmark' : 'fa-bars'} text-xl`}></i>
              </button>
            </nav>
          </div>
        </div>

        {/* Mobile Navigation Panel */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-black/95 backdrop-blur-xl animate-fade-in">
            <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSelectView(item.id)}
                  className={`w-full px-4 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-3 ${
                    currentView === item.id
                      ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/40'
                      : 'text-slate-600 dark:text-slate-300 hover:text-orange-500 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  <i className={`fas ${item.icon} w-4 text-center`}></i>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {usage && (
            <div className="flex justify-end mb-6 no-print">
              <div
                className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 rounded-xl bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400"
                title="Limites disponíveis neste período de teste gratuito"
              >
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <i className="fas fa-vial text-orange-500 text-[11px]"></i>
                  Modo teste
                </span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span>
                  Vagas restantes:{' '}
                  <strong className={usage.jobsRemaining === 0 ? 'text-orange-500' : 'text-slate-800 dark:text-slate-200'}>
                    {usage.jobsRemaining}/{usage.jobsLimit}
                  </strong>
                </span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span>
                  Análises restantes:{' '}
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
                <h1 className="text-6xl font-black mb-4 dark:text-white tracking-tighter">
                  Gere Vagas de <span className="gradient-text">Alta Performance</span>
                </h1>
                <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto text-xl font-medium">
                  Atraia talentos nível A com descrições otimizadas pela inteligência do Gemini.
                </p>
              </div>
              <JobGenerator
                onAnalyzeClick={navigateToAnalyst}
                usage={usage}
                onUsageUpdate={setUsage}
                onRefreshUsage={refreshUsage}
              />
            </div>
          )}

          {currentView === 'analyst' && (
            <ResumeAnalyzer
              preFilledJob={preSelectedJob}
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
            <HistoryView onInterviewClick={navigateToInterview} />
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-black border-t border-slate-200 dark:border-slate-800 py-16 no-print">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex justify-center items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center text-white rotate-3">
              <i className="fas fa-bolt-lightning text-lg"></i>
            </div>
            <span className="text-2xl font-black dark:text-white tracking-tighter uppercase">GeneratorJob</span>
          </div>
          <p className="text-slate-400 dark:text-slate-500 text-sm font-bold uppercase tracking-widest max-w-md mx-auto leading-relaxed">
            IA para Recrutadores que não perdem tempo com triagens manuais.
          </p>
          <div className="mt-10 flex justify-center gap-8">
            <a 
              href="https://github.com/Nickghttps" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-slate-300 dark:text-slate-700 hover:text-orange-500 transition-colors text-2xl"
              title="GitHub"
            >
              <i className="fab fa-github"></i>
            </a>
            <a 
              href="https://www.linkedin.com/in/nicolasgoncalves223004" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-slate-300 dark:text-slate-700 hover:text-purple-500 transition-colors text-2xl"
              title="LinkedIn"
            >
              <i className="fab fa-linkedin"></i>
            </a>
            <a 
              href="https://wa.me/5532991404161" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-slate-300 dark:text-slate-700 hover:text-green-500 transition-colors text-2xl"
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
