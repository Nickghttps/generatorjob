
import React, { useState, useEffect, useCallback } from 'react';
import {
  ApiQuotaError,
  analyzeResume,
  deleteServerApplication,
  fetchMyApplications,
  fetchMyJobs,
} from '../services/geminiService';
import { AuthCompany, CandidateAnalysis, InterviewPrefill, MyJob, UsageStatus } from '../types';
import AuthBar from './AuthBar';
import TrialLimitNotice from './TrialLimitNotice';
import { Lang, pick, useLang } from '../i18n';

interface ResumeAnalyzerProps {
  company?: AuthCompany | null;
  onCompanyChange?: (company: AuthCompany | null) => void;
  preSelectedJob?: MyJob | null;
  onCandidateSelect?: (prefill: InterviewPrefill | null) => void;
  onInterviewClick?: (prefill: InterviewPrefill) => void;
  usage?: UsageStatus | null;
  onUsageUpdate?: (usage: UsageStatus) => void;
  onRefreshUsage?: () => Promise<void>;
}


const STR_PT_BR = {
  closeNotice: 'Fechar aviso',
  syncUpdated: 'Candidaturas recebidas atualizadas no Ranking.',
  syncNone: 'Nenhuma candidatura recebida por link público ainda.',
  syncError: 'Não foi possível atualizar as candidaturas no momento.',
  fillFields: 'Selecione a vaga, informe o nome do candidato e cole o currículo.',
  loginGateTitle: 'Entre na conta da empresa para analisar candidatos',
  loginGateDesc: 'Os candidatos ficam amarrados a uma vaga específica da sua empresa e só aparecem para quem está logado nessa conta.',
  selectJob: 'Vaga desta análise *',
  selectJobPh: 'Selecione a vaga...',
  noJobs: 'Nenhuma vaga salva nesta empresa ainda. Gere uma vaga primeiro; depois ela aparece aqui para receber candidatos.',
  candidatesFor: (title: string) => `Candidatos de: ${title}`,
  analysisSuccess: (name: string) => `Análise concluída com sucesso para ${name}!`,
  analysisError: 'Erro ao realizar a análise do currículo. Tente novamente.',
  manualEntry: 'Entrada Manual',
  candidateNamePh: 'Nome do Candidato',
  context: 'Contexto',
  savedJobs: 'Vagas Salvas...',
  jobDescPh: 'Descrição da Vaga...',
  resumePh: 'Conteúdo do Currículo...',
  privacy: 'Privacidade: os dados do currículo são usados somente para a análise.',
  analyzing: 'Analisando...',
  limitReached: 'Limite do Teste Atingido',
  instantAnalysis: 'Análise Instantânea IA',
  trialRemaining: (r: number, l: number) => `Modo de teste: restam ${r} de ${l} análises de currículo.`,
  analysisResult: 'Resultado da Análise',
  match: 'Compatibilidade',
  prepareInterview: 'Preparar Entrevista',
  overallAssessment: 'Parecer Geral',
  strengths: 'Pontos Fortes',
  noStrengths: 'Nenhum ponto forte destacado.',
  gaps: 'Lacunas nos Requisitos',
  noGaps: 'Nenhuma lacuna relevante identificada.',
  evidence: 'Trechos do Currículo que Sustentam a Avaliação',
  noEvidence: 'Nenhum trecho literal extraído para esta análise.',
  rankingTitle: 'Ranking de Talentos',
  rankingSubtitle: 'Triagem inteligente baseada em aderência técnica e comportamental.',
  refresh: 'Atualizar',
  refreshTitle: 'Atualizar candidaturas recebidas pelos links públicos',
  searchPh: 'Pesquisar...',
  filterAllJobs: 'Selecione uma vaga',
  pendingTitle: 'Seu teste gratuito de análises terminou — candidaturas continuam sendo guardadas',
  pendingDesc: 'Novas candidaturas recebidas pelo link público continuam entrando no Ranking como "Aguardando análise", sem consumir IA. Entre em contato para conhecer os planos.',
  knowPlans: 'Conhecer planos',
  colPosition: 'Posição',
  colSource: 'Origem',
  colCandidate: 'Candidato',
  colMatch: 'Compatibilidade',
  colActions: 'Ações',
  receivedViaPublicLink: 'Recebido pelo Link Público',
  publicLink: 'Link Público',
  manual: 'Manual',
  selected: 'Selecionado',
  awaiting: 'Aguardando análise',
  details: 'Detalhes',
  detailsTitle: 'Ver detalhes da avaliação',
  detailsOf: (name: string) => `Ver detalhes de ${name}`,
  interview: 'Entrevista',
  interviewTitle: 'Gerar roteiro de entrevista para este candidato',
  interviewFor: (name: string) => `Gerar entrevista para ${name}`,
  delete: 'Excluir',
  deleteTitle: 'Excluir candidato',
  deleteName: (name: string) => `Excluir ${name}`,
  evalDetails: 'Detalhes da Avaliação',
  closeDetails: 'Fechar detalhes',
  matchWithJob: 'Compatibilidade com a Vaga',
  noStrengthsRecorded: 'Nenhum ponto forte registrado.',
  noEvidenceRecorded: 'Nenhum trecho literal registrado para esta análise.',
  suggestedQuestions: 'Perguntas Sugeridas',
  close: 'Fechar',
  prefillCandidate: (name: string, pct: number) => `Candidato: ${name} (${pct}% de compatibilidade)`,
  prefillGaps: (list: string) => `Lacunas a investigar: ${list}`,
  prefillStrengths: (list: string) => `Pontos fortes a validar: ${list}`,
  metaLocation: 'Local',
  metaWorkModel: 'Modelo de trabalho',
  metaSalary: 'Salário',
  metaRequirements: 'Requisitos',
  workModelLabel: (v: string) => v,
  sourceLabel: (v: string) => v,
};
type Str = typeof STR_PT_BR;
const STR: Record<Lang, Str> = {
  'pt-BR': STR_PT_BR,
  'pt-PT': {
    closeNotice: 'Fechar aviso',
    syncUpdated: 'Candidaturas recebidas atualizadas no Ranking.',
    syncNone: 'Ainda não há candidaturas recebidas por ligação pública.',
    syncError: 'Não foi possível atualizar as candidaturas neste momento.',
    fillFields: 'Selecione a vaga, indique o nome do candidato e cole o currículo.',
    loginGateTitle: 'Inicie sessão na conta da empresa para analisar candidatos',
    loginGateDesc: 'Os candidatos ficam ligados a uma vaga específica da sua empresa e só aparecem para quem tem sessão iniciada nessa conta.',
    selectJob: 'Vaga desta análise *',
    selectJobPh: 'Selecione a vaga...',
    noJobs: 'Ainda não há vagas guardadas nesta empresa. Gere uma vaga primeiro; depois ela aparece aqui para receber candidatos.',
    candidatesFor: (title) => `Candidatos de: ${title}`,
    analysisSuccess: (name) => `Análise concluída com sucesso para ${name}!`,
    analysisError: 'Erro ao realizar a análise do currículo. Tente novamente.',
    manualEntry: 'Entrada Manual',
    candidateNamePh: 'Nome do Candidato',
    context: 'Contexto',
    savedJobs: 'Vagas Guardadas...',
    jobDescPh: 'Descrição da Vaga...',
    resumePh: 'Conteúdo do Currículo...',
    privacy: 'Privacidade: os dados do currículo são usados apenas para a análise.',
    analyzing: 'A analisar...',
    limitReached: 'Limite do Teste Atingido',
    instantAnalysis: 'Análise Instantânea IA',
    trialRemaining: (r, l) => `Modo de teste: restam ${r} de ${l} análises de currículo.`,
    analysisResult: 'Resultado da Análise',
    match: 'Compatibilidade',
    prepareInterview: 'Preparar Entrevista',
    overallAssessment: 'Parecer Geral',
    strengths: 'Pontos Fortes',
    noStrengths: 'Nenhum ponto forte destacado.',
    gaps: 'Lacunas nos Requisitos',
    noGaps: 'Nenhuma lacuna relevante identificada.',
    evidence: 'Excertos do Currículo que Sustentam a Avaliação',
    noEvidence: 'Nenhum excerto literal extraído para esta análise.',
    rankingTitle: 'Ranking de Talentos',
    rankingSubtitle: 'Seleção inteligente com base na adequação técnica e comportamental.',
    refresh: 'Atualizar',
    refreshTitle: 'Atualizar candidaturas recebidas pelas ligações públicas',
    searchPh: 'Pesquisar...',
    filterAllJobs: 'Selecione uma vaga',
    pendingTitle: 'O seu teste gratuito de análises terminou — as candidaturas continuam a ser guardadas',
    pendingDesc: 'Novas candidaturas recebidas pela ligação pública continuam a entrar no Ranking como "A aguardar análise", sem consumir IA. Entre em contacto para conhecer os planos.',
    knowPlans: 'Conhecer planos',
    colPosition: 'Posição',
    colSource: 'Origem',
    colCandidate: 'Candidato',
    colMatch: 'Compatibilidade',
    colActions: 'Ações',
    receivedViaPublicLink: 'Recebido pela Ligação Pública',
    publicLink: 'Ligação Pública',
    manual: 'Manual',
    selected: 'Selecionado',
    awaiting: 'A aguardar análise',
    details: 'Detalhes',
    detailsTitle: 'Ver detalhes da avaliação',
    detailsOf: (name) => `Ver detalhes de ${name}`,
    interview: 'Entrevista',
    interviewTitle: 'Gerar guião de entrevista para este candidato',
    interviewFor: (name) => `Gerar entrevista para ${name}`,
    delete: 'Eliminar',
    deleteTitle: 'Eliminar candidato',
    deleteName: (name) => `Eliminar ${name}`,
    evalDetails: 'Detalhes da Avaliação',
    closeDetails: 'Fechar detalhes',
    matchWithJob: 'Compatibilidade com a Vaga',
    noStrengthsRecorded: 'Nenhum ponto forte registado.',
    noEvidenceRecorded: 'Nenhum excerto literal registado para esta análise.',
    suggestedQuestions: 'Perguntas Sugeridas',
    close: 'Fechar',
    prefillCandidate: (name, pct) => `Candidato: ${name} (${pct}% de compatibilidade)`,
    prefillGaps: (list) => `Lacunas a investigar: ${list}`,
    prefillStrengths: (list) => `Pontos fortes a validar: ${list}`,
    metaLocation: 'Local',
    metaWorkModel: 'Modelo de trabalho',
    metaSalary: 'Salário',
    metaRequirements: 'Requisitos',
    workModelLabel: (v) => v,
    sourceLabel: (v) => (v === 'Link Público' ? 'Ligação Pública' : v),
  },
  en: {
    closeNotice: 'Close notice',
    syncUpdated: 'Received applications updated in the Ranking.',
    syncNone: 'No applications received through a public link yet.',
    syncError: 'Could not update applications right now.',
    fillFields: 'Select the job, enter the candidate name and paste the résumé.',
    loginGateTitle: 'Sign in to your company account to analyze candidates',
    loginGateDesc: 'Candidates are tied to a specific job from your company and only appear to people signed in to that account.',
    selectJob: 'Job for this analysis *',
    selectJobPh: 'Select the job...',
    noJobs: 'No jobs saved for this company yet. Generate a job first; then it will appear here to receive candidates.',
    candidatesFor: (title) => `Candidates for: ${title}`,
    analysisSuccess: (name) => `Analysis completed successfully for ${name}!`,
    analysisError: 'Error analyzing the résumé. Please try again.',
    manualEntry: 'Manual Entry',
    candidateNamePh: 'Candidate Name',
    context: 'Context',
    savedJobs: 'Saved Jobs...',
    jobDescPh: 'Job Description...',
    resumePh: 'Résumé Content...',
    privacy: 'Privacy: résumé data is used only for the analysis.',
    analyzing: 'Analyzing...',
    limitReached: 'Trial Limit Reached',
    instantAnalysis: 'Instant AI Analysis',
    trialRemaining: (r, l) => `Trial mode: ${r} of ${l} résumé analyses left.`,
    analysisResult: 'Analysis Result',
    match: 'Match',
    prepareInterview: 'Prepare Interview',
    overallAssessment: 'Overall Assessment',
    strengths: 'Strengths',
    noStrengths: 'No strengths highlighted.',
    gaps: 'Requirement Gaps',
    noGaps: 'No relevant gaps identified.',
    evidence: 'Résumé Excerpts Supporting the Assessment',
    noEvidence: 'No literal excerpt extracted for this analysis.',
    rankingTitle: 'Talent Ranking',
    rankingSubtitle: 'Smart screening based on technical and behavioral fit.',
    refresh: 'Refresh',
    refreshTitle: 'Update applications received through public links',
    searchPh: 'Search...',
    filterAllJobs: 'Select a job',
    pendingTitle: 'Your free analysis trial has ended — applications are still being saved',
    pendingDesc: 'New applications received through the public link keep entering the Ranking as "Awaiting analysis", without using AI. Get in touch to see the plans.',
    knowPlans: 'See plans',
    colPosition: 'Position',
    colSource: 'Source',
    colCandidate: 'Candidate',
    colMatch: 'Match',
    colActions: 'Actions',
    receivedViaPublicLink: 'Received via Public Link',
    publicLink: 'Public Link',
    manual: 'Manual',
    selected: 'Selected',
    awaiting: 'Awaiting analysis',
    details: 'Details',
    detailsTitle: 'View assessment details',
    detailsOf: (name) => `View details for ${name}`,
    interview: 'Interview',
    interviewTitle: 'Generate interview script for this candidate',
    interviewFor: (name) => `Generate interview for ${name}`,
    delete: 'Delete',
    deleteTitle: 'Delete candidate',
    deleteName: (name) => `Delete ${name}`,
    evalDetails: 'Assessment Details',
    closeDetails: 'Close details',
    matchWithJob: 'Job Match',
    noStrengthsRecorded: 'No strengths recorded.',
    noEvidenceRecorded: 'No literal excerpt recorded for this analysis.',
    suggestedQuestions: 'Suggested Questions',
    close: 'Close',
    prefillCandidate: (name, pct) => `Candidate: ${name} (${pct}% match)`,
    prefillGaps: (list) => `Gaps to investigate: ${list}`,
    prefillStrengths: (list) => `Strengths to validate: ${list}`,
    metaLocation: 'Location',
    metaWorkModel: 'Work model',
    metaSalary: 'Salary',
    metaRequirements: 'Requirements',
    workModelLabel: (v) =>
      v === 'Presencial' ? 'On-site' : v === 'Híbrido' ? 'Hybrid' : v === 'Remoto' ? 'Remote' : v,
    sourceLabel: (v) => (v === 'Link Público' ? 'Public Link' : v),
  },
  es: {
    closeNotice: 'Cerrar aviso',
    syncUpdated: 'Postulaciones recibidas actualizadas en el Ranking.',
    syncNone: 'Aún no hay postulaciones recibidas por enlace público.',
    syncError: 'No se pudieron actualizar las postulaciones en este momento.',
    fillFields: 'Selecciona la vacante, indica el nombre del candidato y pega el currículum.',
    loginGateTitle: 'Inicia sesión en la cuenta de la empresa para analizar candidatos',
    loginGateDesc: 'Los candidatos quedan vinculados a una vacante específica de tu empresa y solo aparecen para quien tiene sesión iniciada en esa cuenta.',
    selectJob: 'Vacante de este análisis *',
    selectJobPh: 'Selecciona la vacante...',
    noJobs: 'Aún no hay vacantes guardadas en esta empresa. Genera una vacante primero; luego aparecerá aquí para recibir candidatos.',
    candidatesFor: (title) => `Candidatos de: ${title}`,
    analysisSuccess: (name) => `¡Análisis completado con éxito para ${name}!`,
    analysisError: 'Error al analizar el currículum. Inténtalo de nuevo.',
    manualEntry: 'Entrada Manual',
    candidateNamePh: 'Nombre del Candidato',
    context: 'Contexto',
    savedJobs: 'Vacantes Guardadas...',
    jobDescPh: 'Descripción de la Vacante...',
    resumePh: 'Contenido del Currículum...',
    privacy: 'Privacidad: los datos del currículum se usan solo para el análisis.',
    analyzing: 'Analizando...',
    limitReached: 'Límite de la Prueba Alcanzado',
    instantAnalysis: 'Análisis Instantáneo IA',
    trialRemaining: (r, l) => `Modo de prueba: quedan ${r} de ${l} análisis de currículum.`,
    analysisResult: 'Resultado del Análisis',
    match: 'Compatibilidad',
    prepareInterview: 'Preparar Entrevista',
    overallAssessment: 'Evaluación General',
    strengths: 'Puntos Fuertes',
    noStrengths: 'Ningún punto fuerte destacado.',
    gaps: 'Brechas en los Requisitos',
    noGaps: 'Ninguna brecha relevante identificada.',
    evidence: 'Fragmentos del Currículum que Respaldan la Evaluación',
    noEvidence: 'Ningún fragmento literal extraído para este análisis.',
    rankingTitle: 'Ranking de Talentos',
    rankingSubtitle: 'Selección inteligente basada en adecuación técnica y conductual.',
    refresh: 'Actualizar',
    refreshTitle: 'Actualizar postulaciones recibidas por los enlaces públicos',
    searchPh: 'Buscar...',
    filterAllJobs: 'Selecciona una vacante',
    pendingTitle: 'Tu prueba gratuita de análisis terminó — las postulaciones siguen guardándose',
    pendingDesc: 'Las nuevas postulaciones recibidas por el enlace público siguen entrando en el Ranking como "Esperando análisis", sin consumir IA. Contáctanos para conocer los planes.',
    knowPlans: 'Conocer planes',
    colPosition: 'Posición',
    colSource: 'Origen',
    colCandidate: 'Candidato',
    colMatch: 'Compatibilidad',
    colActions: 'Acciones',
    receivedViaPublicLink: 'Recibido por el Enlace Público',
    publicLink: 'Enlace Público',
    manual: 'Manual',
    selected: 'Seleccionado',
    awaiting: 'Esperando análisis',
    details: 'Detalles',
    detailsTitle: 'Ver detalles de la evaluación',
    detailsOf: (name) => `Ver detalles de ${name}`,
    interview: 'Entrevista',
    interviewTitle: 'Generar guion de entrevista para este candidato',
    interviewFor: (name) => `Generar entrevista para ${name}`,
    delete: 'Eliminar',
    deleteTitle: 'Eliminar candidato',
    deleteName: (name) => `Eliminar a ${name}`,
    evalDetails: 'Detalles de la Evaluación',
    closeDetails: 'Cerrar detalles',
    matchWithJob: 'Compatibilidad con la Vacante',
    noStrengthsRecorded: 'Ningún punto fuerte registrado.',
    noEvidenceRecorded: 'Ningún fragmento literal registrado para este análisis.',
    suggestedQuestions: 'Preguntas Sugeridas',
    close: 'Cerrar',
    prefillCandidate: (name, pct) => `Candidato: ${name} (${pct}% de compatibilidad)`,
    prefillGaps: (list) => `Brechas a investigar: ${list}`,
    prefillStrengths: (list) => `Puntos fuertes a validar: ${list}`,
    metaLocation: 'Ubicación',
    metaWorkModel: 'Modelo de trabajo',
    metaSalary: 'Salario',
    metaRequirements: 'Requisitos',
    workModelLabel: (v) => v,
    sourceLabel: (v) => (v === 'Link Público' ? 'Enlace Público' : v),
  },
};

const buildInterviewPrefill = (candidate: CandidateAnalysis, s: Str): InterviewPrefill => {
  const focusParts: string[] = [
    s.prefillCandidate(candidate.candidateName, candidate.matchPercentage)
  ];
  if (candidate.gaps?.length) {
    focusParts.push(s.prefillGaps(candidate.gaps.slice(0, 2).join('; ')));
  } else if (candidate.strengths?.length) {
    focusParts.push(s.prefillStrengths(candidate.strengths.slice(0, 2).join('; ')));
  }
  return {
    role: candidate.jobTitle,
    focus: focusParts.join(' | '),
    candidateId: candidate.id,
    candidateName: candidate.candidateName,
  };
};

const ResumeAnalyzer: React.FC<ResumeAnalyzerProps> = ({
  company,
  onCompanyChange,
  preSelectedJob,
  onCandidateSelect,
  onInterviewClick,
  usage,
  onUsageUpdate,
  onRefreshUsage,
}) => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CandidateAnalysis | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateAnalysis | null>(null);
  const [activeCandidateId, setActiveCandidateId] = useState<string | null>(null);
  const [quotaErrorType, setQuotaErrorType] = useState<'resumes' | 'daily' | null>(null);
  const [jobText, setJobText] = useState(preSelectedJob?.jobText || '');
  const [resumeText, setResumeText] = useState('');
  const [candidateName, setCandidateName] = useState('');
  
  const [candidateHistory, setCandidateHistory] = useState<CandidateAnalysis[]>([]);
  const [jobHistory, setJobHistory] = useState<MyJob[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string>(preSelectedJob?.publicId || '');
  const [syncingApplications, setSyncingApplications] = useState(false);
  const [hasPendingTrialLimit, setHasPendingTrialLimit] = useState(false);

  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showFeedback = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const syncIncomingApplications = useCallback(
    async (notify = false) => {
      if (!company) return;
      setSyncingApplications(true);
      try {
        const [res, jobs] = await Promise.all([fetchMyApplications(), fetchMyJobs()]);
        setHasPendingTrialLimit(res.hasPendingTrialLimit);
        setCandidateHistory(res.applications);
        setJobHistory(jobs);
        setSelectedJobId((prev) => {
          if (prev && jobs.some((j) => j.publicId === prev)) return prev;
          if (preSelectedJob && jobs.some((j) => j.publicId === preSelectedJob.publicId)) return preSelectedJob.publicId;
          return jobs[0]?.publicId || '';
        });
        await onRefreshUsage?.();
        if (notify) {
          showFeedback(res.applications.length > 0 ? s.syncUpdated : s.syncNone, 'info');
        }
      } catch (err) {
        console.warn('Failed to sync applications:', err);
        if (notify) showFeedback(s.syncError, 'error');
      } finally {
        setSyncingApplications(false);
      }
    },
    [company, onRefreshUsage, preSelectedJob, s]
  );

  useEffect(() => {
    if (preSelectedJob) {
      setJobText(preSelectedJob.jobText);
      setSelectedJobId(preSelectedJob.publicId);
    }
    if (!company) {
      setCandidateHistory([]);
      setJobHistory([]);
      setResult(null);
      return;
    }
    syncIncomingApplications(false);
  }, [company, preSelectedJob, syncIncomingApplications]);

  const limitReachedType: 'resumes' | 'daily' | null =
    usage?.resumesRemaining === 0
      ? 'resumes'
      : usage?.dailyResumesRemaining === 0
      ? 'daily'
      : quotaErrorType;

  const selectedJob = jobHistory.find((j) => j.publicId === selectedJobId) || preSelectedJob || null;

  const handleAnalyze = async () => {
    if (limitReachedType) return;
    if (!selectedJob || !resumeText.trim() || !candidateName.trim()) {
      showFeedback(s.fillFields, 'error');
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const res = await analyzeResume(selectedJob.publicId, candidateName.trim(), resumeText);

      const newAnalysis: CandidateAnalysis = { ...res };

      setResult(newAnalysis);
      setActiveCandidateId(newAnalysis.id);
      onCandidateSelect?.(buildInterviewPrefill(newAnalysis, s));
      setCandidateHistory((prev) => [newAnalysis, ...prev.filter((c) => c.id !== newAnalysis.id)]);
      showFeedback(s.analysisSuccess(candidateName), 'success');
    } catch (error: any) {
      if (error instanceof ApiQuotaError) {
        if (error.usage) onUsageUpdate?.(error.usage);
        setQuotaErrorType(error.code === 'DAILY_LIMIT_REACHED' ? 'daily' : 'resumes');
      } else {
        console.error(error);
        showFeedback(error?.message || s.analysisError, 'error');
      }
    } finally {
      setLoading(false);
      await onRefreshUsage?.();
    }
  };

  const selectCandidateForContext = (candidate: CandidateAnalysis) => {
    setActiveCandidateId(candidate.id);
    onCandidateSelect?.(buildInterviewPrefill(candidate, s));
  };

  const deleteCandidate = (id: string) => {
    const target = candidateHistory.find(c => c.id === id);
    const updated = candidateHistory.filter(c => c.id !== id);
    setCandidateHistory(updated);
    if (selectedCandidate?.id === id) setSelectedCandidate(null);
    if (result?.id === id) setResult(null);
    if (activeCandidateId === id) {
      setActiveCandidateId(null);
      onCandidateSelect?.(null);
    }
    if (target) {
      deleteServerApplication(id).catch(() => undefined);
    }
  };

  const filteredCandidates = candidateHistory
    .filter(c => {
      const matchesSearch = c.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           c.jobTitle.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesSearch && Boolean(selectedJobId) && c.publicJobId === selectedJobId;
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

  if (!company) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 p-10 md:p-14 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-6 animate-fade-in">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-orange-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-orange-500/30">
          <i className="fas fa-lock"></i>
        </div>
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">{s.loginGateTitle}</h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-3 leading-relaxed">{s.loginGateDesc}</p>
        </div>
        <div className="max-w-sm mx-auto">
          <AuthBar fullWidth company={company} onCompanyChange={onCompanyChange} />
        </div>
      </div>
    );
  }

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
            title={s.closeNotice}
            aria-label={s.closeNotice}
            className="opacity-70 hover:opacity-100"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}
      
      {/* Data entry */}
      <div className="bg-white dark:bg-slate-900 p-10 md:p-14 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 relative no-print">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div className="w-full md:w-2/3">
             <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] mb-4 block ml-1">{s.manualEntry}</label>
             <div className="relative group">
               <i className="fas fa-user-plus absolute left-6 top-1/2 -translate-y-1/2 text-orange-500 group-focus-within:text-orange-600 transition-colors"></i>
               <input 
                  type="text"
                  className="w-full px-16 py-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-600/10 focus:border-orange-600 outline-none text-2xl font-black transition-all"
                  placeholder={s.candidateNamePh}
                  value={candidateName}
                  onChange={e => setCandidateName(e.target.value)}
               />
             </div>
          </div>
          <div className="w-full md:w-1/3">
             <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] mb-4 block ml-1">{s.selectJob}</label>
              <select 
                onChange={(e) => {
                  const job = jobHistory.find(j => j.id === e.target.value);
                  if (job) {
                    const metaBlock = [
                      job.location ? `${s.metaLocation}: ${job.location}` : '',
                      job.workModel ? `${s.metaWorkModel}: ${s.workModelLabel(job.workModel)}` : '',
                      job.salary ? `${s.metaSalary}: ${job.salary}` : '',
                    ].filter(Boolean).join(' | ');
                    const reqBlock = job.requirements?.length ? `\n\n${s.metaRequirements}:\n${job.requirements.join('\n')}` : '';
                    setJobText([job.title, metaBlock, job.summary].filter(Boolean).join('\n\n') + reqBlock);
                  }
                }}
                className="w-full px-6 py-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none font-bold text-sm"
              >
               <option value="">{s.savedJobs}</option>
               {jobHistory.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
             </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <textarea
            className="w-full h-80 px-8 py-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 outline-none resize-none text-sm font-medium"
            placeholder={s.jobDescPh}
            value={selectedJob?.jobText || jobText}
            readOnly
            aria-readonly="true"
          />
          <textarea
            className="w-full h-80 px-8 py-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-600/10 outline-none resize-none text-sm font-medium"
            placeholder={s.resumePh}
            value={resumeText}
            onChange={e => setResumeText(e.target.value)}
          />
        </div>

        {jobHistory.length === 0 && (
          <div className="mt-8 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/40 px-5 py-4 text-sm font-medium text-amber-800 dark:text-amber-300">
            <i className="fas fa-triangle-exclamation mr-2"></i>{s.noJobs}
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 max-w-xl mx-auto text-center">
          <i className="fas fa-shield-halved text-orange-600 shrink-0"></i>
          <span>{s.privacy}</span>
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
            {loading ? s.analyzing : limitReachedType ? s.limitReached : s.instantAnalysis}
          </button>
          {usage && !limitReachedType && (
            <p className="text-center text-xs font-medium text-slate-400 dark:text-slate-500">
              {s.trialRemaining(usage.resumesRemaining, usage.resumesLimit)}
            </p>
          )}
        </div>
      </div>

      {/* Latest analysis result */}
      {result && (
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 p-10 md:p-14 space-y-10 animate-fade-in no-print">
          {result.aiNotice && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/40 px-5 py-4 text-sm font-medium text-amber-800 dark:text-amber-300">
              <i className="fas fa-triangle-exclamation mr-2"></i>{result.aiNotice}
            </div>
          )}

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-8 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em] block mb-2">{s.analysisResult}</span>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{result.candidateName}</h3>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">{result.jobTitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-5 bg-slate-50 dark:bg-slate-950 px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">{s.match}</span>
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
                  onClick={() => onInterviewClick(buildInterviewPrefill(result, s))}
                  className="px-6 py-4 bg-orange-600 hover:bg-orange-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2.5 shadow-lg shadow-orange-600/20"
                >
                  <i className="fas fa-comments"></i> {s.prepareInterview}
                </button>
              )}
            </div>
          </div>

          {result.recommendation && (
            <div className="bg-slate-50 dark:bg-slate-950/70 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
              <h4 className="text-[10px] font-black text-orange-600 uppercase tracking-[0.3em] mb-2">{s.overallAssessment}</h4>
              <p className="text-slate-700 dark:text-slate-300 font-medium leading-relaxed">{result.recommendation}</p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-green-500/5 border border-green-500/20 rounded-3xl p-8">
              <h4 className="text-xs font-black text-green-600 dark:text-green-400 uppercase tracking-[0.25em] mb-6 flex items-center gap-2">
                <i className="fas fa-circle-check"></i> {s.strengths}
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
                <p className="text-sm text-slate-400">{s.noStrengths}</p>
              )}
            </div>

            <div className="bg-orange-500/5 border border-orange-500/20 rounded-3xl p-8">
              <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.25em] mb-6 flex items-center gap-2">
                <i className="fas fa-triangle-exclamation"></i> {s.gaps}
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
                <p className="text-sm text-slate-400">{s.noGaps}</p>
              )}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-3xl p-8">
            <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.25em] mb-6 flex items-center gap-2">
              <i className="fas fa-quote-left"></i> {s.evidence}
            </h4>
            {result.evidenceExcerpts?.length ? (
              <div className="space-y-3">
                {result.evidenceExcerpts.map((excerpt, idx) => (
                  <blockquote
                    key={idx}
                    className="pl-4 border-l-4 border-orange-600 text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed bg-white dark:bg-slate-900 p-4 rounded-r-2xl"
                  >
                    "{excerpt}"
                  </blockquote>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">{s.noEvidence}</p>
            )}
          </div>
        </div>
      )}

      {/* Talent ranking */}
      <div className="bg-slate-950 rounded-[3rem] p-12 text-white border border-slate-800 relative overflow-hidden">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-10 gap-8">
          <div>
            <h3 className="text-4xl font-black mb-2 flex items-center gap-4">
               <div className="w-12 h-12 bg-orange-500 rounded-2xl flex items-center justify-center text-white"><i className="fas fa-medal"></i></div>
               {s.rankingTitle}
            </h3>
            <p className="text-slate-500 font-medium">{selectedJob ? s.candidatesFor(`${selectedJob.title} — ${selectedJob.companyName}`) : s.rankingSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-3 w-full xl:w-auto">
             <button
               type="button"
               onClick={() => syncIncomingApplications(true)}
               disabled={syncingApplications}
               title={s.refreshTitle}
               className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-2xl px-5 py-4 text-xs font-black uppercase tracking-wider text-slate-300 hover:text-orange-400 transition-all flex items-center gap-2 disabled:opacity-60"
             >
               <i className={`fas fa-rotate ${syncingApplications ? 'animate-spin' : ''}`}></i>
               <span>{s.refresh}</span>
             </button>
             <input 
                type="text" 
                placeholder={s.searchPh} 
                className="bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 text-sm font-bold flex-1 min-w-[180px]"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
             />
             <select 
                className="bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 text-sm font-bold"
                value={selectedJobId}
                onChange={e => setSelectedJobId(e.target.value)}
             >
                <option value="">{s.filterAllJobs}</option>
                {jobHistory.map(j => <option key={j.publicId} value={j.publicId}>{j.title} — {j.companyName}</option>)}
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
                  {s.pendingTitle}
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 font-medium mt-1 leading-relaxed">
                  {s.pendingDesc}
                </p>
              </div>
            </div>
            <a
              href="https://wa.me/5532991404161"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black uppercase tracking-wider transition-all inline-flex items-center justify-center gap-2 shrink-0"
            >
              <i className="fab fa-whatsapp"></i> {s.knowPlans}
            </a>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] border-b border-slate-800">
                <th className="pb-8 pl-6">{s.colPosition}</th>
                <th className="pb-8">{s.colSource}</th>
                <th className="pb-8">{s.colCandidate}</th>
                <th className="pb-8">{s.colMatch}</th>
                <th className="pb-8 text-right pr-6">{s.colActions}</th>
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
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-400" title={s.receivedViaPublicLink}>
                        <i className="fas fa-link"></i>
                        <span>{s.publicLink}</span>
                      </span>
                    ) : c.source === 'Gmail' ? <i className="fab fa-google text-red-500 text-xl" title="Gmail"></i> : 
                     c.source === 'Drive' ? <i className="fas fa-cloud text-orange-600 text-xl" title="Google Drive"></i> : 
                     c.source === 'LinkedIn' ? <i className="fab fa-linkedin text-blue-500 text-xl" title="LinkedIn"></i> :
                     <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400" title={s.manual}>
                       <i className="fas fa-keyboard text-slate-500"></i>
                       <span>{s.manual}</span>
                     </span>}
                  </td>
                  <td className="py-8">
                    <div className="font-black text-xl flex items-center gap-2 flex-wrap">
                      <span>{c.candidateName}</span>
                      {activeCandidateId === c.id && (
                        <span className="text-[10px] font-black uppercase tracking-widest bg-orange-500/20 text-orange-400 px-2.5 py-0.5 rounded-full">
                          {s.selected}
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
                        <i className="fas fa-clock"></i> {s.awaiting}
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
                        title={s.detailsTitle}
                        aria-label={s.detailsOf(c.candidateName)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-orange-500 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-bold"
                      >
                        <i className="fas fa-eye"></i>
                        <span>{s.details}</span>
                      </button>
                      {onInterviewClick && (
                        <button
                          onClick={() => {
                            selectCandidateForContext(c);
                            onInterviewClick(buildInterviewPrefill(c, s));
                          }}
                          title={s.interviewTitle}
                          aria-label={s.interviewFor(c.candidateName)}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-orange-600 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-bold"
                        >
                          <i className="fas fa-comments"></i>
                          <span>{s.interview}</span>
                        </button>
                      )}
                      <button 
                        onClick={() => deleteCandidate(c.id)}
                        title={s.deleteTitle}
                        aria-label={s.deleteName(c.candidateName)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-red-500 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-bold"
                      >
                        <i className="fas fa-trash"></i>
                        <span>{s.delete}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate details panel */}
      {selectedCandidate && (
        <div
          className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedCandidate(null)}
        >
          <div
            className="m-auto bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div>
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em] block mb-1">
                  {s.evalDetails} • {s.sourceLabel(selectedCandidate.source || 'Manual')}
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
                      <span><i className="fas fa-file text-orange-600 mr-1.5"></i>{selectedCandidate.fileName}</span>
                    )}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedCandidate(null)}
                title={s.closeDetails}
                aria-label={s.closeDetails}
                className="w-11 h-11 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all shrink-0"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                    {s.matchWithJob}
                  </span>
                  {selectedCandidate.status === 'pending' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-black uppercase tracking-wider mt-1">
                      <i className="fas fa-clock"></i> {s.awaiting}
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
                  {new Date(selectedCandidate.timestamp).toLocaleDateString(lang)}
                </span>
              </div>

              {selectedCandidate.recommendation && (
                <div className="bg-slate-50 dark:bg-slate-950/60 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <h4 className="text-[10px] font-black text-orange-600 uppercase tracking-[0.3em] mb-2">{s.overallAssessment}</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                    {selectedCandidate.recommendation}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-green-600 dark:text-green-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-circle-check"></i> {s.strengths}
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
                    <p className="text-sm text-slate-400">{s.noStrengthsRecorded}</p>
                  )}
                </div>

                <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-triangle-exclamation"></i> {s.gaps}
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
                    <p className="text-sm text-slate-400">{s.noGaps}</p>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                  <i className="fas fa-quote-left"></i> {s.evidence}
                </h4>
                {selectedCandidate.evidenceExcerpts?.length ? (
                  <div className="space-y-3">
                    {selectedCandidate.evidenceExcerpts.map((excerpt, idx) => (
                      <blockquote
                        key={idx}
                        className="pl-4 border-l-4 border-orange-600 text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed bg-white dark:bg-slate-900 p-4 rounded-r-xl"
                      >
                        "{excerpt}"
                      </blockquote>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">{s.noEvidenceRecorded}</p>
                )}
              </div>

              {selectedCandidate.suggestedQuestions?.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-blue-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-comments"></i> {s.suggestedQuestions}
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
                    const prefill = buildInterviewPrefill(selectedCandidate, s);
                    setSelectedCandidate(null);
                    onInterviewClick(prefill);
                  }}
                  className="px-8 py-3 bg-orange-600 hover:bg-orange-600 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-orange-600/20"
                >
                  <i className="fas fa-comments"></i> {s.prepareInterview}
                </button>
              )}
              <button
                onClick={() => setSelectedCandidate(null)}
                className="px-8 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all"
              >
                {s.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResumeAnalyzer;
