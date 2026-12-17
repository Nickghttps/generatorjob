
import React, { useState, useEffect } from 'react';
import { ApiQuotaError, generateInterviewScript } from '../services/geminiService';
import { InterviewPrefill, InterviewScript, SavedInterviewScript, UsageStatus } from '../types';
import TrialLimitNotice from './TrialLimitNotice';
import { Lang, pick, useLang } from '../i18n';


const STR_PT_BR = {
  closeNotice: 'Fechar aviso',
  scriptSuccess: (n: number) => `Roteiro com ${n} perguntas gerado e salvo no Histórico!`,
  scriptError: 'Erro ao gerar roteiro. Tente novamente.',
  title: 'Roteiro de Entrevista IA',
  subtitle: 'Gere roteiros estruturados para extrair o máximo de cada talento.',
  prefilled: (name: string) => `Pré-preenchido com base em ${name}`,
  rolePh: 'Cargo (ex: Product Manager)',
  focusPh: 'Foco (ex: Metodologias Ágeis)',
  analyzingRole: 'ANALISANDO CARGO...',
  generate: 'GERAR ROTEIRO ESTRUTURADO',
  questionsFor: (role: string) => `Perguntas para ${role}`,
  basedOn: 'Baseado em Competências & Comportamento',
  questionsCount: (n: number) => `${n} QUESTÕES`,
  intent: 'Intenção da Pergunta',
  evidence: 'Evidências de Sucesso',
  printTitle: 'Imprimir roteiro completo',
  printScript: 'Imprimir Roteiro Completo',
};
type Str = typeof STR_PT_BR;
const STR: Record<Lang, Str> = {
  'pt-BR': STR_PT_BR,
  'pt-PT': {
    closeNotice: 'Fechar aviso',
    scriptSuccess: (n) => `Guião com ${n} perguntas gerado e guardado no Histórico!`,
    scriptError: 'Erro ao gerar o guião. Tente novamente.',
    title: 'Guião de Entrevista IA',
    subtitle: 'Gere guiões estruturados para tirar o máximo de cada talento.',
    prefilled: (name) => `Pré-preenchido com base em ${name}`,
    rolePh: 'Cargo (ex.: Product Manager)',
    focusPh: 'Foco (ex.: Metodologias Ágeis)',
    analyzingRole: 'A ANALISAR O CARGO...',
    generate: 'GERAR GUIÃO ESTRUTURADO',
    questionsFor: (role) => `Perguntas para ${role}`,
    basedOn: 'Baseado em Competências e Comportamento',
    questionsCount: (n) => `${n} QUESTÕES`,
    intent: 'Intenção da Pergunta',
    evidence: 'Evidências de Sucesso',
    printTitle: 'Imprimir guião completo',
    printScript: 'Imprimir Guião Completo',
  },
  en: {
    closeNotice: 'Close notice',
    scriptSuccess: (n) => `Script with ${n} questions generated and saved to History!`,
    scriptError: 'Error generating the script. Please try again.',
    title: 'AI Interview Script',
    subtitle: 'Generate structured scripts to get the most out of every talent.',
    prefilled: (name) => `Pre-filled based on ${name}`,
    rolePh: 'Role (e.g. Product Manager)',
    focusPh: 'Focus (e.g. Agile Methodologies)',
    analyzingRole: 'ANALYZING ROLE...',
    generate: 'GENERATE STRUCTURED SCRIPT',
    questionsFor: (role) => `Questions for ${role}`,
    basedOn: 'Based on Skills & Behavior',
    questionsCount: (n) => `${n} QUESTIONS`,
    intent: 'Question Intent',
    evidence: 'Evidence of Success',
    printTitle: 'Print full script',
    printScript: 'Print Full Script',
  },
  es: {
    closeNotice: 'Cerrar aviso',
    scriptSuccess: (n) => `¡Guion con ${n} preguntas generado y guardado en el Historial!`,
    scriptError: 'Error al generar el guion. Inténtalo de nuevo.',
    title: 'Guion de Entrevista IA',
    subtitle: 'Genera guiones estructurados para sacar lo mejor de cada talento.',
    prefilled: (name) => `Precompletado con base en ${name}`,
    rolePh: 'Cargo (ej.: Product Manager)',
    focusPh: 'Enfoque (ej.: Metodologías Ágiles)',
    analyzingRole: 'ANALIZANDO EL CARGO...',
    generate: 'GENERAR GUION ESTRUCTURADO',
    questionsFor: (role) => `Preguntas para ${role}`,
    basedOn: 'Basado en Competencias y Comportamiento',
    questionsCount: (n) => `${n} PREGUNTAS`,
    intent: 'Intención de la Pregunta',
    evidence: 'Evidencias de Éxito',
    printTitle: 'Imprimir guion completo',
    printScript: 'Imprimir Guion Completo',
  },
};

interface InterviewPrepProps {
  preFilledInterview?: InterviewPrefill | null;
  onUsageUpdate?: (usage: UsageStatus) => void;
}

const InterviewPrep: React.FC<InterviewPrepProps> = ({ preFilledInterview, onUsageUpdate }) => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const [loading, setLoading] = useState(false);
  const [script, setScript] = useState<InterviewScript | null>(null);
  const [role, setRole] = useState(preFilledInterview?.role || '');
  const [focus, setFocus] = useState(preFilledInterview?.focus || '');
  const [prefilledCandidate, setPrefilledCandidate] = useState<string | null>(preFilledInterview?.candidateName || null);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (preFilledInterview) {
      setRole(preFilledInterview.role);
      setFocus(preFilledInterview.focus);
      setPrefilledCandidate(preFilledInterview.candidateName || null);
    }
  }, [preFilledInterview]);

  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role.trim()) return;
    setLoading(true);
    setFeedback(null);
    try {
      const result = await generateInterviewScript(role.trim(), focus.trim());
      setScript(result);

      const newSavedScript: SavedInterviewScript = {
        ...result,
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        focus: focus.trim() || undefined,
      };
      try {
        const existingRaw = localStorage.getItem('recruitai_interview_history');
        const existing: SavedInterviewScript[] = existingRaw ? JSON.parse(existingRaw) : [];
        const updated = [newSavedScript, ...existing].slice(0, 50);
        localStorage.setItem('recruitai_interview_history', JSON.stringify(updated));
      } catch (storageErr) {
        console.error('Failed to save script to history:', storageErr);
      }

      showFeedback(s.scriptSuccess(result.questions.length), 'success');
    } catch (error: any) {
      if (error instanceof ApiQuotaError) {
        if (error.usage) onUsageUpdate?.(error.usage);
        setDailyLimitReached(true);
      } else {
        console.error(error);
        showFeedback(error?.message || s.scriptError, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12 animate-fade-in pb-20">
      {dailyLimitReached && <TrialLimitNotice type="daily" />}
      {feedback && (
        <div className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold shadow-lg transition-all no-print ${
          feedback.type === 'error' 
            ? 'bg-red-500/10 border border-red-500/30 text-red-500 dark:text-red-400' 
            : 'bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400'
        }`}>
          <div className="flex items-center gap-3">
            <i className={`fas ${feedback.type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-check'} text-lg`}></i>
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            title={s.closeNotice}
            aria-label={s.closeNotice}
            className="opacity-70 hover:opacity-100"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 p-12 rounded-[2.5rem] shadow-xl border border-slate-200 dark:border-slate-800 text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-orange-500 to-purple-600"></div>
        <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-3 tracking-tighter">{s.title}</h2>
        <p className="text-slate-500 dark:text-slate-400 mb-6 font-medium text-lg">{s.subtitle}</p>

        {prefilledCandidate && (
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 text-xs font-bold mb-8">
            <i className="fas fa-user-check"></i>
            <span>{s.prefilled(prefilledCandidate)}</span>
          </div>
        )}
        
        <form onSubmit={handleGenerate} className="flex flex-col gap-6 max-w-2xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative group">
              <i className="fas fa-briefcase absolute left-5 top-1/2 -translate-y-1/2 text-orange-500 group-focus-within:text-purple-500 transition-colors"></i>
              <input
                type="text"
                className="w-full pl-14 pr-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
                placeholder={s.rolePh}
                value={role}
                onChange={e => setRole(e.target.value)}
                required
              />
            </div>
            <div className="relative group">
              <i className="fas fa-crosshairs absolute left-5 top-1/2 -translate-y-1/2 text-purple-500 group-focus-within:text-orange-500 transition-colors"></i>
              <input
                type="text"
                className="w-full pl-14 pr-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 dark:text-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-bold"
                placeholder={s.focusPh}
                value={focus}
                onChange={e => setFocus(e.target.value)}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-5 bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-black rounded-2xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all disabled:opacity-50 shadow-xl text-sm tracking-widest uppercase flex items-center justify-center gap-3"
          >
            {loading ? <i className="fas fa-cog animate-spin"></i> : <i className="fas fa-brain"></i>}
            {loading ? s.analyzingRole : s.generate}
          </button>
        </form>
      </div>

      {script && (
        <div className="space-y-8">
          <div className="flex items-center justify-between px-2">
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{s.questionsFor(script.role)}</h3>
              <p className="text-slate-400 text-sm font-medium mt-1 uppercase tracking-widest">{s.basedOn}</p>
            </div>
            <div className="bg-orange-500 text-white px-5 py-2 rounded-2xl font-black text-sm shadow-lg shadow-orange-500/20">
              {s.questionsCount(script.questions.length)}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {script.questions.map((q, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl hover:shadow-2xl hover:border-purple-500/30 transition-all group overflow-hidden relative">
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-[50px] rounded-full group-hover:bg-orange-500/10 transition-colors"></div>
                
                <div className="flex items-start justify-between gap-6 mb-8 relative z-10">
                  <div className="flex-1">
                    <span className="inline-block px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 mb-4">
                      {q.category}
                    </span>
                    <h4 className="text-2xl font-black text-slate-800 dark:text-white leading-tight group-hover:text-purple-500 transition-colors">
                      {q.question}
                    </h4>
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-400 group-hover:text-orange-500 flex items-center justify-center shrink-0 font-black text-2xl transition-all border border-slate-100 dark:border-slate-700 shadow-sm">
                    {i + 1}
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm mt-8 pt-8 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800/50">
                    <span className="block font-black text-orange-500 uppercase tracking-widest text-[10px] mb-3">{s.intent}</span>
                    <p className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed">{q.intent}</p>
                  </div>
                  <div className="bg-purple-50/50 dark:bg-purple-900/10 p-6 rounded-2xl border border-purple-100/50 dark:border-purple-900/20">
                    <span className="block font-black text-purple-500 uppercase tracking-widest text-[10px] mb-3">{s.evidence}</span>
                    <p className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed italic">"{q.expectedAnswer}"</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center pt-8 no-print">
            <button 
              onClick={() => window.print()}
              title={s.printTitle}
              className="px-10 py-5 bg-slate-900 text-white rounded-2xl font-black hover:bg-orange-600 transition-all shadow-xl flex items-center gap-3 uppercase tracking-widest text-xs"
            >
              <i className="fas fa-print"></i> {s.printScript}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default InterviewPrep;
