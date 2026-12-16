
import React, { useState, useEffect, useCallback } from 'react';
import {
  ApiQuotaError,
  analyzeResume,
  deleteServerApplication,
  fetchMyApplications,
} from '../services/geminiService';
import { CandidateAnalysis, InterviewPrefill, JobDescription, UsageStatus } from '../types';
import TrialLimitNotice from './TrialLimitNotice';

interface ResumeAnalyzerProps {
  preFilledJob?: string;
  onCandidateSelect?: (prefill: InterviewPrefill | null) => void;
  onInterviewClick?: (prefill: InterviewPrefill) => void;
  usage?: UsageStatus | null;
  onUsageUpdate?: (usage: UsageStatus) => void;
  onRefreshUsage?: () => Promise<void>;
}

const buildInterviewPrefill = (candidate: CandidateAnalysis): InterviewPrefill => {
  const focusParts: string[] = [
    `Candidato: ${candidate.candidateName} (${candidate.matchPercentage}% de compatibilidade)`
  ];
  if (candidate.gaps?.length) {
    focusParts.push(`Lacunas a investigar: ${candidate.gaps.slice(0, 2).join('; ')}`);
  } else if (candidate.strengths?.length) {
    focusParts.push(`Pontos fortes a validar: ${candidate.strengths.slice(0, 2).join('; ')}`);
  }
  return {
    role: candidate.jobTitle,
    focus: focusParts.join(' | '),
    candidateId: candidate.id,
    candidateName: candidate.candidateName,
  };
};

const ResumeAnalyzer: React.FC<ResumeAnalyzerProps> = ({
  preFilledJob,
  onCandidateSelect,
  onInterviewClick,
  usage,
  onUsageUpdate,
  onRefreshUsage,
}) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CandidateAnalysis | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateAnalysis | null>(null);
  const [activeCandidateId, setActiveCandidateId] = useState<string | null>(null);
  const [quotaErrorType, setQuotaErrorType] = useState<'resumes' | 'daily' | null>(null);
  const [jobText, setJobText] = useState(preFilledJob || '');
  const [resumeText, setResumeText] = useState('');
  const [candidateName, setCandidateName] = useState('');
  
  const [candidateHistory, setCandidateHistory] = useState<CandidateAnalysis[]>([]);
  const [jobHistory, setJobHistory] = useState<JobDescription[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string>('all');
  const [syncingApplications, setSyncingApplications] = useState(false);
  const [hasPendingTrialLimit, setHasPendingTrialLimit] = useState(false);

  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showFeedback = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const syncIncomingApplications = useCallback(
    async (notify = false) => {
      setSyncingApplications(true);
      try {
        const res = await fetchMyApplications();
        setHasPendingTrialLimit(res.hasPendingTrialLimit);
        setCandidateHistory((prev) => {
          let base = prev;
          if (base.length === 0) {
            try {
              const saved = localStorage.getItem('recruitai_candidate_history');
              if (saved) base = JSON.parse(saved);
            } catch {
              base = prev;
            }
          }
          const serverMap = new Map(res.applications.map((item) => [item.id, item]));
          const merged = [
            ...res.applications,
            ...base.filter((item) => item.source !== 'Link Público' && !serverMap.has(item.id)),
          ];
          localStorage.setItem('recruitai_candidate_history', JSON.stringify(merged));
          return merged;
        });
        await onRefreshUsage?.();
        if (notify) {
          showFeedback(
            res.applications.length > 0
              ? 'Candidaturas recebidas atualizadas no Ranking.'
              : 'Nenhuma candidatura recebida por link público ainda.',
            'info'
          );
        }
      } catch (err) {
        console.warn('Erro ao sincronizar candidaturas:', err);
        if (notify) {
          showFeedback('Não foi possível atualizar as candidaturas no momento.', 'error');
        }
      } finally {
        setSyncingApplications(false);
      }
    },
    [onRefreshUsage]
  );

  useEffect(() => {
    if (preFilledJob) setJobText(preFilledJob);
    
    const savedCandidates = localStorage.getItem('recruitai_candidate_history');
    if (savedCandidates) {
      try {
        setCandidateHistory(JSON.parse(savedCandidates));
      } catch (e) { console.error(e); }
    }

    const savedJobs = localStorage.getItem('recruitai_job_history');
    if (savedJobs) {
      try {
        setJobHistory(JSON.parse(savedJobs));
      } catch (e) { console.error(e); }
    }

    syncIncomingApplications(false);
  }, [preFilledJob, syncIncomingApplications]);

  const limitReachedType: 'resumes' | 'daily' | null =
    usage?.resumesRemaining === 0
      ? 'resumes'
      : usage?.dailyResumesRemaining === 0
      ? 'daily'
      : quotaErrorType;

  const handleAnalyze = async () => {
    if (limitReachedType) return;
    if (!jobText.trim() || !resumeText.trim() || !candidateName.trim()) {
      showFeedback('Por favor, preencha o nome do candidato, descrição da vaga e currículo.', 'error');
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const res = await analyzeResume(jobText, resumeText);

      const newAnalysis: CandidateAnalysis = {
        ...res,
        id: crypto.randomUUID(),
        candidateName: candidateName.trim(),
        jobTitle: jobText.split('\n')[0].substring(0, 50),
        timestamp: Date.now(),
        source: 'Manual'
      };

      setResult(newAnalysis);
      setActiveCandidateId(newAnalysis.id);
      onCandidateSelect?.(buildInterviewPrefill(newAnalysis));
      const updatedHistory = [newAnalysis, ...candidateHistory];
      setCandidateHistory(updatedHistory);
      localStorage.setItem('recruitai_candidate_history', JSON.stringify(updatedHistory));
      showFeedback(`Análise concluída com sucesso para ${candidateName}!`, 'success');
    } catch (error: any) {
      if (error instanceof ApiQuotaError) {
        if (error.usage) onUsageUpdate?.(error.usage);
        setQuotaErrorType(error.code === 'DAILY_LIMIT_REACHED' ? 'daily' : 'resumes');
      } else {
        console.error(error);
        showFeedback(error?.message || 'Erro ao realizar a análise do currículo. Tente novamente.', 'error');
      }
    } finally {
      setLoading(false);
      await onRefreshUsage?.();
    }
  };

  const selectCandidateForContext = (candidate: CandidateAnalysis) => {
    setActiveCandidateId(candidate.id);
    onCandidateSelect?.(buildInterviewPrefill(candidate));
  };

  const deleteCandidate = (id: string) => {
    const target = candidateHistory.find(c => c.id === id);
    const updated = candidateHistory.filter(c => c.id !== id);
    setCandidateHistory(updated);
    localStorage.setItem('recruitai_candidate_history', JSON.stringify(updated));
    if (selectedCandidate?.id === id) setSelectedCandidate(null);
    if (result?.id === id) setResult(null);
    if (activeCandidateId === id) {
      setActiveCandidateId(null);
      onCandidateSelect?.(null);
    }
    if (target?.source === 'Link Público') {
      deleteServerApplication(id).catch(() => undefined);
    }
  };

  const filteredCandidates = candidateHistory
    .filter(c => {
      const matchesSearch = c.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           c.jobTitle.toLowerCase().includes(searchTerm.toLowerCase());
      if (selectedJobId === 'all') return matchesSearch;
      const targetJob = jobHistory.find(j => j.id === selectedJobId);
      return matchesSearch && (targetJob ? c.jobTitle.toLowerCase().includes(targetJob.title.toLowerCase()) : true);
    })
    .sort((a, b) => {
      const aPending = a.status === 'pending';
      const bPending = b.status === 'pending';
      if (aPending !== bPending) return aPending ? 1 : -1;
      if (aPending && bPending) return b.timestamp - a.timestamp;
      return b.matchPercentage - a.matchPercentage;
    });

  const showPendingTrialAlert =
    hasPendingTrialLimit ||
    candidateHistory.some((c) => c.status === 'pending' && c.pendingReason === 'trial_limit');

  return (
    <div className="max-w-7xl mx-auto space-y-16 pb-24">
      {feedback && (
        <div className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold shadow-lg transition-all no-print ${
          feedback.type === 'error' 
            ? 'bg-red-500/10 border border-red-500/30 text-red-500 dark:text-red-400' 
            : feedback.type === 'info'
            ? 'bg-blue-500/10 border border-blue-500/30 text-blue-500 dark:text-blue-400'
            : 'bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400'
        }`}>
          <div className="flex items-center gap-3">
            <i className={`fas ${
              feedback.type === 'error' ? 'fa-triangle-exclamation' : feedback.type === 'info' ? 'fa-circle-info' : 'fa-circle-check'
            } text-lg`}></i>
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            title="Fechar aviso"
            aria-label="Fechar aviso"
            className="opacity-70 hover:opacity-100"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
      
      {/* Entrada de Dados */}
      <div className="bg-white dark:bg-slate-900 p-10 md:p-14 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 relative no-print">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div className="w-full md:w-2/3">
             <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] mb-4 block ml-1">Entrada Manual</label>
             <div className="relative group">
               <i className="fas fa-user-plus absolute left-6 top-1/2 -translate-y-1/2 text-orange-500 group-focus-within:text-purple-500 transition-colors"></i>
               <input 
                  type="text"
                  className="w-full px-16 py-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-500 outline-none text-2xl font-black transition-all"
                  placeholder="Nome do Candidato"
                  value={candidateName}
                  onChange={e => setCandidateName(e.target.value)}
               />
             </div>
          </div>
          <div className="w-full md:w-1/3">
             <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] mb-4 block ml-1">Contexto</label>
              <select 
                onChange={(e) => {
                  const job = jobHistory.find(j => j.id === e.target.value);
                  if (job) {
                    const metaBlock = [
                      job.location ? `Local: ${job.location}` : '',
                      job.workModel ? `Modelo de trabalho: ${job.workModel}` : '',
                      job.salary ? `Salário: ${job.salary}` : '',
                    ].filter(Boolean).join(' | ');
                    const reqBlock = job.requirements?.length ? `\n\nRequisitos:\n${job.requirements.join('\n')}` : '';
                    setJobText([job.title, metaBlock, job.summary].filter(Boolean).join('\n\n') + reqBlock);
                  }
                }}
                className="w-full px-6 py-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none font-bold text-sm"
              >
               <option value="">Vagas Salvas...</option>
               {jobHistory.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
             </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <textarea
            className="w-full h-80 px-8 py-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 outline-none resize-none text-sm font-medium"
            placeholder="Descrição da Vaga..."
            value={jobText}
            onChange={e => setJobText(e.target.value)}
          />
          <textarea
            className="w-full h-80 px-8 py-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-purple-500/10 outline-none resize-none text-sm font-medium"
            placeholder="Conteúdo do Currículo..."
            value={resumeText}
            onChange={e => setResumeText(e.target.value)}
          />
        </div>

        <div className="mt-8 flex items-center justify-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 max-w-xl mx-auto text-center">
          <i className="fas fa-shield-halved text-purple-500 shrink-0"></i>
          <span>Privacidade: os dados do currículo são usados somente para a análise.</span>
        </div>

        {limitReachedType && (
          <div className="mt-8">
            <TrialLimitNotice type={limitReachedType} />
          </div>
        )}

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            onClick={handleAnalyze}
            disabled={loading || Boolean(limitReachedType)}
            className="bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-black py-6 px-20 rounded-2xl transition-all shadow-3xl hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed uppercase text-xs tracking-[0.3em]"
          >
            {loading ? 'Analisando...' : limitReachedType ? 'Limite do Teste Atingido' : 'Análise Instantânea IA'}
          </button>
          {usage && !limitReachedType && (
            <p className="text-center text-xs font-medium text-slate-400 dark:text-slate-500">
              Modo de teste: restam {usage.resumesRemaining} de {usage.resumesLimit} análises de currículo.
            </p>
          )}
        </div>
      </div>

      {/* Resultado da Análise Recente */}
      {result && (
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 p-10 md:p-14 space-y-10 animate-fade-in no-print">
          {result.aiNotice && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/40 px-5 py-4 text-sm font-medium text-amber-800 dark:text-amber-300">
              <i className="fas fa-triangle-exclamation mr-2"></i>{result.aiNotice}
            </div>
          )}

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-8 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em] block mb-2">Resultado da Análise</span>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{result.candidateName}</h3>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">{result.jobTitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-5 bg-slate-50 dark:bg-slate-950 px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">Compatibilidade</span>
                  <span className={`text-3xl font-black ${result.matchPercentage > 80 ? 'text-green-500' : 'text-orange-500'}`}>
                    {result.matchPercentage}%
                  </span>
                </div>
                <div className="w-28 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${result.matchPercentage > 80 ? 'bg-green-500' : 'bg-orange-500'}`}
                    style={{ width: `${result.matchPercentage}%` }}
                  ></div>
                </div>
              </div>
              {onInterviewClick && (
                <button
                  onClick={() => onInterviewClick(buildInterviewPrefill(result))}
                  className="px-6 py-4 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2.5 shadow-lg shadow-purple-500/20"
                >
                  <i className="fas fa-comments"></i> Preparar Entrevista
                </button>
              )}
            </div>
          </div>

          {result.recommendation && (
            <div className="bg-slate-50 dark:bg-slate-950/70 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
              <h4 className="text-[10px] font-black text-purple-500 uppercase tracking-[0.3em] mb-2">Parecer Geral</h4>
              <p className="text-slate-700 dark:text-slate-300 font-medium leading-relaxed">{result.recommendation}</p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-green-500/5 border border-green-500/20 rounded-3xl p-8">
              <h4 className="text-xs font-black text-green-600 dark:text-green-400 uppercase tracking-[0.25em] mb-6 flex items-center gap-2">
                <i className="fas fa-circle-check"></i> Pontos Fortes
              </h4>
              {result.strengths?.length ? (
                <ul className="space-y-3">
                  {result.strengths.map((item, idx) => (
                    <li key={idx} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                      <i className="fas fa-check text-green-500 mt-1 text-xs shrink-0"></i>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">Nenhum ponto forte destacado.</p>
              )}
            </div>

            <div className="bg-orange-500/5 border border-orange-500/20 rounded-3xl p-8">
              <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.25em] mb-6 flex items-center gap-2">
                <i className="fas fa-triangle-exclamation"></i> Lacunas nos Requisitos
              </h4>
              {result.gaps?.length ? (
                <ul className="space-y-3">
                  {result.gaps.map((item, idx) => (
                    <li key={idx} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                      <i className="fas fa-minus text-orange-500 mt-1 text-xs shrink-0"></i>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">Nenhuma lacuna relevante identificada.</p>
              )}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-3xl p-8">
            <h4 className="text-xs font-black text-purple-500 uppercase tracking-[0.25em] mb-6 flex items-center gap-2">
              <i className="fas fa-quote-left"></i> Trechos do Currículo que Sustentam a Avaliação
            </h4>
            {result.evidenceExcerpts?.length ? (
              <div className="space-y-3">
                {result.evidenceExcerpts.map((excerpt, idx) => (
                  <blockquote
                    key={idx}
                    className="pl-4 border-l-4 border-purple-500 text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed bg-white dark:bg-slate-900 p-4 rounded-r-2xl"
                  >
                    "{excerpt}"
                  </blockquote>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Nenhum trecho literal extraído para esta análise.</p>
            )}
          </div>
        </div>
      )}

      {/* Ranking Visual de Talentos */}
      <div className="bg-slate-950 rounded-[3rem] p-12 text-white border border-slate-800 relative overflow-hidden">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-10 gap-8">
          <div>
            <h3 className="text-4xl font-black mb-2 flex items-center gap-4">
               <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center text-white"><i className="fas fa-medal"></i></div>
               Ranking de Talentos
            </h3>
            <p className="text-slate-500 font-medium">Triagem inteligente baseada em aderência técnica e comportamental.</p>
          </div>
          <div className="flex flex-wrap gap-3 w-full xl:w-auto">
             <button
               type="button"
               onClick={() => syncIncomingApplications(true)}
               disabled={syncingApplications}
               title="Atualizar candidaturas recebidas pelos links públicos"
               className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-2xl px-5 py-4 text-xs font-black uppercase tracking-wider text-slate-300 hover:text-orange-400 transition-all flex items-center gap-2 disabled:opacity-60"
             >
               <i className={`fas fa-rotate ${syncingApplications ? 'animate-spin' : ''}`}></i>
               <span>Atualizar</span>
             </button>
             <input 
                type="text" 
                placeholder="Pesquisar..." 
                className="bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 text-sm font-bold flex-1 min-w-[180px]"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
             />
             <select 
                className="bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 text-sm font-bold"
                value={selectedJobId}
                onChange={e => setSelectedJobId(e.target.value)}
             >
                <option value="all">Filtro: Todas Vagas</option>
                {jobHistory.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
             </select>
          </div>
        </div>

        {showPendingTrialAlert && (
          <div className="mb-10 rounded-3xl border border-amber-500/40 bg-amber-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                <i className="fas fa-hourglass-half"></i>
              </div>
              <div>
                <h4 className="text-base font-black text-amber-300">
                  Seu teste gratuito de análises terminou — candidaturas continuam sendo guardadas
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 font-medium mt-1 leading-relaxed">
                  Novas candidaturas recebidas pelo link público continuam entrando no Ranking como "Aguardando análise", sem consumir IA. Entre em contato para conhecer os planos.
                </p>
              </div>
            </div>
            <a
              href="https://wa.me/5532991404161"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black uppercase tracking-wider transition-all inline-flex items-center justify-center gap-2 shrink-0"
            >
              <i className="fab fa-whatsapp"></i> Conhecer planos
            </a>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] border-b border-slate-800">
                <th className="pb-8 pl-6">Posição</th>
                <th className="pb-8">Origem</th>
                <th className="pb-8">Candidato</th>
                <th className="pb-8">Compatibilidade</th>
                <th className="pb-8 text-right pr-6">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {filteredCandidates.map((c, index) => (
                <tr
                  key={c.id}
                  onClick={() => selectCandidateForContext(c)}
                  className={`group cursor-pointer transition-all ${
                    activeCandidateId === c.id ? 'bg-orange-500/10' : 'hover:bg-white/5'
                  }`}
                >
                  <td className="py-8 pl-6">
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${
                      c.status === 'pending'
                        ? 'bg-slate-800 text-amber-400'
                        : index === 0
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-800 text-slate-500'
                    }`}>
                      {c.status === 'pending' ? '—' : index + 1}
                    </span>
                  </td>
                  <td className="py-8">
                    {c.source === 'Link Público' ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-400" title="Recebido pelo Link Público">
                        <i className="fas fa-link"></i>
                        <span>Link Público</span>
                      </span>
                    ) : c.source === 'Gmail' ? <i className="fab fa-google text-red-500 text-xl" title="Gmail"></i> : 
                     c.source === 'Drive' ? <i className="fas fa-cloud text-purple-500 text-xl" title="Google Drive"></i> : 
                     c.source === 'LinkedIn' ? <i className="fab fa-linkedin text-blue-500 text-xl" title="LinkedIn"></i> :
                     <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400" title="Manual">
                       <i className="fas fa-keyboard text-slate-500"></i>
                       <span>Manual</span>
                     </span>}
                  </td>
                  <td className="py-8">
                    <div className="font-black text-xl flex items-center gap-2 flex-wrap">
                      <span>{c.candidateName}</span>
                      {activeCandidateId === c.id && (
                        <span className="text-[10px] font-black uppercase tracking-widest bg-orange-500/20 text-orange-400 px-2.5 py-0.5 rounded-full">
                          Selecionado
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{c.jobTitle}</div>
                    {c.contact && (
                      <div className="text-xs text-slate-400 font-medium mt-0.5">{c.contact}</div>
                    )}
                  </td>
                  <td className="py-8">
                    {c.status === 'pending' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-black uppercase tracking-wider">
                        <i className="fas fa-clock"></i> Aguardando análise
                      </span>
                    ) : (
                      <div className="flex items-center gap-4">
                        <div className="w-32 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div 
                            className={`h-full ${c.matchPercentage > 80 ? 'bg-green-500' : 'bg-orange-500'}`}
                            style={{ width: `${c.matchPercentage}%` }}
                          ></div>
                        </div>
                        <span className="font-black text-lg">{c.matchPercentage}%</span>
                      </div>
                    )}
                  </td>
                  <td className="py-8 text-right pr-6">
                    <div className="flex justify-end flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                      <button 
                        onClick={() => {
                          selectCandidateForContext(c);
                          setSelectedCandidate(c);
                        }}
                        title="Ver detalhes da avaliação"
                        aria-label={`Ver detalhes de ${c.candidateName}`}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-orange-500 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-bold"
                      >
                        <i className="fas fa-eye"></i>
                        <span>Detalhes</span>
                      </button>
                      {onInterviewClick && (
                        <button
                          onClick={() => {
                            selectCandidateForContext(c);
                            onInterviewClick(buildInterviewPrefill(c));
                          }}
                          title="Gerar roteiro de entrevista para este candidato"
                          aria-label={`Gerar entrevista para ${c.candidateName}`}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-purple-600 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-bold"
                        >
                          <i className="fas fa-comments"></i>
                          <span>Entrevista</span>
                        </button>
                      )}
                      <button 
                        onClick={() => deleteCandidate(c.id)}
                        title="Excluir candidato"
                        aria-label={`Excluir ${c.candidateName}`}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-red-500 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-bold"
                      >
                        <i className="fas fa-trash"></i>
                        <span>Excluir</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Painel de Detalhes do Candidato */}
      {selectedCandidate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedCandidate(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div>
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em] block mb-1">
                  Detalhes da Avaliação • {selectedCandidate.source || 'Manual'}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedCandidate.candidateName}
                </h3>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                  {selectedCandidate.jobTitle}
                </p>
                {(selectedCandidate.contact || selectedCandidate.fileName) && (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1.5 flex flex-wrap gap-3">
                    {selectedCandidate.contact && (
                      <span><i className="fas fa-address-book text-orange-500 mr-1.5"></i>{selectedCandidate.contact}</span>
                    )}
                    {selectedCandidate.fileName && (
                      <span><i className="fas fa-file text-purple-500 mr-1.5"></i>{selectedCandidate.fileName}</span>
                    )}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedCandidate(null)}
                title="Fechar detalhes"
                aria-label="Fechar detalhes"
                className="w-11 h-11 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all shrink-0"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                    Compatibilidade com a Vaga
                  </span>
                  {selectedCandidate.status === 'pending' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-black uppercase tracking-wider mt-1">
                      <i className="fas fa-clock"></i> Aguardando análise
                    </span>
                  ) : (
                    <div className="flex items-center gap-4">
                      <span className={`text-4xl font-black ${selectedCandidate.matchPercentage > 80 ? 'text-green-500' : 'text-orange-500'}`}>
                        {selectedCandidate.matchPercentage}%
                      </span>
                      <div className="w-36 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${selectedCandidate.matchPercentage > 80 ? 'bg-green-500' : 'bg-orange-500'}`}
                          style={{ width: `${selectedCandidate.matchPercentage}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>
                <span className="text-xs font-bold text-slate-400">
                  {new Date(selectedCandidate.timestamp).toLocaleDateString()}
                </span>
              </div>

              {selectedCandidate.recommendation && (
                <div className="bg-slate-50 dark:bg-slate-950/60 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <h4 className="text-[10px] font-black text-purple-500 uppercase tracking-[0.3em] mb-2">Parecer Geral</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                    {selectedCandidate.recommendation}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-green-600 dark:text-green-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-circle-check"></i> Pontos Fortes
                  </h4>
                  {selectedCandidate.strengths?.length ? (
                    <ul className="space-y-2.5">
                      {selectedCandidate.strengths.map((s, idx) => (
                        <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                          <i className="fas fa-check text-green-500 mt-1 text-xs shrink-0"></i>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-400">Nenhum ponto forte registrado.</p>
                  )}
                </div>

                <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-triangle-exclamation"></i> Lacunas nos Requisitos
                  </h4>
                  {selectedCandidate.gaps?.length ? (
                    <ul className="space-y-2.5">
                      {selectedCandidate.gaps.map((g, idx) => (
                        <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                          <i className="fas fa-minus text-orange-500 mt-1 text-xs shrink-0"></i>
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-400">Nenhuma lacuna relevante identificada.</p>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <h4 className="text-xs font-black text-purple-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                  <i className="fas fa-quote-left"></i> Trechos do Currículo que Sustentam a Avaliação
                </h4>
                {selectedCandidate.evidenceExcerpts?.length ? (
                  <div className="space-y-3">
                    {selectedCandidate.evidenceExcerpts.map((excerpt, idx) => (
                      <blockquote
                        key={idx}
                        className="pl-4 border-l-4 border-purple-500 text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed bg-white dark:bg-slate-900 p-4 rounded-r-xl"
                      >
                        "{excerpt}"
                      </blockquote>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">Nenhum trecho literal registrado para esta análise.</p>
                )}
              </div>

              {selectedCandidate.suggestedQuestions?.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-blue-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-comments"></i> Perguntas Sugeridas
                  </h4>
                  <ul className="space-y-2.5">
                    {selectedCandidate.suggestedQuestions.map((q, idx) => (
                      <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                        <span className="text-blue-500 font-black">{idx + 1}.</span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-end gap-3 bg-slate-50/50 dark:bg-slate-950/50">
              {onInterviewClick && (
                <button
                  onClick={() => {
                    const prefill = buildInterviewPrefill(selectedCandidate);
                    setSelectedCandidate(null);
                    onInterviewClick(prefill);
                  }}
                  className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-purple-500/20"
                >
                  <i className="fas fa-comments"></i> Preparar Entrevista
                </button>
              )}
              <button
                onClick={() => setSelectedCandidate(null)}
                className="px-8 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResumeAnalyzer;
