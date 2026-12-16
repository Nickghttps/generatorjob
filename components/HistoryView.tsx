import React, { useState, useEffect } from 'react';
import {
  CandidateAnalysis,
  InterviewPrefill,
  JobDescription,
  SavedInterviewScript,
} from '../types';
import { deleteServerApplication, fetchMyApplications } from '../services/geminiService';

interface HistoryViewProps {
  onInterviewClick?: (prefill: InterviewPrefill) => void;
}

type HistoryTab = 'jobs' | 'analyses' | 'interviews';

const HistoryView: React.FC<HistoryViewProps> = ({ onInterviewClick }) => {
  const [activeTab, setActiveTab] = useState<HistoryTab>('jobs');

  const [jobHistory, setJobHistory] = useState<JobDescription[]>([]);
  const [analysisHistory, setAnalysisHistory] = useState<CandidateAnalysis[]>([]);
  const [interviewHistory, setInterviewHistory] = useState<SavedInterviewScript[]>([]);

  const [selectedJob, setSelectedJob] = useState<JobDescription | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<CandidateAnalysis | null>(null);
  const [selectedScript, setSelectedScript] = useState<SavedInterviewScript | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    try {
      const savedJobs = localStorage.getItem('recruitai_job_history');
      if (savedJobs) setJobHistory(JSON.parse(savedJobs));
    } catch (e) {
      console.error(e);
    }

    let localAnalyses: CandidateAnalysis[] = [];
    try {
      const savedAnalyses = localStorage.getItem('recruitai_candidate_history');
      if (savedAnalyses) {
        localAnalyses = JSON.parse(savedAnalyses);
        setAnalysisHistory(localAnalyses);
      }
    } catch (e) {
      console.error(e);
    }

    try {
      const savedInterviews = localStorage.getItem('recruitai_interview_history');
      if (savedInterviews) setInterviewHistory(JSON.parse(savedInterviews));
    } catch (e) {
      console.error(e);
    }

    fetchMyApplications()
      .then((res) => {
        if (!Array.isArray(res.applications)) return;
        setAnalysisHistory((prev) => {
          const base = prev.length ? prev : localAnalyses;
          const serverMap = new Map(res.applications.map((item) => [item.id, item]));
          const merged = [
            ...res.applications,
            ...base.filter((item) => item.source !== 'Link Público' && !serverMap.has(item.id)),
          ].sort((a, b) => b.timestamp - a.timestamp);
          localStorage.setItem('recruitai_candidate_history', JSON.stringify(merged));
          return merged;
        });
      })
      .catch((err) => console.warn('Erro ao sincronizar candidaturas no histórico:', err));
  }, []);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const deleteJobFromHistory = (id: string) => {
    const updated = jobHistory.filter(j => j.id !== id);
    setJobHistory(updated);
    localStorage.setItem('recruitai_job_history', JSON.stringify(updated));
    if (selectedJob?.id === id) setSelectedJob(null);
    showFeedback('Vaga removida do histórico.');
  };

  const deleteAnalysisFromHistory = (id: string) => {
    const target = analysisHistory.find(a => a.id === id);
    const updated = analysisHistory.filter(a => a.id !== id);
    setAnalysisHistory(updated);
    localStorage.setItem('recruitai_candidate_history', JSON.stringify(updated));
    if (selectedAnalysis?.id === id) setSelectedAnalysis(null);
    if (target?.source === 'Link Público') {
      deleteServerApplication(id).catch(() => undefined);
    }
    showFeedback('Análise de currículo removida do histórico.');
  };

  const deleteScriptFromHistory = (id: string) => {
    const updated = interviewHistory.filter(s => s.id !== id);
    setInterviewHistory(updated);
    localStorage.setItem('recruitai_interview_history', JSON.stringify(updated));
    if (selectedScript?.id === id) setSelectedScript(null);
    showFeedback('Roteiro de entrevista removido do histórico.');
  };

  const copyJobToClipboard = (job: JobDescription) => {
    const metaParts = [
      job.location ? `Local: ${job.location}` : '',
      job.workModel ? `Modelo de trabalho: ${job.workModel}` : '',
      job.salary ? `Salário: ${job.salary}` : '',
    ].filter(Boolean);
    const parts = [`${job.title} (${job.seniority})`, metaParts.join(' | '), job.summary];
    if (job.requirements?.length) parts.push(`Requisitos:\n${job.requirements.join('\n')}`);
    if (job.responsibilities?.length) parts.push(`Responsabilidades:\n${job.responsibilities.join('\n')}`);
    if (job.niceToHave?.length) parts.push(`Diferenciais:\n${job.niceToHave.join('\n')}`);
    if (job.benefits?.length) parts.push(`Benefícios:\n${job.benefits.join('\n')}`);
    navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n'));
    showFeedback('Vaga copiada para a área de transferência!');
  };

  const shareJob = async (job: JobDescription) => {
    const shareData = {
      title: `Vaga: ${job.title}`,
      text: `Confira esta vaga gerada via GeneratorJob: ${job.title} (${job.seniority})\n\n${job.summary}`,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (e) {
        copyJobToClipboard(job);
      }
    } else {
      copyJobToClipboard(job);
    }
  };

  const getPublicApplyUrl = (publicId: string) =>
    `${window.location.origin}/candidatura/${publicId}`;

  const getSuggestedPostText = (job: JobDescription) => {
    if (!job.publicId) return '';
    const url = getPublicApplyUrl(job.publicId);
    return `Estamos com uma vaga aberta para ${job.title}${job.companyName ? ` na ${job.companyName}` : ''}! Candidate-se enviando seu currículo pelo link: ${url}`;
  };

  const copyPublicApplyLink = (job: JobDescription) => {
    if (!job.publicId) return;
    navigator.clipboard.writeText(getPublicApplyUrl(job.publicId));
    showFeedback('Link de candidatura copiado!');
  };

  const copySuggestedPostWithLink = (job: JobDescription) => {
    const text = getSuggestedPostText(job);
    if (!text) return;
    navigator.clipboard.writeText(text);
    showFeedback('Texto sugerido com o link copiado!');
  };

  const copyAnalysisToClipboard = (analysis: CandidateAnalysis) => {
    const parts = [
      `Candidato: ${analysis.candidateName}`,
      `Vaga: ${analysis.jobTitle}`,
      `Compatibilidade: ${analysis.matchPercentage}%`,
      analysis.recommendation ? `Parecer: ${analysis.recommendation}` : '',
      analysis.strengths?.length ? `Pontos Fortes:\n- ${analysis.strengths.join('\n- ')}` : '',
      analysis.gaps?.length ? `Lacunas:\n- ${analysis.gaps.join('\n- ')}` : '',
      analysis.evidenceExcerpts?.length ? `Trechos do Currículo:\n- "${analysis.evidenceExcerpts.join('"\n- "')}"` : '',
    ];
    navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n'));
    showFeedback('Resumo da análise copiado!');
  };

  const copyScriptToClipboard = (script: SavedInterviewScript) => {
    const header = [
      `Roteiro de Entrevista: ${script.role}`,
      script.focus ? `Foco: ${script.focus}` : '',
    ].filter(Boolean).join('\n');

    const body = script.questions
      .map(
        (q, i) =>
          `${i + 1}. [${q.category}] ${q.question}\nIntenção: ${q.intent}\nEvidências de Sucesso: ${q.expectedAnswer}`
      )
      .join('\n\n');

    navigator.clipboard.writeText(`${header}\n\n${body}`);
    showFeedback('Roteiro de entrevista copiado!');
  };

  const downloadPDF = () => {
    window.print();
  };

  const confirmClearHistory = () => {
    if (activeTab === 'jobs') {
      localStorage.removeItem('recruitai_job_history');
      setJobHistory([]);
      setSelectedJob(null);
      showFeedback('Histórico de vagas limpo com sucesso.');
    } else if (activeTab === 'analyses') {
      localStorage.removeItem('recruitai_candidate_history');
      setAnalysisHistory([]);
      setSelectedAnalysis(null);
      showFeedback('Histórico de análises limpo com sucesso.');
    } else {
      localStorage.removeItem('recruitai_interview_history');
      setInterviewHistory([]);
      setSelectedScript(null);
      showFeedback('Histórico de roteiros limpo com sucesso.');
    }
    setShowClearConfirm(false);
  };

  const buildPrefillFromAnalysis = (analysis: CandidateAnalysis): InterviewPrefill => {
    const focusParts = [`Candidato: ${analysis.candidateName} (${analysis.matchPercentage}% de compatibilidade)`];
    if (analysis.gaps?.length) {
      focusParts.push(`Lacunas a investigar: ${analysis.gaps.slice(0, 2).join('; ')}`);
    } else if (analysis.strengths?.length) {
      focusParts.push(`Pontos fortes a validar: ${analysis.strengths.slice(0, 2).join('; ')}`);
    }
    return {
      role: analysis.jobTitle,
      focus: focusParts.join(' | '),
      candidateId: analysis.id,
      candidateName: analysis.candidateName,
    };
  };

  const activeCount =
    activeTab === 'jobs'
      ? jobHistory.length
      : activeTab === 'analyses'
      ? analysisHistory.length
      : interviewHistory.length;

  const clearModalCopy =
    activeTab === 'jobs'
      ? { title: 'Limpar histórico de vagas?', desc: 'Esta ação apagará permanentemente todas as vagas salvas neste dispositivo.' }
      : activeTab === 'analyses'
      ? { title: 'Limpar histórico de análises?', desc: 'Esta ação apagará permanentemente todas as análises de currículo salvas neste dispositivo.' }
      : { title: 'Limpar histórico de roteiros?', desc: 'Esta ação apagará permanentemente todos os roteiros de entrevista salvos neste dispositivo.' };

  const tabs: { id: HistoryTab; label: string; icon: string; count: number }[] = [
    { id: 'jobs', label: 'Vagas', icon: 'fa-briefcase', count: jobHistory.length },
    { id: 'analyses', label: 'Análises', icon: 'fa-file-lines', count: analysisHistory.length },
    { id: 'interviews', label: 'Entrevistas', icon: 'fa-comments', count: interviewHistory.length },
  ];

  return (
    <div className="space-y-12 animate-fade-in pb-20">
      {feedback && (
        <div className="p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400 shadow-lg no-print">
          <div className="flex items-center gap-3">
            <i className="fas fa-circle-check text-lg"></i>
            <span>{feedback}</span>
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

      {showClearConfirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-sm animate-fade-in no-print">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 rounded-3xl max-w-md w-full shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto text-2xl">
              <i className="fas fa-triangle-exclamation"></i>
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">{clearModalCopy.title}</h3>
              <p className="text-slate-500 text-sm font-medium">{clearModalCopy.desc}</p>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all text-xs uppercase tracking-wider"
              >
                Cancelar
              </button>
              <button
                onClick={confirmClearHistory}
                className="flex-1 py-3 px-4 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 transition-all text-xs uppercase tracking-wider shadow-lg shadow-red-500/20"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 no-print">
        <div className="text-left">
          <h1 className="text-5xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">
            Cofre de <span className="text-orange-500">Histórico</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-lg font-medium">
            Vagas, análises de currículo e roteiros de entrevista salvos neste dispositivo.
          </p>
        </div>
        {activeCount > 0 && (
          <button
            onClick={() => setShowClearConfirm(true)}
            className="px-6 py-3 text-red-500 hover:bg-red-500/10 rounded-2xl text-xs font-black transition-all border border-red-500/20 flex items-center gap-2 uppercase tracking-widest shrink-0"
          >
            <i className="fas fa-fire-alt"></i> Limpar Categoria
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-100 dark:bg-white/5 p-2 rounded-2xl w-fit no-print">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2.5 ${
              activeTab === tab.id
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30'
                : 'text-slate-500 hover:text-orange-500 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <i className={`fas ${tab.icon}`}></i>
            <span>{tab.label}</span>
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] ${
                activeTab === tab.id
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab: Vagas */}
      {activeTab === 'jobs' && (
        jobHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center no-print">
            <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 text-slate-300 dark:text-slate-600 text-4xl shadow-sm">
              <i className="fas fa-archive"></i>
            </div>
            <h3 className="text-2xl font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nenhuma vaga salva</h3>
            <p className="text-slate-400 dark:text-slate-600 mt-2 font-medium">Inicie a geração de vagas para preencher seu banco de oportunidades.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 no-print">
            {jobHistory.map((job) => (
              <div
                key={job.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/50 hover:shadow-2xl hover:border-orange-500/50 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-orange-500/5 to-purple-600/5 rounded-full -mr-10 -mt-10 blur-xl"></div>

                <div className="relative z-10">
                  <div className="flex justify-between items-start gap-2 mb-6">
                    <span className="text-[10px] font-black bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 px-3 py-1 rounded-full uppercase tracking-widest">
                      {job.seniority}
                    </span>
                    <button
                      onClick={() => deleteJobFromHistory(job.id)}
                      aria-label={`Excluir vaga ${job.title}`}
                      title="Excluir vaga"
                      className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 text-[11px] font-bold"
                    >
                      <i className="fas fa-trash-alt"></i>
                      <span>Excluir</span>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3 leading-tight group-hover:text-orange-500 transition-colors">{job.title}</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 line-clamp-3 leading-relaxed font-medium">
                    {job.summary}
                  </p>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-600 mb-8 flex items-center gap-3 uppercase tracking-wider">
                    <i className="far fa-calendar-alt text-purple-500"></i>
                    {new Date(job.timestamp).toLocaleDateString()}
                  </div>
                </div>

                <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  {job.publicId && (
                    <button
                      onClick={() => copyPublicApplyLink(job)}
                      title="Copiar link público de candidatura desta vaga"
                      className="w-full py-3 px-4 rounded-xl bg-orange-500/10 hover:bg-orange-500 text-orange-600 dark:text-orange-400 hover:text-white border border-orange-500/20 font-black text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                    >
                      <i className="fas fa-link"></i>
                      <span>Copiar link de candidatura</span>
                    </button>
                  )}
                  <div className="flex gap-3">
                    <button
                      onClick={() => setSelectedJob(job)}
                      title="Abrir detalhes da vaga"
                      className="flex-1 bg-slate-950 dark:bg-white dark:text-slate-950 text-white text-[11px] font-black py-4 rounded-2xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all flex items-center justify-center gap-2.5 uppercase tracking-widest shadow-lg"
                    >
                      <i className="fas fa-external-link-alt text-xs"></i> Abrir
                    </button>
                    <button
                      onClick={() => shareJob(job)}
                      title="Compartilhar vaga"
                      aria-label={`Compartilhar vaga ${job.title}`}
                      className="px-4 py-4 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-purple-500 dark:hover:text-purple-400 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider"
                    >
                      <i className="fas fa-share-nodes"></i>
                      <span>Compartilhar</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Tab: Análises de Currículo */}
      {activeTab === 'analyses' && (
        analysisHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center no-print">
            <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 text-slate-300 dark:text-slate-600 text-4xl shadow-sm">
              <i className="fas fa-file-lines"></i>
            </div>
            <h3 className="text-2xl font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nenhuma análise salva</h3>
            <p className="text-slate-400 dark:text-slate-600 mt-2 font-medium">Avalie currículos na aba Ranking para manter seu histórico de triagens.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 no-print">
            {analysisHistory.map((analysis) => (
              <div
                key={analysis.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/50 hover:shadow-2xl hover:border-purple-500/50 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-purple-500/5 to-orange-500/5 rounded-full -mr-10 -mt-10 blur-xl"></div>

                <div className="relative z-10">
                  <div className="flex justify-between items-start gap-2 mb-6">
                    <div className="flex items-center gap-2 flex-wrap">
                      {analysis.status === 'pending' ? (
                        <span className="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">
                          Aguardando análise
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${
                            analysis.matchPercentage > 80
                              ? 'bg-green-100 dark:bg-green-500/20 text-green-600 dark:text-green-400'
                              : 'bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400'
                          }`}
                        >
                          {analysis.matchPercentage}% Compatível
                        </span>
                      )}
                      <span className="text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-3 py-1 rounded-full uppercase tracking-widest">
                        {analysis.source || 'Manual'}
                      </span>
                    </div>
                    <button
                      onClick={() => deleteAnalysisFromHistory(analysis.id)}
                      aria-label={`Excluir análise de ${analysis.candidateName}`}
                      title="Excluir análise"
                      className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 text-[11px] font-bold shrink-0"
                    >
                      <i className="fas fa-trash-alt"></i>
                      <span>Excluir</span>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-1 leading-tight group-hover:text-purple-500 transition-colors">
                    {analysis.candidateName}
                  </h3>
                  <p className="text-xs font-bold text-orange-500 uppercase tracking-wider mb-4">
                    {analysis.jobTitle}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 line-clamp-3 leading-relaxed font-medium">
                    {analysis.recommendation || `${analysis.strengths?.length || 0} pontos fortes e ${analysis.gaps?.length || 0} lacunas identificadas.`}
                  </p>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-600 mb-8 flex items-center gap-3 uppercase tracking-wider">
                    <i className="far fa-calendar-alt text-purple-500"></i>
                    {new Date(analysis.timestamp).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex gap-3 pt-6 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  <button
                    onClick={() => setSelectedAnalysis(analysis)}
                    title="Abrir detalhes da análise"
                    className="flex-1 bg-slate-950 dark:bg-white dark:text-slate-950 text-white text-[11px] font-black py-4 rounded-2xl hover:bg-purple-600 dark:hover:bg-purple-500 dark:hover:text-white transition-all flex items-center justify-center gap-2.5 uppercase tracking-widest shadow-lg"
                  >
                    <i className="fas fa-external-link-alt text-xs"></i> Abrir
                  </button>
                  <button
                    onClick={() => copyAnalysisToClipboard(analysis)}
                    title="Copiar resumo da análise"
                    aria-label={`Copiar resumo de ${analysis.candidateName}`}
                    className="px-4 py-4 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-purple-500 dark:hover:text-purple-400 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider"
                  >
                    <i className="fas fa-copy"></i>
                    <span>Copiar</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Tab: Roteiros de Entrevista */}
      {activeTab === 'interviews' && (
        interviewHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center no-print">
            <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 text-slate-300 dark:text-slate-600 text-4xl shadow-sm">
              <i className="fas fa-comments"></i>
            </div>
            <h3 className="text-2xl font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nenhum roteiro salvo</h3>
            <p className="text-slate-400 dark:text-slate-600 mt-2 font-medium">Gere roteiros na aba Entrevistas para acessá-los aqui quando precisar.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 no-print">
            {interviewHistory.map((script) => (
              <div
                key={script.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/50 hover:shadow-2xl hover:border-orange-500/50 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-orange-500/5 to-purple-600/5 rounded-full -mr-10 -mt-10 blur-xl"></div>

                <div className="relative z-10">
                  <div className="flex justify-between items-start gap-2 mb-6">
                    <span className="text-[10px] font-black bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 px-3 py-1 rounded-full uppercase tracking-widest">
                      {script.questions.length} Questões
                    </span>
                    <button
                      onClick={() => deleteScriptFromHistory(script.id)}
                      aria-label={`Excluir roteiro para ${script.role}`}
                      title="Excluir roteiro"
                      className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 text-[11px] font-bold"
                    >
                      <i className="fas fa-trash-alt"></i>
                      <span>Excluir</span>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3 leading-tight group-hover:text-orange-500 transition-colors">
                    {script.role}
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 line-clamp-3 leading-relaxed font-medium">
                    {script.focus || 'Roteiro estruturado baseado em competências e comportamento.'}
                  </p>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-600 mb-8 flex items-center gap-3 uppercase tracking-wider">
                    <i className="far fa-calendar-alt text-purple-500"></i>
                    {new Date(script.timestamp).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex gap-3 pt-6 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  <button
                    onClick={() => setSelectedScript(script)}
                    title="Abrir roteiro completo"
                    className="flex-1 bg-slate-950 dark:bg-white dark:text-slate-950 text-white text-[11px] font-black py-4 rounded-2xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all flex items-center justify-center gap-2.5 uppercase tracking-widest shadow-lg"
                  >
                    <i className="fas fa-external-link-alt text-xs"></i> Abrir
                  </button>
                  <button
                    onClick={() => copyScriptToClipboard(script)}
                    title="Copiar roteiro de entrevista"
                    aria-label={`Copiar roteiro para ${script.role}`}
                    className="px-4 py-4 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-purple-500 dark:hover:text-purple-400 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider"
                  >
                    <i className="fas fa-copy"></i>
                    <span>Copiar</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Modal: Vaga */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedJob(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-5xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Histórico / Vaga</span>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                title="Fechar vaga"
                aria-label="Fechar vaga"
                className="w-10 h-10 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-12">
              <div className="job-card">
                <div className="bg-slate-950 p-12 rounded-3xl text-white mb-12 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/10 blur-[100px] rounded-full"></div>
                  <span className="bg-orange-500 text-[10px] font-black px-4 py-1 rounded-full uppercase tracking-widest mb-4 inline-block">{selectedJob.seniority}</span>
                  <h3 className="text-5xl font-black mb-4 tracking-tighter leading-tight">{selectedJob.title}</h3>
                  <div className="flex flex-wrap items-center gap-6 text-slate-400 font-bold text-xs uppercase tracking-[0.2em]">
                    {selectedJob.companyName && (
                      <span className="flex items-center gap-2 text-orange-400"><i className="fas fa-briefcase"></i> {selectedJob.companyName}</span>
                    )}
                    {selectedJob.department && (
                      <span className="flex items-center gap-2"><i className="fas fa-layer-group text-purple-500"></i> {selectedJob.department}</span>
                    )}
                    {selectedJob.location && (
                      <span className="flex items-center gap-2"><i className="fas fa-location-dot text-orange-500"></i> {selectedJob.location}</span>
                    )}
                    {selectedJob.workModel && (
                      <span className="flex items-center gap-2"><i className="fas fa-laptop-house text-purple-400"></i> {selectedJob.workModel}</span>
                    )}
                    {selectedJob.salary && (
                      <span className="flex items-center gap-2 text-green-400"><i className="fas fa-money-bill-wave"></i> {selectedJob.salary}</span>
                    )}
                    <span className="flex items-center gap-2"><i className="fas fa-fingerprint text-orange-500"></i> ID: {selectedJob.id.substring(0, 8)}</span>
                  </div>
                </div>

                <div className="space-y-16">
                  {selectedJob.summary && (
                    <section>
                      <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-6">A Missão</h4>
                      <p className="text-slate-700 dark:text-slate-300 text-2xl font-medium leading-relaxed">{selectedJob.summary}</p>
                    </section>
                  )}
                  {(selectedJob.responsibilities?.length > 0 || selectedJob.requirements?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                      {selectedJob.responsibilities?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-purple-500 uppercase tracking-[0.3em] mb-8">Responsabilidades</h4>
                          <ul className="space-y-4">
                            {selectedJob.responsibilities.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <i className="fas fa-chevron-right text-orange-500 mt-1.5 text-[10px]"></i> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {selectedJob.requirements?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">Requisitos Chave</h4>
                          <ul className="space-y-4">
                            {selectedJob.requirements.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <div className="w-2 h-2 rounded-full bg-purple-500 mt-2 shrink-0"></div> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </div>
                  )}
                  {(selectedJob.niceToHave?.length > 0 || selectedJob.benefits?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                      {selectedJob.niceToHave?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-purple-500 uppercase tracking-[0.3em] mb-8">Diferenciais</h4>
                          <ul className="space-y-4">
                            {selectedJob.niceToHave.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <i className="fas fa-plus text-purple-500 mt-1.5 text-[10px]"></i> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {selectedJob.benefits?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">Benefícios</h4>
                          <ul className="space-y-4">
                            {selectedJob.benefits.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <i className="fas fa-gift text-orange-500 mt-1.5 text-[10px]"></i> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </div>
                  )}
                  {selectedJob.publicId && (
                    <section className="bg-orange-50/70 dark:bg-orange-950/20 p-6 sm:p-8 rounded-3xl border border-orange-200 dark:border-orange-500/30 no-print space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.25em] flex items-center gap-2">
                          <i className="fas fa-link"></i> Link Público de Candidatura
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => copyPublicApplyLink(selectedJob)}
                            className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1.5"
                          >
                            <i className="fas fa-copy"></i> Copiar link de candidatura
                          </button>
                          <button
                            type="button"
                            onClick={() => copySuggestedPostWithLink(selectedJob)}
                            className="px-4 py-2 border border-orange-300 dark:border-orange-500/40 text-orange-600 dark:text-orange-400 rounded-xl font-black text-[10px] uppercase tracking-wider hover:bg-white dark:hover:bg-slate-900 transition-all"
                          >
                            Copiar texto + link
                          </button>
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-950 px-4 py-3 rounded-xl border border-orange-200/80 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 break-all">
                        {getPublicApplyUrl(selectedJob.publicId)}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 leading-relaxed">
                        {getSuggestedPostText(selectedJob)}
                      </p>
                    </section>
                  )}
                </div>
              </div>
            </div>

            <div className="p-8 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between gap-4 bg-slate-50 dark:bg-slate-950/50">
              <button
                onClick={() => deleteJobFromHistory(selectedJob.id)}
                className="px-6 py-4 border border-red-500/30 text-red-500 rounded-2xl font-black hover:bg-red-500/10 transition-all flex items-center gap-2 text-[11px] uppercase tracking-widest"
              >
                <i className="fas fa-trash-alt"></i> Excluir
              </button>
              <div className="flex flex-wrap gap-4">
                {selectedJob.publicId && (
                  <button
                    onClick={() => copyPublicApplyLink(selectedJob)}
                    className="px-6 py-4 bg-orange-500 text-white rounded-2xl font-black hover:bg-orange-600 transition-all flex items-center gap-2 text-[11px] uppercase tracking-widest shadow-lg shadow-orange-500/20"
                  >
                    <i className="fas fa-link"></i> Copiar link de candidatura
                  </button>
                )}
                <button
                  onClick={() => shareJob(selectedJob)}
                  className="px-8 py-4 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center gap-3 text-[11px] uppercase tracking-widest"
                >
                  <i className="fas fa-share-nodes text-purple-500"></i> Compartilhar
                </button>
                <button
                  onClick={downloadPDF}
                  className="px-10 py-4 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-2xl font-black hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all flex items-center gap-3 text-[11px] uppercase tracking-widest shadow-xl"
                >
                  <i className="fas fa-file-pdf"></i> Baixar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Análise de Currículo */}
      {selectedAnalysis && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedAnalysis(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div>
                <span className="text-[10px] font-black text-purple-500 uppercase tracking-[0.3em] block mb-1">
                  Análise de Currículo • {selectedAnalysis.source || 'Manual'}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedAnalysis.candidateName}
                </h3>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                  {selectedAnalysis.jobTitle}
                </p>
                {(selectedAnalysis.contact || selectedAnalysis.fileName) && (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1.5 flex flex-wrap gap-3">
                    {selectedAnalysis.contact && (
                      <span><i className="fas fa-address-book text-orange-500 mr-1.5"></i>{selectedAnalysis.contact}</span>
                    )}
                    {selectedAnalysis.fileName && (
                      <span><i className="fas fa-file text-purple-500 mr-1.5"></i>{selectedAnalysis.fileName}</span>
                    )}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedAnalysis(null)}
                title="Fechar análise"
                aria-label="Fechar análise"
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
                  {selectedAnalysis.status === 'pending' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-black uppercase tracking-wider mt-1">
                      <i className="fas fa-clock"></i> Aguardando análise
                    </span>
                  ) : (
                    <div className="flex items-center gap-4">
                      <span className={`text-4xl font-black ${selectedAnalysis.matchPercentage > 80 ? 'text-green-500' : 'text-orange-500'}`}>
                        {selectedAnalysis.matchPercentage}%
                      </span>
                      <div className="w-36 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${selectedAnalysis.matchPercentage > 80 ? 'bg-green-500' : 'bg-orange-500'}`}
                          style={{ width: `${selectedAnalysis.matchPercentage}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>
                <span className="text-xs font-bold text-slate-400">
                  {new Date(selectedAnalysis.timestamp).toLocaleDateString()}
                </span>
              </div>

              {selectedAnalysis.recommendation && (
                <div className="bg-slate-50 dark:bg-slate-950/60 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <h4 className="text-[10px] font-black text-purple-500 uppercase tracking-[0.3em] mb-2">Parecer Geral</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                    {selectedAnalysis.recommendation}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-green-600 dark:text-green-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-circle-check"></i> Pontos Fortes
                  </h4>
                  {selectedAnalysis.strengths?.length ? (
                    <ul className="space-y-2.5">
                      {selectedAnalysis.strengths.map((s, idx) => (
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
                  {selectedAnalysis.gaps?.length ? (
                    <ul className="space-y-2.5">
                      {selectedAnalysis.gaps.map((g, idx) => (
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
                {selectedAnalysis.evidenceExcerpts?.length ? (
                  <div className="space-y-3">
                    {selectedAnalysis.evidenceExcerpts.map((excerpt, idx) => (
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

              {selectedAnalysis.suggestedQuestions?.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-blue-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-comments"></i> Perguntas Sugeridas
                  </h4>
                  <ul className="space-y-2.5">
                    {selectedAnalysis.suggestedQuestions.map((q, idx) => (
                      <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                        <span className="text-blue-500 font-black">{idx + 1}.</span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/50">
              <button
                onClick={() => deleteAnalysisFromHistory(selectedAnalysis.id)}
                className="px-6 py-3 border border-red-500/30 text-red-500 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-red-500/10 transition-all flex items-center gap-2"
              >
                <i className="fas fa-trash-alt"></i> Excluir
              </button>
              <div className="flex flex-wrap gap-3">
                {onInterviewClick && (
                  <button
                    onClick={() => {
                      const prefill = buildPrefillFromAnalysis(selectedAnalysis);
                      setSelectedAnalysis(null);
                      onInterviewClick(prefill);
                    }}
                    className="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2"
                  >
                    <i className="fas fa-comments"></i> Preparar Entrevista
                  </button>
                )}
                <button
                  onClick={() => copyAnalysisToClipboard(selectedAnalysis)}
                  className="px-6 py-3 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center gap-2"
                >
                  <i className="fas fa-copy"></i> Copiar
                </button>
                <button
                  onClick={() => setSelectedAnalysis(null)}
                  className="px-8 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Roteiro de Entrevista */}
      {selectedScript && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedScript(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div>
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em] block mb-1">
                  Roteiro de Entrevista • {selectedScript.questions.length} Questões
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedScript.role}
                </h3>
                {selectedScript.focus && (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                    Foco: {selectedScript.focus}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedScript(null)}
                title="Fechar roteiro"
                aria-label="Fechar roteiro"
                className="w-11 h-11 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all shrink-0"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-6">
              {selectedScript.questions.map((q, i) => (
                <div
                  key={i}
                  className="bg-slate-50 dark:bg-slate-950/60 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <span className="inline-block px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 mb-3">
                        {q.category}
                      </span>
                      <h4 className="text-xl font-black text-slate-800 dark:text-white leading-tight">
                        {q.question}
                      </h4>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 text-orange-500 flex items-center justify-center shrink-0 font-black text-lg border border-slate-200 dark:border-slate-800">
                      {i + 1}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="block font-black text-orange-500 uppercase tracking-widest text-[10px] mb-2">
                        Intenção da Pergunta
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed">{q.intent}</p>
                    </div>
                    <div className="bg-purple-50/50 dark:bg-purple-900/10 p-5 rounded-2xl border border-purple-100/50 dark:border-purple-900/20">
                      <span className="block font-black text-purple-500 uppercase tracking-widest text-[10px] mb-2">
                        Evidências de Sucesso
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed italic">"{q.expectedAnswer}"</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/50">
              <button
                onClick={() => deleteScriptFromHistory(selectedScript.id)}
                className="px-6 py-3 border border-red-500/30 text-red-500 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-red-500/10 transition-all flex items-center gap-2"
              >
                <i className="fas fa-trash-alt"></i> Excluir
              </button>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => copyScriptToClipboard(selectedScript)}
                  className="px-6 py-3 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center gap-2"
                >
                  <i className="fas fa-copy"></i> Copiar Roteiro
                </button>
                <button
                  onClick={() => setSelectedScript(null)}
                  className="px-8 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryView;
